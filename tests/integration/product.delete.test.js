import { test, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/index.js';
import { createTestUser, createTestProduct, adminUser, testProduct } from '../setup.js'
import { sequelize } from '../../src/config/database.js';

test('admin can delete product', async () => {
  // Initialize test product
  const product = await createTestProduct(sequelize);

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

  // Delete product
  const deleteRes = await request(app)
    .delete(`/api/v1/products/${product.id}`)
    .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);

  expect(deleteRes.status).toBe(200);
});

test('user non-admin cannot delete product', async () => {
  // Initialize test product
  const product = await createTestProduct(sequelize);

  // STEP 1: Register a user
  const registerRes = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: 'test@example.com', password: 'Password123', name: 'Test User' });

  expect(registerRes.status).toBe(201);

  // STEP 2: Login with the registered user
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'test@example.com', password: 'Password123' });

  // Delete product
  const deleteRes = await request(app)
    .delete(`/api/v1/products/${product.id}`)
    .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);

  expect(deleteRes.status).toBe(403);
});
