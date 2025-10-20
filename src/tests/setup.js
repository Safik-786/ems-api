// tests/setup.js
import mongoose from 'mongoose';
import redisClient from '../src/config/redis.js';

// Test database setup
export const setupTestDB = async () => {
  const MONGODB_URI = process.env.MONGODB_TEST_URI || 'mongodb://localhost:27017/ems_test';
  
  await mongoose.connect(MONGODB_URI);
  console.log('✅ Test database connected');
};

export const clearTestDB = async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
  console.log('🧹 Test database cleared');
};

export const closeTestDB = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await redisClient.quit();
  console.log('👋 Test database connection closed');
};
