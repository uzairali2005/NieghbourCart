import express from 'express';
import { fileURLToPath } from 'node:url';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from './config/db.js';
import authRoutes from './routes/auth.js';
import { adminRoutes, riderRoutes } from './routes/areas.js';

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
  console.error(err);
  const status = err.status ?? 500;
  res.status(status).json({
    success: false,
    message: status < 500 ? 'The request was not valid.' : 'Something went wrong.',
  });
});