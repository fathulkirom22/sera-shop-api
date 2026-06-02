/**
 * Product Service
 * Handles product management: CRUD, search, pagination, and stock management
 */

import logger from '../config/logger.js';
import { Product } from '../models/index.js';
import { parsePageQuery, calculatePagination } from '../utils/helpers.js';
import { paginatedResponse } from '../utils/response.js';
import { errors } from '../middleware/errorHandler.js';
import { Op } from 'sequelize';

/**
 * Create a new product
 * Validates product data and creates record in database
 *
 * @param {Object} data - Product data
 * @param {string} data.name - Product name (required, unique)
 * @param {string} data.description - Product description
 * @param {number} data.price - Product price (required, must be > 0)
 * @param {number} data.stock - Product stock (required, must be >= 0)
 * @param {string} data.category - Product category
 * @param {string} data.image_url - Product image URL
 * @returns {Promise<Object>} Created product
 * @throws {ApiError} If validation fails or product name already exists (409)
 */
export const createProduct = async (data) => {
  try {
    // Check if product with same name already exists
    const existingProduct = await Product.findOne({
      where: { name: data.name },
    });

    if (existingProduct && !existingProduct.deleted_at) {
      logger.warn('Attempted to create product with existing name', {
        name: data.name,
      });
      throw errors.conflict('Product with this name already exists');
    }

    // Validate price
    if (data.price < 0) {
      throw errors.badRequest('Price must be greater than or equal to 0');
    }

    // Validate stock
    if (data.stock < 0) {
      throw errors.badRequest('Stock cannot be negative');
    }

    const product = await Product.create({
      name: data.name,
      description: data.description,
      price: data.price,
      stock: data.stock,
      category: data.category,
      image_url: data.image_url,
    });

    logger.info('Product created successfully', {
      productId: product.id,
      name: product.name,
      price: product.price,
      category: product.category,
    });

    return product.toJSON();
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Create product error', {
      data,
      error: error.message,
    });

    throw errors.internalServer('Failed to create product');
  }
};

/**
 * Get all products with pagination, search, and category filtering
 * Supports full-text search by name and description
 *
 * @param {number} page - Page number (default: 1)
 * @param {number} limit - Items per page (default: 10)
 * @param {string} search - Search query for name/description (optional)
 * @param {string} category - Filter by category (optional)
 * @returns {Promise<Object>} Paginated response with products
 */
export const getProducts = async (
  page = 1,
  limit = 10,
  search = '',
  category = ''
) => {
  try {
    const { skip, take } = calculatePagination(page, limit);

    // Build where clause
    const where = {};

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }

    if (category) {
      where.category = category;
    }

    // Query products with count
    const { rows: products, count: total } = await Product.findAndCountAll({
      where,
      offset: skip,
      limit: take,
      order: [['createdAt', 'DESC']],
    });

    logger.info('Products retrieved', {
      page,
      limit,
      total,
      returned: products.length,
      search,
      category,
    });

    return paginatedResponse(
      products.map((p) => p.toJSON()),
      page,
      limit,
      total,
      'Products retrieved successfully'
    );
  } catch (error) {
    logger.error('Get products error', {
      page,
      limit,
      search,
      category,
      error: error.message,
    });

    throw errors.internalServer('Failed to retrieve products');
  }
};

/**
 * Get single product by ID
 *
 * @param {string} productId - Product ID
 * @returns {Promise<Object>} Product object
 * @throws {ApiError} If product not found (404)
 */
export const getProductById = async (productId) => {
  try {
    const product = await Product.findByPk(productId);

    if (!product) {
      logger.warn('Product not found', { productId });
      throw errors.notFound('Product not found');
    }

    return product.toJSON();
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Get product by ID error', {
      productId,
      error: error.message,
    });

    throw errors.internalServer('Failed to retrieve product');
  }
};

/**
 * Update product by ID
 * Validates that stock is not negative
 *
 * @param {string} productId - Product ID
 * @param {Object} updates - Fields to update
 * @param {string} updates.name - Product name
 * @param {string} updates.description - Product description
 * @param {number} updates.price - Product price
 * @param {number} updates.stock - Product stock
 * @param {string} updates.category - Product category
 * @param {string} updates.image_url - Product image URL
 * @returns {Promise<Object>} Updated product
 * @throws {ApiError} If product not found (404) or validation fails
 */
