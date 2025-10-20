import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import User from '../models/User.js';
import { logger, logUserAction } from '../utils/logger.js';
import { emailService } from './email.service.js';

class TwoFactorService {
  // Generate 2FA setup
  async generateSetup(user) {
    try {
      const secret = speakeasy.generateSecret({
        name: `${process.env.APP_NAME || 'AuthApp'} (${user.email})`,
        issuer: process.env.APP_NAME || 'AuthApp',
        length: 32
      });

      // Generate QR code
      const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

      return {
        secret: secret.base32,
        qrCode: qrCodeUrl,
        manualEntryKey: secret.base32,
        issuer: process.env.APP_NAME || 'AuthApp',
        accountName: user.email
      };
    } catch (error) {
      logger.error('2FA setup generation error:', error);
      throw new Error('Failed to generate 2FA setup');
    }
  }

  // Enable 2FA
  async enable2FA(user, secret, verificationCode) {
    try {
      // Verify the code
      const isValid = speakeasy.totp.verify({
        secret: secret,
        encoding: 'base32',
        token: verificationCode,
        window: 2
      });

      if (!isValid) {
        throw new Error('Invalid verification code');
      }

      // Generate backup codes
      const backupCodes = this.generateBackupCodes();

      // Update user
      const updatedUser = await User.findByIdAndUpdate(
        user._id,
        {
          twoFactorEnabled: true,
          twoFactorSecret: secret,
          twoFactorBackupCodes: backupCodes.map(code => 
            require('crypto').createHash('sha256').update(code).digest('hex')
          )
        },
        { new: true }
      );

      // Send confirmation email
      await emailService.send2FAEnabledEmail(user.email, user.fullName);

      logUserAction(user._id, '2fa_enabled', { email: user.email });

      return {
        message: 'Two-factor authentication enabled successfully',
        backupCodes: backupCodes // Return plain codes only once
      };
    } catch (error) {
      logger.error('2FA enable error:', error);
      throw error;
    }
  }

  // Disable 2FA
  async disable2FA(user, currentPassword, verificationCode) {
    try {
      // Verify current password
      const userWithPassword = await User.findById(user._id).select('+password +twoFactorSecret');
      const isPasswordValid = await userWithPassword.comparePassword(currentPassword);
      
      if (!isPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // If 2FA code provided, verify it
      if (verificationCode) {
        const isValid = speakeasy.totp.verify({
          secret: userWithPassword.twoFactorSecret,
          encoding: 'base32',
          token: verificationCode,
          window: 2
        });

        if (!isValid) {
          throw new Error('Invalid verification code');
        }
      }

      // Update user
      await User.findByIdAndUpdate(user._id, {
        twoFactorEnabled: false,
        twoFactorSecret: undefined,
        twoFactorBackupCodes: undefined
      });

      logUserAction(user._id, '2fa_disabled', { email: user.email });

      return { message: 'Two-factor authentication disabled successfully' };
    } catch (error) {
      logger.error('2FA disable error:', error);
      throw error;
    }
  }

  // Verify 2FA code
  async verify2FACode(user, code) {
    try {
      const userWithSecret = await User.findById(user._id).select('+twoFactorSecret +twoFactorBackupCodes');
      
      if (!userWithSecret.twoFactorEnabled) {
        throw new Error('Two-factor authentication is not enabled');
      }

      // Try TOTP first
      const isValidTOTP = speakeasy.totp.verify({
        secret: userWithSecret.twoFactorSecret,
        encoding: 'base32',
        token: code,
        window: 2
      });

      if (isValidTOTP) {
        return { valid: true, method: 'totp' };
      }

      // Try backup codes
      const hashedCode = require('crypto').createHash('sha256').update(code).digest('hex');
      const backupCodeIndex = userWithSecret.twoFactorBackupCodes.indexOf(hashedCode);
      
      if (backupCodeIndex !== -1) {
        // Remove used backup code
        userWithSecret.twoFactorBackupCodes.splice(backupCodeIndex, 1);
        await userWithSecret.save();
        
        return { 
          valid: true, 
          method: 'backup_code',
          remainingBackupCodes: userWithSecret.twoFactorBackupCodes.length
        };
      }

      return { valid: false };
    } catch (error) {
      logger.error('2FA verification error:', error);
      throw error;
    }
  }

  // Generate new backup codes
  async generateNewBackupCodes(user, currentPassword, verificationCode) {
    try {
      // Verify current password
      const userWithPassword = await User.findById(user._id).select('+password +twoFactorSecret');
      const isPasswordValid = await userWithPassword.comparePassword(currentPassword);
      
      if (!isPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // Verify 2FA code
      const isValid = speakeasy.totp.verify({
        secret: userWithPassword.twoFactorSecret,
        encoding: 'base32',
        token: verificationCode,
        window: 2
      });

      if (!isValid) {
        throw new Error('Invalid verification code');
      }

      // Generate new backup codes
      const backupCodes = this.generateBackupCodes();

      // Update user
      await User.findByIdAndUpdate(user._id, {
        twoFactorBackupCodes: backupCodes.map(code => 
          require('crypto').createHash('sha256').update(code).digest('hex')
        )
      });

      logUserAction(user._id, '2fa_backup_codes_regenerated', { email: user.email });

      return {
        message: 'New backup codes generated successfully',
        backupCodes: backupCodes
      };
    } catch (error) {
      logger.error('Backup codes generation error:', error);
      throw error;
    }
  }

  // Get 2FA status
  async get2FAStatus(user) {
    try {
      const userWith2FA = await User.findById(user._id).select('twoFactorEnabled twoFactorBackupCodes');
      
      return {
        enabled: userWith2FA.twoFactorEnabled || false,
        backupCodesCount: userWith2FA.twoFactorBackupCodes ? userWith2FA.twoFactorBackupCodes.length : 0,
        hasBackupCodes: userWith2FA.twoFactorBackupCodes && userWith2FA.twoFactorBackupCodes.length > 0
      };
    } catch (error) {
      logger.error('2FA status error:', error);
      throw error;
    }
  }

  // Generate backup codes
  generateBackupCodes(count = 10) {
    const codes = [];
    const crypto = require('crypto');
    
    for (let i = 0; i < count; i++) {
      // Generate 8-character alphanumeric code
      const code = crypto.randomBytes(4).toString('hex').toUpperCase();
      codes.push(code.match(/.{2}/g).join('-')); // Format: XX-XX-XX-XX
    }
    
    return codes;
  }

  // Validate backup code format
  validateBackupCodeFormat(code) {
    // Format: XX-XX-XX-XX where X is alphanumeric
    const regex = /^[A-F0-9]{2}-[A-F0-9]{2}-[A-F0-9]{2}-[A-F0-9]{2}$/;
    return regex.test(code.replace(/\s/g, '').toUpperCase());
  }

  // Clean backup code (remove spaces, convert to uppercase)
  cleanBackupCode(code) {
    return code.replace(/[\s-]/g, '').toUpperCase();
  }
}

export const twoFactorService = new TwoFactorService();
export default TwoFactorService;