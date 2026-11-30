import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import pinoHttp from 'pino-http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { logger } from './utils/logger.js';
import { getAllowedCorsOrigins } from './utils/urlHelper.js';
import publicRoutes from './routes/publicRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import roleRoutes from './routes/roleRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import memberRoutes from './routes/memberRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import subscriptionPlanRoutes from './routes/subscriptionPlanRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import meetingRoutes from './routes/meetingRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import dynamicPageRoutes from './routes/dynamicPageRoutes.js';
import newsRoutes from './routes/newsRoutes.js';
import enquiryRoutes from './routes/enquiryRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import { globalLimiter } from './middleware/rateLimiter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust reverse proxy hops (Vercel edge proxy + Render ingress)
app.set('trust proxy', 2);

// Security Headers with safe CSP
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https://res.cloudinary.com"]
      }
    }
  })
);

// CORS Configuration (driven by ADMIN_URL, WEBSITE_URL, and optional CORS_ORIGINS)
const LOCAL_DEV_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like curl, same-origin, mobile apps) or in whitelist
      const normalizedOrigin = origin ? origin.replace(/\/$/, '') : '';
      const allowedOrigins = getAllowedCorsOrigins();
      if (
        !origin ||
        allowedOrigins.includes(normalizedOrigin) ||
        (process.env.NODE_ENV !== 'production' && LOCAL_DEV_ORIGIN_REGEX.test(normalizedOrigin))
      ) {
        return callback(null, true);
      }
      return callback(new Error('CORS_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  })
);

// Logging Middleware (skip in test environment to keep test output clean)
if (process.env.NODE_ENV !== 'test') {
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.headers['x-request-id'] || crypto.randomUUID()
    })
  );
}

// Request Parsers & Sanitizers
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(mongoSanitize());

// Static Console Assets
const publicStaticPath = path.join(__dirname, '../public');
app.use(express.static(publicStaticPath));

// --- System & Public Endpoints ---
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Root Route: Serve the Interactive Project Workflow Console
app.get('/', (req, res) => {
  res.sendFile(path.join(publicStaticPath, 'index.html'));
});

// PRD Section 4.13 & API.md Section 10: Public Whitelist Endpoints
app.use('/api/v1/public', publicRoutes);

// Rate limiting on API routes
app.use('/api/v1', globalLimiter);

// Module Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/roles', roleRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/members', memberRoutes);
app.use('/api/v1/subscription-plans', subscriptionPlanRoutes);
app.use('/api/v1/subscriptions', subscriptionRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/meetings', meetingRoutes);
app.use('/api/v1/accounts', accountRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/pages', dynamicPageRoutes);
app.use('/api/v1/news', newsRoutes);
app.use('/api/v1/enquiries', enquiryRoutes);
app.use('/api/v1/uploads', uploadRoutes);

// Optional single-server static frontend hosting (set SERVE_CLIENT=true after `npm run build`)
if (process.env.SERVE_CLIENT === 'true') {
  const adminDist = path.resolve(__dirname, '../../client/admin/dist');
  const websiteDist = path.resolve(__dirname, '../../client/website/dist');

  if (fs.existsSync(adminDist)) {
    app.use('/admin', express.static(adminDist));
    app.get('/admin/*', (_req, res) => {
      res.sendFile(path.join(adminDist, 'index.html'));
    });
  }

  if (fs.existsSync(websiteDist)) {
    app.use(express.static(websiteDist));
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) return next();
      return res.sendFile(path.join(websiteDist, 'index.html'));
    });
  }
}

// --- 404 Handler ---
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Cannot ${req.method} ${req.originalUrl}`
    }
  });
});

// --- Global Error Handler ---
app.use((err, req, res, _next) => {
  const statusCode = err.status || err.statusCode || (typeof err.http_code === 'number' ? err.http_code : 500);
  const errorCode = err.code || 'INTERNAL_ERROR';
  const message = (typeof err === 'string' ? err : err.message) || 'An unexpected error occurred.';

  if (statusCode >= 500) {
    logger.error({ err, reqId: req.id }, 'Unhandled server exception');
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message,
      ...(err.details && { details: err.details })
    }
  });
});

export default app;
