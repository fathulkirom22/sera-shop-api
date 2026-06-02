# API Documentation

## Base URL
```
Development: http://localhost:3000/api/v1
Production: https://api.example.com/api/v1
```

## Authentication

All protected endpoints require JWT token in the Authorization header:
```
Authorization: Bearer {accessToken}
```

Token format: JWT signed with HS256

---

## 🔐 Authentication Endpoints

### Register User
**POST** `/auth/register`

**Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "john@example.com",
    "name": "John Doe",
    "role": "user"
  },
  "message": "User registered successfully",
  "statusCode": 201
}
```

**Error Responses:**
- `400` - Invalid input (email format, password strength)
- `422` - Email already registered

---

### Login
**POST** `/auth/login`

**Body:**
```json
{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "john@example.com",
      "name": "John Doe",
      "role": "user"
    }
  },
  "message": "Login successful",
  "statusCode": 200
}
```

**Error Responses:**
- `400` - Invalid email/password format
- `401` - Invalid credentials

---

### Get Profile
**GET** `/auth/profile`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "john@example.com",
    "name": "John Doe",
    "role": "user",
    "phone": "+6281234567890",
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:30:00Z"
  },
  "message": "Profile retrieved",
  "statusCode": 200
}
```

**Error Responses:**
- `401` - Unauthorized (missing/invalid token)

---

### Refresh Token
**POST** `/auth/refresh`

**Body:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "message": "Token refreshed",
  "statusCode": 200
}
```

---

### Logout
**POST** `/auth/logout`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Logout successful",
  "statusCode": 200
}
```

---

## 📦 Products Endpoints

### Create Product (Admin)
**POST** `/products`

**Headers:**
```
Authorization: Bearer {adminToken}
```

**Body:**
```json
{
  "name": "Laptop Gaming Pro",
  "description": "High performance gaming laptop with RTX 4090",
  "price": 2500.00,
  "stock": 15,
  "category": "Electronics",
  "image_url": "https://example.com/laptop.jpg"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "name": "Laptop Gaming Pro",
    "description": "High performance gaming laptop with RTX 4090",
    "price": 2500.00,
    "stock": 15,
    "category": "Electronics",
    "image_url": "https://example.com/laptop.jpg",
    "createdAt": "2024-01-15T11:00:00Z"
  },
  "message": "Product created successfully",
  "statusCode": 201
}
```

**Error Responses:**
- `401` - Unauthorized
- `403` - Forbidden (not admin)
- `422` - Validation error or duplicate name

---

### Get All Products
**GET** `/products`

**Query Parameters:**
```
page=1              (default: 1)
limit=10            (default: 10, max: 100)
search=gaming       (optional, searches name/category)
category=Electronics (optional)
```

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "name": "Laptop Gaming Pro",
      "description": "High performance gaming laptop...",
      "price": 2500.00,
      "stock": 15,
      "category": "Electronics",
      "image_url": "https://example.com/laptop.jpg",
      "createdAt": "2024-01-15T11:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 45,
    "pages": 5
  },
  "message": "Products retrieved",
  "statusCode": 200
}
```

---

### Get Product by ID
**GET** `/products/{id}`

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "name": "Laptop Gaming Pro",
    "description": "High performance gaming laptop with RTX 4090",
    "price": 2500.00,
    "stock": 15,
    "category": "Electronics",
    "image_url": "https://example.com/laptop.jpg",
    "createdAt": "2024-01-15T11:00:00Z",
    "updatedAt": "2024-01-15T11:00:00Z"
  },
  "message": "Product retrieved",
  "statusCode": 200
}
```

**Error Responses:**
- `404` - Product not found

---

### Update Product (Admin)
**PUT** `/products/{id}`

**Headers:**
```
Authorization: Bearer {adminToken}
```

**Body (all fields optional):**
```json
{
  "name": "Laptop Gaming Pro Plus",
  "price": 2800.00,
  "stock": 20
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "name": "Laptop Gaming Pro Plus",
    "price": 2800.00,
    "stock": 20,
    "updatedAt": "2024-01-15T12:00:00Z"
  },
  "message": "Product updated successfully",
  "statusCode": 200
}
```

---

### Delete Product (Admin)
**DELETE** `/products/{id}`

**Headers:**
```
Authorization: Bearer {adminToken}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Product deleted successfully",
  "statusCode": 200
}
```

---

### Search Products
**GET** `/products/search`

**Query Parameters:**
```
query=gaming        (required)
page=1              (optional, default: 1)
limit=10            (optional, default: 10)
```

**Response (200):** Same as Get All Products

---

## 🛒 Orders Endpoints

