// src/seeds/seedData.js
import mongoose from 'mongoose';
import Role from '../models/Role.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import { ACCOUNT_STATUS, USER_ROLES } from '../utils/constants.js';
import User from '../models/User.js';

/**
 * Seed system-level roles
 */


export const seedSuperAdmin = async () => {
  try {
    const superAdminData = {
      firstName: 'Super',
      lastName: 'Admin',
      email: 'superadmin@exam.com',
      password: 'SuperAdmin@123', // Strong default password
      role: USER_ROLES.SUPER_ADMIN,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      isEmailVerified: true,
      isActive: true,
      preferences: {
        language: 'en',
        timezone: 'UTC',
        notifications: {
          email: true,
          push: true,
          sms: false
        }
      },
      metadata: {
        registrationIP: '127.0.0.1',
        registrationUserAgent: 'Seed Script',
        source: 'system'
      }
    };

    // Check if super admin already exists
    const existingSuperAdmin = await User.findOne({ 
      email: superAdminData.email,
      role: USER_ROLES.SUPER_ADMIN 
    });

    if (existingSuperAdmin) {
      console.log('ℹ️ Super Admin user already exists, updating...');
      
      // Update existing super admin
      // if (superAdminData.password) {
      //   const salt = await bcrypt.genSalt(12);
      //   superAdminData.password = await bcrypt.hash(superAdminData.password, salt);
      // }
      
      await User.findOneAndUpdate(
        { email: superAdminData.email },
        { 
          ...superAdminData,
          passwordChangedAt: Date.now() - 1000 // Set to 1 second ago
        },
        { new: true }
      );
    } else {
      // Create new super admin
      const superAdmin = new User(superAdminData);
      await superAdmin.save();
    }

    // Get the super admin ID for role seeding
    const superAdminUser = await User.findOne({ email: superAdminData.email });
    console.log('✅ Super Admin user seeded successfully');
    
    return superAdminUser._id;
  } catch (error) {
    console.error('❌ Error seeding super admin:', error);
    throw error;
  }
};
export const seedSystemRoles = async (superAdminId) => {
  try {
    const systemRoles = [
      {
        roleName: 'SUPER_ADMIN',
        displayName: 'Super Administrator',
        description: 'Global system administrator with full access',
        permissions: [
          'create_user', 'view_user', 'edit_user', 'delete_user',
          'create_exam', 'view_exam', 'edit_exam', 'delete_exam', 'publish_exam',
          'create_question', 'view_question', 'edit_question', 'delete_question',
          'view_results', 'export_results', 'modify_results',
          'manage_tenant', 'manage_branding', 'manage_subscription',
          'create_role', 'view_role', 'edit_role', 'delete_role', 'assign_role',
          'manage_settings', 'view_analytics'
        ],
        isSystemRole: true,
        tenantId: null,
        createdBy: superAdminId,
        isActive: true
      },
      {
        roleName: 'TENANT_ADMIN',
        displayName: 'Tenant Administrator',
        description: 'Tenant-level administrator (template role)',
        permissions: [
          'create_user', 'view_user', 'edit_user', 'delete_user',
          'create_exam', 'view_exam', 'edit_exam', 'delete_exam', 'publish_exam',
          'create_question', 'view_question', 'edit_question', 'delete_question',
          'view_results', 'export_results',
          'manage_branding', 'manage_subscription',
          'create_role', 'view_role', 'edit_role', 'delete_role', 'assign_role',
          'manage_settings', 'view_analytics'
        ],
        isSystemRole: true,
        tenantId: null,
        createdBy: superAdminId,
        isActive: true
      },
      {
        roleName: 'TENANT_MEMBER',
        displayName: 'Tenant Member',
        description: 'Basic tenant member (template role)',
        permissions: [
          'view_exam', 'view_question', 'view_results'
        ],
        isSystemRole: true,
        tenantId: null,
        createdBy: superAdminId,
        isActive: true
      }
    ];

    for (const roleData of systemRoles) {
      await Role.findOneAndUpdate(
        { roleName: roleData.roleName, isSystemRole: true },
        roleData,
        { upsert: true, new: true }
      );
    }

    console.log('✅ System roles seeded successfully');
  } catch (error) {
    console.error('❌ Error seeding system roles:', error);
    throw error;
  }
};

/**
 * Seed subscription plans
 */
