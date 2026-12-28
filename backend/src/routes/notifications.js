import { Router } from 'express';
import * as push from '../services/pushService.js';

const router = Router();

router.get('/key', (req, res) => res.json({ success: true, data: push.publicKey() }));
router.post('/subscribe', async (req, res) => {
  await push.subscribe(req.user.user_id, req.body ?? {});
  res.json({ success: true });
});
router.post('/unsubscribe', async (req, res) => {
  await push.unsubscribe(req.user.user_id, req.body?.endpoint);
  res.json({ success: true });
});

export default router;
