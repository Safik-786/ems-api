import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import UAParser from 'ua-parser-js';
import { TOKEN_TYPES, SECURITY_CONFIG } from './constants.js';

// Generate secure random token
export const generateSecureToken = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

// Generate JWT token
export const generateJWT = (payload, secret, expiresIn) => {
  return jwt.sign(payload, secret, {
    expiresIn,
    algorithm: SECURITY_CONFIG.JWT_ALGORITHM,
    issuer: process.env.JWT_ISSUER || 'auth-api',
    audience: process.env.JWT_AUDIENCE || 'auth-api-users'
  });
};

// Verify JWT token
export const verifyJWT = (token, secret) => {
  try {
    return jwt.verify(token, secret, {
      algorithms: [SECURITY_CONFIG.JWT_ALGORITHM],
      issuer: process.env.JWT_ISSUER || 'auth-api',
      audience: process.env.JWT_AUDIENCE || 'auth-api-users'
    });
  } catch (error) {
    throw new Error('Invalid token');
  }
};

// Generate token pair (access + refresh)
export const generateTokenPair = (userId, email) => {
  const accessToken = generateJWT(
    { userId, email, type: TOKEN_TYPES.ACCESS },
    process.env.JWT_ACCESS_SECRET,
    process.env.JWT_ACCESS_EXPIRE || '15m'
  );

  const refreshToken = generateJWT(
    { userId, email, type: TOKEN_TYPES.REFRESH },
    process.env.JWT_REFRESH_SECRET,
    process.env.JWT_REFRESH_EXPIRE || '7d'
  );

  return { accessToken, refreshToken };
};

// Hash sensitive data
export const hashData = (data) => {
  return crypto.createHash('sha256').update(data).digest('hex');
};

// Create HMAC signature
export const createSignature = (data, secret) => {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
};

// Verify HMAC signature
export const verifySignature = (data, signature, secret) => {
  const expectedSignature = createSignature(data, secret);
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
};

// Parse user agent
export const parseUserAgent = (userAgentString) => {
  const parser = new UAParser(userAgentString);
  const result = parser.getResult();
  
  return {
    browser: `${result.browser.name} ${result.browser.version}`,
    os: `${result.os.name} ${result.os.version}`,
    device: result.device.type || 'desktop',
    raw: userAgentString
  };
};

// Get client IP address
export const getClientIP = (req) => {
  return req.ip ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
    req.headers['x-forwarded-for']?.split(',')[0] ||
    req.headers['x-real-ip'] ||
    '127.0.0.1';
};

// Generate device fingerprint
export const generateDeviceFingerprint = (req) => {
  const userAgent = req.headers['user-agent'] || '';
  const acceptLanguage = req.headers['accept-language'] || '';
  const acceptEncoding = req.headers['accept-encoding'] || '';
  const ip = getClientIP(req);
  
  const fingerprint = `${userAgent}|${acceptLanguage}|${acceptEncoding}|${ip}`;
  return hashData(fingerprint);
};

// Validate password strength
export const validatePasswordStrength = (password) => {
  const errors = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (password.length > 128) {
    errors.push('Password cannot exceed 128 characters');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  // Check for common patterns
  if (/(.)\1{2,}/.test(password)) {
    errors.push('Password cannot contain repeated characters');
  }
  
  if (/123456|password|qwerty|abc123/i.test(password)) {
    errors.push('Password cannot contain common patterns');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    score: calculatePasswordScore(password)
  };
};

// Calculate password strength score (0-100)
const calculatePasswordScore = (password) => {
  let score = 0;
  
  // Length bonus
  score += Math.min(password.length * 2, 25);
  
  // Character diversity bonus
  if (/[a-z]/.test(password)) score += 5;
  if (/[A-Z]/.test(password)) score += 5;
  if (/\d/.test(password)) score += 5;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score += 10;
  
  // Complexity bonus
  const uniqueChars = new Set(password).size;
  score += Math.min(uniqueChars * 2, 20);
  
  // Pattern penalties
  if (/(.)\1{2,}/.test(password)) score -= 10;
  if (/123456|password|qwerty|abc123/i.test(password)) score -= 25;
  
  return Math.max(0, Math.min(100, score));
};

// Sanitize user input
export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential XSS characters
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, ''); // Remove event handlers
};

// Generate secure OTP
export const generateOTP = (length = 6) => {
  const digits = '0123456789';
  let otp = '';
  
  for (let i = 0; i < length; i++) {
    otp += digits[crypto.randomInt(0, digits.length)];
  }
  
  return otp;
};

// Time-safe string comparison
export const timingSafeEqual = (a, b) => {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
};

// Format date for different timezones
export const formatDate = (date, timezone = 'UTC') => {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date(date));
};

// Calculate token expiry
export const calculateExpiry = (duration) => {
  const now = new Date();
  
  if (typeof duration === 'string') {
    const match = duration.match(/^(\d+)([smhd])$/);
    if (!match) throw new Error('Invalid duration format');
    
    const value = parseInt(match[1]);
    const unit = match[2];
    
    switch (unit) {
      case 's': return new Date(now.getTime() + value * 1000);
      case 'm': return new Date(now.getTime() + value * 60 * 1000);
      case 'h': return new Date(now.getTime() + value * 60 * 60 * 1000);
      case 'd': return new Date(now.getTime() + value * 24 * 60 * 60 * 1000);
      default: throw new Error('Invalid duration unit');
    }
  }
  
  return new Date(now.getTime() + duration);
};

// Mask sensitive data for logging
export const maskSensitiveData = (data, fields = ['password', 'token', 'secret']) => {
  if (!data || typeof data !== 'object') return data;
  
  const masked = { ...data };
  
  fields.forEach(field => {
    if (masked[field]) {
      masked[field] = '***MASKED***';
    }
  });
  
  return masked;
};

// Sleep utility for rate limiting
export const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Retry utility with exponential backoff
export const retryWithBackoff = async (fn, maxRetries = 3, baseDelay = 1000) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      const delay = baseDelay * Math.pow(2, attempt - 1);
      await sleep(delay);
    }
  }
  
  throw lastError;
};
