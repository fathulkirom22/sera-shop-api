/**
 * Authentication middleware
 * Handles JWT token verification and role-based access control
 */

import jwt from 'jsonwebtoken';
import logger from '../config/logger.js';
import { errorResponse } from '../utils/response.js';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

/**
 * Middleware to authenticate JWT token from Authorization header
 * Extracts Bearer token, verifies it, and attaches user to req.user
 * Returns 401 if token is missing, invalid, or expired
 */
export const authenticateToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      logger.warn('Missing authorization header', { path: req.path, method: req.method });
      const response = errorResponse(
        'Missing authorization token',
        'Authorization required',
        401
      );
      return res.status(401).json(response);
    }

    // Extract Bearer token
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      logger.warn('Invalid authorization header format', { 
        authHeader: authHeader.substring(0, 20),
        path: req.path 
      });
      const response = errorResponse(
        'Invalid authorization format',
        'Expected "Bearer <token>"',
        401
      );
      return res.status(401).json(response);
    }

    const token = parts[1];

    // Verify JWT token
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) {
        let message = 'Invalid token';
        let statusCode = 401;

        if (err.name === 'TokenExpiredError') {
          message = 'Token has expired';
          logger.info('Expired token attempt', { 
            userId: err.decoded?.id,
            expiredAt: err.expiredAt 
          });
        } else if (err.name === 'JsonWebTokenError') {
          message = 'Malformed or invalid token';
          logger.warn('Invalid token attempt', { error: err.message });
        } else if (err.name === 'NotBeforeError') {
          message = 'Token not yet valid';
          logger.warn('Token not yet valid', { date: err.date });
        } else {
          logger.error('Token verification error', { error: err.message });
        }

        const response = errorResponse(message, 'Authentication failed', statusCode);
        return res.status(statusCode).json(response);
      }

      // Attach decoded user info to request
      req.user = decoded;
      next();
    });
  } catch (error) {
    logger.error('Authentication middleware error', { error: error.message });
    const response = errorResponse(
      error.message,
      'Authentication error',
      500
    );
    res.status(500).json(response);
  }
};

/**
 * Middleware factory to check user role-based access
 * Takes an array of allowed roles and verifies req.user.role is included
 * Returns 403 if user role is not authorized
 *
 * @param {string|string[]} roles - Single role or array of allowed roles
 * @returns {Function} Express middleware function
 */
export const requireRole = (roles) => {
  // Normalize roles to array
  const allowedRoles = Array.isArray(roles) ? roles : [roles];

  return (req, res, next) => {
    try {
      // Check if user exists (should be set by authenticateToken)
      if (!req.user) {
        logger.warn('Access attempt without user context', { path: req.path });
        const response = errorResponse(
          'User not authenticated',
          'Authentication required',
          401
        );
        return res.status(401).json(response);
      }

      // Check if user role is in allowed roles
      if (!allowedRoles.includes(req.user.role)) {
        logger.warn('Unauthorized access attempt', {
          userId: req.user.id,
          userRole: req.user.role,
          requiredRoles: allowedRoles,
          path: req.path,
          method: req.method,
        });
        const response = errorResponse(
          'Insufficient permissions',
          'Access denied',
          403
        );
        return res.status(403).json(response);
      }

      next();
    } catch (error) {
      logger.error('Role authorization middleware error', { error: error.message });
      const response = errorResponse(
        error.message,
        'Authorization error',
        500
      );
      res.status(500).json(response);
    }
  };
};
