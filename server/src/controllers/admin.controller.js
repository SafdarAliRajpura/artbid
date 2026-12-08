import { ok } from '../utils/respond.js';
import * as admin from '../services/admin.service.js';
import * as detail from '../services/adminDetail.service.js';
import * as site from '../services/site.service.js';
import * as threeD from '../services/admin3d.service.js';
import { exportCsv, health as healthReport } from '../services/adminExport.service.js';
import { AUCTION_STATUS, PAYMENT_STATUS } from '../config/constants.js';

/** /api/admin/* — admins only (enforced by the router). Thin: the work is in admin.service. */

const page = (res, { items, meta }) => ok(res, items, meta);

export const overview = async (req, res) => ok(res, await admin.overview({ days: req.valid.query.days }));
export const activity = async (req, res) => ok(res, await admin.recentActivity({ limit: req.valid.query.limit }));
export const liveFloor = async (req, res) => ok(res, await admin.liveFloor());

export const listAuctions = async (req, res) => page(res, await admin.listAuctions(req.valid.query));
export const cancelAuction = async (req, res) =>
  ok(res, await admin.cancelAuction(req.user, req.valid.params.id, req.valid.body.reason));

export const listUsers = async (req, res) => page(res, await admin.listUsers(req.valid.query));
export const setUserActive = async (req, res) =>
  ok(res, await admin.setUserActive(req.user, req.valid.params.id, req.valid.body));

export const listArtworks = async (req, res) => page(res, await admin.listArtworks(req.valid.query));
export const setArtworkHidden = async (req, res) =>
  ok(res, await admin.setArtworkHidden(req.user, req.valid.params.id, req.valid.body));

export const listPayments = async (req, res) => page(res, await admin.listPayments(req.valid.query));
export const refundPayment = async (req, res) => ok(res, await admin.refund(req.user, req.valid.params.id, req.valid.body));

export const listMessages = async (req, res) => page(res, await admin.listMessages(req.valid.query));
export const setMessageHandled = async (req, res) =>
  ok(res, await admin.setMessageHandled(req.user, req.valid.params.id, req.valid.body));

export const listActions = async (req, res) => page(res, await admin.listActions(req.valid.query));

export const userDetail = async (req, res) => ok(res, await detail.userDetail(req.valid.params.id));
export const auctionDetail = async (req, res) => ok(res, await detail.auctionDetail(req.valid.params.id));
export const paymentDetail = async (req, res) => ok(res, await detail.paymentDetail(req.valid.params.id));
export const search = async (req, res) => ok(res, await detail.search(req.valid.query.q));

export const setArtistVerified = async (req, res) =>
  ok(res, await admin.setArtistVerified(req.user, req.valid.params.id, req.valid.body));
export const remindAuction = async (req, res) => ok(res, await admin.remindAuction(req.user, req.valid.params.id));
export const remindOverdue = async (req, res) => ok(res, await admin.remindOverdue(req.user));
export const passToRunnerUp = async (req, res) =>
  ok(res, await admin.passToRunnerUp(req.user, req.valid.params.id, req.valid.body.reason));

export const getSite = async (_req, res) => ok(res, await site.adminSite());
export const updateCuration = async (req, res) => ok(res, await site.updateCuration(req.user, req.valid.body));
export const postAnnouncement = async (req, res) => ok(res, await site.postAnnouncement(req.user, req.valid.body));
export const removeAnnouncement = async (req, res) => ok(res, await site.removeAnnouncement(req.user));

export const health = async (_req, res) => ok(res, await healthReport());

/** GET /admin/export/:kind — a CSV download of the list, with the page's filters. */
export async function exportList(req, res) {
  const { kind } = req.valid.params;
  const query = { ...req.valid.query };
  const allowed = kind === 'payments' ? Object.values(PAYMENT_STATUS) : Object.values(AUCTION_STATUS);
  query.status = query.status ? query.status.split(',').filter((s) => allowed.includes(s)) : undefined;
  if (!query.status?.length) query.status = undefined;
  const { csv, filename } = await exportCsv(kind, query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
}

export const constellation = async (req, res) => ok(res, await threeD.constellation({ days: req.valid.query.days }));
export const bidHeatmap = async (req, res) => ok(res, await threeD.bidHeatmap({ days: req.valid.query.days }));
export const auctionClock = async (_req, res) => ok(res, await threeD.auctionClock());
export const moneyFlow = async (req, res) => ok(res, await threeD.moneyFlow({ days: req.valid.query.days }));
