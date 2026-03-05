import dotenv from 'dotenv'
dotenv.config()
import nodemailer from 'nodemailer';
import { logger } from '../utils/logger.js';

class EmailService {
  constructor() {
    this.transporter = null;
    this.initialize();
  }

  async initialize() {
    try {
      console.log('Environment variables:', {
        EMAIL_HOST: process.env.EMAIL_HOST,
        EMAIL_PORT: process.env.EMAIL_PORT,
        EMAIL_USER: process.env.EMAIL_USER,
        EMAIL_PASS: process.env.EMAIL_PASS
      });
      this.transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT || 587,
        secure: false,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        },
        tls: {
          ciphers: 'SSLv3'
        }
      });

      // Verify connection
      await this.transporter.verify();
      logger.info('Email service initialized successfully');
    } catch (error) {
      logger.error('Email service initialization failed:', error);
    }
  }

  async sendEmail(to, subject, html, text) {
    try {
      if (!this.transporter) {
        throw new Error('Email transporter not initialized');
      }

      const mailOptions = {
        from: `"${process.env.APP_NAME || 'Auth API'}" <${process.env.EMAIL_FROM}>`,
        to,
        subject,
        html,
        text
      };

      const result = await this.transporter.sendMail(mailOptions);
      logger.info(`Email sent to ${to}: ${subject}`, { messageId: result.messageId });
      return result;
    } catch (error) {
      logger.error(`Failed to send email to ${to}:`, error);
      throw error;
    }
  }

  async sendVerificationEmail(email, token, name) {
    const verificationUrl = `${process.env.FRONTEND_URL}/auth/verify-email/${token}`;

    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2 style="color: #333; text-align: center;">Welcome to ${process.env.APP_NAME || 'Auth API'}!</h2>
        
        <p>Hi ${name},</p>
        
        <p>Thank you for registering with us! To complete your registration, please verify your email address by clicking the button below:</p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verificationUrl}" 
             style="background-color: #007bff; color: white; padding: 12px 30px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Verify Email Address
          </a>
        </div>
        
        <p>If the button doesn't work, you can also copy and paste this link into your browser:</p>
        <p style="background-color: #f8f9fa; padding: 10px; border-radius: 5px; word-break: break-all;">
          ${verificationUrl}
        </p>
        
        <p><strong>This link will expire in 24 hours.</strong></p>
        
        <p>If you didn't create an account with us, please ignore this email.</p>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        <p style="color: #666; font-size: 12px;">
          This is an automated message, please do not reply to this email.
        </p>
      </div>
    `;

    const text = `
      Welcome to ${process.env.APP_NAME || 'Auth API'}!
      
      Hi ${name},
      
      Thank you for registering! Please verify your email by visiting: ${verificationUrl}
      
      This link will expire in 24 hours.
      
      If you didn't create an account, please ignore this email.
    `;

    return await this.sendEmail(email, 'Verify Your Email Address', html, text);
  }

  async sendWelcomeEmail(email, name) {
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2 style="color: #28a745; text-align: center;">Welcome to ${process.env.APP_NAME || 'Auth API'}!</h2>
        
        <p>Hi ${name},</p>
        
        <p>Your email has been successfully verified and your account is now active!</p>
        
        <p>You can now enjoy all the features of our platform. Here's what you can do:</p>
        
        <ul>
          <li>Update your profile information</li>
          <li>Enable two-factor authentication for extra security</li>
          <li>Explore our features and services</li>
        </ul>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/dashboard" 
             style="background-color: #28a745; color: white; padding: 12px 30px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Go to Dashboard
          </a>
        </div>
        
        <p>If you have any questions, feel free to contact our support team.</p>
        
        <p>Thank you for joining us!</p>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        <p style="color: #666; font-size: 12px;">
          This is an automated message, please do not reply to this email.
        </p>
      </div>
    `;

    const text = `
      Welcome to ${process.env.APP_NAME || 'Auth API'}!
      
      Hi ${name},
      
      Your email has been verified and your account is now active!
      
      Visit your dashboard: ${process.env.FRONTEND_URL}/dashboard
      
      Thank you for joining us!
    `;

    return await this.sendEmail(email, 'Welcome! Your Account is Now Active', html, text);
  }

  async sendPasswordResetEmail(email, token, name) {
    const resetUrl = `${process.env.FRONTEND_URL}/auth/reset-password/${token}`;

    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2 style="color: #dc3545; text-align: center;">Password Reset Request</h2>
        
        <p>Hi ${name},</p>
        
        <p>We received a request to reset your password. If you made this request, click the button below to reset your password:</p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" 
             style="background-color: #dc3545; color: white; padding: 12px 30px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Reset Password
          </a>
        </div>
        
        <p>If the button doesn't work, copy and paste this link into your browser:</p>
        <p style="background-color: #f8f9fa; padding: 10px; border-radius: 5px; word-break: break-all;">
          ${resetUrl}
        </p>
        
        <p><strong>This link will expire in 1 hour.</strong></p>
        
        <p>If you didn't request a password reset, please ignore this email or contact support if you're concerned about your account security.</p>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        <p style="color: #666; font-size: 12px;">
          This is an automated message, please do not reply to this email.
        </p>
      </div>
    `;

    const text = `
      Password Reset Request
      
      Hi ${name},
      
      We received a request to reset your password. If you made this request, visit: ${resetUrl}
      
      This link will expire in 1 hour.
      
      If you didn't request this, please ignore this email.
    `;

    return await this.sendEmail(email, 'Password Reset Request', html, text);
  }

  async sendPasswordChangeConfirmation(email, name) {
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2 style="color: #28a745; text-align: center;">Password Changed Successfully</h2>
        
        <p>Hi ${name},</p>
        
        <p>This email confirms that your password has been successfully changed.</p>
        
        <p><strong>When:</strong> ${new Date().toLocaleString()}</p>
        
        <p>If you made this change, no further action is required.</p>
        
        <p style="color: #dc3545;"><strong>If you did not make this change:</strong></p>
        <ul style="color: #dc3545;">
          <li>Your account may have been compromised</li>
          <li>Contact our support team immediately</li>
          <li>Consider enabling two-factor authentication</li>
        </ul>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/support" 
             style="background-color: #007bff; color: white; padding: 12px 30px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Contact Support
          </a>
        </div>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        <p style="color: #666; font-size: 12px;">
          This is an automated message, please do not reply to this email.
        </p>
      </div>
    `;

    const text = `
      Password Changed Successfully
      
      Hi ${name},
      
      Your password has been successfully changed on ${new Date().toLocaleString()}.
      
      If you didn't make this change, contact support immediately.
    `;

    return await this.sendEmail(email, 'Password Changed Successfully', html, text);
  }

  async send2FAEnabledEmail(email, name) {
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2 style="color: #28a745; text-align: center;">Two-Factor Authentication Enabled</h2>
        
        <p>Hi ${name},</p>
        
        <p>Two-factor authentication has been successfully enabled on your account.</p>
        
        <p>Your account is now more secure! You'll need to provide a verification code from your authenticator app when logging in.</p>
        
        <p><strong>What this means:</strong></p>
        <ul>
          <li>Enhanced security for your account</li>
          <li>Protection against unauthorized access</li>
          <li>You'll need your authenticator app to log in</li>
        </ul>
        
        <p>Keep your backup codes in a safe place - you can use them if you lose access to your authenticator app.</p>
        
        <p>If you did not enable this feature, please contact support immediately.</p>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        <p style="color: #666; font-size: 12px;">
          This is an automated message, please do not reply to this email.
        </p>
      </div>
    `;

    const text = `
      Two-Factor Authentication Enabled
      
      Hi ${name},
      
      Two-factor authentication has been successfully enabled on your account.
      
      Your account is now more secure! Keep your backup codes safe.
      
      If you didn't enable this, contact support immediately.
    `;

    return await this.sendEmail(email, 'Two-Factor Authentication Enabled', html, text);
  }

  async sendSuspiciousLoginEmail(email, name, loginDetails) {
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2 style="color: #dc3545; text-align: center;">Suspicious Login Detected</h2>
        
        <p>Hi ${name},</p>
        
        <p>We detected a login to your account from a new or unusual location:</p>
        
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Time:</strong> ${loginDetails.timestamp}</p>
          <p><strong>Location:</strong> ${loginDetails.location}</p>
          <p><strong>Device:</strong> ${loginDetails.device}</p>
          <p><strong>IP Address:</strong> ${loginDetails.ip}</p>
        </div>
        
        <p>If this was you, no action is needed.</p>
        
        <p style="color: #dc3545;"><strong>If this wasn't you:</strong></p>
        <ul style="color: #dc3545;">
          <li>Change your password immediately</li>
          <li>Enable two-factor authentication</li>
          <li>Review your account activity</li>
        </ul>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/auth/change-password" 
             style="background-color: #dc3545; color: white; padding: 12px 30px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Change Password
          </a>
        </div>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        <p style="color: #666; font-size: 12px;">
          This is an automated message, please do not reply to this email.
        </p>
      </div>
    `;

    const text = `
      Suspicious Login Detected
      
      Hi ${name},
      
      We detected a login from: ${loginDetails.location} at ${loginDetails.timestamp}
      
      If this wasn't you, change your password immediately and enable 2FA.
    `;

    return await this.sendEmail(email, 'Suspicious Login Detected', html, text);
  }


  // Add to src/utils/emailService.js
