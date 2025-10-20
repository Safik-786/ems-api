# 🚀 Exam Management System - Phase 1 Backend

Multi-tenant Exam Management System with RBAC, Subscription Management, and Branding Customization.

## 📋 Features

- ✅ **Multi-tenancy** - Complete tenant isolation with subdomain/custom domain support
- ✅ **RBAC** - Flexible role-based access control with custom permissions
- ✅ **Subscription Management** - Multiple plans with usage tracking
- ✅ **Branding Customization** - Logo, theme colors, custom domains
- ✅ **Redis Caching** - High-performance caching layer
- ✅ **Joi Validation** - Robust input validation
- ✅ **Clean Architecture** - Controllers → Services → Models pattern

## 🗂️ Project Structure

```
src/
├── controllers/        # Request handlers
│   ├── tenantController.js
│   ├── roleController.js
│   ├── brandingController.js
│   └── subscriptionController.js
├── services/          # Business logic layer
│   ├── tenantService.js
│   ├── roleService.js
│   ├── brandingService.js
│   ├── subscriptionService.js
│   └── cacheService.js
├── models/            # Mongoose schemas
│   ├── Tenant.js
│   ├── Role.js
│   ├── TenantUser.js
│   ├── SubscriptionPlan.js
│   └── Subscription.js
├── routes/            # API routes
│   ├── tenantRoutes.js
│   ├── roleRoutes.js
│   ├── brandingRoutes.js
│   ├── subscriptionRoutes.js
│   └── index.js
├── middleware/        # Custom middleware
│   ├── tenantResolver.js
│   ├── authorize.js
│   ├── checkSubscription.js
│   └── errorHandler.js
├── validators/        # Joi validation schemas
│   ├── tenantValidators.js
│   ├── roleValidators.js
│   └── subscriptionValidators.js
├── config/           # Configuration files
│   └── redis.js
└── seeds/            # Database seed data
    └── seedData.js
```

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install express mongoose redis ioredis joi cors helmet dotenv
npm install --save-dev nodemon
```

### 2. Environment Setup

Create `.env` file:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/ems
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key
SUPER_ADMIN_ID=your-super-admin-user-id
```

### 3. Seed Database

```bash
npm run seed
```

### 4. Start Server

```bash
# Development
npm run dev

# Production
npm start
```

## 📚 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Authentication
All protected routes require JWT token in header:
```
Authorization: Bearer <token>
```

### Tenant Context
Multi-tenant routes can resolve tenant via:
1. **Subdomain**: `tenant1.yourdomain.com`
2. **Custom Domain**: `customdomain.com`
3. **Header**: `X-Tenant-ID: <tenantId>`
4. **User Context**: Logged-in user's tenant

---

## 🏢 Tenant Management

### Create Tenant (Super Admin)
```http
POST /api/tenants
Authorization: Bearer <super-admin-token>
Content-Type: application/json

{
  "name": "Acme School",
  "subdomain": "acme",
  "contactEmail": "admin@acme.com",
  "logoUrl": "https://example.com/logo.png",
  "themeColor": "#4F46E5",
  "subscriptionPlanId": "plan-id-for-free-tier"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Tenant created successfully",
  "data": {
    "tenant": {
      "_id": "...",
      "name": "Acme School",
      "subdomain": "acme",
      "status": "active",
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  }
}
```

### Get All Tenants
```http
GET /api/tenants?page=1&limit=10&status=active&search=acme
Authorization: Bearer <super-admin-token>
```

### Get Tenant Stats
```http
GET /api/tenants/:tenantId/stats
Authorization: Bearer <super-admin-token>
```

### Suspend Tenant
```http
PATCH /api/tenants/:tenantId/suspend
Authorization: Bearer <super-admin-token>

{
  "reason": "Payment overdue"
}
```

---

## 👥 Role Management

### Create Custom Role
```http
POST /api/roles
Authorization: Bearer <token>
X-Tenant-ID: <tenantId>
Content-Type: application/json

{
  "roleName": "EXAM_CREATOR",
  "displayName": "Exam Creator",
  "description": "Can create and manage exams",
  "permissions": [
    "create_exam",
    "view_exam",
    "edit_exam",
    "delete_exam",
    "create_question",
    "view_question",
    "edit_question"
  ]
}
```

### Get All Roles
```http
GET /api/roles
Authorization: Bearer <token>
X-Tenant-ID: <tenantId>
```

### Assign Role to User
```http
POST /api/roles/assign
Authorization: Bearer <token>
X-Tenant-ID: <tenantId>

{
  "userId": "user-id",
  "roleId": "role-id"
}
```

