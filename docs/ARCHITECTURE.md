# Sera Shop API - Architecture Documentation

## System Overview

Sera Shop API adalah RESTful API e-commerce yang dibangun dengan arsitektur **layered** (berlapis), memisahkan concerns antara HTTP handling, business logic, dan data persistence.

```
┌─────────────────────────────────────────────────────────┐
│              HTTP Request / Response                     │
├─────────────────────────────────────────────────────────┤
│  Routes (Express Router) - Path definition & Middleware │
├─────────────────────────────────────────────────────────┤
│  Controllers - Request handler & response formatting    │
├─────────────────────────────────────────────────────────┤
│  Services - Business logic & orchestration              │
├─────────────────────────────────────────────────────────┤
│  Models (Sequelize ORM) - Data persistence              │
├─────────────────────────────────────────────────────────┤
│              Database (MySQL/PostgreSQL)                 │
└─────────────────────────────────────────────────────────┘
```

---

## Layer Descriptions

### 1. Routes Layer (`src/routes/`)
- Defines HTTP endpoints dan paths
- Mounts middleware (authentication, validation, authorization)
- Routes requests to appropriate controller
- Contoh: `POST /api/v1/auth/register` → authController.register()

### 2. Controllers Layer (`src/controllers/`)
- Handles HTTP request/response lifecycle
- Validates input (sudah dilakukan oleh middleware)
- Calls service layer untuk business logic
- Formats dan returns response dengan status code
- Contoh: Menerima request body → memanggil service → returns 201

### 3. Services Layer (`src/services/`)
- Core business logic & orchestration
- Database queries melalui models
- Validation logic
- Transaction management
- Queue job queueing untuk async operations
- Tidak tahu tentang HTTP, hanya pure business logic

### 4. Models Layer (`src/models/`)
- Sequelize ORM definitions
- Database schema representations
- Relationships antara entities
- Data validation rules
- Database hooks (before/after save, etc)

### 5. Middleware (`src/middleware/`)
- Authentication middleware - JWT verification
- Validation middleware - Request body/query validation
- Error handling middleware - Centralized error processing
- Security middleware - CORS, rate limiting, security headers

### 6. Utils & Config
- **Response formatter** - Standardized response format
- **Validators** - Joi schemas untuk input validation
- **Helpers** - JWT generation, password hashing, pagination
- **Logger** - Winston structured logging
- **Database config** - Sequelize setup
- **Queue config** - Bull job queue setup

---

## Authentication Flow

```
1. User sends POST /auth/register
   ↓
2. Routes layer validates request format
   ↓
3. Controller receives request
   ↓
4. Controller calls authService.register(email, password, name)
   ↓
5. Service validates:
   - Email format
   - Email uniqueness (query database)
   - Password strength
   ↓
6. Service hashes password dengan bcryptjs
   ↓
7. Service creates User record di database
   ↓
8. Service returns user object (without password)
   ↓
9. Controller returns 201 response dengan user data
```

### Login Flow

```
1. User sends POST /auth/login dengan credentials
   ↓
2. Service queries User by email
   ↓
3. Service compares password dengan hashed password
   ↓
4. If match:
   - Generate JWT access token (exp: 7 days)
   - Generate refresh token (exp: 30 days)
   - Return tokens + user data
   ↓
5. If no match: Return 401 Unauthorized
```

### Protected Routes

```
1. Client sends request dengan Authorization: Bearer {token}
   ↓
2. Route middleware: authenticateToken()
   ↓
3. Middleware verifies token signature
   ↓
4. If valid: attach user to req.user, call next()
   ↓
5. Controller/handler receives request dengan req.user populated
   ↓
6. If invalid: Return 401 Unauthorized
```

---

## Order Processing Flow

### Order Creation (Complex Transaction)

```
1. User sends POST /orders dengan items array
   ↓
2. Controller validates items format
   ↓
3. Service:orderService.createOrder() starts transaction:
   
   a) Validate each product exists
   ↓
   b) Check stock untuk setiap product
      - Lock rows (pessimistic locking) untuk prevent race condition
   ↓
   c) Reduce stock untuk setiap product
   ↓
   d) Create Order record
   ↓
   e) Create OrderItem records
   ↓
   f) Calculate total amount
   ↓
   g) Commit transaction
   ↓
4. Service triggers async operations (queue jobs):
   - queueService.sendInvoiceEmail(orderId)
   - queueService.sendNotification(userId)
   - queueService.logActivity(...)
   ↓
5. Controller returns 201 dengan order data
   ↓
6. Async jobs akan diproses oleh Bull queue:
   - Email job: nodemailer sends invoice
   - Notification job: push notification
   - Activity log: saved to database
```

