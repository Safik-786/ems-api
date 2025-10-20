// src/utils/response.js
/**
 * Standard API response formatter
 */
export const successResponse = (res, message, data = {}, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    errors: []
  });
};

export const errorResponse = (res, message, errors = [], statusCode = 400) => {
  return res.status(statusCode).json({
    success: false,
    message,
    data: {},
    errors: Array.isArray(errors) ? errors : [errors]
  });
};

// src/utils/asyncHandler.js
/**
 * Async error handler wrapper
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// src/utils/pagination.js
/**
 * Pagination helper
 */
export const getPagination = (page = 1, limit = 10) => {
  const parsedPage = parseInt(page);
  const parsedLimit = parseInt(limit);
  
  return {
    page: parsedPage > 0 ? parsedPage : 1,
    limit: parsedLimit > 0 && parsedLimit <= 100 ? parsedLimit : 10,
    skip: (parsedPage - 1) * parsedLimit
  };
};

export const getPaginationResponse = (page, limit, total) => {
  return {
    page: parseInt(page),
    limit: parseInt(limit),
    total,
    pages: Math.ceil(total / limit),
    hasNext: page * limit < total,
    hasPrev: page > 1
  };
};

// src/utils/validators.js
/**
 * Custom validation helpers
 */
export const isValidObjectId = (id) => {
  return /^[0-9a-fA-F]{24}$/.test(id);
};

export const isValidEmail = (email) => {
  return /^\S+@\S+\.\S+$/.test(email);
};

export const isValidSubdomain = (subdomain) => {
  return /^[a-z0-9-]+$/.test(subdomain);
};

export const isValidHexColor = (color) => {
  return /^#[0-9A-Fa-f]{6}$/.test(color);
};

// src/utils/slugify.js
/**
 * Convert string to URL-friendly slug
 */
export const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
};
