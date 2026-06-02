import { test, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/index.js';
import { createTestProduct } from '../setup.js'
import { sequelize } from '../../src/config/database.js';

test('user can order product', async () => {
  // Initialize test product
  const product = await createTestProduct(sequelize, {price: 100000});

  // STEP 1: Register a user
  const registerRes = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: 'test@example.com', password: 'Password123', name: 'Test User' });

  expect(registerRes.status).toBe(201);

  // STEP 2: Login with the registered user
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'test@example.com', password: 'Password123' });

  expect(loginRes.status).toBe(200);
  expect(loginRes.body.data.accessToken).toBeDefined();
  expect(loginRes.body.data.refreshToken).toBeDefined();

  // STEP 3: Place an order with the product
  const orderRes = await request(app)
    .post('/api/v1/orders')
    .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
    .send({ items: [{ productId: product.id, quantity: 10 }], shippingAddress: 'Jakarta', paymentMethod: 'credit_card' });

  expect(orderRes.status).toBe(201);
  expect(orderRes.body.data.userId).toBe(loginRes.body.data.user.id);
  expect(orderRes.body.data.items[0].productId).toBe(product.id);
  expect(orderRes.body.data.items[0].quantity).toBe(10);
  expect(orderRes.body.data.total_amount).toBe(1000000);
});

test('cannot order product with insufficient stock', async () => {
  // Initialize test product
  const product = await createTestProduct(sequelize, { stock: 10 });

  // STEP 1: Register a user
  const registerRes = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: 'test@example.com', password: 'Password123', name: 'Test User' });

  expect(registerRes.status).toBe(201);

  // STEP 2: Login with the registered user
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'test@example.com', password: 'Password123' });

  expect(loginRes.status).toBe(200);
  expect(loginRes.body.data.accessToken).toBeDefined();
  expect(loginRes.body.data.refreshToken).toBeDefined();

  // STEP 3: Place an order with the product (should fail due to insufficient stock)
  const orderRes = await request(app)
    .post('/api/v1/orders')
    .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
    .send({ items: [{ productId: product.id, quantity: 11 }], shippingAddress: 'Jakarta', paymentMethod: 'credit_card' });

  expect(orderRes.status).toBe(400);
});

test('cannot order product without login', async () => {
  // Initialize test product
  const product = await createTestProduct(sequelize);

  const orderRes = await request(app)
    .post('/api/v1/orders')
    .send({ items: [{ productId: product.id, quantity: 11 }], shippingAddress: 'Jakarta', paymentMethod: 'credit_card' });

  expect(orderRes.status).toBe(401);
});
