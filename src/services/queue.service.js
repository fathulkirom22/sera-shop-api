/**
 * Queue Service
 * Manages async job queuing for email, notifications, and activity logging
 */

import logger from '../config/logger.js';
import { addJob, getQueue, getQueueStats } from '../config/queue.js';
import { Order, User, ActivityLog } from '../models/index.js';
import { errors } from '../middleware/errorHandler.js';

/**
 * Queue email invoice job
 * Adds job to email queue for async processing
 *
 * @param {string} orderId - Order ID
 * @param {string} userEmail - User email address
 * @param {Object} options - Additional job options
 * @returns {Promise<Object>} Job instance with ID
 * @throws {Error} If queue operation fails
 */
export const sendInvoiceEmail = async (orderId, userEmail, options = {}) => {
  try {
    // Fetch order details for email template
    const order = await Order.findByPk(orderId, {
      include: [
        {
          association: 'items',
          include: [{ association: 'product', attributes: ['name', 'price'] }],
        },
        { association: 'user', attributes: ['name', 'email'] },
      ],
    });

    if (!order) {
      throw errors.notFound('Order not found for invoice generation');
    }

    const job = await addJob(
      'emailQueue',
      {
        type: 'invoice',
        orderId,
        userEmail,
        userName: order.user.name,
        orderData: {
          id: order.id,
          total_amount: order.total_amount,
          status: order.status,
          createdAt: order.createdAt,
          items: order.items.map((item) => ({
            productName: item.product.name,
            quantity: item.quantity,
            unitPrice: item.unit_price,
            subtotal: parseFloat(item.unit_price) * item.quantity,
          })),
        },
      },
      options
    );

    logger.info('Invoice email job queued', {
      jobId: job.id,
      orderId,
      userEmail,
    });

    return {
      jobId: job.id,
      status: 'queued',
      message: 'Invoice email job added to queue',
    };
  } catch (error) {
    logger.error('Failed to queue invoice email', {
      orderId,
      userEmail,
      error: error.message,
    });

    throw error;
  }
};

/**
 * Queue order confirmation email job
 *
 * @param {string} orderId - Order ID
 * @param {string} userEmail - User email address
 * @param {Object} options - Additional job options
 * @returns {Promise<Object>} Job instance with ID
 */
export const sendOrderConfirmationEmail = async (orderId, userEmail, options = {}) => {
  try {
    const order = await Order.findByPk(orderId, {
      include: [
        {
          association: 'items',
          include: [{ association: 'product', attributes: ['name', 'price'] }],
        },
        { association: 'user', attributes: ['name', 'email'] },
      ],
    });

    if (!order) {
      throw errors.notFound('Order not found');
    }

    const job = await addJob(
      'emailQueue',
      {
        type: 'order_confirmation',
        orderId,
        userEmail,
        userName: order.user.name,
        orderData: {
          id: order.id,
          total_amount: order.total_amount,
          items: order.items.length,
          shipping_address: order.shipping_address,
        },
      },
      options
    );

    logger.info('Order confirmation email job queued', {
      jobId: job.id,
      orderId,
      userEmail,
    });

    return {
      jobId: job.id,
      status: 'queued',
      message: 'Order confirmation email job added to queue',
    };
  } catch (error) {
    logger.error('Failed to queue order confirmation email', {
      orderId,
      userEmail,
      error: error.message,
    });

    throw error;
  }
};

/**
 * Queue notification job
 *
 * @param {string} userId - User ID
 * @param {string} message - Notification message
 * @param {Object} metadata - Additional notification metadata
 * @param {Object} options - Additional job options
 * @returns {Promise<Object>} Job instance with ID
 */
export const sendNotification = async (userId, message, metadata = {}, options = {}) => {
  try {
    const user = await User.findByPk(userId, {
      attributes: ['id', 'email', 'name'],
    });

    if (!user) {
      throw errors.notFound('User not found');
    }

    const job = await addJob(
      'notificationQueue',
      {
        userId,
        message,
        userEmail: user.email,
        userName: user.name,
        type: metadata.type || 'general',
        ...metadata,
      },
      options
    );

    logger.info('Notification job queued', {
      jobId: job.id,
      userId,
      type: metadata.type || 'general',
    });

    return {
      jobId: job.id,
      status: 'queued',
      message: 'Notification job added to queue',
    };
  } catch (error) {
    logger.error('Failed to queue notification', {
      userId,
      error: error.message,
    });

    throw error;
  }
};

/**
 * Queue activity log job
 * Records user/order actions for audit trail
 *
 * @param {string} userId - User ID
 * @param {string} orderId - Order ID (optional)
 * @param {string} action - Action type (create, update, delete, etc.)
 * @param {string} entity_type - Entity type (Order, Product, User, etc.)
 * @param {string} entity_id - Entity ID
 * @param {Object} changes - Changes made to entity
 * @param {Object} options - Additional job options
 * @returns {Promise<Object>} Job instance with ID
 */
