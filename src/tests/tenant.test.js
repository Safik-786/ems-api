
// tests/tenant.test.js
import request from 'supertest';
import app from '../server.js';
import { setupTestDB, clearTestDB, closeTestDB } from './setup.js';
import User from '../src/models/User.js';
import { generateToken } from '../src/utils/auth.js';

describe('Tenant Management', () => {
  let superAdminToken;
  let superAdmin;

  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    
    // Create super admin
    superAdmin = await User.create({
      name: 'Super Admin',
      email: 'admin@test.com',
      password: 'password123',
      role: 'super_admin'
    });
    
    superAdminToken = generateToken(superAdmin);
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('POST /api/tenants', () => {
    it('should create a new tenant', async () => {
      const response = await request(app)
        .post('/api/tenants')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          name: 'Test School',
          subdomain: 'testschool',
          contactEmail: 'admin@testschool.com',
          themeColor: '#4F46E5'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.tenant).toHaveProperty('_id');
      expect(response.body.data.tenant.name).toBe('Test School');
    });

    it('should fail with duplicate subdomain', async () => {
      // Create first tenant
      await request(app)
        .post('/api/tenants')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          name: 'First School',
          subdomain: 'school',
          contactEmail: 'admin@first.com'
        });

      // Try to create duplicate
      const response = await request(app)
        .post('/api/tenants')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          name: 'Second School',
          subdomain: 'school',
          contactEmail: 'admin@second.com'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should fail without authentication', async () => {
      const response = await request(app)
        .post('/api/tenants')
        .send({
          name: 'Test School',
          subdomain: 'test',
          contactEmail: 'test@test.com'
        });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/tenants', () => {
    it('should get all tenants with pagination', async () => {
      // Create multiple tenants
      for (let i = 1; i <= 5; i++) {
        await request(app)
          .post('/api/tenants')
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({
            name: `School ${i}`,
            subdomain: `school${i}`,
            contactEmail: `admin${i}@test.com`
          });
      }

      const response = await request(app)
        .get('/api/tenants?page=1&limit=3')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.tenants).toHaveLength(3);
      expect(response.body.data.pagination.total).toBe(5);
    });
  });
});
