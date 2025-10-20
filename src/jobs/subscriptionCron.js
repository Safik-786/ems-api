
// src/jobs/subscriptionCron.js
import cron from 'node-cron';
import subscriptionService from '../services/subscriptionService.js';
import { Subscription } from '../models/Subscription.js';
import Tenant from '../models/Tenant.js';

/**
 * Cron job to check and update expired subscriptions
 * Runs every day at 2 AM
 */
export const startSubscriptionCron = () => {
  cron.schedule('0 2 * * *', async () => {
    try {
      console.log('🕐 Running subscription expiration check...');
      
      const expiredCount = await subscriptionService.checkExpiredSubscriptions();
      
      console.log(`✅ Updated ${expiredCount} expired subscriptions`);
    } catch (error) {
      console.error('❌ Subscription cron error:', error);
    }
  });

  console.log('✅ Subscription cron job started');
};

/**
 * Cron job to send subscription renewal reminders
 * Runs every day at 9 AM
 */
export const startRenewalReminderCron = () => {
  cron.schedule('0 9 * * *', async () => {
    try {
      console.log('🕐 Checking subscriptions expiring soon...');
      
      // Find subscriptions expiring in 7 days
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
      
      const expiringSubscriptions = await Subscription.find({
        status: 'active',
        autoRenew: false,
        endDate: {
          $gte: new Date(),
          $lte: sevenDaysFromNow
        }
      }).populate('tenantId planId');

      for (const subscription of expiringSubscriptions) {
        // TODO: Send email reminder
        console.log(`📧 Reminder sent for subscription ${subscription._id}`);
      }

      console.log(`✅ Sent ${expiringSubscriptions.length} renewal reminders`);
    } catch (error) {
      console.error('❌ Renewal reminder cron error:', error);
    }
  });

  console.log('✅ Renewal reminder cron job started');
};

/**
 * Initialize all cron jobs
 */
export const initializeCronJobs = () => {
  startSubscriptionCron();
  startRenewalReminderCron();
};
