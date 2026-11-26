import { Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginate } from '../utils/respond.js';

const unreadCountFor = (userId) => Notification.countDocuments({ user: userId, readAt: null });

export async function listNotifications(req, res) {
  const { unread, type, page, limit } = req.valid.query;
  const filter = { user: req.user._id };
  if (unread) filter.readAt = null;
  if (type) filter.type = type;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments(filter),
    unreadCountFor(req.user._id),
  ]);

  ok(res, items, { ...paginate({ page, limit, total }), unreadCount });
}

export async function getUnreadCount(req, res) {
  ok(res, { unreadCount: await unreadCountFor(req.user._id) });
}

export async function markNotificationRead(req, res) {
  const notification = await Notification.findOne({ _id: req.valid.params.id, user: req.user._id });
  if (!notification) throw ApiError.notFound('Notification not found');

  if (!notification.readAt) {
    notification.readAt = new Date();
    await notification.save();
  }
  ok(res, notification);
}

export async function markAllNotificationsRead(req, res) {
  const result = await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  ok(res, { updated: result.modifiedCount });
}
