# Production-Ready Authentication API

A complete, production-ready authentication API built with Node.js, MongoDB, Redis, and Express.js. Features comprehensive security measures, two-factor authentication, session management, and administrative controls.

## 🚀 Features

### Core Authentication
- **User Registration** with email verification
- **Secure Login** with JWT tokens
- **Password Reset** functionality
- **Refresh Token** rotation
- **Session Management** across multiple devices

### Security Features
- **Two-Factor Authentication (2FA)** with TOTP and backup codes
- **Rate Limiting** on all sensitive endpoints
- **Account Lockout** after failed login attempts
- **Password Strength** validation
- **Device Fingerprinting** for security monitoring
- **JWT Token** blacklisting
- **Secure Headers** and CORS protection

### Advanced Features
- **Role-Based Access Control** (Admin, Moderator, User)
- **Account Status Management** (Active, Pending, Suspended, Deactivated)
- **Login History** tracking
- **Session Management** with device information
- **Email Notifications** for security events
- **Comprehensive Logging** and monitoring

### Admin Features
- **User Management** (view, update, delete users)
- **Role Management** (assign/change user roles)
- **Account Status Control** (activate, suspend, deactivate accounts)
- **Authentication Statistics** and analytics
- **Session Monitoring** across all users

## 🛠️ Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: MongoDB 7.0+
- **Cache/Session Store**: Redis 7.0+
- **Authentication**: JWT with refresh tokens
- **2FA**: TOTP (Google Authenticator compatible)
- **Email**: Nodemailer
- **Validation**: Express Validator
- **Rate Limiting**: Express Rate Limit with Redis store
- **API Documentation**: Swagger/OpenAPI 3.0
- **Security**: Helmet.js, CORS, XSS protection
- **Logging**: Winston
- **Process Management**: PM2 (production)

## 📋 Prerequisites

- Node.js 18.0.0 or higher
- MongoDB 7.0 or higher
- Redis 7.0 or higher
- SMTP server for email functionality

## 🚀 Quick Start

### 1. Clone the repository
```bash
git clone https://github.com/your-username/auth-api.git
cd auth-api
```

### 2. Install dependencies
```bash
npm install
```

### 3. Environment Setup
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
NODE_ENV=development
PORT=5000

# Database
MONGODB_URI=mongodb://localhost:27017/auth_db
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT Secrets (generate strong secrets)
JWT_ACCESS_SECRET=your_super_secret_access_key_here
JWT_REFRESH_SECRET=your_super_secret_refresh_key_here
JWT_EMAIL_SECRET=your_super_secret_email_key_here

# Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=noreply@yourapp.com

# Frontend URL
FRONTEND_URL=http://localhost:3000
```

### 4. Start the development server
```bash
npm run dev
```

### 5. Access the API
- **API Base URL**: http://localhost:5000/api
- **API Documentation**: http://localhost:5000/api-docs
- **Health Check**: http://localhost:5000/health



## 🐳 Docker Deployment

### Using Docker Compose (Recommended)
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Manual Docker Build
```bash
# Build image
docker build -t auth-api .

# Run container
docker run -p 5000:5000 --env-file .env auth-api
```

## 📚 API Documentation

### Authentication Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/register` | Register new user | ❌ |
| POST | `/api/auth/login` | Login user | ❌ |
| POST | `/api/auth/verify-2fa` | Complete 2FA login | ❌ |
| POST | `/api/auth/refresh-token` | Refresh access token | ❌ |
| POST | `/api/auth/logout` | Logout user | ✅ |
| POST | `/api/auth/logout-all` | Logout from all devices | ✅ |
| GET | `/api/auth/verify-email/:token` | Verify email address | ❌ |
| POST | `/api/auth/resend-verification` | Resend verification email | ❌ |
| POST | `/api/auth/forgot-password` | Request password reset | ❌ |
| POST | `/api/auth/reset-password` | Reset password | ❌ |
| POST | `/api/auth/change-password` | Change password | ✅ |

### Profile Management

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/auth/me` | Get current user info | ✅ |
| GET | `/api/auth/profile` | Get user profile | ✅ |
| PUT | `/api/auth/profile` | Update user profile | ✅ |
| POST | `/api/auth/deactivate` | Deactivate account | ✅ |

### Two-Factor Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/auth/2fa/setup` | Get 2FA setup info | ✅ |
| POST | `/api/auth/2fa/enable` | Enable 2FA | ✅ |
| POST | `/api/auth/2fa/disable` | Disable 2FA | ✅ |
| POST | `/api/auth/2fa/backup-codes` | Generate backup codes | ✅ |
| GET | `/api/auth/2fa/status` | Get 2FA status | ✅ |

### Session Management

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/auth/sessions` | Get active sessions | ✅ |
| DELETE | `/api/auth/sessions/:sessionId` | Revoke session | ✅ |

### Admin Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/auth/admin/users` | Get all users | ✅ (Admin) |
| PATCH | `/api/auth/admin/users/:userId/status` | Update user status | ✅ (Admin) |
| PATCH | `/api/auth/admin/users/:userId/role` | Update user role | ✅ (Admin) |
| DELETE | `/api/auth/admin/users/:userId` | Delete user | ✅ (Admin) |
| GET | `/api/auth/admin/stats` | Get auth statistics | ✅ (Admin) |

