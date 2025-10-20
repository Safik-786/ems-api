
import { validationResult } from 'express-validator';
import { HTTP_STATUS } from '../utils/constants.js';
import { logger } from '../utils/logger.js';

// Handle validation errors
export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(error => ({
      field: error.path || error.param,
      message: error.msg,
      value: error.value
    }));

    logger.warn('Validation failed', {
      endpoint: req.path,
      method: req.method,
      errors: formattedErrors,
      ip: req.ip
    });

    return res.status(HTTP_STATUS.UNPROCESSABLE_ENTITY).json({
      success: false,
      message: 'Validation failed',
      errors: formattedErrors
    });
  }

  next();
};

// Sanitize request body
export const sanitizeBody = (allowedFields) => {
  return (req, res, next) => {
    if (allowedFields && Array.isArray(allowedFields)) {
      const sanitizedBody = {};
      
      allowedFields.forEach(field => {
        if (req.body.hasOwnProperty(field)) {
          sanitizedBody[field] = req.body[field];
        }
      });
      
      req.body = sanitizedBody;
    }
    
    next();
  };
};

// Validate content type
export const validateContentType = (expectedType = 'application/json') => {
  return (req, res, next) => {
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      const contentType = req.get('Content-Type');
      
      if (!contentType || !contentType.includes(expectedType)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({
          success: false,
          message: `Content-Type must be ${expectedType}`
        });
      }
    }
    
    next();
  };
};

// Validate request size
export const validateRequestSize = (maxSize = '10mb') => {
  return (req, res, next) => {
    const contentLength = req.get('Content-Length');
    const maxSizeBytes = parseSize(maxSize);
    
    if (contentLength && parseInt(contentLength) > maxSizeBytes) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: `Request size too large. Maximum allowed: ${maxSize}`
      });
    }
    
    next();
  };
};

// Helper function to parse size string
function parseSize(size) {
  const units = { b: 1, kb: 1024, mb: 1024 * 1024, gb: 1024 * 1024 * 1024 };
  const match = size.toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/);
  
  if (!match) return 0;
  
  const value = parseFloat(match[1]);
  const unit = match[2] || 'b';
  
  return Math.floor(value * units[unit]);
}
