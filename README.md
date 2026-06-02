# Sera Shop API

RESTful API untuk e-commerce sederhana dengan fitur authentication, manajemen produk, order processing, serta observability dan deployment modern.

## 🚀 Quick Start

### Prerequisites
- Node.js >= 22
- MySQL >= 8.0 atau PostgreSQL >= 12
- Redis >= 7.0
- Docker & Docker Compose (opsional)

### Setup Manual

1. **Clone dan install dependencies:**
```bash
npm install
```

2. **Setup environment variables:**
```bash
cp .env.example .env
# Edit .env dengan konfigurasi database dan secret Anda
```

3. **Setup database:**
```bash
npm run migrate
```

4. **Jalankan development server:**
```bash
npm run dev
```

Server akan berjalan di `http://localhost:3000`

### Setup dengan Docker

```bash
docker compose up
```

Database akan otomatis ter-setup, dan server akan mulai di port 3000.


## 📁 Project Structure

```
sera-shop-api/
├── src/
│   ├── index.js                 # Entry point
│   ├── controllers/             # Request handlers
│   │   ├── auth.controller.js
│   │   ├── product.controller.js
│   │   └── order.controller.js
│   ├── services/                # Business logic
│   │   ├── auth.service.js
│   │   ├── product.service.js
│   │   ├── order.service.js
│   │   ├── queue.service.js
│   │   └── email.service.js
│   ├── models/                  # Database models
│   │   ├── User.js
│   │   ├── Product.js
│   │   ├── Order.js
│   │   ├── OrderItem.js
│   │   ├── ActivityLog.js
│   │   └── index.js
│   ├── routes/                  # API routes
│   │   ├── auth.routes.js
│   │   ├── product.routes.js
│   │   └── order.routes.js
│   ├── middleware/              # Express middleware
│   │   ├── authentication.js
│   │   ├── validation.js
│   │   ├── errorHandler.js
│   │   └── corsAndSecurity.js
│   ├── config/                  # Configuration
│   │   ├── database.js
│   │   ├── queue.js
│   │   └── logger.js
│   ├── utils/                   # Utilities
│   │   ├── response.js          # Response formatter
│   │   ├── validators.js        # Input validation schemas
│   │   └── helpers.js           # Helper functions
│   └── database/                # Database related
│       └── migrations/
├── tests/                       # Test suites
│   ├── unit/
│   ├── integration/
│   └── setup.js
├── docs/                        # Documentation
│   ├── API.md
│   ├── ERD.md
│   └── ARCHITECTURE.md
├── Dockerfile
├── docker-compose.yml
├── package.json
├── .env.example
├── .gitignore
└── vitest.config.js
```

## 🔐 Authentication

### Register
```bash
POST /api/v1/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

### Login
```bash
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "uuid",
      "email": "john@example.com",
      "name": "John Doe",
      "role": "user"
    }
  },
  "message": "Login successful",
  "statusCode": 200
}
```

## 📦 Products API

### Create Product (Admin)
```bash
POST /api/v1/products
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "name": "Laptop Gaming",
  "description": "High performance gaming laptop",
  "price": 1500,
  "stock": 10,
  "category": "Electronics",
  "image_url": "https://example.com/image.jpg"
}
```

### Get Products
```bash
GET /api/v1/products?page=1&limit=10&category=Electronics&search=gaming
```

### Get Product by ID
```bash
GET /api/v1/products/{id}
```

### Update Product (Admin)
```bash
PUT /api/v1/products/{id}
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "price": 1400,
  "stock": 8
}
```

### Delete Product (Admin)
```bash
DELETE /api/v1/products/{id}
Authorization: Bearer {accessToken}
```

## 🛒 Orders API

### Create Order
```bash
POST /api/v1/orders
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "items": [
    {
      "productId": "uuid",
      "quantity": 2
    }
  ],
  "shippingAddress": "123 Main Street, City",
  "paymentMethod": "credit_card"
}
```

### Get User's Orders
```bash
GET /api/v1/orders?page=1&limit=10&status=pending
Authorization: Bearer {accessToken}
```

### Get Order Detail
```bash
GET /api/v1/orders/{id}
Authorization: Bearer {accessToken}
```

### Get Order Stats
```bash
GET /api/v1/orders/user/stats
Authorization: Bearer {accessToken}
```

### Update Order Status (Admin)
```bash
PUT /api/v1/orders/{id}/status
Authorization: Bearer {adminToken}
Content-Type: application/json

{
  "status": "shipped"
}
```

## 🧪 Testing

Run all tests:
```bash
npm run test
```

Run tests with coverage:
```bash
npm run test:coverage
```

## 📊 Database Schema

### Users
- id (UUID, PK)
- email (unique)
- password (hashed)
- name
- role (enum: user, admin)
- phone
- createdAt
- updatedAt
- deletedAt (soft delete)

### Products
- id (UUID, PK)
- name (unique)
- description
- price (decimal)
- stock (integer)
- category
- image_url
- createdAt
- updatedAt
- deletedAt (soft delete)

### Orders
- id (UUID, PK)
- userId (FK)
- status (enum: pending, paid, shipped, delivered, cancelled)
- total_amount (decimal)
- payment_method
- shipping_address
- createdAt
- updatedAt
- deletedAt (soft delete)

### OrderItems
- id (UUID, PK)
- orderId (FK)
- productId (FK)
- quantity
- unit_price

### ActivityLogs
- id (UUID, PK)
- userId (FK, nullable)
- orderId (FK, nullable)
- action
- entity_type
- entity_id
- changes (JSON)
- ip_address
- user_agent
- createdAt
- deletedAt (soft delete)

## 🔧 Available Scripts

```bash
# Development
npm run dev          # Start with nodemon

# Production
npm start           # Start server

# Database
npm run migrate     # Run migrations

# Testing
npm run test        # Run tests
npm run test:coverage # Generate coverage report

# Linting
npm run lint        # Check code style
```

## 🔍 Health Check

```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "success": true,
  "message": "Server is running",
  "timestamp": "2024-01-15T10:30:00Z",
  "environment": "development"
}
```

## 🚀 Deployment

### Docker Compose
```bash
docker-compose up -d
```

### Manual Deployment
1. Set production environment variables
2. Run database migrations
3. Start with `npm start`

## 📝 Environment Variables

See `.env.example` untuk daftar lengkap environment variables yang diperlukan.

Key variables:
- `NODE_ENV` - Environment (development, staging, production)
- `PORT` - Server port
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` - Database config
- `JWT_SECRET` - JWT signing secret
- `REDIS_HOST`, `REDIS_PORT` - Redis connection
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` - Email config

## 📚 API Documentation

Lihat `docs/API.md` untuk dokumentasi lengkap semua endpoints atau akses [http://localhost:3000/api-docs](http://localhost:3000/api-docs).

## 🏗️ Architecture

Lihat `docs/ARCHITECTURE.md` untuk penjelasan arsitektur dan flow aplikasi.

## 🔒 Security Features

- ✅ JWT authentication
- ✅ Password hashing dengan bcryptjs
- ✅ Rate limiting
- ✅ CORS handling
- ✅ Security headers (Helmet)
- ✅ SQL injection prevention (Sequelize parameterized queries)
- ✅ Role-based access control

## 📊 Observability

- ✅ Structured logging dengan Winston
- ✅ Health check endpoint
