# Entity Relationship Diagram (ERD)

## Database Schema Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         USERS TABLE                              │
├──────────────┬────────────┬──────┬────────────────────────────────┤
│ id (UUID)    │ PK         │ NN   │ Primary Key                    │
│ email        │ VARCHAR    │ NN   │ UNIQUE INDEX, searchable       │
│ password     │ VARCHAR    │ NN   │ hashed with bcryptjs           │
│ name         │ VARCHAR    │ NN   │ User full name                 │
│ role         │ ENUM       │ NN   │ 'user' | 'admin', INDEX        │
│ phone        │ VARCHAR    │ Y    │ Optional phone number          │
│ createdAt    │ TIMESTAMP  │ NN   │ Auto-set on insert             │
│ updatedAt    │ TIMESTAMP  │ NN   │ Auto-updated on change         │
│ deletedAt    │ TIMESTAMP  │ Y    │ Soft delete flag, DEFAULT NULL │
└──────────────┴────────────┴──────┴────────────────────────────────┘

INDEXES:
  - PRIMARY KEY (id)
  - UNIQUE (email)
  - INDEX (role)
  - INDEX (deletedAt) for soft delete queries


┌─────────────────────────────────────────────────────────────────┐
│                       PRODUCTS TABLE                             │
├──────────────┬────────────┬──────┬────────────────────────────────┤
│ id (UUID)    │ PK         │ NN   │ Primary Key                    │
│ name         │ VARCHAR    │ NN   │ UNIQUE INDEX, searchable       │
│ description  │ TEXT       │ Y    │ Product description            │
│ price        │ DECIMAL    │ NN   │ (10,2) for precision, INDEX    │
│ stock        │ INTEGER    │ NN   │ Current inventory count        │
│ category     │ VARCHAR    │ Y    │ Product category, INDEX        │
│ image_url    │ VARCHAR    │ Y    │ Product image URL              │
│ createdAt    │ TIMESTAMP  │ NN   │ Auto-set on insert             │
│ updatedAt    │ TIMESTAMP  │ NN   │ Auto-updated on change         │
│ deletedAt    │ TIMESTAMP  │ Y    │ Soft delete flag, DEFAULT NULL │
└──────────────┴────────────┴──────┴────────────────────────────────┘

INDEXES:
  - PRIMARY KEY (id)
  - UNIQUE (name)
  - INDEX (category)
  - INDEX (price)
  - INDEX (name) for search
  - INDEX (deletedAt) for soft delete queries


┌─────────────────────────────────────────────────────────────────┐
│                        ORDERS TABLE                              │
├──────────────┬────────────┬──────┬────────────────────────────────┤
│ id (UUID)    │ PK         │ NN   │ Primary Key                    │
│ userId       │ UUID       │ NN   │ FK -> Users(id), INDEX         │
│ status       │ ENUM       │ NN   │ pending|paid|shipped|          │
│              │            │      │ delivered|cancelled, INDEX     │
│ total_amount │ DECIMAL    │ NN   │ (10,2) Order total             │
│ payment_mthd │ VARCHAR    │ Y    │ Payment method (credit_card)   │
│ ship_address │ TEXT       │ Y    │ Shipping address               │
│ createdAt    │ TIMESTAMP  │ NN   │ Auto-set on insert, INDEX      │
│ updatedAt    │ TIMESTAMP  │ NN   │ Auto-updated on change         │
│ deletedAt    │ TIMESTAMP  │ Y    │ Soft delete flag, DEFAULT NULL │
└──────────────┴────────────┴──────┴────────────────────────────────┘

INDEXES:
  - PRIMARY KEY (id)
  - FOREIGN KEY (userId) REFERENCES Users(id)
  - INDEX (userId) for user's orders query
  - INDEX (status) for filtering by status
  - INDEX (userId, createdAt) COMPOSITE for order history
  - INDEX (deletedAt) for soft delete queries

CONSTRAINTS:
  - FOREIGN KEY (userId) REFERENCES Users(id) ON DELETE RESTRICT
    (prevent deletion of user with orders)


┌──────────────────────────────────────────────────────────────────┐
│                     ORDER_ITEMS TABLE                            │
├──────────────┬────────────┬──────┬─────────────────────────────────┤
│ id (UUID)    │ PK         │ NN   │ Primary Key                     │
│ orderId      │ UUID       │ NN   │ FK -> Orders(id), INDEX         │
│ productId    │ UUID       │ NN   │ FK -> Products(id), INDEX       │
│ quantity     │ INTEGER    │ NN   │ Items count, > 0                │
│ unit_price   │ DECIMAL    │ NN   │ (10,2) Price at time of order   │
│ createdAt    │ TIMESTAMP  │ NN   │ Auto-set on insert              │
│ updatedAt    │ TIMESTAMP  │ NN   │ Auto-updated on change          │
└──────────────┴────────────┴──────┴─────────────────────────────────┘

INDEXES:
  - PRIMARY KEY (id)
  - FOREIGN KEY (orderId) REFERENCES Orders(id)
  - FOREIGN KEY (productId) REFERENCES Products(id)
  - INDEX (orderId) for fetching order items
  - INDEX (productId) for product sales tracking
  - INDEX (orderId, productId) COMPOSITE UNIQUE to prevent duplicates