### Get Tenant Users
```http
GET /api/roles/users/list?page=1&limit=10
Authorization: Bearer <token>
X-Tenant-ID: <tenantId>
```

---

## 🎨 Branding Management

### Get Branding
```http
GET /api/branding
X-Tenant-ID: <tenantId>
```

**Response:**
```json
{
  "success": true,
  "message": "Branding retrieved successfully",
  "data": {
    "branding": {
      "name": "Acme School",
      "subdomain": "acme",
      "logoUrl": "https://...",
      "themeColor": "#4F46E5",
      "customDomain": "acme.edu",
      "fullDomain": "acme.edu"
    }
  }
}
```

### Update Branding
```http
PUT /api/branding
Authorization: Bearer <tenant-admin-token>
X-Tenant-ID: <tenantId>

{
  "logoUrl": "https://newlogo.com/logo.png",
  "themeColor": "#3B82F6",
  "customDomain": "newdomain.com",
  "emailTemplateTheme": "modern"
}
```

---

## 💳 Subscription Management

### Get All Plans (Public)
```http
GET /api/subscriptions/plans
```

**Response:**
```json
{
  "success": true,
  "message": "Subscription plans retrieved successfully",
  "data": {
    "plans": [
      {
        "_id": "...",
        "name": "free",
        "displayName": "Free Tier",
        "description": "Perfect for individuals...",
        "price": { "amount": 0, "currency": "INR" },
        "duration": { "value": 1, "unit": "year" },
        "features": {
          "maxUsers": 1,
          "maxExams": 3,
          "maxQuestionsPerExam": 20,
          "storageLimit": 100,
          "customBranding": false,
          "analytics": false
        },
        "isFree": true
      },
      {
        "_id": "...",
        "name": "professional",
        "displayName": "Professional Plan",
        "price": { "amount": 99.99, "currency": "INR" },
        "features": {
          "maxUsers": 50,
          "maxExams": 50,
          "customBranding": true,
          "analytics": true,
          "apiAccess": true
        }
      }
    ]
  }
}
```

### Subscribe User to Free Tier
```http
POST /api/subscriptions/user/subscribe
Authorization: Bearer <user-token>

{
  "planId": "free-plan-id",
  "autoRenew": false,
  "paymentMethod": "free"
}
```

**Use Case**: Normal user after login selects free tier to start creating exams with limits.

### Subscribe Tenant to Plan
```http
POST /api/subscriptions/tenant/:tenantId/subscribe
Authorization: Bearer <super-admin-token>

{
  "planId": "plan-id",
  "autoRenew": true,
  "paymentMethod": "stripe"
}
```

### Get Tenant Subscription
```http
GET /api/subscriptions/tenant/:tenantId
Authorization: Bearer <token>
```

### Get Usage Statistics
```http
GET /api/subscriptions/:subscriptionId/usage
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "plan": { "name": "Professional Plan", "tier": 2 },
    "usage": {
      "users": { "current": 15, "limit": 50, "percentage": 30 },
      "exams": { "current": 8, "limit": 50, "percentage": 16 },
      "storage": { "current": 512, "limit": 5120, "percentage": 10 }
    },
    "subscription": {
      "status": "active",
      "startDate": "2025-01-01",
      "endDate": "2025-02-01",
      "daysRemaining": 15
    }
  }
}
```

### Cancel Subscription
```http
PATCH /api/subscriptions/:subscriptionId/cancel
Authorization: Bearer <token>

{
  "reason": "Switching to another platform"
}
```

---

## 🔐 Permission System

### Available Permissions

**User Management:**
- `create_user`, `view_user`, `edit_user`, `delete_user`

**Exam Management:**
- `create_exam`, `view_exam`, `edit_exam`, `delete_exam`, `publish_exam`

**Question Management:**
- `create_question`, `view_question`, `edit_question`, `delete_question`

**Result Management:**
- `view_results`, `export_results`, `modify_results`

**Tenant Management:**
- `manage_tenant`, `manage_branding`, `manage_subscription`

**Role Management:**
- `create_role`, `view_role`, `edit_role`, `delete_role`, `assign_role`

**Settings:**
- `manage_settings`, `view_analytics`

### Using Permissions in Routes

```javascript
import { authorize } from '../middleware/authorize.js';

// Require single permission
router.post('/exams', 
  authenticate, 
  authorize('create_exam'), 
  createExam
);

// Require ANY of multiple permissions
router.get('/exams', 
  authenticate, 
  authorize(['view_exam', 'edit_exam']), 
  getExams
);

// Require ALL permissions
router.delete('/exams/:id', 
  authenticate, 
  authorize(['delete_exam', 'manage_tenant'], true), 
  deleteExam
);
```

