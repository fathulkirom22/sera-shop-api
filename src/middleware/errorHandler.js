/**
 * Global error handling middleware
 * Handles standard errors, Joi validation errors, JWT errors with proper logging
 * Implements environment-specific error responses
 */

import logger from '../config/logger.js';
import { errorResponse } from '../utils/response.js';

const isDevelopment = process.env.NODE_ENV !== 'production';

/**
 * Global error handler middleware
 * Must be registered after all other middleware and routes
 * Uses 4 parameters to signal Express this is an error handler
 *
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
export const errorHandler = (err, req, res, next) => {
  // Default error values
  let statusCode = err.statusCode || 500;
  let message = err.message || 'An error occurred';
  let errorDetails = null;
  let responseMessage = 'An error occurred';

  try {
    // Handle Joi validation errors
    if (err.isJoi || (err.details && Array.isArray(err.details))) {
      statusCode = 422;
      message = 'Validation failed';
      responseMessage = 'Invalid request data';
      errorDetails = err.details?.map((detail) => ({
        field: detail.path?.join('.') || 'unknown',
        message: detail.message,
      })) || [];
      
      logger.warn('Validation error', {
        path: req.path,
        method: req.method,
        errors: errorDetails,
      });
    }
    // Handle JWT errors
    else if (err.name === 'JsonWebTokenError') {
      statusCode = 401;
      message = 'Invalid token';
      responseMessage = 'Authentication failed';
      logger.warn('JWT error', {
        path: req.path,
        error: err.message,
      });
    }
    // Handle expired token
    else if (err.name === 'TokenExpiredError') {
      statusCode = 401;
      message = 'Token has expired';
      responseMessage = 'Token expired';
      logger.info('Token expired', {
        path: req.path,
        expiredAt: err.expiredAt,
      });
    }
    // Handle standard HTTP errors
    else if (err.statusCode === 400) {
      statusCode = 400;
      responseMessage = 'Bad request';
      logger.warn('Bad request', {
        path: req.path,
        message: err.message,
      });
    } else if (err.statusCode === 401) {
      statusCode = 401;
      responseMessage = 'Unauthorized';
      logger.warn('Unauthorized', {
        path: req.path,
        message: err.message,
      });
    } else if (err.statusCode === 403) {
      statusCode = 403;
      responseMessage = 'Forbidden';
      logger.warn('Forbidden', {
        path: req.path,
        message: err.message,
      });
    } else if (err.statusCode === 404) {
      statusCode = 404;
      message = 'Resource not found';
      responseMessage = 'Not found';
      logger.warn('Not found', {
        path: req.path,
      });
    } else if (err.statusCode === 409) {
      statusCode = 409;
      responseMessage = 'Conflict';
      logger.warn('Conflict', {
        path: req.path,
        message: err.message,
      });
    } else if (err.statusCode === 422) {
      statusCode = 422;
      responseMessage = 'Unprocessable entity';
      errorDetails = err.details;
      logger.warn('Unprocessable entity', {
        path: req.path,
        message: err.message,
      });
    } else {
      // Server errors (5xx)
      statusCode = err.statusCode || 500;
      logger.error('Server error', {
        path: req.path,
        method: req.method,
        error: message,
        stack: err.stack,
      });
    }

    // Build error response
    const response = errorResponse(
      isDevelopment ? message : 'Internal server error',
      responseMessage,
      statusCode,
      isDevelopment ? errorDetails : null
    );

    // Include stack trace in development only
    if (isDevelopment && statusCode >= 500) {
      response.stack = err.stack;
    }

    res.status(statusCode).json(response);
  } catch (handlerError) {
    // Fallback error handler if something goes wrong
    logger.error('Error handler failure', {
      originalError: message,
      handlerError: handlerError.message,
    });

    res.status(500).json(
      errorResponse(
        'Internal server error',
        'An unexpected error occurred',
        500,
        null
      )
    );
  }
};

/**
 * Middleware to catch async errors and pass to error handler
 * Wrap async route handlers with this function:
 * app.get('/route', asyncHandler(async (req, res, next) => { ... }))
 *
 * @param {Function} fn - Async function to wrap
 * @returns {Function} Express middleware function
 */
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Create custom error objects
 * Useful for throwing errors from controllers/services
 */
export class ApiError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = new Date().toISOString();
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Common error creators for convenience
 */
export const errors = {
  badRequest: (message = 'Bad request', details = null) =>
    new ApiError(message, 400, details),
  
  unauthorized: (message = 'Unauthorized') =>
    new ApiError(message, 401),
  
  forbidden: (message = 'Forbidden') =>
    new ApiError(message, 403),
  
  notFound: (message = 'Resource not found') =>
    new ApiError(message, 404),
  
  conflict: (message = 'Conflict', details = null) =>
    new ApiError(message, 409, details),
  
  unprocessable: (message = 'Unprocessable entity', details = null) =>
    new ApiError(message, 422, details),
  
  internalServer: (message = 'Internal server error') =>
    new ApiError(message, 500),
};