### If Transaction Fails

```
Error detected (insufficient stock, product not found, etc)
   ↓
Transaction ROLLBACK - semua changes di-undo
   ↓
Return 422 Unprocessable Entity dengan error details
   ↓
Stock tidak berkurang, Order tidak dibuat
```

---

## Database Schema & Relationships

```
Users (1) ──────→ (M) Orders
  │
  └────────→ (M) ActivityLogs

Orders (1) ──────→ (M) OrderItems
  │
  └────────→ (M) ActivityLogs

Products (1) ──────→ (M) OrderItems

ActivityLogs - Audit trail untuk semua operasi
```

### Key Design Decisions

1. **Soft Delete** - `deleted_at` column
   - Products, Orders, Users, ActivityLogs menggunakan soft delete
   - Queries otomatis filter WHERE deleted_at IS NULL
   - Data tetap tersimpan untuk audit trail

2. **UUID Primary Keys**
   - Scalability & security (tidak reveal sequential IDs)
   - Generated on client/server side sebelum insert

3. **Decimal for Currency**
   - Price, total_amount menggunakan DECIMAL(10,2)
   - Menghindari floating point precision issues

4. **JSON for Activity Log Changes**
   - ActivityLog.changes column: JSON
   - Store object diff untuk tracking changes
   - Contoh: `{ "price": { "old": 100, "new": 120 } }`

---

## Async Processing with Bull Queue

### Queue Architecture

```
Application
    ↓
Enqueue Job (queueService.sendInvoiceEmail())
    ↓
Redis Queue
    ↓
Bull Worker picks up job
    ↓
Execute job function (email.service.sendInvoice())
    ↓
Success: Mark as completed, log
Failure: Retry (3x dengan exponential backoff)
         If all fail: Move to dead letter queue
```

### Job Types

1. **Email Jobs**
   - Invoice email
   - Order confirmation

2. **Notification Jobs**
   - Push notifications
   - SMS (future)

3. **Activity Log Jobs**
   - Audit trail logging
   - User action tracking

### Retry Mechanism

- Automatic retry: 3 attempts
- Exponential backoff: 1s, 2s, 4s delays
- Dead letter queue untuk jobs yang gagal semua retry
- Admin dapat view & retry failed jobs

---

## Error Handling

### Strategy

```
Request
  ↓
Routes/Middleware/Controller/Service
  ↓
Error thrown (ApiError dengan statusCode)
  ↓
Error propagated ke error handler middleware
  ↓
Error handler logs dengan Winston
  ↓
Returns standardized error response
```

### Error Types

1. **Validation Error** (400/422)
   ```json
   {
     "success": false,
     "error": "ValidationError",
     "message": "Validation failed",
     "statusCode": 422,
     "details": {
       "email": "Invalid email format",
       "password": "Password too short"
     }
   }
   ```

2. **Authentication Error** (401)
   ```json
   {
     "success": false,
     "error": "Unauthorized",
     "message": "Invalid credentials",
     "statusCode": 401
   }
   ```

3. **Authorization Error** (403)
   ```json
   {
     "success": false,
     "error": "Forbidden",
     "message": "Not authorized to perform this action",
     "statusCode": 403
   }
   ```

4. **Not Found Error** (404)
   ```json
   {
     "success": false,
     "error": "NotFound",
     "message": "Resource not found",
     "statusCode": 404
   }
   ```

5. **Conflict Error** (422/409)
   ```json
   {
     "success": false,
     "error": "Conflict",
     "message": "Email already registered",
     "statusCode": 422
   }
   ```

---

## Security Architecture

### 1. Authentication
- JWT tokens dengan HS256 signature
- Access token: 7 days expiry
- Refresh token: 30 days expiry
- Token stored di Authorization header (Bearer scheme)

### 2. Authorization
- Role-based access control (RBAC)
- Roles: `user`, `admin`
- Middleware checks `req.user.role` before executing action
- Admin-only endpoints:
  - Create/Update/Delete products
  - Update order status

### 3. Data Protection
- Passwords hashed dengan bcryptjs (salt rounds: 10)
- Sensitive data excluded dari responses
- SQL injection prevention via Sequelize parameterized queries
- Input validation dengan Joi schemas

