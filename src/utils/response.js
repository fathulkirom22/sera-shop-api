/**
 * Response formatter utilities
 * Standardized response format for API responses
 */

/**
 * Format a successful response
 * @param {*} data - Response data payload
 * @param {string} message - Response message (optional)
 * @param {number} statusCode - HTTP status code (default: 200)
 * @returns {Object} Formatted success response
 */
export const successResponse = (data = null, message = 'Success', statusCode = 200) => ({
  success: true,
  data,
  message,
  statusCode,
});

/**
 * Format an error response
 * @param {string|Error} error - Error message or Error object
 * @param {string} message - Response message (optional)
 * @param {number} statusCode - HTTP status code (default: 400)
 * @param {*} details - Additional error details (optional)
 * @returns {Object} Formatted error response
 */
export const errorResponse = (
  error,
  message = 'An error occurred',
  statusCode = 400,
  details = null
) => ({
  success: false,
  error: error instanceof Error ? error.message : error,
  message,
  statusCode,
  ...(details && { details }),
});

/**
 * Format a paginated response
 * @param {Array} data - Array of data items
 * @param {number} page - Current page number
 * @param {number} limit - Items per page
 * @param {number} total - Total number of items
 * @param {string} message - Response message (optional)
 * @returns {Object} Formatted paginated response
 */
export const paginatedResponse = (
  data = [],
  page = 1,
  limit = 10,
  total = 0,
  message = 'Success'
) => {
  const pages = Math.ceil(total / limit);
  return {
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      pages,
    },
    message,
  };
};
