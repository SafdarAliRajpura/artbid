import mongoose from 'mongoose';
import { paginate } from './respond.js';

/**
 * Keyset paging for newest-first feeds sorted by { createdAt: -1, _id: -1 }. "Load more" asks for
 * the items before the last one it has, so items added or removed in the meantime can't shift the
 * pages (page numbers would repeat or skip them).
 */
export const cursorOf = (doc) => `${new Date(doc.createdAt).getTime()}_${doc._id}`;

/** The filter for items strictly older than the cursor (validated as `<ms>_<objectId>`). */
export function olderThan(cursor) {
  const [ms, id] = cursor.split('_');
  const at = new Date(Number(ms));
  return { $or: [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: new mongoose.Types.ObjectId(id) } }] };
}

/**
 * Runs a feed query: page-numbered for the first page (and old clients), by cursor once `before`
 * is given. `find(filter)` must return an un-awaited query; one extra row tells whether more exist.
 * Returns { items, meta } where meta adds `nextCursor` (null at the end) to the usual paging fields.
 */
export async function feedPage({ find, count, filter, page, limit, before }) {
  const where = before ? { $and: [filter, olderThan(before)] } : filter;
  let query = find(where).sort({ createdAt: -1, _id: -1 });
  if (!before) query = query.skip((page - 1) * limit);
  const [rows, total] = await Promise.all([query.limit(limit + 1), count(filter)]);
  const items = rows.slice(0, limit);
  return {
    items,
    meta: {
      ...paginate({ page, limit, total }),
      nextCursor: rows.length > limit ? cursorOf(items[items.length - 1]) : null,
    },
  };
}