export const logActivity = async (
  userId,
  orderId,
  action,
  entity_type,
  entity_id,
  changes = {},
  options = {}
) => {
  try {
    const job = await addJob(
      'activityLogQueue',
      {
        userId,
        orderId,
        action,
        entity_type,
        entity_id,
        changes,
        timestamp: new Date().toISOString(),
      },
      options
    );

    logger.info('Activity log job queued', {
      jobId: job.id,
      userId,
      action,
      entity_type,
    });

    return {
      jobId: job.id,
      status: 'queued',
      message: 'Activity log job added to queue',
    };
  } catch (error) {
    logger.error('Failed to queue activity log', {
      userId,
      action,
      error: error.message,
    });

    throw error;
  }
};

/**
 * Retry failed jobs from dead letter queue
 * Retries jobs that previously failed
 *
 * @param {string} queueName - Name of queue to retry (optional, retries all if not specified)
 * @returns {Promise<Object>} Retry statistics
 */
export const retryFailedJobs = async (queueName = null) => {
  try {
    const queueNames = queueName ? [queueName] : ['emailQueue', 'notificationQueue', 'activityLogQueue', 'orderQueue'];

    const results = {};

    for (const name of queueNames) {
      try {
        const queue = getQueue(name);
        const failedJobs = await queue.getFailed();

        let retriedCount = 0;

        for (const job of failedJobs) {
          try {
            await job.retry();
            retriedCount++;
          } catch (jobError) {
            logger.warn(`Failed to retry job ${job.id} in ${name}`, {
              jobId: job.id,
              error: jobError.message,
            });
          }
        }

        results[name] = {
          failed: failedJobs.length,
          retried: retriedCount,
        };

        logger.info(`Retried failed jobs in ${name}`, {
          total: failedJobs.length,
          retried: retriedCount,
        });
      } catch (queueError) {
        logger.error(`Error retrying jobs in ${name}`, {
          error: queueError.message,
        });
        results[name] = {
          error: queueError.message,
        };
      }
    }

    return results;
  } catch (error) {
    logger.error('Failed to retry failed jobs', {
      error: error.message,
    });

    throw error;
  }
};

/**
 * Get queue statistics
 * Returns job counts for all queues
 *
 * @param {string} queueName - Queue name (optional, gets all if not specified)
 * @returns {Promise<Object>} Queue statistics
 */
export const getQueueStatistics = async (queueName = null) => {
  try {
    const queueNames = queueName ? [queueName] : ['emailQueue', 'notificationQueue', 'activityLogQueue', 'orderQueue'];

    const stats = {};

    for (const name of queueNames) {
      try {
        const queueStats = await getQueueStats(name);
        stats[name] = queueStats;
      } catch (error) {
        logger.warn(`Failed to get stats for ${name}`, {
          error: error.message,
        });
        stats[name] = { error: error.message };
      }
    }

    logger.info('Queue statistics retrieved', {
      queues: Object.keys(stats),
    });

    return stats;
  } catch (error) {
    logger.error('Failed to get queue statistics', {
      error: error.message,
    });

    throw error;
  }
};

/**
 * Clear all jobs from a queue
 * Use with caution - cannot be undone
 *
 * @param {string} queueName - Queue name
 * @param {string} status - Job status to clear (completed, failed, delayed, active, waiting)
 * @returns {Promise<Object>} Clear operation results
 */
export const clearQueueJobs = async (queueName, status = 'failed') => {
  try {
    const queue = getQueue(queueName);
    const allowedStatuses = ['completed', 'failed', 'delayed', 'active', 'waiting'];

    if (!allowedStatuses.includes(status)) {
      throw errors.badRequest(`Invalid status. Allowed: ${allowedStatuses.join(', ')}`);
    }

    let count = 0;

    if (status === 'failed') {
      const failedJobs = await queue.getFailed();
      for (const job of failedJobs) {
        await job.remove();
        count++;
      }
    } else if (status === 'completed') {
      const completedJobs = await queue.getCompleted();
      for (const job of completedJobs) {
        await job.remove();
        count++;
      }
    } else if (status === 'delayed') {
      const delayedJobs = await queue.getDelayed();
      for (const job of delayedJobs) {
        await job.remove();
        count++;
      }
    } else if (status === 'active') {
      const activeJobs = await queue.getActive();
      for (const job of activeJobs) {
        await job.remove();
        count++;
      }
    } else if (status === 'waiting') {
      const waitingJobs = await queue.getWaiting();
      for (const job of waitingJobs) {
        await job.remove();
        count++;
      }
    }

    logger.warn(`Cleared ${count} ${status} jobs from ${queueName}`, {
      queueName,
      status,
      count,
    });

    return {
      queueName,
      status,
      clearedCount: count,
    };
  } catch (error) {
    logger.error('Failed to clear queue jobs', {
      queueName,
      status,
      error: error.message,
    });

    throw error;
  }
};

export default {
  sendInvoiceEmail,
  sendOrderConfirmationEmail,
  sendNotification,
  logActivity,
  retryFailedJobs,
  getQueueStatistics,
  clearQueueJobs,
};
