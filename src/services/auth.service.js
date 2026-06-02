/**
 * Authentication Service
 * Handles user registration, login, token verification, and token refresh
 */

import logger from '../config/logger.js';
import { User } from '../models/index.js';
import { hashPassword, comparePassword, generateToken, generateRefreshToken, verifyToken } from '../utils/helpers.js';
import { errors } from '../middleware/errorHandler.js';

const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';

/**
 * Register a new user
 * Creates a new user account with hashed password
 * Returns user without password field
 *
 * @param {string} email - User email
 * @param {string} password - User password (will be hashed)
 * @param {string} name - User name
 * @returns {Promise<Object>} Created user object without password
 * @throws {ApiError} If email already exists (409) or validation fails
 */
export const register = async (email, password, name) => {
  try {
    // Check if user already exists
    const existingUser = await User.findOne({
      where: { email },
      attributes: ['id', 'email'],
    });

    if (existingUser) {
      logger.warn('Registration attempt with existing email', { email });
      throw errors.conflict('Email already registered');
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await User.create({
      email,
      password: hashedPassword,
      name,
      role: 'user',
    });

    logger.info('User registered successfully', {
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    // Return user without password
    const userResponse = user.toJSON();
    delete userResponse.password;
    return userResponse;
  } catch (error) {
    // Re-throw if already an ApiError
    if (error.statusCode) {
      throw error;
    }

    logger.error('Registration error', {
      email,
      error: error.message,
    });

    throw errors.internalServer('Failed to register user');
  }
};

/**
 * Login user and generate tokens
 * Verifies email and password, generates JWT access token and refresh token
 *
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<Object>} { accessToken, refreshToken, user }
 * @throws {ApiError} If email not found (404) or password incorrect (401)
 */
export const login = async (email, password) => {
  try {
    // Find user by email
    const user = await User.findOne({ where: { email } });

    if (!user) {
      logger.warn('Login attempt with non-existent email', { email });
      throw errors.notFound('User not found');
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
      logger.warn('Login attempt with incorrect password', {
        userId: user.id,
        email,
      });
      throw errors.unauthorized('Invalid credentials');
    }

    // Generate tokens
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = generateToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    logger.info('User logged in successfully', {
      userId: user.id,
      email: user.email,
    });

    // Return tokens and user without password
    const userResponse = user.toJSON();
    delete userResponse.password;

    return {
      accessToken,
      refreshToken,
      user: userResponse,
    };
  } catch (error) {
    // Re-throw if already an ApiError
    if (error.statusCode) {
      throw error;
    }

    logger.error('Login error', {
      email,
      error: error.message,
    });

    throw errors.internalServer('Failed to login');
  }
};

/**
 * Verify and decode JWT token
 * Extracts user data from valid token
 *
 * @param {string} token - JWT token to verify
 * @returns {Promise<Object>} Decoded token payload (user data)
 * @throws {Error} If token is invalid or expired
 */
export const verifyAccessToken = async (token) => {
  try {
    const decoded = verifyToken(token);
    logger.debug('Token verified successfully', {
      userId: decoded.id,
    });
    return decoded;
  } catch (error) {
    logger.warn('Token verification failed', {
      error: error.message,
      errorName: error.name,
    });

    if (error.name === 'TokenExpiredError') {
      throw errors.unauthorized('Token has expired');
    }

    if (error.name === 'JsonWebTokenError') {
      throw errors.unauthorized('Invalid token');
    }

    throw error;
  }
};

/**
 * Generate new access token from refresh token
 * Validates refresh token and issues new access token
 *
 * @param {string} refreshToken - Refresh token
 * @returns {Promise<Object>} { accessToken, refreshToken (new) }
 * @throws {ApiError} If refresh token is invalid (401)
 */
export const refreshAccessToken = async (refreshToken) => {
  try {
    // Verify refresh token
    let decoded;

    try {
      decoded = require('jsonwebtoken').verify(
        refreshToken,
        JWT_REFRESH_SECRET
      );
    } catch (error) {
      logger.warn('Refresh token verification failed', {
        error: error.message,
        errorName: error.name,
      });

      if (error.name === 'TokenExpiredError') {
        throw errors.unauthorized('Refresh token has expired');
      }

      throw errors.unauthorized('Invalid refresh token');
    }

    // Verify user still exists
    const user = await User.findByPk(decoded.id, {
      attributes: ['id', 'email', 'role'],
    });

    if (!user) {
      logger.warn('User not found for token refresh', {
        userId: decoded.id,
      });
      throw errors.notFound('User not found');
    }

    // Generate new tokens
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const newAccessToken = generateToken(tokenPayload);
    const newRefreshToken = generateRefreshToken(tokenPayload);

    logger.info('Token refreshed successfully', {
      userId: user.id,
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  } catch (error) {
    // Re-throw if already an ApiError
    if (error.statusCode) {
      throw error;
    }

    logger.error('Token refresh error', {
      error: error.message,
    });

    throw errors.internalServer('Failed to refresh token');
  }
};

/**
 * Logout user (optional - can be implemented with token blacklist in future)
 * Currently a placeholder for token blacklist implementation
 * In production, you would invalidate the token in a blacklist/cache
 *
 * @param {string} userId - User ID
 * @param {string} token - Access token to invalidate
 * @returns {Promise<Object>} Logout confirmation
 */
export const logout = async (userId, token) => {
  try {
    // TODO: Implement token blacklist using Redis
    // Store token in blacklist with expiration time
    // For now, just log the logout action

    logger.info('User logged out', {
      userId,
    });

    return {
      message: 'Logged out successfully',
    };
  } catch (error) {
    logger.error('Logout error', {
      userId,
      error: error.message,
    });

    throw errors.internalServer('Failed to logout');
  }
};

/**
 * Get user profile by ID
 * Retrieves user information without sensitive data
 *
 * @param {string} userId - User ID
 * @returns {Promise<Object>} User object without password
 * @throws {ApiError} If user not found (404)
 */
export const getUserProfile = async (userId) => {
  try {
    const user = await User.findByPk(userId, {
      attributes: { exclude: ['password'] },
    });

    if (!user) {
      logger.warn('User profile not found', { userId });
      throw errors.notFound('User not found');
    }

    return user.toJSON();
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Get user profile error', {
      userId,
      error: error.message,
    });

    throw errors.internalServer('Failed to get user profile');
  }
};

/**
 * Update user profile
 * Allows updating name, phone, and other non-sensitive fields
 *
 * @param {string} userId - User ID
 * @param {Object} updates - Fields to update (name, phone, etc.)
 * @returns {Promise<Object>} Updated user without password
 * @throws {ApiError} If user not found (404) or update fails
 */
export const updateUserProfile = async (userId, updates) => {
  try {
    const user = await User.findByPk(userId);

    if (!user) {
      logger.warn('User not found for profile update', { userId });
      throw errors.notFound('User not found');
    }

    // Allowed fields for update
    const allowedFields = ['name', 'phone'];
    const filteredUpdates = {};

    allowedFields.forEach((field) => {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    });

    await user.update(filteredUpdates);

    logger.info('User profile updated', {
      userId,
      fieldsUpdated: Object.keys(filteredUpdates),
    });

    const userResponse = user.toJSON();
    delete userResponse.password;
    return userResponse;
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Update user profile error', {
      userId,
      error: error.message,
    });

    throw errors.internalServer('Failed to update user profile');
  }
};

export default {
  register,
  login,
  verifyAccessToken,
  refreshAccessToken,
  logout,
  getUserProfile,
  updateUserProfile,
};
