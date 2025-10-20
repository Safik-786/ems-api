export const USER_ROLES = {
  SUPER_ADMIN:'super_admin',
  ADMIN: 'admin',
  TENANT_ADMIN: 'tenant_admin',
  TENANT_MEMBER: 'tenant_member',
  MODERATOR: 'moderator',
  USER: 'user'
};

export const ACCOUNT_STATUS = {
  ACTIVE: 'active',
  PENDING: 'pending',
  SUSPENDED: 'suspended',
  DEACTIVATED: 'deactivated'
};

export const TOKEN_TYPES = {
  ACCESS: 'access',
  REFRESH: 'refresh',
  EMAIL_VERIFICATION: 'email_verification',
  PASSWORD_RESET: 'password_reset'
};

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
};

export const CACHE_KEYS = {
  LOGIN_ATTEMPTS: (email) => `login_attempts:${email}`,
  EMAIL_VERIFICATION: (token) => `email_verification:${token}`,
  PASSWORD_RESET: (token) => `password_reset:${token}`,
  TWO_FACTOR_TEMP: (userId) => `2fa_temp:${userId}`,
  BLOCKED_TOKENS: (tokenId) => `blocked_token:${tokenId}`,
  USER_SESSIONS: (userId) => `user_sessions:${userId}`,
  RATE_LIMIT: (ip, endpoint) => `rate_limit:${ip}:${endpoint}`
};

export const EMAIL_TEMPLATES = {
  WELCOME: 'welcome',
  EMAIL_VERIFICATION: 'email_verification',
  PASSWORD_RESET: 'password_reset',
  PASSWORD_CHANGED: 'password_changed',
  ACCOUNT_LOCKED: 'account_locked',
  TWO_FACTOR_ENABLED: 'two_factor_enabled',
  SUSPICIOUS_LOGIN: 'suspicious_login',
  ACCOUNT_DEACTIVATED: 'account_deactivated'
};

export const VALIDATION_RULES = {
  PASSWORD: {
    MIN_LENGTH: 8,
    MAX_LENGTH: 128,
    REQUIRE_UPPERCASE: true,
    REQUIRE_LOWERCASE: true,
    REQUIRE_NUMBERS: true,
    REQUIRE_SPECIAL_CHARS: true
  },
  NAME: {
    MIN_LENGTH: 2,
    MAX_LENGTH: 50
  },
  TOKEN: {
    EMAIL_VERIFICATION_EXPIRE: 24 * 60 * 60 * 1000, // 24 hours
    PASSWORD_RESET_EXPIRE: 60 * 60 * 1000, // 1 hour
    TWO_FACTOR_WINDOW: 30 // 30 seconds
  }
};

export const RATE_LIMITS = {
  LOGIN: { windowMs: 5 * 60 * 1000, max: 20 }, // 5 attempts per 15 minutes
  REGISTER: { windowMs: 60 * 60 * 1000, max: 10 }, // 3 registrations per hour
  PASSWORD_RESET: { windowMs: 60 * 60 * 1000, max: 3 }, // 3 reset requests per hour
  EMAIL_VERIFICATION: { windowMs: 60 * 60 * 1000, max: 5 }, // 5 verification emails per hour
  TWO_FACTOR: { windowMs: 5 * 60 * 1000, max: 10 } // 10 2FA attempts per 5 minutes
};

export const SECURITY_CONFIG = {
  JWT_ALGORITHM: 'HS256',
  BCRYPT_ROUNDS: 12,
  TOKEN_LENGTH: 32,
  SESSION_COOKIE_NAME: 'session_id',
  CSRF_COOKIE_NAME: 'csrf_token'
};

export const EVENTS = {
  USER_REGISTERED: 'user:registered',
  USER_LOGIN: 'user:login',
  USER_LOGOUT: 'user:logout',
  PASSWORD_CHANGED: 'user:password_changed',
  EMAIL_VERIFIED: 'user:email_verified',
  TWO_FACTOR_ENABLED: 'user:2fa_enabled',
  TWO_FACTOR_DISABLED: 'user:2fa_disabled',
  ACCOUNT_LOCKED: 'user:account_locked',
  ACCOUNT_UNLOCKED: 'user:account_unlocked',
  SUSPICIOUS_ACTIVITY: 'security:suspicious_activity'
};

export const ERROR_MESSAGES = {
  VALIDATION_ERROR: 'Validation failed',
  UNAUTHORIZED: 'Access denied. Please login.',
  FORBIDDEN: 'You do not have permission to perform this action',
  USER_NOT_FOUND: 'User not found',
  INVALID_CREDENTIALS: 'Invalid email or password',
  EMAIL_NOT_VERIFIED: 'Please verify your email address',
  ACCOUNT_LOCKED: 'Account temporarily locked due to multiple failed login attempts',
  ACCOUNT_SUSPENDED: 'Your account has been suspended',
  TOKEN_EXPIRED: 'Token has expired',
  INVALID_TOKEN: 'Invalid or malformed token',
  TWO_FACTOR_REQUIRED: 'Two-factor authentication required',
  INVALID_TWO_FACTOR: 'Invalid two-factor authentication code',
  EMAIL_ALREADY_EXISTS: 'Email address is already registered',
  WEAK_PASSWORD: 'Password does not meet security requirements',
  SAME_PASSWORD: 'New password must be different from current password',
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please try again later.',
  SERVER_ERROR: 'Internal server error',
  SERVICE_UNAVAILABLE: 'Service temporarily unavailable'
};