### Create Order
**POST** `/orders`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Body:**
```json
{
  "items": [
    {
      "productId": "660e8400-e29b-41d4-a716-446655440001",
      "quantity": 2
    },
    {
      "productId": "660e8400-e29b-41d4-a716-446655440002",
      "quantity": 1
    }
  ],
  "shippingAddress": "123 Main Street, New York, NY 10001",
  "paymentMethod": "credit_card"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "770e8400-e29b-41d4-a716-446655440001",
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "status": "pending",
    "total_amount": 6300.00,
    "payment_method": "credit_card",
    "shipping_address": "123 Main Street, New York, NY 10001",
    "items": [
      {
        "id": "880e8400-e29b-41d4-a716-446655440001",
        "productId": "660e8400-e29b-41d4-a716-446655440001",
        "quantity": 2,
        "unit_price": 2500.00,
        "product": {
          "id": "660e8400-e29b-41d4-a716-446655440001",
          "name": "Laptop Gaming Pro"
        }
      }
    ],
    "createdAt": "2024-01-15T13:00:00Z"
  },
  "message": "Order created successfully",
  "statusCode": 201
}
```

**Error Responses:**
- `401` - Unauthorized
- `400` - Invalid items
- `422` - Product not found or insufficient stock

**Side Effects (Async):**
- Invoice email sent
- Order confirmation notification
- Activity log recorded

---

### Get User Orders
**GET** `/orders`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Query Parameters:**
```
page=1                (default: 1)
limit=10              (default: 10)
status=pending        (optional: pending, paid, shipped, delivered, cancelled)
```

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "770e8400-e29b-41d4-a716-446655440001",
      "status": "pending",
      "total_amount": 6300.00,
      "payment_method": "credit_card",
      "createdAt": "2024-01-15T13:00:00Z",
      "items": [
        {
          "quantity": 2,
          "unit_price": 2500.00,
          "product": {
            "name": "Laptop Gaming Pro"
          }
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 5,
    "pages": 1
  },
  "message": "Orders retrieved",
  "statusCode": 200
}
```

---

### Get Order Details
**GET** `/orders/{id}`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "770e8400-e29b-41d4-a716-446655440001",
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "status": "pending",
    "total_amount": 6300.00,
    "payment_method": "credit_card",
    "shipping_address": "123 Main Street, New York, NY 10001",
    "items": [
      {
        "id": "880e8400-e29b-41d4-a716-446655440001",
        "productId": "660e8400-e29b-41d4-a716-446655440001",
        "quantity": 2,
        "unit_price": 2500.00,
        "product": {
          "id": "660e8400-e29b-41d4-a716-446655440001",
          "name": "Laptop Gaming Pro",
          "category": "Electronics"
        }
      }
    ],
    "createdAt": "2024-01-15T13:00:00Z",
    "updatedAt": "2024-01-15T13:00:00Z"
  },
  "message": "Order retrieved",
  "statusCode": 200
}
```

**Error Responses:**
- `401` - Unauthorized
- `404` - Order not found
- `403` - Forbidden (not owner of order)

---

### Get Order Statistics
**GET** `/orders/user/stats`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "totalOrders": 5,
    "totalSpent": 15750.00,
    "averageOrderValue": 3150.00,
    "statusBreakdown": {
      "pending": 1,
      "paid": 2,
      "shipped": 1,
      "delivered": 1,
      "cancelled": 0
    }
  },
  "message": "Order statistics retrieved",
  "statusCode": 200
}
```

---

### Update Order Status (Admin)
**PUT** `/orders/{id}/status`

**Headers:**
```
Authorization: Bearer {adminToken}
```

**Body:**
```json
{
  "status": "shipped"
}
```

**Valid Status Values:**
- `pending` - Initial state
- `paid` - Payment confirmed
- `shipped` - Shipment sent
- `delivered` - Delivered to customer
- `cancelled` - Order cancelled

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "770e8400-e29b-41d4-a716-446655440001",
    "status": "shipped",
    "updatedAt": "2024-01-15T14:00:00Z"
  },
  "message": "Order status updated",
  "statusCode": 200
}
```

**Error Responses:**
- `401` - Unauthorized
- `403` - Forbidden (not admin)
- `404` - Order not found
- `422` - Invalid status

---

## 📊 Rate Limiting

Rate limits are applied per IP address:

- **Authentication endpoints** (login, register): 5 requests per 15 minutes
- **General API endpoints**: 100 requests per 15 minutes
- **Health check**: Unlimited

When rate limit exceeded:
```
HTTP 429 Too Many Requests

{
  "success": false,
  "error": "Too many requests",
  "message": "Rate limit exceeded. Try again later.",
  "statusCode": 429
}
```

---

## 📝 Response Format

All responses follow this standard format:

**Success Response:**
```json
{
  "success": true,
  "data": { /* response data */ },
  "message": "Operation successful",
  "statusCode": 200
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Error type",
  "message": "Error description",
  "statusCode": 400,
  "details": { /* optional error details */ }
}
```

---

## 🔍 HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | OK - Request successful |
| 201 | Created - Resource created |
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Missing/invalid token |
| 403 | Forbidden - No permission |
| 404 | Not Found - Resource not found |
| 422 | Unprocessable Entity - Validation error |
| 429 | Too Many Requests - Rate limited |
| 500 | Internal Server Error |

---

## 🔐 Security Notes

- Store tokens securely (httpOnly cookies recommended)
- Access tokens expire in 7 days
- Refresh tokens expire in 30 days
- Always use HTTPS in production
- Never expose sensitive data in logs
- Implement proper CSRF protection on frontend
