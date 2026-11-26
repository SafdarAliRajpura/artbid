import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { idParams } from '../validators/common.js';
import { listNotificationsQuery } from '../validators/notification.schemas.js';
import {
  listNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from '../controllers/notification.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listNotificationsQuery }), listNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all', markAllNotificationsRead); // must come before /:id
router.patch('/:id/read', validate({ params: idParams }), markNotificationRead);

export default router;
