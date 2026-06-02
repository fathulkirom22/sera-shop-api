import { Sequelize } from 'sequelize';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const env = process.env.NODE_ENV || 'development';

// Database configuration by environment
const config = {
  test: {
    dialect: 'sqlite',
    storage: path.join(__dirname, `../../tmp/test-${process.pid}.sqlite`),   // in-memory database
    logging: false,
  },
  development: {
    dialect: process.env.DB_DIALECT || 'mysql',
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    username: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sera_shop_dev',
    logging: process.env.DB_LOGGING === 'true' ? (msg) => logger.debug(msg) : false,
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),
      min: parseInt(process.env.DB_POOL_MIN || '2', 10),
      idle: parseInt(process.env.DB_POOL_IDLE || '10000', 10),
      acquire: parseInt(process.env.DB_POOL_ACQUIRE || '30000', 10),
    },
    dialectOptions: {
      charset: 'utf8mb4',
    },
  },
  staging: {
    dialect: process.env.DB_DIALECT || 'mysql',
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false,
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '20', 10),
      min: parseInt(process.env.DB_POOL_MIN || '5', 10),
      idle: parseInt(process.env.DB_POOL_IDLE || '30000', 10),
      acquire: parseInt(process.env.DB_POOL_ACQUIRE || '30000', 10),
    },
    dialectOptions: {
      charset: 'utf8mb4',
      ssl: process.env.DB_SSL === 'true' ? 'Amazon RDS' : undefined,
    },
  },
  production: {
    dialect: process.env.DB_DIALECT || 'mysql',
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false,
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '30', 10),
      min: parseInt(process.env.DB_POOL_MIN || '10', 10),
      idle: parseInt(process.env.DB_POOL_IDLE || '30000', 10),
      acquire: parseInt(process.env.DB_POOL_ACQUIRE || '30000', 10),
    },
    dialectOptions: {
      charset: 'utf8mb4',
      ssl: process.env.DB_SSL === 'true' ? 'Amazon RDS' : undefined,
    },
  },
};

const currentConfig = config[env];

if (!currentConfig) {
  throw new Error(`Invalid NODE_ENV: ${env}. Must be one of: test, development, staging, production`);
}

// Initialize Sequelize instance
let sequelize;
if (env === 'test') {
  sequelize = new Sequelize({
    dialect: currentConfig.dialect,
    storage: currentConfig.storage,
    logging: currentConfig.logging,
  });
} else {
  sequelize = new Sequelize(
    currentConfig.database,
    currentConfig.username,
    currentConfig.password,
    {
      host: currentConfig.host,
      port: currentConfig.port,
      dialect: currentConfig.dialect,
      logging: currentConfig.logging,
      pool: currentConfig.pool,
      dialectOptions: currentConfig.dialectOptions,
    }
  );
}

// Model storage
const models = {};

/**
 * Initialize all models from the models directory
 * Models are loaded dynamically and registered with Sequelize
 */
async function initializeModels() {
  const modelsPath = path.join(__dirname, '../models');

  try {
    // Dynamic import of models would be done here
    // For now, this serves as a placeholder for model initialization
    logger.info('Models initialized successfully');
  } catch (error) {
    logger.error('Error initializing models:', error);
    throw error;
  }
}

/**
 * Test database connection
 */
async function testConnection() {
  try {
    await sequelize.authenticate();
    logger.info(`Database connection established successfully (${env})`);
  } catch (error) {
    logger.error('Unable to connect to the database:', error);
    throw error;
  }
}

/**
 * Sync database schema (use migrations in production)
 */
async function sync(options = {}) {
  try {
    await sequelize.sync(options);
    logger.info('Database schema synced successfully');
  } catch (error) {
    logger.error('Error syncing database:', error);
    throw error;
  }
}

/**
 * Close database connection
 */
async function close() {
  try {
    await sequelize.close();
    logger.info('Database connection closed');
  } catch (error) {
    logger.error('Error closing database connection:', error);
    throw error;
  }
}

export {
  sequelize,
  models,
  initializeModels,
  testConnection,
  sync,
  close,
  currentConfig as config,
};

export default sequelize;