CONSTRAINTS:
  - FOREIGN KEY (orderId) REFERENCES Orders(id) ON DELETE CASCADE
    (delete items when order is deleted)
  - FOREIGN KEY (productId) REFERENCES Products(id) ON DELETE RESTRICT
    (prevent deletion of ordered products)
  - CONSTRAINT CHK_quantity CHECK (quantity > 0)


┌──────────────────────────────────────────────────────────────────┐
│                    ACTIVITY_LOGS TABLE                           │
├──────────────┬────────────┬──────┬─────────────────────────────────┤
│ id (UUID)    │ PK         │ NN   │ Primary Key                     │
│ userId       │ UUID       │ Y    │ FK -> Users(id), INDEX, NULLABLE│
│ orderId      │ UUID       │ Y    │ FK -> Orders(id), INDEX, NULLABLE│
│ action       │ VARCHAR    │ NN   │ 'CREATE'|'UPDATE'|'DELETE', etc │
│ entity_type  │ VARCHAR    │ NN   │ 'User'|'Product'|'Order'|etc    │
│ entity_id    │ VARCHAR    │ NN   │ ID of affected entity           │
│ changes      │ JSON       │ Y    │ {field: {old, new}} for updates │
│ ip_address   │ VARCHAR    │ Y    │ User's IP address for audit     │
│ user_agent   │ TEXT       │ Y    │ Browser/client info for audit   │
│ createdAt    │ TIMESTAMP  │ NN   │ Auto-set on insert, INDEX       │
│ deletedAt    │ TIMESTAMP  │ Y    │ Soft delete flag, DEFAULT NULL  │
└──────────────┴────────────┴──────┴─────────────────────────────────┘

INDEXES:
  - PRIMARY KEY (id)
  - FOREIGN KEY (userId) REFERENCES Users(id)
  - FOREIGN KEY (orderId) REFERENCES Orders(id)
  - INDEX (userId) for user activity
  - INDEX (orderId) for order activity
  - INDEX (action) for activity filtering
  - INDEX (createdAt) for timeline queries
  - INDEX (userId, createdAt) COMPOSITE for user activity history
  - INDEX (orderId, createdAt) COMPOSITE for order history
  - INDEX (deletedAt) for soft delete queries

CONSTRAINTS:
  - FOREIGN KEY (userId) REFERENCES Users(id) ON DELETE SET NULL
    (preserve logs when user deleted, but mark user_id as null)
  - FOREIGN KEY (orderId) REFERENCES Orders(id) ON DELETE SET NULL
    (preserve logs when order deleted, but mark order_id as null)
```

---

## Relationships

### User → Orders (One-to-Many)
```
User (1)
  │
  └──> (M) Orders
        └──> (M) OrderItems
              └──> Products

Example: User John can have multiple orders
         Each order can have multiple items
         Each item references a product
```

### User → ActivityLogs (One-to-Many)
```
User (1)
  │
  └──> (M) ActivityLogs

Example: User actions are logged (login, purchase, etc)
```

### Order → OrderItems (One-to-Many)
```
Order (1)
  │
  └──> (M) OrderItems
        │
        └──> Product (M)

Example: One order can contain multiple items
         Each item references a product
```

### Product → OrderItems (One-to-Many)
```
Product (1)
  │
  └──> (M) OrderItems
        │
        └──> Order (M)

Example: A product can appear in many orders
         Tracks which orders contain which products
```

### Order → ActivityLogs (One-to-Many)
```
Order (1)
  │
  └──> (M) ActivityLogs

Example: Order creation, status changes logged
```

---

## Data Types & Constraints

### UUIDs (Universal Unique Identifiers)
- Type: `CHAR(36)` atau `BINARY(16)`
- Why: Security (don't expose sequential IDs), scalability, federation
- Generated: Using uuid v4 package

### DECIMAL for Currency
- Type: `DECIMAL(10,2)`
- Why: Prevent floating point precision errors
- Scale: 2 decimal places (cents/paise)
- Precision: 10 total digits (up to 99,999,999.99)

### TIMESTAMP with Soft Delete
- `createdAt`: When record was created (immutable)
- `updatedAt`: Last modification time
- `deletedAt`: When record was soft-deleted (NULL = not deleted)

### ENUM Fields
- User.role: 'user' | 'admin'
- Order.status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled'

### JSON Columns
- ActivityLog.changes: Track what changed
  ```json
  {
    "price": { "old": 100.00, "new": 120.00 },
    "stock": { "old": 50, "new": 45 }
  }
  ```

---

## Indexing Strategy

### Search Indexes (frequently queried)
```sql
-- Users
CREATE INDEX idx_users_email ON Users(email);
CREATE INDEX idx_users_role ON Users(role);

-- Products
CREATE INDEX idx_products_name ON Products(name);
CREATE INDEX idx_products_category ON Products(category);
CREATE INDEX idx_products_price ON Products(price);