export const updateProduct = async (productId, updates) => {
  try {
    const product = await Product.findByPk(productId);

    if (!product) {
      logger.warn('Product not found for update', { productId });
      throw errors.notFound('Product not found');
    }

    // Validate updates
    if (updates.price !== undefined && updates.price < 0) {
      throw errors.badRequest('Price must be greater than or equal to 0');
    }

    if (updates.stock !== undefined && updates.stock < 0) {
      throw errors.badRequest('Stock cannot be negative');
    }

    const allowedFields = ['name', 'description', 'price', 'stock', 'category', 'image_url'];
    const filteredUpdates = {};

    allowedFields.forEach((field) => {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    });

    // Check if new name already exists
    if (filteredUpdates.name && filteredUpdates.name !== product.name) {
      const existingProduct = await Product.findOne({
        where: { name: filteredUpdates.name },
      });

      if (existingProduct) {
        throw errors.conflict('Product with this name already exists');
      }
    }

    await product.update(filteredUpdates);

    logger.info('Product updated successfully', {
      productId,
      fieldsUpdated: Object.keys(filteredUpdates),
    });

    return product.toJSON();
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Update product error', {
      productId,
      updates,
      error: error.message,
    });

    throw errors.internalServer('Failed to update product');
  }
};

/**
 * Soft delete product by ID
 * Sets deleted_at timestamp instead of removing record
 *
 * @param {string} productId - Product ID
 * @returns {Promise<Object>} Deletion confirmation
 * @throws {ApiError} If product not found (404)
 */
export const deleteProduct = async (productId) => {
  try {
    const product = await Product.findByPk(productId);

    if (!product) {
      logger.warn('Product not found for deletion', { productId });
      throw errors.notFound('Product not found');
    }

    await product.update({
      deleted_at: new Date(),
    });

    logger.info('Product deleted successfully', {
      productId,
      productName: product.name,
    });

    return {
      message: 'Product deleted successfully',
      productId,
    };
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Delete product error', {
      productId,
      error: error.message,
    });

    throw errors.internalServer('Failed to delete product');
  }
};

/**
 * Search products by query
 * Full-text search across name and category
 *
 * @param {string} query - Search query
 * @param {number} limit - Maximum results (default: 20)
 * @returns {Promise<Array>} Array of matching products
 */
export const searchProducts = async (query, limit = 20) => {
  try {
    if (!query || query.trim().length === 0) {
      throw errors.badRequest('Search query cannot be empty');
    }

    const products = await Product.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.iLike]: `%${query}%` } },
          { category: { [Op.iLike]: `%${query}%` } },
        ],
      },
      limit,
      order: [['name', 'ASC']],
    });

    logger.info('Products searched', {
      query,
      returned: products.length,
    });

    return products.map((p) => p.toJSON());
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Search products error', {
      query,
      error: error.message,
    });

    throw errors.internalServer('Failed to search products');
  }
};

/**
 * Check if product has sufficient stock
 * Verifies product exists and has enough quantity
 *
 * @param {string} productId - Product ID
 * @param {number} quantity - Required quantity
 * @returns {Promise<Object>} { available: boolean, stock: number, needed: number }
 * @throws {ApiError} If product not found (404)
 */
export const checkStock = async (productId, quantity) => {
  try {
    const product = await Product.findByPk(productId, {
      attributes: ['id', 'name', 'stock'],
    });

    if (!product) {
      logger.warn('Product not found for stock check', { productId });
      throw errors.notFound('Product not found');
    }

    const available = product.stock >= quantity;

    logger.debug('Stock checked', {
      productId,
      productName: product.name,
      needed: quantity,
      available: product.stock,
      sufficient: available,
    });

    return {
      available,
      stock: product.stock,
      needed: quantity,
      product: product.toJSON(),
    };
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Check stock error', {
      productId,
      quantity,
      error: error.message,
    });

    throw errors.internalServer('Failed to check product stock');
  }
};

/**
 * Get product categories
 * Returns list of all unique categories with product counts
 *
 * @returns {Promise<Array>} Array of categories with counts
 */
export const getCategories = async () => {
  try {
    const categories = await Product.findAll({
      attributes: [
        'category',
        [
          require('sequelize').literal('COUNT(*) as count'),
          'count',
        ],
      ],
      where: { category: { [Op.ne]: null } },
      group: ['category'],
      order: [['category', 'ASC']],
      raw: true,
    });

    logger.info('Categories retrieved', {
      count: categories.length,
    });

    return categories;
  } catch (error) {
    logger.error('Get categories error', {
      error: error.message,
    });

    throw errors.internalServer('Failed to retrieve categories');
  }
};

export default {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  searchProducts,
  checkStock,
  getCategories,
};