### 4. API Security
- CORS configuration - whitelist allowed origins
- Helmet.js - sets security headers
- Rate limiting - prevent brute force & DoS
- HTTPS enforcement dalam production
- Secure cookies dengan httpOnly & secure flags

### 5. Database Security
- Connection pooling dengan configured timeouts
- Transactions untuk data consistency
- Soft deletes untuk audit trail
- Minimal privilege database user (future enhancement)

---

## Observability

### 1. Logging
- **Winston** - structured logging
- **Levels**: error, warn, info, debug
- **Outputs**:
  - Console (formatted untuk readability)
  - File (combined.log, error.log, debug.log)
  - Structured JSON untuk log aggregation
- **Context**: request ID, user ID, endpoint, duration

### 2. Distributed Tracing (Future)
- **OpenTelemetry** packages installed
- Can integrate dengan Jaeger/Zipkin untuk request tracing
- Would provide visibility across service boundaries

### 3. Metrics (Future)
- Can integrate dengan Prometheus
- Track: request latency, error rates, queue depth

### 4. Health Checks
- `/health` endpoint returns status
- Database connectivity verification
- Redis connectivity verification (future)

---

## Performance Optimizations

### 1. Database
- **Indexes** on frequently queried columns:
  - Users: email, role
  - Products: name, category, price
  - Orders: userId, status, createdAt
  - ActivityLogs: userId, orderId, createdAt
- **Connection Pooling**: configured pool sizes per environment
- **Query Optimization**: eager loading relationships where needed

### 2. Caching (Future)
- Redis untuk caching product listings
- Session caching untuk distributed systems

### 3. Pagination
- Default limit: 10, max: 100
- Prevents memory exhaustion dari large result sets

### 4. Queue Processing
- Async jobs don't block HTTP response
- Better user experience dengan quicker response times
- Batch processing untuk bulk operations

---

## Deployment Architecture

### Development

```
Local machine
  ↓
Express server (nodemon for hot reload)
  ↓
Local MySQL
  ↓
Local Redis
```

### Docker Compose

```
docker-compose up
  ↓
Containers:
  - API service (Node)
  - MySQL service
  - Redis service
  ↓
All services on same network
```

### Production (Future)
- Kubernetes cluster dengan Docker images
- Separate database server (managed RDS/Cloud SQL)
- Separate cache layer (managed Redis/ElastiCache)
- API behind reverse proxy (Nginx)
- HTTPS dengan SSL certificates
- Health checks untuk auto-recovery

---

## Environment Separation

### Development
- Hot reload dengan nodemon
- Database auto-sync (`sequelize.sync({ alter: true })`)
- Verbose logging
- CORS permissive
- Email logging (no actual sends)

### Staging
- Similar ke production
- Staging database
- Email sends to staging addresses
- Full logging

### Production
- Compiled/optimized Node code
- Manual migrations (no auto-sync)
- Minimal logging (info level)
- CORS restricted
- Email sends to real addresses
- Error tracking integration (future)

---

## API Versioning

- Current version: **v1**
- All endpoints prefixed dengan `/api/v1/`
- Future versions (v2) dapat coexist dengan v1
- Backward compatibility strategy: additive changes only

---

## Integration Points

### External Services (Future)
- **Email**: SMTP or SendGrid
- **Payment**: Stripe/PayPal
- **Analytics**: Google Analytics atau custom
- **Error Tracking**: Sentry, LogRocket
- **APM**: New Relic, DataDog

---

## Testing Strategy

### Unit Tests
- Individual functions tested in isolation
- Mock database & external dependencies
- Focus on business logic correctness
- Target: service layer

### Integration Tests
- End-to-end endpoint testing
- Real database (test instance)
- Mock external services
- Test complete workflows
- Target: routes + controllers + services

### Test Coverage
- Target: minimum 70%
- Focus on: critical paths, edge cases, error scenarios
- Example: register, login, create order, update status

---

## Future Enhancements

1. **Payment Integration** - Stripe/PayPal
2. **Search Engine** - Elasticsearch untuk advanced search
3. **Caching Layer** - Redis untuk product listings
4. **Message Queue** - RabbitMQ untuk complex workflows
5. **Monitoring** - Prometheus + Grafana
6. **API Gateway** - Kong atau AWS API Gateway
7. **Service Mesh** - Istio untuk microservices (if scaling)
8. **GraphQL** - GraphQL API alternative untuk flexible queries
