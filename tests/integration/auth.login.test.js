import { test, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/index.js';

test('user can login', async () => {
  // STEP 1: Register a user
  const registerRes = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: 'test@example.com', password: 'Password123', name: 'Test User' });

  expect(registerRes.status).toBe(201);

  // STEP 2: Login with the registered user
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'test@example.com', password: 'Password123' });

  expect(res.status).toBe(200);
  expect(res.body.data.user.email).toBe('test@example.com');
  expect(res.body.data.accessToken).toBeDefined();
  expect(res.body.data.refreshToken).toBeDefined();
});