## 🔒 Security Features

### Password Security
- Minimum 8 characters with complexity requirements
- Bcrypt hashing with configurable rounds
- Password history prevention
- Secure password reset with time-limited tokens

### Rate Limiting
- Login attempts: 5 per 15 minutes
- Registration: 3 per hour
- Password reset: 3 per hour
- Email verification: 5 per hour
- 2FA attempts: 10 per 5 minutes

### Account Security
- Account lockout after 5 failed login attempts
- Email verification required for new accounts
- Suspicious login detection and notifications
- Device fingerprinting for session tracking

### Token Security
- Short-lived access tokens (15 minutes)
- Secure refresh token rotation
- Token blacklisting for immediate revocation
- JWT with secure algorithms (HS256)

### Data Protection
- Input validation and sanitization
- XSS protection
- CSRF protection
- SQL injection prevention
- MongoDB injection protection

## 📊 Monitoring & Logging

### Winston Logging
- Structured JSON logging in production
- Different log levels (error, warn, info, debug)
- Separate log files for different modules
- Security event logging
- Performance metrics logging

### Health Monitoring
- `/health` endpoint for health checks
- Database connection monitoring
- Redis connection monitoring
- Memory and CPU usage tracking

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run linting
npm run lint

# Run security audit
npm audit
```

## 📈 Performance

### Optimizations
- Redis caching for session storage
- Database query optimization with proper indexes
- Connection pooling for MongoDB
- Efficient JWT token validation
- Rate limiting to prevent abuse

### Scalability
- Stateless authentication with JWT
- Redis cluster support for high availability
- MongoDB replica set compatibility
- Load balancer ready architecture
- Docker containerization for easy scaling

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment mode | `development` | ✅ |
| `PORT` | Server port | `5000` | ❌ |
| `MONGODB_URI` | MongoDB connection string | - | ✅ |
| `REDIS_HOST` | Redis host | `localhost` | ✅ |
| `REDIS_PORT` | Redis port | `6379` | ❌ |
| `JWT_ACCESS_SECRET` | JWT access token secret | - | ✅ |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | - | ✅ |
| `JWT_ACCESS_EXPIRE` | Access token expiry | `15m` | ❌ |
| `JWT_REFRESH_EXPIRE` | Refresh token expiry | `7d` | ❌ |
| `EMAIL_HOST` | SMTP host | - | ✅ |
| `EMAIL_PORT` | SMTP port | `587` | ❌ |
| `EMAIL_USER` | SMTP username | - | ✅ |
| `EMAIL_PASS` | SMTP password | - | ✅ |
| `FRONTEND_URL` | Frontend application URL | - | ✅ |

## 🚀 Production Deployment

### 1. Environment Setup
- Set `NODE_ENV=production`
- Use strong, unique secrets for JWT tokens
- Configure proper SMTP settings
- Set up SSL certificates
- Configure reverse proxy (Nginx)

### 2. Database Setup
- Use MongoDB Atlas or managed MongoDB service
- Set up Redis cluster for high availability
- Configure proper backup strategies
- Set up monitoring and alerting

### 3. Security Hardening
- Use HTTPS everywhere
- Set up proper firewall rules
- Configure rate limiting at reverse proxy level
- Set up log monitoring and alerting
- Regular security audits and updates

### 4. Monitoring
- Set up application performance monitoring (APM)
- Configure log aggregation (ELK stack)
- Set up uptime monitoring
- Configure alert notifications

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- Create an issue in the GitHub repository
- Check the API documentation at `/api-docs`
- Review the logs for debugging information

## 🏆 Features Checklist

- ✅ User registration with email verification
- ✅ Secure login with JWT tokens
- ✅ Two-factor authentication (TOTP)
- ✅ Password reset functionality
- ✅ Session management
- ✅ Role-based access control
- ✅ Rate limiting
- ✅ Account lockout protection
- ✅ Comprehensive logging
- ✅ API documentation (Swagger)
- ✅ Docker support
- ✅ Production-ready configuration
- ✅ Security hardening
- ✅ Admin panel functionality
- ✅ Email notifications
- ✅ Device tracking
- ✅ Refresh token rotation
- ✅ Account deactivation
- ✅ Statistics and monitoring
```

This completes the production-ready authentication API with all the requested features. The system includes:

## 🎯 **Key Features Implemented:**

1. **Complete Authentication Flow**
   - Registration with email verification
   - Login with 2FA support
   - Password reset and change
   - Refresh token rotation

2. **Advanced Security**
   - Rate limiting on all endpoints
   - Account lockout protection
   - JWT token blacklisting
   - Device fingerprinting
   - Password strength validation

3. **Two-Factor Authentication**
   - TOTP setup with QR codes
   - Backup codes generation
   - Multiple verification methods

4. **Session Management**
   - Multi-device session tracking
   - Session revocation
   - Device information logging

5. **Admin Features**
   - User management
   - Role assignment
   - Account status control
   - Authentication statistics

6. **Production Features**
   - Comprehensive logging with Winston
   - Swagger API documentation
   - Docker containerization
   - Error handling and validation
   - Redis caching
   - MongoDB with proper indexing

The API is fully production-ready with proper folder structure, security measures, comprehensive error handling, and all modern authentication features you'd expect in a large-scale application.
