/**
 * Product Routes
 * Endpoints for product management: CRUD, search, pagination
 */

import express from 'express';
import * as productController from '../controllers/product.controller.js';
import { validate, validateQuery } from '../middleware/validation.js';
import { authenticateToken, requireRole } from '../middleware/authentication.js';
import {
  productCreationSchema,
  productUpdateSchema,
  searchFilterSchema,
} from '../utils/validators.js';

const router = express.Router();

/**
 * POST /api/v1/products
 * Create new product (admin only)
 * Headers: { Authorization: "Bearer <token>" }
 * Body: { name, description, price, stock, category, image_url }
 * Response: { success, data: { product }, message, statusCode: 201 }
 */
router.post(
  '/',
  authenticateToken,
  requireRole('admin'),
  validate(productCreationSchema),
  productController.createProduct
);

/**
 * GET /api/v1/products
 * Get all products with pagination and filtering
 * Query: { page, limit, search, category }
 * Response: { success, data: [], pagination: { page, limit, total, pages }, message, statusCode: 200 }
 */
router.get(
  '/',
  productController.getProducts
);

/**
 * GET /api/v1/products/:id
 * Get single product by ID
 * Response: { success, data: { product }, message, statusCode: 200 }
 */
router.get(
  '/:id',
  productController.getProduct
);

/**
 * PUT /api/v1/products/:id
 * Update product by ID (admin only)
 * Headers: { Authorization: "Bearer <token>" }
 * Body: { name?, description?, price?, stock?, category?, image_url? }
 * Response: { success, data: { product }, message, statusCode: 200 }
 */
router.put(
  '/:id',
  authenticateToken,
  requireRole('admin'),
  validate(productUpdateSchema),
  productController.updateProduct
);

/**
 * DELETE /api/v1/products/:id
 * Delete product by ID - soft delete (admin only)
 * Headers: { Authorization: "Bearer <token>" }
 * Response: { success, data: { message, productId }, statusCode: 200 }
 */
router.delete(
  '/:id',
  authenticateToken,
  requireRole('admin'),
  productController.deleteProduct
);

/**
 * GET /api/v1/products/search
 * Search products by query
 * Query: { q, limit }
 * Response: { success, data: [], message, statusCode: 200 }
 */
router.get(
  '/search',
  validateQuery(searchFilterSchema),
  productController.searchProducts
);

export default router;
