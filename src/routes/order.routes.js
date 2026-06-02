/**
 * Order Routes
 * Endpoints for order management: CRUD, status updates, statistics
 */

import express from 'express';
import * as orderController from '../controllers/order.controller.js';
import { validate, validateQuery } from '../middleware/validation.js';
import { authenticateToken, requireRole } from '../middleware/authentication.js';
import {
  orderCreationSchema,
  paginationSchema,
  orderStatusSchema,
  searchFilterSchema,
} from '../utils/validators.js';

const router = express.Router();

/**
 * POST /api/v1/orders
 * Create new order (requires authentication)
 * Headers: { Authorization: "Bearer <token>" }
 * Body: { items: [{ productId, quantity }], shippingAddress, paymentMethod }
 * Response: { success, data: { order }, message, statusCode: 201 }
 */
router.post(
  '/',
  authenticateToken,
  validate(orderCreationSchema),
  orderController.createOrder
);

/**
 * GET /api/v1/orders
 * Get user's orders with pagination (requires authentication)
 * Headers: { Authorization: "Bearer <token>" }
 * Query: { page, limit, status }
 * Response: { success, data: [], pagination: { page, limit, total, pages }, message, statusCode: 200 }
 */
router.get(
  '/',
  authenticateToken,
  validateQuery(paginationSchema),
  orderController.getOrders
);

/**
 * GET /api/v1/orders/user/stats
 * Get user's order statistics (requires authentication)
 * Headers: { Authorization: "Bearer <token>" }
 * Response: { success, data: { totalOrders, totalSpent, byStatus }, message, statusCode: 200 }
 */
router.get(
  '/user/stats',
  authenticateToken,
  orderController.getOrderStats
);

/**
 * GET /api/v1/orders/:id
 * Get order detail by ID (requires authentication)
 * Headers: { Authorization: "Bearer <token>" }
 * Response: { success, data: { order }, message, statusCode: 200 }
 */
router.get(
  '/:id',
  authenticateToken,
  orderController.getOrder
);

/**
 * GET /api/v1/orders/:id/history
 * Get order history (requires authentication)
 * Headers: { Authorization: "Bearer <token>" }
 * Query: { page, limit }
 * Response: { success, data: [], pagination: { page, limit, total, pages }, message, statusCode: 200 }
 */
router.get(
  '/:id/history',
  authenticateToken,
  validateQuery(paginationSchema),
  orderController.getOrderHistory
);

/**
 * PUT /api/v1/orders/:id/status
 * Update order status (admin only)
 * Headers: { Authorization: "Bearer <token>" }
 * Body: { status }
 * Response: { success, data: { order }, message, statusCode: 200 }
 */
router.put(
  '/:id/status',
  authenticateToken,
  requireRole('admin'),
  validate(orderStatusSchema),
  orderController.updateOrderStatus
);

export default router;
