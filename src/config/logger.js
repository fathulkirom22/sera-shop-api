import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const env = process.env.NODE_ENV || 'development';
const logLevel = process.env.LOG_LEVEL || (env === 'production' ? 'info' : 'debug');
const logsDir = path.join(__dirname, '../../logs');

// Custom formatting
const customFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;

    // Include stack trace for errors
    if (stack) {
      log += `\n${stack}`;
    }

    // Include additional metadata
    if (Object.keys(meta).length > 0) {
      log += `\n${JSON.stringify(meta, null, 2)}`;
    }

    return log;
  })
);

// JSON format for file logging (more parseable for log aggregation)
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Console format - simplified for readability
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `${timestamp} ${level}: ${message}`;

    if (stack) {
      log += `\n${stack}`;
    }

    return log;
  })
);

// Transports
const transports = [
  // Console transport - always enabled
  new winston.transports.Console({
    format: consoleFormat,
    level: logLevel,
  }),

  // File transports - only in non-test environments
  ...(process.env.NODE_ENV !== 'test'
    ? [
        // Combined logs - all levels
        new winston.transports.File({
          filename: path.join(logsDir, 'combined.log'),
          format: fileFormat,
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),

        // Error logs - errors only
        new winston.transports.File({
          filename: path.join(logsDir, 'error.log'),
          level: 'error',
          format: fileFormat,
          maxsize: 5242880,
          maxFiles: 5,
        }),

        // Debug logs - for development/staging
        ...(env !== 'production'
          ? [
              new winston.transports.File({
                filename: path.join(logsDir, 'debug.log'),
                level: 'debug',
                format: fileFormat,
                maxsize: 5242880,
                maxFiles: 3,
              }),
            ]
          : []),
      ]
    : []),
];

// Create logger instance
const logger = winston.createLogger({
  level: logLevel,
  format: customFormat,
  defaultMeta: { service: 'sera-shop-api', environment: env },
  transports,
  exceptionHandlers: [
    new winston.transports.File({
      filename: path.join(logsDir, 'exceptions.log'),
      format: fileFormat,
    }),
  ],
  rejectionHandlers: [
    new winston.transports.File({
      filename: path.join(logsDir, 'rejections.log'),
      format: fileFormat,
    }),
  ],
});

// Handle uncaught exceptions globally
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  // Exit after logging to prevent undefined behavior
  process.exit(1);
});

// Handle unhandled promise rejections globally
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit for unhandled rejections - try to continue
});

export default logger;