---

## 🔄 Usage Flow Examples

### Flow 1: Normal User Signs Up (Free Tier)

1. **User registers** via auth endpoint
2. **User logs in** and gets JWT token
3. **User views available plans**:
   ```http
   GET /api/subscriptions/plans
   ```
4. **User subscribes to free tier**:
   ```http
   POST /api/subscriptions/user/subscribe
   { "planId": "free-plan-id" }
   ```
5. **User can now create limited exams** (3 exams, 20 questions each)

### Flow 2: Organization Creates Tenant

1. **Super Admin creates tenant**:
   ```http
   POST /api/tenants
   { "name": "ABC School", "subdomain": "abc", ... }
   ```
2. **Super Admin subscribes tenant to plan**:
   ```http
   POST /api/subscriptions/tenant/:tenantId/subscribe
   { "planId": "professional-plan-id" }
   ```
3. **Tenant Admin customizes branding**:
   ```http
   PUT /api/branding
   { "themeColor": "#FF5733", "logoUrl": "..." }
   ```
4. **Tenant Admin creates custom roles**:
   ```http
   POST /api/roles
   { "roleName": "TEACHER", "permissions": [...] }
   ```
5. **Tenant Admin invites users and assigns roles**:
   ```http
   POST /api/roles/assign
   { "userId": "...", "roleId": "..." }
   ```

### Flow 3: Checking Usage Limits

```javascript
import { checkUsageLimit, incrementUsage } from '../middleware/checkSubscription.js';

// In your exam creation route
router.post('/exams',
  authenticate,
  checkUsageLimit('exams'), // Checks if limit reached
  async (req, res) => {
    // Create exam...
    const exam = await Exam.create({...});
    
    // Increment usage counter
    await incrementUsage(req.subscription._id, 'exams');
    
    res.json({ success: true, data: { exam } });
  }
);
```

---

## 🧪 Testing the API

### Using cURL

```bash
# Get all plans
curl http://localhost:5000/api/subscriptions/plans

# Create tenant (requires auth)
curl -X POST http://localhost:5000/api/tenants \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test School",
    "subdomain": "test",
    "contactEmail": "test@school.com"
  }'

# Get branding with tenant context
curl http://localhost:5000/api/branding \
  -H "X-Tenant-ID: <tenant-id>"
```

### Using Postman

1. Import the collection
2. Set environment variables:
   - `baseUrl`: `http://localhost:5000`
   - `token`: Your JWT token
   - `tenantId`: Your tenant ID

---

## ⚙️ Integration with Existing Auth

Your existing auth middleware should set `req.user`:

```javascript
// Your existing auth middleware
export const authenticate = async (req, res, next) => {
  // ... your auth logic
  req.user = {
    _id: user._id,
    email: user.email,
    role: user.role // 'super_admin', 'user', etc.
  };
  next();
};
```

The Phase 1 middleware will enhance it with:
- `req.tenant` - Current tenant context
- `req.userRole` - User's role in the tenant
- `req.permissions` - Array of user permissions
- `req.subscription` - Active subscription details

---

## 📊 Database Indexes

All models include optimized indexes:

```javascript
// Tenant
{ subdomain: 1 } - unique
{ customDomain: 1 } - unique, sparse
{ status: 1, createdAt: -1 }

// Role
{ tenantId: 1, roleName: 1 } - unique compound

// TenantUser
{ userId: 1, tenantId: 1 } - unique compound
{ tenantId: 1, status: 1 }

// Subscription
{ tenantId: 1, status: 1 }
{ userId: 1, status: 1 }
{ endDate: 1 }
```

---

## 🎯 Next Steps

After implementing Phase 1, you can:

1. **Add Exam Module** - Create exam schemas and APIs
2. **Add Question Bank** - Multiple choice, true/false, essay questions
3. **Add Result Management** - Auto-grading, reports, analytics
4. **Add Payment Integration** - Stripe/Razorpay webhooks
5. **Add Email Notifications** - Welcome emails, subscription alerts
6. **Add File Upload** - S3/Cloudinary for logos and attachments

---

## 🐛 Troubleshooting

### Tenant not resolved
- Check subdomain format: `tenant.domain.com`
- Verify `X-Tenant-ID` header
- Ensure user has tenant membership

### Permission denied
- Verify user has required role
- Check permission array in role
- Ensure tenant membership is active

### Subscription limit reached
- Check usage stats endpoint
- Verify subscription is active
- Consider upgrading plan

---

## 📝 License

MIT

---

## 👨‍💻 Support

For issues and questions, please refer to the API documentation or contact the development team.