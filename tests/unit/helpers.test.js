import { test, expect, describe } from 'vitest';
import { calculatePagination, parsePageQuery, comparePassword } from '../../src/utils/helpers.js';

describe('Pagination', () => {
  test('should calculate pagination', () => {
    const result = calculatePagination(10, 2);
    expect(result.skip).toBe(18);
    expect(result.take).toBe(2);
  })

  test('pages cannot be less than 1', () => {
    const result = parsePageQuery({ page: -1 });
    expect(result.page).toBe(1);
  })

  test('limit cannot be less than 1', () => {
    const result = parsePageQuery({ limit: -1 });
    expect(result.limit).toBe(1);
  })

  test('default page is 1', () => {
    const result = parsePageQuery({});
    expect(result.page).toBe(1);
  })

  test('default limit is 10', () => {
    const result = parsePageQuery({});
    expect(result.limit).toBe(10);
  })

  test('max limit is 100', () => {
    const result = parsePageQuery({ limit: 101 });
    expect(result.limit).toBe(100);
  })
});

describe('Password', () => {
  test('should return true for correct password', async () => {
    const hashed = await comparePassword('Password123', '$2a$10$u/qs4lb7oor3w0PEMjEjfeGb/qr5YkqIf3GZTefE8W1j0dLWdhSKO');
    expect(hashed).toBe(true);
  })

  test('should return false for incorrect password', async () => {
    const hashed = await comparePassword('WrongPassword', '$2a$10$u/qs4lb7oor3w0PEMjEjfeGb/qr5YkqIf3GZTefE8W1j0dLWdhSKO');
    expect(hashed).toBe(false);
  })
});
