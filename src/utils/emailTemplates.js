
// src/utils/emailTemplates.js
/**
 * Email templates for subscription notifications
 */
export const emailTemplates = {
  subscriptionCreated: (tenant, plan) => ({
    subject: `Welcome to ${plan.displayName}!`,
    html: `
      <h2>Welcome to ${tenant.name}!</h2>
      <p>Your subscription to ${plan.displayName} is now active.</p>
      <p><strong>Plan Details:</strong></p>
      <ul>
        <li>Max Users: ${plan.features.maxUsers}</li>
        <li>Max Exams: ${plan.features.maxExams}</li>
        <li>Storage: ${plan.features.storageLimit} MB</li>
      </ul>
      <p>Thank you for choosing our platform!</p>
    `
  }),

  subscriptionExpiring: (tenant, subscription) => ({
    subject: 'Your subscription is expiring soon',
    html: `
      <h2>Subscription Expiring Soon</h2>
      <p>Hi ${tenant.name},</p>
      <p>Your subscription will expire on ${subscription.endDate.toLocaleDateString()}.</p>
      <p>To continue enjoying our services, please renew your subscription.</p>
      <a href="${process.env.FRONTEND_URL}/subscriptions/renew">Renew Now</a>
    `
  }),

  subscriptionExpired: (tenant) => ({
    subject: 'Your subscription has expired',
    html: `
      <h2>Subscription Expired</h2>
      <p>Hi ${tenant.name},</p>
      <p>Your subscription has expired. Please renew to continue using our platform.</p>
      <a href="${process.env.FRONTEND_URL}/subscriptions/plans">View Plans</a>
    `
  })
};
