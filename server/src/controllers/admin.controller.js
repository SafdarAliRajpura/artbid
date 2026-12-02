import { ok } from '../utils/respond.js';
import * as admin from '../services/admin.service.js';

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
