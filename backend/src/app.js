import express from 'express';
import { fileURLToPath } from 'node:url';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from './config/db.js';
import authRoutes from './routes/auth.js';
import { adminRoutes, riderRoutes } from './routes/areas.js';
import { requireLogin, requireRole } from './middleware/auth.js';
import recordRoutes from './routes/records.js';
import riderAccountRoutes from './routes/riders.js';
import orderRoutes from './routes/orders.js';
import deliveryRoutes from './routes/deliveries.js';
import paymentRoutes from './routes/payments.js';
import dashboardRoutes from './routes/dashboard.js';
import priceRoutes from './routes/prices.js';
import reportRoutes from './routes/reports.js';
import notificationRoutes from './routes/notifications.js';

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('Set SESSION_SECRET (at least 32 characters) in backend/.env');
}

const PgStore = connectPgSimple(session);
const isProduction = process.env.NODE_ENV === 'production';

export const app = express();
if (isProduction) app.set('trust proxy', 1); // needed for secure cookies behind a host's proxy

app.use(express.json({ limit: '100kb' }));
app.use(session({
  name: 'nc.sid',
  store: new PgStore({ pool }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
  },
}));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/rider', riderRoutes);

// Admin only
const adminOnly = [requireLogin, requireRole('Admin')];
app.use('/api/riders', adminOnly, riderAccountRoutes);
app.use('/api/orders', adminOnly, orderRoutes);
app.use('/api/dashboard', adminOnly, dashboardRoutes);
app.use('/api/prices', adminOnly, priceRoutes);
app.use('/api/reports', adminOnly, reportRoutes);
app.use('/api/deliveries', requireLogin, requireRole('Rider'), deliveryRoutes);
app.use('/api/notifications', requireLogin, requireRole('Rider'), notificationRoutes);
app.use('/api/payments', requireLogin, paymentRoutes); // roles are checked per route
for (const [name, router] of Object.entries(recordRoutes)) {
  app.use(`/api/${name}`, adminOnly, router);
}

// When deployed, the backend also serves the built React app (same address)
if (isProduction) {
  const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
  app.use(express.static(dist));
  app.get('/{*page}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile('index.html', { root: dist });
  });
}

// Last: handle errors without showing internal details to the user
app.use((err, req, res, next) => {
  if (err.code === '23505') {
    return res.status(409).json({ success: false, message: 'This is already saved (duplicate).' });
  }
  if (err.code === '23503' && req.method === 'DELETE') {
    return res.status(409).json({
      success: false,
      message: 'This cannot be deleted because it is part of past orders. Set it to Inactive instead, if it has that option.',
    });
  }
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    message: err.expose ? err.message
      : status < 500 ? 'The request was not valid.' : 'Something went wrong.',
  });
});