export const seedSubscriptionPlans = async () => {
  try {
    const plans = [
      {
        name: 'free',
        displayName: 'Free Tier',
        description: 'Perfect for individuals getting started with small-scale exams',
        price: {
          amount: 0,
          currency: 'INR'
        },
        duration: {
          value: 1,
          unit: 'year'
        },
        features: {
          maxUsers: 1,
          maxExams: 3,
          maxQuestionsPerExam: 20,
          storageLimit: 100, // MB
          customBranding: false,
          customDomain: false,
          analytics: false,
          apiAccess: false,
          prioritySupport: false
        },
        tierLevel: 0,
        isActive: true,
        isFree: true
      },
      {
        name: 'starter',
        displayName: 'Starter Plan',
        description: 'Ideal for small teams and organizations',
        price: {
          amount: 29.99,
          currency: 'INR'
        },
        duration: {
          value: 1,
          unit: 'month'
        },
        features: {
          maxUsers: 10,
          maxExams: 10,
          maxQuestionsPerExam: 50,
          storageLimit: 1024, // 1GB
          customBranding: false,
          customDomain: false,
          analytics: true,
          apiAccess: false,
          prioritySupport: false
        },
        tierLevel: 1,
        isActive: true,
        isFree: false
      },
      {
        name: 'professional',
        displayName: 'Professional Plan',
        description: 'For growing organizations with advanced needs',
        price: {
          amount: 99.99,
          currency: 'INR'
        },
        duration: {
          value: 1,
          unit: 'month'
        },
        features: {
          maxUsers: 50,
          maxExams: 50,
          maxQuestionsPerExam: 100,
          storageLimit: 5120, // 5GB
          customBranding: true,
          customDomain: false,
          analytics: true,
          apiAccess: true,
          prioritySupport: false
        },
        tierLevel: 2,
        isActive: true,
        isFree: false
      },
      {
        name: 'enterprise',
        displayName: 'Enterprise Plan',
        description: 'Unlimited power for large organizations',
        price: {
          amount: 299.99,
          currency: 'INR'
        },
        duration: {
          value: 1,
          unit: 'month'
        },
        features: {
          maxUsers: 500,
          maxExams: 500,
          maxQuestionsPerExam: 500,
          storageLimit: 51200, // 50GB
          customBranding: true,
          customDomain: true,
          analytics: true,
          apiAccess: true,
          prioritySupport: true
        },
        tierLevel: 3,
        isActive: true,
        isFree: false
      },
      {
        name: 'basic-annual',
        displayName: 'Basic Annual',
        description: 'Starter plan with annual billing (save 20%)',
        price: {
          amount: 287.88,
          currency: 'INR'
        },
        duration: {
          value: 1,
          unit: 'year'
        },
        features: {
          maxUsers: 10,
          maxExams: 10,
          maxQuestionsPerExam: 50,
          storageLimit: 1024,
          customBranding: false,
          customDomain: false,
          analytics: true,
          apiAccess: false,
          prioritySupport: false
        },
        tierLevel: 1,
        isActive: true,
        isFree: false
      },
      {
        name: 'pro-annual',
        displayName: 'Professional Annual',
        description: 'Professional plan with annual billing (save 20%)',
        price: {
          amount: 959.88,
          currency: 'INR'
        },
        duration: {
          value: 1,
          unit: 'year'
        },
        features: {
          maxUsers: 50,
          maxExams: 50,
          maxQuestionsPerExam: 100,
          storageLimit: 5120,
          customBranding: true,
          customDomain: false,
          analytics: true,
          apiAccess: true,
          prioritySupport: false
        },
        tierLevel: 2,
        isActive: true,
        isFree: false
      }
    ];

    for (const planData of plans) {
      await SubscriptionPlan.findOneAndUpdate(
        { name: planData.name },
        planData,
        { upsert: true, new: true }
      );
    }

    console.log('✅ Subscription plans seeded successfully');
  } catch (error) {
    console.error('❌ Error seeding subscription plans:', error);
    throw error;
  }
};

/**
 * Main seed function
 */
export const runSeeds = async (superAdminId) => {
  try {
    console.log('🌱 Starting database seeding...');
    
    await seedSystemRoles(superAdminId);
    await seedSubscriptionPlans();
    await seedSuperAdmin();
    
    console.log('✅ All seeds completed successfully');
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    throw error;
  }
};

console.log(import.meta.url);
console.log(process.argv[1]);

// Run seeds if this file is executed directly
const currentFileUrl = new URL(import.meta.url);
const executedFileUrl = new URL(`file://${process.argv[1].replace(/\\/g, '/')}`);

if (currentFileUrl.pathname === executedFileUrl.pathname) {
  const SUPER_ADMIN_ID = process.env.SUPER_ADMIN_ID || '507f1f77bcf86cd799439011';
  
  mongoose
    .connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/ems')
    .then(async () => {
      console.log('📦 Connected to MongoDB');
      await runSeeds(SUPER_ADMIN_ID);
      await mongoose.disconnect();
      console.log('👋 Disconnected from MongoDB');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database connection error:', error);
      process.exit(1);
    });
}