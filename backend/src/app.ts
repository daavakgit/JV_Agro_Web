import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import farmersRoutes from './routes/farmers.routes.js';
import purchasesRoutes from './routes/purchases.routes.js';
import inventoryRoutes from './routes/inventory.routes.js';
import processingRoutes from './routes/processing.routes.js';
import workersRoutes from './routes/workers.routes.js';
import workTypesRoutes from './routes/workTypes.routes.js';
import salariesRoutes from './routes/salaries.routes.js';
import advancesRoutes from './routes/advances.routes.js';
import karuppattiRoutes from './routes/karuppatti.routes.js';
import salesRoutes from './routes/sales.routes.js';
import expensesRoutes from './routes/expenses.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import usersRoutes from './routes/users.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import workerPortalRoutes from './routes/workerPortal.routes.js';

export const createApp = () => {
  const app = express();

  // Middleware: Explicit CORS with credentials enabled for host-scoped HttpOnly cookies
  const configuredOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const staticAllowedOrigins = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://jvweb.vercel.app',
    ...configuredOrigins,
  ]);
  const isAllowedOrigin = (origin?: string): boolean => {
    if (!origin) return true;
    if (staticAllowedOrigins.has(origin)) return true;
    try {
      const { hostname, protocol } = new URL(origin);
      if (protocol === 'https:' && hostname.endsWith('.jvweb.vercel.app')) return true;
      if (protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} is not allowed by CORS`));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-JV-Session-Ref',
        'X-JV-CSRF-Token',
      ],
    })
  );

  // Baseline security response headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'healthy',
      app: 'J&V AGRO INDUSTRIES API',
      timestamp: new Date().toISOString(),
    });
  });

  // Mount API modules
  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/farmers', farmersRoutes);
  app.use('/api/purchases', purchasesRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/processing', processingRoutes);
  app.use('/api/workers', workersRoutes);
  app.use('/api/work-types', workTypesRoutes);
  app.use('/api/salaries', salariesRoutes);
  app.use('/api/advances', advancesRoutes);
  app.use('/api/karuppatti', karuppattiRoutes);
  app.use('/api/sales', salesRoutes);
  app.use('/api/expenses', expensesRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/worker-portal', workerPortalRoutes);

  // Fallback 404
  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'API route not found' });
  });

  // Error handling middleware
  app.use(errorHandler);

  return app;
};

export default createApp;
