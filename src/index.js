import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import { setupCors, setupSecurity, setupRateLimit, setupAuthRateLimit } from './middleware/corsAndSecurity.js';
import { errorHandler } from './middleware/errorHandler.js';
import logger from './config/logger.js';
import sequelize from './config/database.js';
import { setupAssociations } from './models/index.js';
import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/product.routes.js';
import orderRoutes from './routes/order.routes.js';

const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

const swaggerDocument = YAML.load('./docs/openapi.yml');

// Trust proxy
app.set('trust proxy', 1);

// Setup security middleware
app.use(helmet());
app.use(setupCors());

// Body parser middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Setup rate limiting
app.use('/api/v1/auth/login', setupAuthRateLimit());
app.use('/api/v1/auth/register', setupAuthRateLimit());
app.use('/api/v1/', setupRateLimit());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    environment: NODE_ENV,
  });
});

// API documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/orders', orderRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: `${req.method} ${req.path} not found`,
    statusCode: 404,
  });
});

// Global error handler (must be last)
app.use(errorHandler);

// Database initialization and server startup
const startServer = async () => {
  try {
    // Test database connection
    await sequelize.authenticate();
    logger.info('Database connection established successfully');

    // Setup model associations
    setupAssociations();

    // Sync database (optional - only in development)
    if (NODE_ENV === 'development') {
      await sequelize.sync({ alter: true });
      logger.info('Database schema synchronized');
    }

    // Start server
    app.listen(PORT, () => {
      logger.info(`✅ Server is running on http://localhost:${PORT} in ${NODE_ENV} mode`);
      logger.info(`📚 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  await sequelize.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT signal received: closing HTTP server');
  await sequelize.close();
  process.exit(0);
});

// Start the server
startServer();

export default app;
