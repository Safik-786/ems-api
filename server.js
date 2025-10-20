import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import apiRoutes from './src/routes/index.routes.js'
import connectDB from './src/config/database.js';
import connectRedis from './src/config/redis.js';
import { swaggerOptions } from './src/config/swagger.js';
import authRoutes from './src/routes/auth.routes.js';
import { logger } from './src/utils/logger.js';
import { errorHandler } from './src/middleware/errorHandler.js';

import { resolveTenant } from './src/middleware/tenantResolver.js';


const app = express();
const PORT = process.env.PORT || 5000;

// Connect to databases
connectDB();
connectRedis();

// Security middleware
app.use(helmet());


const allowedOrigins = [
  'http://localhost:4200',
  'http://127.0.0.1:4200',
  process.env.FRONTEND_URL
];

app.use(resolveTenant);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));


// app.use(cors({
//   origin: process.env.FRONTEND_URL,
//   credentials: true
// }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Data sanitization
app.use(mongoSanitize());

// Swagger documentation
const specs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

// Routes
// app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);


// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV 
  });
});

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    success: false, 
    message: 'Route not found' 
  });
});

// Global error handler
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Rejection:', err);
  process.exit(1);
});

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`API Documentation available at http://localhost:${PORT}/api-docs`);
});

export default app;








// // server.js - Main application file
// import express from 'express';
// import cors from 'cors';
// import helmet from 'helmet';
// import mongoose from 'mongoose';
// import dotenv from 'dotenv';
// import redisClient from './src/config/redis.js';

// // Import routes
// import authRoutes from './src/routes/authRoutes.js'; // Your existing auth routes
// import apiRoutes from './src/routes/index.js'; // Phase 1 routes

// // Import middleware
// import { resolveTenant } from './src/middleware/tenantResolver.js';
// import { errorHandler } from './src/middleware/errorHandler.js';

// dotenv.config();

// const app = express();
// const PORT = process.env.PORT || 5000;

// // Middleware
// app.use(helmet());
// app.use(cors({
//   origin: process.env.CORS_ORIGIN || '*',
//   credentials: true
// }));
// app.use(express.json({ limit: '10mb' }));
// app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// // Tenant resolver middleware (applies to all routes)
// app.use(resolveTenant);

// // Health check
// app.get('/health', (req, res) => {
//   res.status(200).json({
//     success: true,
//     message: 'Server is running',
//     timestamp: new Date().toISOString()
//   });
// });

// // Routes
// app.use('/api/auth', authRoutes); // Your existing auth routes
// app.use('/api', apiRoutes); // Phase 1 routes

// // 404 handler
// app.use((req, res) => {
//   res.status(404).json({
//     success: false,
//     message: 'Route not found',
//     errors: []
//   });
// });

// // Error handler
// app.use(errorHandler);

// // Database connection
// mongoose
//   .connect(process.env.MONGODB_URI, {
//     useNewUrlParser: true,
//     useUnifiedTopology: true,
//   })
//   .then(() => {
//     console.log('✅ MongoDB connected successfully');
    
//     // Start server
//     app.listen(PORT, () => {
//       console.log(`🚀 Server running on port ${PORT}`);
//       console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
//     });
//   })
//   .catch((error) => {
//     console.error('❌ MongoDB connection error:', error);
//     process.exit(1);
//   });

// // Graceful shutdown
// process.on('SIGTERM', async () => {
//   console.log('👋 SIGTERM received, shutting down gracefully');
//   await mongoose.connection.close();
//   await redisClient.quit();
//   process.exit(0);
// });

// process.on('SIGINT', async () => {
//   console.log('👋 SIGINT received, shutting down gracefully');
//   await mongoose.connection.close();
//   await redisClient.quit();
//   process.exit(0);
// });

// export default app;

// // src/middleware/errorHandler.js
// export const errorHandler = (err, req, res, next) => {
//   console.error('Error:', err);

//   // Mongoose validation error
//   if (err.name === 'ValidationError') {
//     const errors = Object.values(err.errors).map(e => e.message);
//     return res.status(400).json({
//       success: false,
//       message: 'Validation error',
//       errors
//     });
//   }

//   // Mongoose duplicate key error
//   if (err.code === 11000) {
//     const field = Object.keys(err.keyPattern)[0];
//     return res.status(400).json({
//       success: false,
//       message: 'Duplicate entry',
//       errors: [`${field} already exists`]
//     });
//   }

//   // Mongoose cast error
//   if (err.name === 'CastError') {
//     return res.status(400).json({
//       success: false,
//       message: 'Invalid ID format',
//       errors: [err.message]
//     });
//   }

//   // JWT errors
//   if (err.name === 'JsonWebTokenError') {
//     return res.status(401).json({
//       success: false,
//       message: 'Invalid token',
//       errors: []
//     });
//   }

//   if (err.name === 'TokenExpiredError') {
//     return res.status(401).json({
//       success: false,
//       message: 'Token expired',
//       errors: []
//     });
//   }

//   // Default error
//   res.status(err.statusCode || 500).json({
//     success: false,
//     message: err.message || 'Internal server error',
//     errors: [err.message || 'Something went wrong']
//   });
// };