async sendTenantWelcomeEmail(user, tenant, password) {
  const loginUrl = `https://${tenant.subdomain}.${process.env.APP_DOMAIN || 'yourapp.com'}/auth/login`;
  const adminUrl = `https://${tenant.subdomain}.${process.env.APP_DOMAIN || 'yourapp.com'}/admin`;

  const html = `
    <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white;">
      <div style="background: white; color: #333; border-radius: 10px; padding: 30px; box-shadow: 0 10px 30px rgba(0,0,0,0.1);">
        
        <!-- Header -->
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #4a5568; margin: 0; font-size: 28px;">🎉 Welcome to Your New Tenant!</h1>
          <p style="color: #718096; font-size: 16px; margin: 10px 0 0 0;">Your ${tenant.name} workspace is ready</p>
        </div>

        <!-- Welcome Message -->
        <div style="background: #f7fafc; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
          <p style="margin: 0; color: #4a5568; line-height: 1.6;">
            Hi <strong>${user.firstName} ${user.lastName}</strong>,<br><br>
            Your tenant <strong>"${tenant.name}"</strong> has been successfully created and is now active. 
            You are the administrator of this workspace.
          </p>
        </div>

        <!-- Tenant Details -->
        <div style="background: #edf2f7; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
          <h3 style="color: #2d3748; margin-top: 0; border-bottom: 2px solid #667eea; padding-bottom: 10px;">Tenant Information</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #4a5568; width: 120px;"><strong>Tenant Name:</strong></td>
              <td style="padding: 8px 0; color: #2d3748;">${tenant.name}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #4a5568;"><strong>Subdomain:</strong></td>
              <td style="padding: 8px 0; color: #2d3748;">${tenant.subdomain}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #4a5568;"><strong>Admin Email:</strong></td>
              <td style="padding: 8px 0; color: #2d3748;">${user.email}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #4a5568;"><strong>Status:</strong></td>
              <td style="padding: 8px 0; color: #38a169; font-weight: bold;">Active ✅</td>
            </tr>
          </table>
        </div>

        <!-- Login Credentials -->
        <div style="background: #fff5f5; padding: 20px; border-radius: 8px; margin-bottom: 25px; border-left: 4px solid #e53e3e;">
          <h3 style="color: #c53030; margin-top: 0;">Your Login Credentials</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #744210; width: 120px;"><strong>Login URL:</strong></td>
              <td style="padding: 8px 0;">
                <a href="${loginUrl}" style="color: #3182ce; text-decoration: none; font-weight: bold;">
                  ${loginUrl}
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #744210;"><strong>Email:</strong></td>
              <td style="padding: 8px 0; color: #744210; font-family: monospace;">${user.email}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #744210;"><strong>Password:</strong></td>
              <td style="padding: 8px 0; color: #744210; font-family: monospace; font-weight: bold; font-size: 16px;">
                ${password}
              </td>
            </tr>
          </table>
          <p style="color: #744210; font-size: 14px; margin: 15px 0 0 0; padding: 10px; background: #fed7d7; border-radius: 5px;">
            ⚠️ <strong>Important:</strong> Please change your password after first login for security.
          </p>
        </div>

        <!-- Quick Actions -->
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" 
             style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                    color: white; padding: 15px 30px; text-decoration: none; 
                    border-radius: 8px; font-weight: bold; font-size: 16px; 
                    display: inline-block; margin: 0 10px;">
            🚀 Go to Admin Panel
          </a>
          <a href="${adminUrl}" 
             style="background: #e2e8f0; color: #4a5568; padding: 15px 30px; 
                    text-decoration: none; border-radius: 8px; font-weight: bold; 
                    font-size: 16px; display: inline-block; margin: 0 10px;">
            ⚙️ Manage Settings
          </a>
        </div>

        <!-- Next Steps -->
        <div style="background: #f0fff4; padding: 20px; border-radius: 8px; margin-bottom: 25px; border-left: 4px solid #38a169;">
          <h3 style="color: #276749; margin-top: 0;">📋 Next Steps</h3>
          <ol style="color: #2d3748; padding-left: 20px; margin: 0;">
            <li style="margin-bottom: 8px;">Login to your admin panel using the credentials above</li>
            <li style="margin-bottom: 8px;">Change your password for security</li>
            <li style="margin-bottom: 8px;">Set up your organization branding and settings</li>
            <li style="margin-bottom: 8px;">Invite team members to your workspace</li>
            <li>Start creating exams and managing your content</li>
          </ol>
        </div>

        <!-- Support Section -->
        <div style="text-align: center; padding: 20px; background: #ebf8ff; border-radius: 8px;">
          <h4 style="color: #2b6cb0; margin: 0 0 10px 0;">Need Help?</h4>
          <p style="color: #4a5568; margin: 0 0 15px 0;">Our support team is here to help you get started</p>
          <a href="mailto:${process.env.SUPPORT_EMAIL || 'support@yourapp.com'}" 
             style="color: #3182ce; text-decoration: none; font-weight: bold;">
            📧 ${process.env.SUPPORT_EMAIL || 'support@yourapp.com'}
          </a>
        </div>

        <!-- Footer -->
        <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
          <p style="color: #718096; font-size: 12px; margin: 0;">
            This is an automated message. Please do not reply to this email.<br>
            © ${new Date().getFullYear()} ${process.env.APP_NAME || 'Your App'}. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  `;

  const text = `
    WELCOME TO YOUR NEW TENANT - ${tenant.name}

    Hi ${user.firstName},

    Your tenant "${tenant.name}" has been successfully created!

    TENANT DETAILS:
    - Tenant Name: ${tenant.name}
    - Subdomain: ${tenant.subdomain}
    - Admin Email: ${user.email}
    - Status: Active

    LOGIN CREDENTIALS:
    Login URL: https://${tenant.subdomain}.${process.env.APP_DOMAIN || 'yourapp.com'}/auth/login
    Email: ${user.email}
    Password: ${password}

    IMPORTANT: Please change your password after first login.

    NEXT STEPS:
    1. Login to your admin panel
    2. Change your password
    3. Set up organization settings
    4. Invite team members
    5. Start creating content

    Need help? Contact us at ${process.env.SUPPORT_EMAIL || 'support@yourapp.com'}

    This is an automated message. Please do not reply.
  `;

  return await this.sendEmail(
    user.email,
    `🎉 Your ${tenant.name} Workspace is Ready!`,
    html,
    text
  );
}
}

export const emailService = new EmailService();
export default EmailService;