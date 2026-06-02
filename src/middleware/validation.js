/**
 * Request validation middleware
 * Validates req.body and req.query against Joi schemas
 */

import logger from '../config/logger.js';
import { errorResponse } from '../utils/response.js';

/**
 * Middleware factory to validate request body against a Joi schema
 * Returns 400 with validation errors if validation fails
 * Calls next() if validation passes
 *
 * @param {Joi.Schema} schema - Joi validation schema
 * @returns {Function} Express middleware function
 */
export const validate = (schema) => {
  return async (req, res, next) => {
    try {
      // Validate request body against schema
      const { error, value } = await schema.validate(req.body, {
        abortEarly: false,
        stripUnknown: true,
      });

      if (error) {
        // Format validation errors
        const details = error.details.map((detail) => ({
          field: detail.path.join('.'),
          message: detail.message,
        }));

        logger.warn('Validation failed', {
          path: req.path,
          method: req.method,
          errors: details,
        });

        const response = errorResponse(
          'Validation failed',
          'Invalid request body',
          422,
          details
        );
        return res.status(422).json(response);
      }

      // Replace req.body with validated value (stripUnknown removes extra fields)
      req.body = value;
      next();
    } catch (error) {
      logger.error('Body validation middleware error', { error: error.message });
      const response = errorResponse(
        error.message,
        'Validation error',
        500
      );
      res.status(500).json(response);
    }
  };
};

/**
 * Middleware factory to validate request query parameters against a Joi schema
 * Returns 400 with validation errors if validation fails
 * Calls next() if validation passes
 *
 * @param {Joi.Schema} schema - Joi validation schema
 * @returns {Function} Express middleware function
 */
export const validateQuery = (schema) => {
  return async (req, res, next) => {
    try {
      // Validate query parameters against schema
      const { error, value } = await schema.validate(req.query, {
        abortEarly: false,
        stripUnknown: true,
      });

      if (error) {
        // Format validation errors
        const details = error.details.map((detail) => ({
          field: detail.path.join('.'),
          message: detail.message,
        }));

        logger.warn('Query validation failed', {
          path: req.path,
          method: req.method,
          errors: details,
        });

        const response = errorResponse(
          'Query validation failed',
          'Invalid query parameters',
          422,
          details
        );
        return res.status(422).json(response);
      }

      // Replace req.query with validated value
      req.query = value;
      next();
    } catch (error) {
      logger.error('Query validation middleware error', { error: error.message });
      const response = errorResponse(
        error.message,
        'Validation error',
        500
      );
      res.status(500).json(response);
    }
  };
};
