/**
 * Order Service
 * Handles order management with transaction support and async processing
 */

import logger from '../config/logger.js';
import { sequelize, Order, OrderItem, Product, User, ActivityLog } from '../models/index.js';
import { addJob } from '../config/queue.js';
import { calculatePagination } from '../utils/helpers.js';
import { paginatedResponse } from '../utils/response.js';
import { errors } from '../middleware/errorHandler.js';
import { Op } from 'sequelize';
import { v4 as uuidv4 } from 'uuid';

/**
 * Create a new order with transaction support
 * Validates all items, reduces stock, creates order and order items
 * Publishes async events for email, notification, and activity logging
 *
 * @param {string} userId - User ID
 * @param {Array} items - Array of order items
 * @param {Object} items[].productId - Product ID
 * @param {number} items[].quantity - Quantity to order
 * @param {string} shippingAddress - Shipping address
 * @param {string} paymentMethod - Payment method (credit_card, bank_transfer, etc.)
 * @returns {Promise<Object>} Created order with items
 * @throws {ApiError} If validation fails, insufficient stock, or transaction error
 */
export const createOrder = async (userId, items, shippingAddress, paymentMethod) => {
  const transaction = await sequelize.transaction();

  try {
    // Validate items array
    if (!Array.isArray(items) || items.length === 0) {
      throw errors.badRequest('Order must contain at least one item');
    }

    // Validate user exists
    const user = await User.findByPk(userId, {
      attributes: ['id', 'email', 'name'],
      transaction,
    });

    if (!user) {
      throw errors.notFound('User not found');
    }

    // Validate all products exist and have sufficient stock
    const orderItems = [];
    let totalAmount = 0;

    for (const item of items) {
      const product = await Product.findByPk(item.productId, {
        attributes: ['id', 'name', 'price', 'stock'],
        transaction,
        lock: true, // Lock row to prevent concurrent updates
      });

      if (!product) {
        await transaction.rollback();
        logger.warn('Product not found in order creation', {
          productId: item.productId,
        });
        throw errors.notFound(`Product ${item.productId} not found`);
      }

      if (product.stock < item.quantity) {
        await transaction.rollback();
        logger.warn('Insufficient stock for product', {
          productId: product.id,
          productName: product.name,
          required: item.quantity,
          available: product.stock,
        });
        throw errors.badRequest(
          `Insufficient stock for ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}`
        );
      }

      // Reduce stock (pessimistic locking already applied)
      await product.decrement('stock', {
        by: item.quantity,
        transaction,
      });

      orderItems.push({
        productId: product.id,
        quantity: item.quantity,
        unit_price: product.price,
        productName: product.name,
      });

      totalAmount += parseFloat(product.price) * item.quantity;
    }

    // Create order
    const order = await Order.create(
      {
        userId,
        total_amount: totalAmount,
        shipping_address: shippingAddress,
        payment_method: paymentMethod,
        status: 'pending',
      },
      { transaction }
    );

    // Create order items
    const createdOrderItems = await Promise.all(
      orderItems.map((item) =>
        OrderItem.create(
          {
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            unit_price: item.unit_price,
          },
          { transaction }
        )
      )
    );

    // Log activity
    await ActivityLog.create(
      {
        userId,
        orderId: order.id,
        action: 'create',
        entity_type: 'Order',
        entity_id: order.id,
        changes: {
          status: 'pending',
          total_amount: totalAmount,
        },
      },
      { transaction }
    );

    // Commit transaction
    await transaction.commit();

    logger.info('Order created successfully', {
      orderId: order.id,
      userId,
      totalAmount,
      itemsCount: createdOrderItems.length,
    });

    // Publish async events (non-blocking)
    try {
      // Send email invoice
      await addJob('emailQueue', {
        type: 'invoice',
        orderId: order.id,
        userEmail: user.email,
        userName: user.name,
        totalAmount,
      });

      // Send notification
      await addJob('notificationQueue', {
        type: 'order_created',
        userId,
        orderId: order.id,
        message: `Your order #${order.id.substring(0, 8)} has been created. Total: $${totalAmount}`,
      });

      // Log activity
      await addJob('activityLogQueue', {
        userId,
        orderId: order.id,
        action: 'order_created',
        entity_type: 'Order',
        entity_id: order.id,
      });
    } catch (queueError) {
      logger.error('Failed to queue async events', {
        orderId: order.id,
        error: queueError.message,
      });
      // Don't throw - order was created successfully, queue failure should not fail the request
    }

    // Fetch complete order with items
    const completeOrder = await Order.findByPk(order.id, {
      include: [
        {
          association: 'items',
          include: [{ association: 'product', attributes: ['id', 'name', 'price'] }],
        },
        { association: 'user', attributes: ['id', 'name', 'email'] },
      ],
    });

    return completeOrder.toJSON();
  } catch (error) {
    // Rollback on error
    if (!transaction.finished) {
      await transaction.rollback();
    }

    // Re-throw if already an ApiError
    if (error.statusCode) {
      throw error;
    }

    logger.error('Create order error', {
      userId,
      itemsCount: items.length,
      error: error.message,
    });

    throw errors.internalServer('Failed to create order');
  }
};

