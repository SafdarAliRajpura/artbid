import { Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/respond.js';
import { feedPage } from '../utils/feedCursor.js';

const unreadCountFor = (userId) => Notification.countDocuments({ user: userId, readAt: null });

export async function listNotifications(req, res) {
  const { unread, type, page, limit, before } = req.valid.query;
  const filter = { user: req.user._id };
  if (unread) filter.readAt = null;
  if (type) filter.type = type;

  const [{ items, meta }, unreadCount] = await Promise.all([
    feedPage({
      find: (where) => Notification.find(where),
      count: (where) => Notification.countDocuments(where),
      filter,
      page,
      limit,
      before,
    }),
    unreadCountFor(req.user._id),
  ]);

  ok(res, items, { ...meta, unreadCount });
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
