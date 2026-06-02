// tests/setup.js
import 'dotenv/config';
import { vi, beforeAll, afterAll, beforeEach } from 'vitest';
import jwt from 'jsonwebtoken';
import Sequelize from 'sequelize';
import path from 'path';
import { fileURLToPath } from 'url';
import { hashPassword } from '../src/utils/helpers.js';
import { sequelize } from '../../src/config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Setup test timeout
// jest.setTimeout(10000);

// Mock logger to avoid log spam in tests
vi.mock('../src/config/logger.js', () => ({
  default: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }
}));

// Mock email service to prevent actual email sends in tests
vi.mock('../src/services/email.service.js', () => ({
  default: {
    sendInvoice: vi.fn().mockResolvedValue({ success: true }),
    sendOrderConfirmation: vi.fn().mockResolvedValue({ success: true }),
    sendNotificationEmail: vi.fn().mockResolvedValue({ success: true }),
  }
}));

// Mock queue service to avoid Redis dependency in unit tests
vi.mock('../src/services/queue.service.js', () => ({
  default: {
    sendInvoiceEmail: vi.fn().mockResolvedValue({ jobId: 'mock-job-1' }),
    sendOrderConfirmationEmail: vi.fn().mockResolvedValue({ jobId: 'mock-job-2' }),
    sendNotification: vi.fn().mockResolvedValue({ jobId: 'mock-job-3' }),
    logActivity: vi.fn().mockResolvedValue({ jobId: 'mock-job-4' }),
  }
}));

// Test utilities
export const testUser = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'test@example.com',
  password: 'TestPassword123',
  name: 'Test User',
  role: 'user'
};

export const adminUser = {
  id: '660e8400-e29b-41d4-a716-446655440001',
  email: 'admin@example.com',
  password: 'AdminPassword123',
  name: 'Admin User',
  role: 'admin'
};

export const testProduct = {
  id: '770e8400-e29b-41d4-a716-446655440002',
  name: 'Test Product',
  description: 'A test product for unit tests',
  price: 100000,
  stock: 100,
  category: 'Test Category',
  image_url: 'https://example.com/image.jpg'
};

export const testProduct2 = {
  id: '770e8400-e29b-41d4-a716-446655440003',
  name: 'Test Product 2',
  description: 'Another test product',
  price: 50000,
  stock: 50,
  category: 'Test Category',
  image_url: 'https://example.com/image2.jpg'
};

export const testOrder = {
  id: '880e8400-e29b-41d4-a716-446655440004',
  userId: testUser.id,
  status: 'pending',
  total_amount: 199.98,
  payment_method: 'credit_card',
  shipping_address: '123 Test St'
};

/**
 * Utility: Create test user in database
 * @param {Object} sequelize - Sequelize instance
 * @param {Object} userData - Override default user data
 * @returns {Promise<Object>} Created user
 */
export async function createTestUser(sequelize, userData = {}) {
  const { User } = sequelize.models;
  const passwordString = userData.password ?? testUser.password;
  const password = await hashPassword(passwordString);
  const user = await User.create({
    ...testUser,
    ...userData,
    password
  });
  return user;
}

/**
 * Utility: Create test product in database
 * @param {Object} sequelize - Sequelize instance
 * @param {Object} productData - Override default product data
 * @returns {Promise<Object>} Created product
 */
export async function createTestProduct(sequelize, productData = {}) {
  const { Product } = sequelize.models;
  const product = await Product.create({
    ...testProduct,
    ...productData
  });
  return product;
}

/**
 * Utility: Create test order with items
 * @param {Object} sequelize - Sequelize instance
 * @param {string} userId - User ID
 * @param {Array} items - Order items
 * @returns {Promise<Object>} Created order with items
 */
export async function createTestOrder(sequelize, userId, items) {
  const { Order, OrderItem } = sequelize.models;

  // Calculate total amount
  const total_amount = items.reduce((sum, item) => {
    return sum + (item.unit_price * item.quantity);
  }, 0);

  const order = await Order.create({
    userId,
    status: 'pending',
    total_amount,
    payment_method: 'credit_card',
    shipping_address: '123 Test St'
  });

  // Create order items
  for (const item of items) {
    await OrderItem.create({
      orderId: order.id,
      ...item
    });
  }

  return order;
}

/**
 * Utility: Clean up database between tests
 * @param {Object} sequelize - Sequelize instance
 */
export async function cleanupDatabase(sequelize) {
  const models = Object.keys(sequelize.models);

  // Disable foreign key checks temporarily
  if (sequelize.options.dialect === 'mysql') {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
  }

  // Truncate all tables
  for (const model of models) {
    const modelClass = sequelize.models[model];
    if (modelClass && modelClass.tableName) {
      if (sequelize.options.dialect === 'sqlite') {
        await sequelize.query(`DELETE FROM ${modelClass.tableName}`);
      } else {
        await sequelize.query(`TRUNCATE TABLE ${modelClass.tableName}`);
      }
    }
  }

  // Re-enable foreign key checks
  if (sequelize.options.dialect === 'mysql') {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
  }
}

/**
 * Utility: Reset auto-increment counters
 * @param {Object} sequelize - Sequelize instance
 */
export async function resetAutoIncrement(sequelize) {
  if (sequelize.options.dialect === 'mysql') {
    const models = Object.keys(sequelize.models);
    for (const model of models) {
      const modelClass = sequelize.models[model];
      if (modelClass && modelClass.tableName) {
        await sequelize.query(
          `ALTER TABLE ${modelClass.tableName} AUTO_INCREMENT = 1`
        );
      }
    }
  }
}

/**
 * Utility: Generate JWT token for testing
 * @param {Object} user - User object
 * @returns {string} JWT token
 */
export function generateTestToken(user) {
  // const jwt = require('jsonwebtoken');
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role || 'user'
    },
    process.env.JWT_SECRET || 'test-secret',
    { expiresIn: '7d' }
  );
}

/**
 * Utility: Setup test database connection
 * @returns {Promise<Object>} Sequelize instance
 */
export async function setupTestDatabase() {
  // const Sequelize = require('sequelize').default || require('sequelize');

  // Use SQLite for testing (in-memory or file-based)
  const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false, // Disable logging in tests
  });

  return sequelize;
}

// Global test setup
beforeAll(async () => {
  // Setup test environment
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

  await sequelize.sync({ force: true });

});

// Global test teardown
afterAll(async () => {
  // Cleanup
  // tutup koneksi setelah semua test selesai
  await sequelize.close();
});

// Reset mocks before each test
beforeEach(async () => {
  vi.clearAllMocks();
  // kosongkan semua tabel sebelum setiap test
  await sequelize.query('PRAGMA foreign_keys = OFF');
  for (const model of Object.values(sequelize.models)) {
    await model.destroy({ where: {}, truncate: true, restartIdentity: true });
  }
  await sequelize.query('PRAGMA foreign_keys = ON');
});
