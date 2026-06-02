/**
 * CORS and security middleware setup
 * Configures CORS, Helmet security headers, rate limiting, and secure headers
 */

import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import logger from '../config/logger.js';

const isDevelopment = process.env.NODE_ENV !== 'production';

/**
 * Configure and return CORS middleware
 * Uses CORS_ORIGIN environment variable for allowed origins
 * Defaults to localhost for development, restrictive for production
 *
 * @returns {Function} Express CORS middleware
 */
export const setupCors = () => {
  const corsOrigin = process.env.CORS_ORIGIN || (isDevelopment ? 'http://localhost:3000' : '');

  // Parse multiple origins (comma-separated)
  const allowedOrigins = corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  const corsOptions = {
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        logger.warn('CORS rejected request', { origin });
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
    maxAge: 86400, // 24 hours
  };

  logger.info('CORS configured', {
    allowedOrigins,
    development: isDevelopment,
  });

  return cors(corsOptions);
};

/**
 * Configure and return Helmet security middleware
 * Sets various HTTP headers for security
 * Includes CSP, HSTS, X-Frame-Options, etc.
 *
 * @returns {Function} Express Helmet middleware
 */
export const setupSecurity = () => {
  const helmetOptions = {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31536000, // 1 year in seconds
      includeSubDomains: true,
      preload: true,
    },
    noSniff: true,
    xssFilter: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    frameguard: { action: 'deny' },
    // In development, allow more permissive CSP for better DX
    ...(isDevelopment && {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    }),
  };

  logger.info('Security headers configured with Helmet');

  return helmet(helmetOptions);
};

/**
 * Configure and return rate limiting middleware
 * Prevents abuse by limiting requests per IP address
 * Defaults to 15 requests per 15 minutes
 *
 * @param {Object} options - Rate limit options
 * @param {number} options.windowMs - Time window in milliseconds (default: 900000 = 15 min)
 * @param {number} options.max - Max requests per window (default: 15)
 * @param {string} options.message - Error message (default: 'Too many requests')
 * @returns {Function} Express rate limit middleware
 */
export const setupRateLimit = (options = {}) => {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    max = 15, // limit each IP to 15 requests per windowMs
    message = 'Too many requests from this IP, please try again later.',
    standardHeaders = true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders = false, // Disable the `X-RateLimit-*` headers
  } = options;

  const limiter = rateLimit({
    windowMs,
    max,
    message,
    standardHeaders,
    legacyHeaders,
    // Store in memory (consider Redis in production for distributed systems)
    // skip: (req) => req.user?.role === 'admin', // Optionally skip for admins
  });

  logger.info('Rate limiting configured', {
    windowMs: `${windowMs / 1000}s`,
    maxRequests: max,
  });

  return limiter;
};

/**
 * Configure and return strict rate limiting middleware for auth endpoints
 * More restrictive than general rate limiting
 * Defaults to 5 requests per 15 minutes
 *
 * @returns {Function} Express rate limit middleware
 */
export const setupAuthRateLimit = () => {
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 requests per 15 minutes for auth endpoints
    message: 'Too many authentication attempts, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // Don't count successful requests
  });

  logger.info('Auth rate limiting configured (5 per 15 minutes)');

  return authLimiter;
};

/**
 * Set additional secure headers middleware
 * Sets custom headers for API security and standards
 *
 * @returns {Function} Express middleware
 */
export const secureHeaders = () => {
  return (req, res, next) => {
    // Prevent browsers from MIME-sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Enable XSS protection
    res.setHeader('X-XSS-Protection', '1; mode=block');

    // Prevent clickjacking
    res.setHeader('X-Frame-Options', 'DENY');

    // Disable client-side caching of sensitive data
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    // API versioning header
    res.setHeader('API-Version', '1.0.0');

    // Timestamp header (useful for debugging and monitoring)
    res.setHeader('X-Request-Date', new Date().toISOString());

    next();
  };
};
