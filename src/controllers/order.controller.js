/**
 * Order Controller
 * Handles order management endpoints: CRUD, status updates, statistics
 */

import logger from '../config/logger.js';
import * as orderService from '../services/order.service.js';
import { successResponse, paginatedResponse, errorResponse } from '../utils/response.js';
import { parsePageQuery } from '../utils/helpers.js';

/**
 * Create a new order
 * POST /api/v1/orders
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user from JWT middleware
 * @param {Array} req.body.items - Array of order items
 * @param {number} req.body.items[].productId - Product ID
 * @param {number} req.body.items[].quantity - Quantity to order
 * @param {string} req.body.shippingAddress - Shipping address
 * @param {string} req.body.paymentMethod - Payment method
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with created order
 */
export const createOrder = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { items, shippingAddress, paymentMethod } = req.body;

    const order = await orderService.createOrder(
      userId,
      items,
      shippingAddress,
      paymentMethod
    );

    const response = successResponse(
      order,
      'Order created successfully',
      201
    );

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Get user's orders with pagination
 * GET /api/v1/orders
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user from JWT middleware
 * @param {number} req.query.page - Page number (default: 1)
 * @param {number} req.query.limit - Items per page (default: 10)
 * @param {string} req.query.status - Filter by status (optional)
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with paginated orders
 */
export const getOrders = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { page, limit } = parsePageQuery(req.query);
    const { status = '' } = req.query;

    const result = await orderService.getOrders(userId, page, limit, status);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Get order detail by ID
 * GET /api/v1/orders/:id
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user from JWT middleware
 * @param {string} req.params.id - Order ID
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with order details
 */
export const getOrder = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const order = await orderService.getOrderById(id, userId);

    const response = successResponse(
      order,
      'Order retrieved successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Get order history with pagination
 * GET /api/v1/orders/:id/history
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user from JWT middleware
 * @param {number} req.query.page - Page number (default: 1)
 * @param {number} req.query.limit - Items per page (default: 10)
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with order history
 */
export const getOrderHistory = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { page, limit } = parsePageQuery(req.query);

    const result = await orderService.getOrderHistory(userId, page, limit);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Update order status (admin only)
 * PUT /api/v1/orders/:id/status
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated admin user from JWT middleware
 * @param {string} req.params.id - Order ID
 * @param {string} req.body.status - New status
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with updated order
 */
export const updateOrderStatus = async (req, res, next) => {
  try {
    const adminId = req.user.id;
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      const response = errorResponse(
        'Status is required',
        'Missing status field',
        400
      );
      return res.status(400).json(response);
    }

    const order = await orderService.updateOrderStatus(id, status, adminId);

    const response = successResponse(
      order,
      'Order status updated successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

/**
 * Get user's order statistics
 * GET /api/v1/orders/user/stats
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user from JWT middleware
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void} Sends JSON response with order statistics
 */
export const getOrderStats = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const stats = await orderService.getOrderStats(userId);

    const response = successResponse(
      stats,
      'Order statistics retrieved successfully',
      200
    );

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

export default {
  createOrder,
  getOrders,
  getOrder,
  getOrderHistory,
  updateOrderStatus,
  getOrderStats,
};
