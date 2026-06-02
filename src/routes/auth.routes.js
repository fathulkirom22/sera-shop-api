/**
 * Authentication Routes
 * Endpoints for user registration, login, logout, token refresh, and profile
 */

import express from 'express';
import * as authController from '../controllers/auth.controller.js';
import { validate } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/authentication.js';
import {
  userRegistrationSchema,
  userLoginSchema,
} from '../utils/validators.js';

const router = express.Router();

/**
 * POST /api/v1/auth/register
 * Register new user
 * Body: { email, password, name }
 * Response: { success, data: { user }, message, statusCode: 201 }
 */
router.post(
  '/register',
  validate(userRegistrationSchema),
  authController.register
);

/**
 * POST /api/v1/auth/login
 * Login user and get tokens
 * Body: { email, password }
 * Response: { success, data: { accessToken, refreshToken, user }, message, statusCode: 200 }
 */
router.post(
  '/login',
  validate(userLoginSchema),
  authController.login
);

/**
 * POST /api/v1/auth/logout
 * Logout user (requires authentication)
 * Headers: { Authorization: "Bearer <token>" }
 * Response: { success, data: { message }, statusCode: 200 }
 */
router.post(
  '/logout',
  authenticateToken,
  authController.logout
);

/**
 * POST /api/v1/auth/refresh
 * Refresh access token using refresh token
 * Body: { refreshToken }
 * Response: { success, data: { accessToken, refreshToken }, message, statusCode: 200 }
 */
router.post(
  '/refresh',
  authController.refreshToken
);

/**
 * GET /api/v1/auth/profile
 * Get current user profile (requires authentication)
 * Headers: { Authorization: "Bearer <token>" }
 * Response: { success, data: { user }, message, statusCode: 200 }
 */
router.get(
  '/profile',
  authenticateToken,
  authController.getProfile
);

export default router;