-- Orders
CREATE INDEX idx_orders_userId ON Orders(userId);
CREATE INDEX idx_orders_status ON Orders(status);
CREATE INDEX idx_orders_createdAt ON Orders(createdAt);

-- Composite indexes (common queries)
CREATE INDEX idx_orders_userId_createdAt ON Orders(userId, createdAt);
CREATE INDEX idx_activityLogs_userId_createdAt ON ActivityLogs(userId, createdAt);
```

### Soft Delete Indexes
```sql
-- Filter active records faster
CREATE INDEX idx_users_deletedAt ON Users(deletedAt);
CREATE INDEX idx_products_deletedAt ON Products(deletedAt);
CREATE INDEX idx_orders_deletedAt ON Orders(deletedAt);
```

---

## Constraints & Integrity

### Foreign Key Constraints

1. **Orders → Users**
   ```sql
   FOREIGN KEY (userId) REFERENCES Users(id)
   ON DELETE RESTRICT ON UPDATE CASCADE
   ```
   - Prevents deleting user with orders
   - Ensures referential integrity

2. **OrderItems → Orders**
   ```sql
   FOREIGN KEY (orderId) REFERENCES Orders(id)
   ON DELETE CASCADE ON UPDATE CASCADE
   ```
   - Auto-delete items when order deleted
   - Keeps data clean

3. **OrderItems → Products**
   ```sql
   FOREIGN KEY (productId) REFERENCES Products(id)
   ON DELETE RESTRICT ON UPDATE CASCADE
   ```
   - Prevents deleting products that were ordered
   - Maintains sales history accuracy

4. **ActivityLogs → Users & Orders**
   ```sql
   FOREIGN KEY (userId) REFERENCES Users(id)
   ON DELETE SET NULL ON UPDATE CASCADE
   
   FOREIGN KEY (orderId) REFERENCES Orders(id)
   ON DELETE SET NULL ON UPDATE CASCADE
   ```
   - Keep audit logs even if user/order deleted
   - Set FK to NULL on deletion
   - Maintains audit trail integrity

### Check Constraints
```sql
-- Quantity must be positive
ALTER TABLE OrderItems
ADD CONSTRAINT chk_quantity_positive CHECK (quantity > 0);

-- Stock must not be negative
ALTER TABLE Products
ADD CONSTRAINT chk_stock_non_negative CHECK (stock >= 0);

-- Total amount must be positive
ALTER TABLE Orders
ADD CONSTRAINT chk_total_positive CHECK (total_amount > 0);
```

---

## Soft Delete Implementation

All tables except OrderItems use soft deletes:

```sql
-- Actual delete
DELETE FROM Users WHERE id = ?;  -- Prevented by application

-- Soft delete (actual implementation)
UPDATE Users SET deletedAt = NOW() WHERE id = ?;

-- Active records query (default)
SELECT * FROM Users WHERE deletedAt IS NULL;

-- Include deleted records (admin only)
SELECT * FROM Users WHERE id = ?;  -- Allow if requested

-- Restore soft-deleted record
UPDATE Users SET deletedAt = NULL WHERE id = ? AND deletedAt IS NOT NULL;
```

### Why Soft Deletes?
1. Data recovery - can restore if needed
2. Audit trail - know when records were deleted
3. Referential integrity - historical data stays intact
4. Analytics - include/exclude deleted records in reports

---

## View Definitions (Optional)

```sql
-- Active users view
CREATE VIEW v_active_users AS
SELECT * FROM Users WHERE deletedAt IS NULL;

-- Order summary view
CREATE VIEW v_order_summary AS
SELECT 
  o.id,
  o.userId,
  u.email,
  o.status,
  o.total_amount,
  COUNT(oi.id) as item_count,
  o.createdAt
FROM Orders o
JOIN Users u ON o.userId = u.id
LEFT JOIN OrderItems oi ON o.id = oi.orderId
WHERE o.deletedAt IS NULL
GROUP BY o.id, o.userId, u.email, o.status, o.total_amount, o.createdAt;

-- User purchase statistics
CREATE VIEW v_user_purchase_stats AS
SELECT 
  u.id,
  u.email,
  COUNT(DISTINCT o.id) as total_orders,
  SUM(o.total_amount) as total_spent,
  AVG(o.total_amount) as avg_order_value,
  MAX(o.createdAt) as last_order_date
FROM Users u
LEFT JOIN Orders o ON u.id = o.userId AND o.deletedAt IS NULL
WHERE u.deletedAt IS NULL
GROUP BY u.id, u.email;
```

---

## Migration Strategy

### Forward Migrations (create schema)
1. Create Users table
2. Create Products table
3. Create Orders table
4. Create OrderItems table
5. Create ActivityLogs table
6. Create indexes
7. Create views (optional)

### Backward Migrations (rollback)
Reverse order of creation

### Version Control
```
migrations/
├── 001_create_users_table.js
├── 002_create_products_table.js
├── 003_create_orders_table.js
├── 004_create_order_items_table.js
├── 005_create_activity_logs_table.js
├── 006_create_indexes.js
└── 007_add_constraints.js
```
