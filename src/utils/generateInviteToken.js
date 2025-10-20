
// src/utils/generateInviteToken.js
import crypto from 'crypto';

/**
 * Generate secure invite token for tenant users
 */
export const generateInviteToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

export const hashInviteToken = (token) => {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
};