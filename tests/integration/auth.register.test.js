import { test, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/index.js';

test('user can register', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: 'test@example.com', password: 'Password123', name: 'Test User' });

  expect(res.status).toBe(201);
  expect(res.body.data.email).toBe('test@example.com');
});
