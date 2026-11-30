import { created } from '../utils/respond.js';
import { submitContact } from '../services/contact.service.js';

/** POST /contact — a message from the contact form (anyone; signed-in users are linked). */
export async function contactController(req, res) {
  const { result } = await submitContact({ body: req.valid.body, user: req.user, ip: req.ip });
  created(res, result); // the emails finish in the background
}
