import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { compensationRouter } from './modules/compensation/compensation.routes';
import { csRouter } from './modules/cs/cs.routes';
import { orderRouter } from './modules/order/order.routes';
import { paymentRouter } from './modules/payment/payment.routes';
import { reviewRouter } from './modules/review/review.routes';
import { riderRouter } from './modules/rider/rider.routes';
import { uploadRouter } from './modules/upload/upload.routes';
import { addressRouter } from './modules/user/address.routes';
import { ok } from './utils/http';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(env.uploadDir));

  app.get('/api/health', (_req, res) => {
    ok(res, { status: 'ok', time: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/addresses', addressRouter);
  app.use('/api/orders', orderRouter);
  app.use('/api/payments', paymentRouter);
  app.use('/api/reviews', reviewRouter);
  app.use('/api/compensations', compensationRouter);
  app.use('/api/rider', riderRouter);
  app.use('/api/cs', csRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/uploads', uploadRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