/**
 * Get user's orders with pagination and status filtering
 *
 * @param {string} userId - User ID
 * @param {number} page - Page number (default: 1)
 * @param {number} limit - Items per page (default: 10)
 * @param {string} status - Filter by status (optional)
 * @returns {Promise<Object>} Paginated orders
 */
export const getOrders = async (userId, page = 1, limit = 10, status = '') => {
  try {
    const { skip, take } = calculatePagination(page, limit);

    const where = { userId };

    if (status) {
      where.status = status;
    }

    const { rows: orders, count: total } = await Order.findAndCountAll({
      where,
      offset: skip,
      limit: take,
      order: [['createdAt', 'DESC']],
      include: [
        {
          association: 'items',
          attributes: ['id', 'productId', 'quantity', 'unit_price'],
          include: [
            { association: 'product', attributes: ['id', 'name', 'price'] },
          ],
        },
      ],
    });

    logger.info('Orders retrieved', {
      userId,
      page,
      limit,
      total,
      status,
    });

    return paginatedResponse(
      orders.map((o) => o.toJSON()),
      page,
      limit,
      total,
      'Orders retrieved successfully'
    );
  } catch (error) {
    logger.error('Get orders error', {
      userId,
      error: error.message,
    });

    throw errors.internalServer('Failed to retrieve orders');
  }
};

/**
 * Get order details by ID with ownership verification
 *
 * @param {string} orderId - Order ID
 * @param {string} userId - User ID (for ownership verification)
 * @returns {Promise<Object>} Order with items and user
 * @throws {ApiError} If order not found (404) or user not owner (403)
 */
export const getOrderById = async (orderId, userId) => {
  try {
    const order = await Order.findByPk(orderId, {
      include: [
        {
          association: 'items',
          include: [{ association: 'product', attributes: ['id', 'name', 'price', 'category'] }],
        },
        { association: 'user', attributes: ['id', 'name', 'email', 'phone'] },
      ],
    });

    if (!order) {
      logger.warn('Order not found', { orderId });
      throw errors.notFound('Order not found');
    }

    // Verify ownership
    if (order.userId !== userId) {
      logger.warn('Unauthorized order access attempt', {
        orderId,
        userId,
        ownerId: order.userId,
      });
      throw errors.forbidden('You do not have access to this order');
    }

    return order.toJSON();
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    logger.error('Get order by ID error', {
      orderId,
      userId,
      error: error.message,
    });

    throw errors.internalServer('Failed to retrieve order');
  }
};

/**
 * Get order history with pagination
 * Alias for getOrders for semantic clarity
 *
 * @param {string} userId - User ID
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @returns {Promise<Object>} Paginated orders
 */
export const getOrderHistory = async (userId, page = 1, limit = 10) => {
  return getOrders(userId, page, limit);
};

/**
 * Update order status
 * Updates order status with transaction support and activity logging
 *
 * @param {string} orderId - Order ID
 * @param {string} newStatus - New status (pending, paid, shipped, delivered, cancelled)
 * @param {string} userId - User ID (admin/operator performing the update)
 * @returns {Promise<Object>} Updated order
 * @throws {ApiError} If order not found (404) or invalid status
 */
