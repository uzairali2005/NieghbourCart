import { Router } from 'express';
import { changePassword, checkLogin } from '../services/authService.js';
import { requireLogin } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ success: false, message: 'Enter your username and password.' });
  }
  const user = await checkLogin(username, password);
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Login failed. Check your details. After 5 wrong tries, wait 15 minutes.',
    });
  }
  // A new session ID after login protects against session fixation
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = user.user_id;
    res.json({ success: true, data: user });
  });
});

router.post('/logout', requireLogin, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('nc.sid');
    res.json({ success: true, message: 'Logged out.' });
  });
});

router.get('/me', requireLogin, (req, res) => {
  res.json({ success: true, data: req.user });
});

router.post('/password', requireLogin, async (req, res) => {
  const { current_password, new_password } = req.body ?? {};
  await changePassword(req.user, current_password, new_password, req.sessionID);
  res.json({ success: true, message: 'Password changed.' });
});

export default router;
