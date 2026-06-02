import Queue from 'bull';
import redis from 'redis';
import logger from './logger.js';

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = process.env.REDIS_PORT || 6379;
const redisPassword = process.env.REDIS_PASSWORD;
const redisDb = process.env.REDIS_DB || 0;

// Redis connection options
const redisOptions = {
  host: redisHost,
  port: parseInt(redisPort, 10),
  db: parseInt(redisDb, 10),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  enableOfflineQueue: false,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
};

// Add password if provided
if (redisPassword) {
  redisOptions.password = redisPassword;
}

// Create queue instances for different job types
const queues = {};

/**
 * Email Queue - for sending emails asynchronously
 */
queues.emailQueue = new Queue('email', {redis: redisOptions});

/**
 * Notification Queue - for sending notifications
 */
queues.notificationQueue = new Queue('notification', {redis: redisOptions});

/**
 * Activity Log Queue - for recording activity logs
 */
queues.activityLogQueue = new Queue('activityLog', {redis: redisOptions});

/**
 * Order Processing Queue - for async order operations
 */
queues.orderQueue = new Queue('order', {redis: redisOptions});

// Setup event listeners for all queues
Object.entries(queues).forEach(([queueName, queue]) => {
  /**
   * Job completed successfully
   */
  queue.on('completed', (job, result) => {
    logger.info(`[${queueName}] Job ${job.id} completed`, {
      jobName: job.name,
      data: job.data,
      result,
    });
  });

  /**
   * Job failed
   */
  queue.on('failed', (job, error) => {
    logger.error(`[${queueName}] Job ${job.id} failed`, {
      jobName: job.name,
      data: job.data,
      attempt: job.attemptsMade,
      maxAttempts: job.opts.attempts,
      error: error.message,
      stack: error.stack,
    });
  });

  /**
   * Job delayed (retry scheduled)
   */
  queue.on('delayed', (job, delayMs) => {
    logger.warn(`[${queueName}] Job ${job.id} delayed`, {
      jobName: job.name,
      delayMs,
      nextRetry: new Date(Date.now() + delayMs).toISOString(),
    });
  });

  /**
   * Job attempt failed but will be retried
   */
  queue.on('active', (job) => {
    logger.debug(`[${queueName}] Job ${job.id} is being processed`, {
      jobName: job.name,
      attempt: job.attemptsMade + 1,
    });
  });

  /**
   * Job stalled (worker died)
   */
  queue.on('stalled', (job) => {
    logger.warn(`[${queueName}] Job ${job.id} stalled`, {
      jobName: job.name,
    });
  });

  /**
   * Job removed
   */
  queue.on('removed', (job) => {
    logger.debug(`[${queueName}] Job ${job.id} removed`, {
      jobName: job.name,
    });
  });

  /**
   * Queue drained (all jobs processed)
   */
  queue.on('drained', () => {
    logger.debug(`[${queueName}] Queue drained - all jobs processed`);
  });

  /**
   * Queue error
   */
  queue.on('error', (error) => {
    logger.error(`[${queueName}] Queue error`, {
      error: error.message,
      stack: error.stack,
    });
  });
});

/**
 * Add a job to the specified queue
 * @param {string} queueName - Name of the queue (emailQueue, notificationQueue, etc.)
 * @param {object} jobData - Job data
 * @param {object} options - Job options (attempts, delay, etc.)
 * @returns {Promise<object>} - Job instance
 */
async function addJob(queueName, jobData, options = {}) {
  const queue = queues[queueName];

  if (!queue) {
    throw new Error(`Queue "${queueName}" not found. Available queues: ${Object.keys(queues).join(', ')}`);
  }

  const defaultOptions = {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  };

  try {
    const job = await queue.add(jobData, { ...defaultOptions, ...options });

    logger.info(`Job added to ${queueName}`, {
      jobId: job.id,
      jobName: job.name,
      data: jobData,
    });

    return job;
  } catch (error) {
    logger.error(`Failed to add job to ${queueName}`, {
      error: error.message,
      jobData,
    });
    throw error;
  }
}

/**
 * Get queue by name
 * @param {string} queueName - Name of the queue
 * @returns {object} - Queue instance
 */
function getQueue(queueName) {
  const queue = queues[queueName];

  if (!queue) {
    throw new Error(`Queue "${queueName}" not found. Available queues: ${Object.keys(queues).join(', ')}`);
  }

  return queue;
}

/**
 * Close all queues and disconnect from Redis
 */
async function closeAllQueues() {
  try {
    await Promise.all(Object.values(queues).map((queue) => queue.close()));
    logger.info('All queues closed successfully');
  } catch (error) {
    logger.error('Error closing queues:', error);
    throw error;
  }
}

/**
 * Test Redis connection
 */
async function testConnection() {
  try {
    const client = redis.createClient(redisOptions);

    await client.connect();
    await client.ping();
    await client.disconnect();

    logger.info('Redis connection successful');
    return true;
  } catch (error) {
    logger.error('Redis connection failed:', error);
    throw error;
  }
}

/**
 * Get queue statistics
 * @param {string} queueName - Name of the queue
 * @returns {Promise<object>} - Queue statistics
 */
async function getQueueStats(queueName) {
  const queue = getQueue(queueName);

  try {
    const counts = await queue.getJobCounts();
    const failedCount = await queue.getFailedCount();

    return {
      active: counts.active,
      completed: counts.completed,
      failed: failedCount,
      delayed: counts.delayed,
      waiting: counts.waiting,
      paused: counts.paused,
    };
  } catch (error) {
    logger.error(`Error getting stats for ${queueName}:`, error);
    throw error;
  }
}

export {
  queues,
  addJob,
  getQueue,
  closeAllQueues,
  testConnection,
  getQueueStats,
  redisOptions,
};

export default queues;