export const updateOrderStatus = async (orderId, newStatus, userId) => {
  const transaction = await sequelize.transaction();

  try {
    const validStatuses = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];

    if (!validStatuses.includes(newStatus)) {
      throw errors.badRequest(`Invalid status. Allowed: ${validStatuses.join(', ')}`);
    }

    const order = await Order.findByPk(orderId, { transaction });

    if (!order) {
      await transaction.rollback();
      logger.warn('Order not found for status update', { orderId });
      throw errors.notFound('Order not found');
    }

    const oldStatus = order.status;

    // Update status
    await order.update({ status: newStatus }, { transaction });

    // Log activity
    await ActivityLog.create(
      {
        userId,
        orderId,
        action: 'status_update',
        entity_type: 'Order',
        entity_id: orderId,
        changes: {
          from: oldStatus,
          to: newStatus,
        },
      },
      { transaction }
    );

    await transaction.commit();

    logger.info('Order status updated', {
      orderId,
      oldStatus,
      newStatus,
      updatedBy: userId,
    });

    // Publish notification event
    try {
      await addJob('notificationQueue', {
        type: 'order_status_changed',
        orderId,
        userId: order.userId,
        message: `Your order #${orderId.substring(0, 8)} status changed to ${newStatus}`,
        status: newStatus,
      });
    } catch (queueError) {
      logger.warn('Failed to queue status change notification', {
        orderId,
        error: queueError.message,
      });
    }

    return order.toJSON();
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    if (error.statusCode) {
      throw error;
    }

    logger.error('Update order status error', {
      orderId,
      newStatus,
      error: error.message,
    });

    throw errors.internalServer('Failed to update order status');
  }
};

/**
 * Get order statistics for a user
 * Returns summary of orders (count, total spent, status breakdown)
 *
 * @param {string} userId - User ID
 * @returns {Promise<Object>} Order statistics
 */
export const getOrderStats = async (userId) => {
  try {
    const orders = await Order.findAll({
      where: { userId },
      attributes: [
        'status',
        [sequelize.literal('COUNT(*) as count'), 'count'],
        [sequelize.fn('SUM', sequelize.col('total_amount')), 'totalAmount'],
      ],
      group: ['status'],
      raw: true,
    });

    const totalOrders = await Order.count({ where: { userId } });
    const totalSpent = await Order.sum('total_amount', { where: { userId } });

    const stats = {
      totalOrders,
      totalSpent: totalSpent || 0,
      byStatus: {},
    };

    orders.forEach((order) => {
      stats.byStatus[order.status] = {
        count: parseInt(order.count, 10),
        totalAmount: parseFloat(order.totalAmount) || 0,
      };
    });

    logger.info('Order stats retrieved', {
      userId,
      totalOrders,
      totalSpent,
    });

    return stats;
  } catch (error) {
    logger.error('Get order stats error', {
      userId,
      error: error.message,
    });

    throw errors.internalServer('Failed to retrieve order statistics');
  }
};

/**
 * Cancel an order
 * Only pending orders can be cancelled
 * Restores product stock
 *
 * @param {string} orderId - Order ID
 * @param {string} userId - User ID (owner verification)
 * @param {string} reason - Cancellation reason
 * @returns {Promise<Object>} Cancelled order
 * @throws {ApiError} If order not found, already processed, or user not owner
 */
export const cancelOrder = async (orderId, userId, reason = 'User requested') => {
  const transaction = await sequelize.transaction();

  try {
    const order = await Order.findByPk(orderId, {
      include: [
        {
          association: 'items',
          attributes: ['id', 'productId', 'quantity'],
        },
      ],
      transaction,
    });

    if (!order) {
      await transaction.rollback();
      throw errors.notFound('Order not found');
    }

    // Verify ownership
    if (order.userId !== userId) {
      await transaction.rollback();
      logger.warn('Unauthorized order cancellation attempt', {
        orderId,
        userId,
        ownerId: order.userId,
      });
      throw errors.forbidden('You do not have access to this order');
    }

    // Check if order can be cancelled
    if (order.status !== 'pending') {
      await transaction.rollback();
      throw errors.badRequest(`Cannot cancel order with status: ${order.status}`);
    }

    // Restore product stock
    for (const item of order.items) {
      await Product.increment('stock', {
        by: item.quantity,
        where: { id: item.productId },
        transaction,
      });
    }

    // Update order status
    await order.update({ status: 'cancelled' }, { transaction });

    // Log activity
    await ActivityLog.create(
      {
        userId,
        orderId,
        action: 'cancel',
        entity_type: 'Order',
        entity_id: orderId,
        changes: {
          reason,
        },
      },
      { transaction }
    );

    await transaction.commit();

    logger.info('Order cancelled successfully', {
      orderId,
      userId,
      reason,
    });

    return order.toJSON();
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    if (error.statusCode) {
      throw error;
    }

    logger.error('Cancel order error', {
      orderId,
      userId,
      error: error.message,
    });

    throw errors.internalServer('Failed to cancel order');
  }
};

export default {
  createOrder,
  getOrders,
  getOrderById,
  getOrderHistory,
  updateOrderStatus,
  getOrderStats,
  cancelOrder,
};
