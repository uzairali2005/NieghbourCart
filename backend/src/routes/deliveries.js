import { Router } from 'express';
import * as deliveries from '../services/deliveryService.js';

const router = Router();

router.get('/my', async (req, res) => {
  res.json({ success: true, data: await deliveries.myDeliveries(req.user.user_id) });
});
router.get('/history', async (req, res) => {
  res.json({ success: true, data: await deliveries.myHistory(req.user.user_id) });
});
router.patch('/:id/status', async (req, res) => {
  await deliveries.updateStatus(req.params.id, req.body ?? {}, req.user.user_id);
  res.json({ success: true, message: 'Updated.' });
});
router.post('/:id/failure', async (req, res) => {
  await deliveries.reportFailure(req.params.id, req.body?.reason, req.user.user_id);
  res.json({ success: true, message: 'Problem reported.' });
});

export default router;
