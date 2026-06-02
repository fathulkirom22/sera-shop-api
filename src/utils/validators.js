/**
 * Input validation utilities using Joi
 * Centralized validation schemas for API endpoints
 */

import Joi from 'joi';

/**
 * User registration validation schema
 */
export const userRegistrationSchema = Joi.object({
  name: Joi.string()
    .required()
    .min(3)
    .max(100)
    .trim()
    .messages({
      'string.empty': 'Name is required',
      'string.min': 'Name must be at least 3 characters',
      'string.max': 'Name must not exceed 100 characters',
    }),
  email: Joi.string()
    .required()
    .email()
    .lowercase()
    .trim()
    .messages({
      'string.email': 'Please provide a valid email address',
      'string.empty': 'Email is required',
    }),
  password: Joi.string()
    .required()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .messages({
      'string.empty': 'Password is required',
      'string.min': 'Password must be at least 8 characters',
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, and one number',
    }),
});

/**
 * User login validation schema
 */
export const userLoginSchema = Joi.object({
  email: Joi.string()
    .required()
    .email()
    .lowercase()
    .trim()
    .messages({
      'string.email': 'Please provide a valid email address',
      'string.empty': 'Email is required',
    }),
  password: Joi.string()
    .required()
    .messages({
      'string.empty': 'Password is required',
    }),
});

/**
 * Product creation validation schema
 */
export const productCreationSchema = Joi.object({
  name: Joi.string()
    .required()
    .min(3)
    .max(255)
    .trim()
    .messages({
      'string.empty': 'Product name is required',
      'string.min': 'Product name must be at least 3 characters',
      'string.max': 'Product name must not exceed 255 characters',
    }),
  description: Joi.string()
    .required()
    .min(10)
    .max(2000)
    .trim()
    .messages({
      'string.empty': 'Product description is required',
      'string.min': 'Product description must be at least 10 characters',
      'string.max': 'Product description must not exceed 2000 characters',
    }),
  price: Joi.number()
    .required()
    .positive()
    .precision(2)
    .messages({
      'number.base': 'Price must be a number',
      'number.positive': 'Price must be a positive number',
    }),
  stock: Joi.number()
    .required()
    .integer()
    .min(0)
    .messages({
      'number.base': 'Stock must be a number',
      'number.min': 'Stock cannot be negative',
    }),
  category: Joi.string()
    .required()
    .min(2)
    .max(100)
    .trim()
    .messages({
      'string.empty': 'Category is required',
      'string.min': 'Category must be at least 2 characters',
    }),
});

/**
 * Product update validation schema (all fields optional)
 */
export const productUpdateSchema = Joi.object({
  name: Joi.string()
    .min(3)
    .max(255)
    .trim()
    .messages({
      'string.min': 'Product name must be at least 3 characters',
      'string.max': 'Product name must not exceed 255 characters',
    }),
  description: Joi.string()
    .min(10)
    .max(2000)
    .trim()
    .messages({
      'string.min': 'Product description must be at least 10 characters',
      'string.max': 'Product description must not exceed 2000 characters',
    }),
  price: Joi.number()
    .positive()
    .precision(2)
    .messages({
      'number.positive': 'Price must be a positive number',
    }),
  stock: Joi.number()
    .integer()
    .min(0)
    .messages({
      'number.min': 'Stock cannot be negative',
    }),
  category: Joi.string()
    .min(2)
    .max(100)
    .trim()
    .messages({
      'string.min': 'Category must be at least 2 characters',
    }),
}).min(1);

/**
 * Order creation validation schema
 */
export const orderCreationSchema = Joi.object({
  items: Joi.array()
    .required()
    .min(1)
    .items(
      Joi.object({
        productId: Joi.string().guid({ version: 'uuidv4' }).required(),
        quantity: Joi.number()
          .required()
          .integer()
          .positive()
          .messages({
            'number.base': 'Quantity must be a number',
            'number.positive': 'Quantity must be at least 1',
          }),
      })
    )
    .messages({
      'array.base': 'Items must be an array',
      'array.min': 'Order must contain at least one item',
    }),
});

/**
 * Search/filter validation schema
 */
export const searchFilterSchema = Joi.object({
  query: Joi.string()
    .min(1)
    .max(255)
    .trim()
    .optional()
    .messages({
      'string.max': 'Search query must not exceed 255 characters',
    }),
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .messages({
      'number.min': 'Page must be at least 1',
    }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(10)
    .messages({
      'number.min': 'Limit must be at least 1',
      'number.max': 'Limit must not exceed 100',
    }),
});

/**
 * Status update validation schema
 */
export const orderStatusSchema = Joi.object({
  status: Joi.string()
    .required()
    .valid('pending', 'paid', 'shipped', 'delivered', 'cancelled')
    .messages({
      'string.empty': 'Status is required',
      'any.only': 'Status must be one of: pending, paid, shipped, delivered, cancelled',
    }),
});

/**
 * Pagination query validation schema
 */
export const paginationSchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .optional()
    .messages({
      'number.min': 'Page must be at least 1',
    }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(10)
    .optional()
    .messages({
      'number.min': 'Limit must be at least 1',
      'number.max': 'Limit must not exceed 100',
    }),
  status: Joi.string()
    .optional()
    .valid('pending', 'paid', 'shipped', 'delivered', 'cancelled')
    .messages({
      'any.only': 'Invalid status filter',
    }),
});

/**
 * Validate data against a schema
 * @param {Joi.Schema} schema - Joi validation schema
 * @param {*} data - Data to validate
 * @returns {Promise<{error: null|Error, value: *}>} Validation result
 */
export const validate = async (schema, data) => {
  try {
    const value = await schema.validateAsync(data, {
      abortEarly: false,
      stripUnknown: true,
    });
    return { error: null, value };
  } catch (error) {
    // Convert Joi ValidationError to more usable format
    const validationError = new Error('Validation failed');
    validationError.details = error.details?.map((detail) => ({
      field: detail.path.join('.'),
      message: detail.message,
    })) || [];
    return { error: validationError, value: null };
  }
};
