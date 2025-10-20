import winston from 'winston';
import { maskSensitiveData } from './helpers.js';

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4
};

// Define colors for each level
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'blue'
};

winston.addColors(colors);

// Create custom format
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}`
  )
);

// Create production format (without colors)
const productionFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Define which transports to use based on environment
const transports = [];

// Always log to console in development
if (process.env.NODE_ENV !== 'production') {
  transports.push(
    new winston.transports.Console({
      format: format,
      level: 'debug'
    })
  );
}

// In production, log to files
if (process.env.NODE_ENV === 'production') {
  transports.push(
    // Error logs
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      format: productionFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    
    // Combined logs
    new winston.transports.File({
      filename: 'logs/combined.log',
      format: productionFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    
    // Console for production (minimal)
    new winston.transports.Console({
      format: winston.format.simple(),
      level: 'info'
    })
  );
}

// Create the logger
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  levels,
  format: productionFormat,
  defaultMeta: { 
    service: 'auth-api',
    environment: process.env.NODE_ENV || 'development'
  },
  transports,
  exitOnError: false
});

// Create specialized loggers for different purposes
export const authLogger = logger.child({ module: 'auth' });
export const dbLogger = logger.child({ module: 'database' });
export const securityLogger = logger.child({ module: 'security' });

// Security logging functions
export const logSecurityEvent = (event, details = {}) => {
  securityLogger.warn('Security Event', {
    event,
    ...maskSensitiveData(details),
    timestamp: new Date().toISOString()
  });
};

export const logAuthAttempt = (email, success, ip, userAgent, details = {}) => {
  authLogger.info('Authentication Attempt', {
    email,
    success,
    ip,
    userAgent: userAgent?.substring(0, 100), // Truncate long user agents
    ...maskSensitiveData(details),
    timestamp: new Date().toISOString()
  });
};

export const logUserAction = (userId, action, details = {}) => {
  logger.info('User Action', {
    userId,
    action,
    ...maskSensitiveData(details),
    timestamp: new Date().toISOString()
  });
};

export const logError = (error, context = {}) => {
  logger.error('Application Error', {
    message: error.message,
    stack: error.stack,
    ...maskSensitiveData(context),
    timestamp: new Date().toISOString()
  });
};

export const logDatabaseOperation = (operation, collection, details = {}) => {
  dbLogger.debug('Database Operation', {
    operation,
    collection,
    ...maskSensitiveData(details),
    timestamp: new Date().toISOString()
  });
};

// Performance logging
export const logPerformance = (operation, duration, details = {}) => {
  logger.info('Performance Metric', {
    operation,
    duration: `${duration}ms`,
    ...details,
    timestamp: new Date().toISOString()
  });
};

// Request logging middleware
export const requestLogger = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    
    logger.http('HTTP Request', {
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent')?.substring(0, 100),
      timestamp: new Date().toISOString()
    });
  });
  
  next();
};

export default logger;








