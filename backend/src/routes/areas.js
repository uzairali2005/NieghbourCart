import { Router } from 'express';
import { requireLogin, requireRole } from '../middleware/auth.js';

// Small test routes to prove that roles work. Real features replace these later.
export const adminRoutes = Router();
adminRoutes.use(requireLogin, requireRole('Admin'));
adminRoutes.get('/summary', (req, res) => {
  res.json({ success: true, message: 'Admin area is working.' });
});

export const riderRoutes = Router();
riderRoutes.use(requireLogin, requireRole('Rider'));
riderRoutes.get('/summary', (req, res) => {
  res.json({ success: true, message: 'Rider area is working.' });
});
