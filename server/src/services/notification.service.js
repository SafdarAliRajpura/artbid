import { Notification } from '../models/index.js';
import { getIO, userRoom } from '../sockets/index.js';

function push(notification, replacesId = null) {
  const io = getIO();
  if (!io) return;
  io.to(userRoom(notification.user)).emit('notification:new', {
    notification: notification.toJSON(),
    replacesId: replacesId ? String(replacesId) : null,
  });
}

/** Save, then push live to the user's personal room. */
export async function notify({ user, type, title, message = '', link = '', data = {} }) {
  const notification = await Notification.create({ user, type, title, message, link, data });
  push(notification);
  return notification;
}

/**
 * One unread notification per (user, type, auction): a new event replaces the previous
 * unread one and carries a running count, so "outbid ×3" never becomes three rows.
 * `message` may be a function of the count.
 */
export async function notifyCoalesced({ user, type, title, message, link = '', data }) {
  const previous = await Notification.findOneAndDelete({
    user,
    type,
    'data.auctionId': data.auctionId,
    readAt: null,
  });

  const count = previous ? (previous.data?.count ?? 1) + 1 : 1;
  const text = typeof message === 'function' ? message(count) : message;

  const notification = await Notification.create({
    user,
    type,
    title,
    message: text,
    link,
    data: { ...data, count },
  });

  push(notification, previous?._id);
  return notification;
}
