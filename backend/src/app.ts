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

  // Middleware
  app.use(
    cors({
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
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
