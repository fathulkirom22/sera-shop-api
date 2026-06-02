/**
 * Product Controller
 * Handles product management endpoints: CRUD, search, pagination
 */

import logger from '../config/logger.js';
import * as productService from '../services/product.service.js';
import { successResponse, paginatedResponse } from '../utils/response.js';
import { parsePageQuery } from '../utils/helpers.js';

/**
 * Create a new product
 * POST /api/v1/products
 *
 * @param {Object} req - Express request object
 * @param {string} req.body.name - Product name
 * @param {string} req.body.description - Product description
 * @param {number} req.body.price - Product price
 * @param {number} req.body.stock - Product stock quantity
 * @param {string} req.body.category - Product category
 * @param {string} req.body.image_url - Product image URL (optional)
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with created product
 */
export const createProduct = async (req, res, next) => {
  try {
    const { name, description, price, stock, category, image_url } = req.body;

    const product = await productService.createProduct({
      name,
      description,
      price,
      stock,
      category,
      image_url,
    });

    const response = successResponse(
      product,
      'Product created successfully',
      201
    );

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all products with pagination, search, and category filtering
 * GET /api/v1/products
 *
 * @param {Object} req - Express request object
 * @param {number} req.query.page - Page number (default: 1)
 * @param {number} req.query.limit - Items per page (default: 10)
 * @param {string} req.query.search - Search query (optional)
 * @param {string} req.query.category - Filter by category (optional)
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with paginated products
 */
export const getProducts = async (req, res, next) => {
  try {
    const { page, limit } = parsePageQuery(req.query);
    const { search = '', category = '' } = req.query;

    const result = await productService.getProducts(
      page,
      limit,
      search,
      category
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Get single product by ID
 * GET /api/v1/products/:id
 *
 * @param {Object} req - Express request object
 * @param {string} req.params.id - Product ID
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with product details
 */
export const getProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await productService.getProductById(id);

    const response = successResponse(
      product,
      'Product retrieved successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Update product by ID
 * PUT /api/v1/products/:id
 *
 * @param {Object} req - Express request object
 * @param {string} req.params.id - Product ID
 * @param {string} req.body.name - Product name (optional)
 * @param {string} req.body.description - Product description (optional)
 * @param {number} req.body.price - Product price (optional)
 * @param {number} req.body.stock - Product stock (optional)
 * @param {string} req.body.category - Product category (optional)
 * @param {string} req.body.image_url - Product image URL (optional)
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with updated product
 */
export const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const product = await productService.updateProduct(id, updates);

    const response = successResponse(
      product,
      'Product updated successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete product by ID (soft delete)
 * DELETE /api/v1/products/:id
 *
 * @param {Object} req - Express request object
 * @param {string} req.params.id - Product ID
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with deletion confirmation
 */
export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await productService.deleteProduct(id);

    const response = successResponse(
      result,
      'Product deleted successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Search products by query
 * GET /api/v1/products/search
 *
 * @param {Object} req - Express request object
 * @param {string} req.query.q - Search query (required)
 * @param {number} req.query.limit - Maximum results (default: 20)
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with search results
 */
export const searchProducts = async (req, res, next) => {
  try {
    const { q, limit = 20 } = req.query;

    const results = await productService.searchProducts(q, parseInt(limit, 10));

    const response = successResponse(
      results,
      'Search results retrieved successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

export default {
  createProduct,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
};
