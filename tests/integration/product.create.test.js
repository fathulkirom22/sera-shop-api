import { test, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/index.js';
import { createTestUser, adminUser, testProduct } from '../setup.js'
import { sequelize } from '../../src/config/database.js';

test('admin can create product', async () => {
  // Initialize admin user
  const admin = await createTestUser(sequelize, {
    ...adminUser,
    email: 'admin@example.com',
    password: 'Password123'
  });

  // STEP 1: Login as admin
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: admin.email, password: 'Password123' });

  expect(loginRes.status).toBe(200);
  expect(loginRes.body.data.accessToken).toBeDefined();
  expect(loginRes.body.data.refreshToken).toBeDefined();

  // STEP 2: create product
  const productRes = await request(app)
    .post('/api/v1/products')
    .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
    .send(testProduct);

  expect(productRes.status).toBe(201);
  expect(productRes.body.data.name).toBe(testProduct.name);
  expect(productRes.body.data.description).toBe(testProduct.description);
  expect(productRes.body.data.price).toBe(testProduct.price);
  expect(productRes.body.data.stock).toBe(testProduct.stock);
  expect(productRes.body.data.category).toBe(testProduct.category);
});

test('user non-admin can not create product', async () => {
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

  // STEP 3: create product
  const productRes = await request(app)
    .post('/api/v1/products')
    .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
    .send(testProduct);

  expect(productRes.status).toBe(403);
});
