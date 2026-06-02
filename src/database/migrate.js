import 'dotenv/config';
import sequelize from '../config/database.js';
import logger from '../config/logger.js';

async function migrate() {
  try {
    logger.info('Starting database migration...');

    // Test connection first
    await sequelize.authenticate();
    logger.info('✓ Database connection successful');

    // Sync database - creates tables if they don't exist
    await sequelize.sync({ alter: false });

    logger.info('✓ Database migration completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Database migration error:', error);
    logger.error('✗ Database migration failed:', error.message);
    process.exit(1);
  }
}

migrate();
