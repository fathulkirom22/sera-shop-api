/**
 * Authentication Controller
 * Handles authentication endpoints: register, login, logout, refresh token, and profile
 */

import logger from '../config/logger.js';
import * as authService from '../services/auth.service.js';
import { successResponse, errorResponse } from '../utils/response.js';

/**
 * Register new user
 * POST /api/v1/auth/register
 *
 * @param {Object} req - Express request object
 * @param {string} req.body.email - User email
 * @param {string} req.body.password - User password
 * @param {string} req.body.name - User name
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with user data
 */
export const register = async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    const user = await authService.register(email, password, name);

    const response = successResponse(
      user,
      'User registered successfully',
      201
    );

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Login user
 * POST /api/v1/auth/login
 *
 * @param {Object} req - Express request object
 * @param {string} req.body.email - User email
 * @param {string} req.body.password - User password
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with tokens and user data
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await authService.login(email, password);

    const response = successResponse(
      result,
      'Login successful',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Logout user
 * POST /api/v1/auth/logout
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user from JWT middleware
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with logout confirmation
 */
export const logout = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const token = req.headers.authorization?.split(' ')[1];

    const result = await authService.logout(userId, token);

    const response = successResponse(
      result,
      'Logged out successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Refresh access token
 * POST /api/v1/auth/refresh
 *
 * @param {Object} req - Express request object
 * @param {string} req.body.refreshToken - Refresh token
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with new tokens
 */
export const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      const response = errorResponse(
        'Refresh token is required',
        'Missing refresh token',
        400
      );
      return res.status(400).json(response);
    }

    const result = await authService.refreshAccessToken(refreshToken);

    const response = successResponse(
      result,
      'Token refreshed successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Get user profile
 * GET /api/v1/auth/profile
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user from JWT middleware
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with user profile
 */
export const getProfile = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const user = await authService.getUserProfile(userId);

    const response = successResponse(
      user,
      'Profile retrieved successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

export default {
  register,
  login,
  logout,
  refreshToken,
  getProfile,
};
