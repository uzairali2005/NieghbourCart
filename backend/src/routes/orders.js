import { Router } from 'express';
import * as orders from '../services/orderService.js';
import { assignRider } from '../services/deliveryService.js';
import { notifyRider } from '../services/pushService.js';
import { whatsappLink } from '../services/whatsappService.js';

const router = Router();
const sendOrder = async (res, orderId, status = 200) =>
  res.status(status).json({ success: true, data: await orders.getOrder(orderId) });

router.get('/', async (req, res) => {
  res.json({ success: true, data: await orders.listOrders(req.query) });
});
router.get('/:id', (req, res) => sendOrder(res, req.params.id));
router.get('/:id/whatsapp', async (req, res) => res.redirect(await whatsappLink(req.params.id)));
router.post('/', async (req, res) => {
  const orderId = await orders.createOrder(req.body ?? {}, req.user.user_id);
  await sendOrder(res, orderId, 201);
});
router.put('/:id', async (req, res) => {
  await orders.updateOrder(req.params.id, req.body ?? {}, req.user.user_id);
  await sendOrder(res, req.params.id);
});
router.post('/:id/confirm', async (req, res) => {
  await orders.confirmOrder(req.params.id, req.body?.customer_agreed, req.user.user_id);
  await sendOrder(res, req.params.id);
});
router.post('/:id/cancel', async (req, res) => {
  await orders.cancelOrder(req.params.id, req.body ?? {}, req.user.user_id);
  await sendOrder(res, req.params.id);
});

router.post('/:id/assign', async (req, res) => {
  await assignRider(req.params.id, req.body?.rider_id, req.user.user_id);
  // Not awaited: the Admin should not wait, and a failed notification must not undo the assignment
  notifyRider(Number(req.params.id)).catch((err) => console.error('Notification failed:', err.message));
  await sendOrder(res, req.params.id);
});

export default router;
