
// tests/subscription.test.js
describe('Subscription Management', () => {
  let userToken;
  let user;
  let freePlan;

  beforeEach(async () => {
    await clearTestDB();
    
    // Create user
    user = await User.create({
      name: 'Test User',
      email: 'user@test.com',
      password: 'password123'
    });
    
    userToken = generateToken(user);

    // Create free plan
    freePlan = await SubscriptionPlan.create({
      name: 'free',
      displayName: 'Free Tier',
      price: { amount: 0, currency: 'INR' },
      duration: { value: 1, unit: 'year' },
      features: {
        maxUsers: 1,
        maxExams: 3,
        maxQuestionsPerExam: 20,
        storageLimit: 100
      },
      isFree: true,
      isActive: true
    });
  });

  describe('POST /api/subscriptions/user/subscribe', () => {
    it('should subscribe user to free tier', async () => {
      const response = await request(app)
        .post('/api/subscriptions/user/subscribe')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          planId: freePlan._id,
          paymentMethod: 'free'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.subscription.planId._id.toString())
        .toBe(freePlan._id.toString());
    });

    it('should fail to subscribe to paid plan', async () => {
      const paidPlan = await SubscriptionPlan.create({
        name: 'pro',
        displayName: 'Pro Plan',
        price: { amount: 99.99, currency: 'INR' },
        duration: { value: 1, unit: 'month' },
        features: { maxUsers: 50, maxExams: 50 },
        isFree: false,
        isActive: true
      });

      const response = await request(app)
        .post('/api/subscriptions/user/subscribe')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          planId: paidPlan._id
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/subscriptions/:subscriptionId/usage', () => {
    it('should return usage statistics', async () => {
      // Subscribe user
      const subscribeResponse = await request(app)
        .post('/api/subscriptions/user/subscribe')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ planId: freePlan._id });

      const subscriptionId = subscribeResponse.body.data.subscription._id;

      const response = await request(app)
        .get(`/api/subscriptions/${subscriptionId}/usage`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('usage');
      expect(response.body.data.usage.exams).toHaveProperty('limit', 3);
    });
  });
});

// POSTMAN COLLECTION (JSON format)
export const postmanCollection = {
  "info": {
    "name": "EMS Phase 1 API",
    "description": "Multi-tenant Exam Management System API Collection",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "variable": [
    {
      "key": "baseUrl",
      "value": "http://localhost:5000/api",
      "type": "string"
    },
    {
      "key": "token",
      "value": "",
      "type": "string"
    },
    {
      "key": "tenantId",
      "value": "",
      "type": "string"
    }
  ],
  "item": [
    {
      "name": "Authentication",
      "item": [
        {
          "name": "Login",
          "request": {
            "method": "POST",
            "header": [],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"email\": \"admin@test.com\",\n  \"password\": \"password123\"\n}",
              "options": { "raw": { "language": "json" } }
            },
            "url": {
              "raw": "{{baseUrl}}/auth/login",
              "host": ["{{baseUrl}}"],
              "path": ["auth", "login"]
            }
          }
        }
      ]
    },
    {
      "name": "Tenants",
      "item": [
        {
          "name": "Create Tenant",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Authorization",
                "value": "Bearer {{token}}",
                "type": "text"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"name\": \"Acme School\",\n  \"subdomain\": \"acme\",\n  \"contactEmail\": \"admin@acme.com\",\n  \"themeColor\": \"#4F46E5\"\n}",
              "options": { "raw": { "language": "json" } }
            },
            "url": {
              "raw": "{{baseUrl}}/tenants",
              "host": ["{{baseUrl}}"],
              "path": ["tenants"]
            }
          }
        },
        {
          "name": "Get All Tenants",
          "request": {
            "method": "GET",
            "header": [
              {
                "key": "Authorization",
                "value": "Bearer {{token}}",
                "type": "text"
              }
            ],
            "url": {
              "raw": "{{baseUrl}}/tenants?page=1&limit=10",
              "host": ["{{baseUrl}}"],
              "path": ["tenants"],
              "query": [
                { "key": "page", "value": "1" },
                { "key": "limit", "value": "10" }
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Subscriptions",
      "item": [
        {
          "name": "Get Plans",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{baseUrl}}/subscriptions/plans",
              "host": ["{{baseUrl}}"],
              "path": ["subscriptions", "plans"]
            }
          }
        },
        {
          "name": "Subscribe User (Free Tier)",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Authorization",
                "value": "Bearer {{token}}",
                "type": "text"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"planId\": \"free-plan-id\",\n  \"paymentMethod\": \"free\"\n}",
              "options": { "raw": { "language": "json" } }
            },
            "url": {
              "raw": "{{baseUrl}}/subscriptions/user/subscribe",
              "host": ["{{baseUrl}}"],
              "path": ["subscriptions", "user", "subscribe"]
            }
          }
        }
      ]
    },
    {
      "name": "Roles",
      "item": [
        {
          "name": "Create Role",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Authorization",
                "value": "Bearer {{token}}",
                "type": "text"
              },
              {
                "key": "X-Tenant-ID",
                "value": "{{tenantId}}",
                "type": "text"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"roleName\": \"EXAM_CREATOR\",\n  \"displayName\": \"Exam Creator\",\n  \"permissions\": [\"create_exam\", \"view_exam\", \"edit_exam\"]\n}",
              "options": { "raw": { "language": "json" } }
            },
            "url": {
              "raw": "{{baseUrl}}/roles",
              "host": ["{{baseUrl}}"],
              "path": ["roles"]
            }
          }
        }
      ]
    },
    {
      "name": "Branding",
      "item": [
        {
          "name": "Get Branding",
          "request": {
            "method": "GET",
            "header": [
              {
                "key": "X-Tenant-ID",
                "value": "{{tenantId}}",
                "type": "text"
              }
            ],
            "url": {
              "raw": "{{baseUrl}}/branding",
              "host": ["{{baseUrl}}"],
              "path": ["branding"]
            }
          }
        },
        {
          "name": "Update Branding",
          "request": {
            "method": "PUT",
            "header": [
              {
                "key": "Authorization",
                "value": "Bearer {{token}}",
                "type": "text"
              },
              {
                "key": "X-Tenant-ID",
                "value": "{{tenantId}}",
                "type": "text"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"themeColor\": \"#3B82F6\",\n  \"logoUrl\": \"https://example.com/logo.png\"\n}",
              "options": { "raw": { "language": "json" } }
            },
            "url": {
              "raw": "{{baseUrl}}/branding",
              "host": ["{{baseUrl}}"],
              "path": ["branding"]
            }
          }
        }
      ]
    }
  ]
};

// Save Postman collection to file
// JSON.stringify(postmanCollection, null, 2) and save as EMS_Phase1.postman_collection.json