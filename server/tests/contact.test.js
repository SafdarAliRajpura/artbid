import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// a fake mail sender: tests never send real email
vi.mock('../src/services/email.service.js', () => ({ sendEmail: vi.fn(async () => ({ sent: true })) }));

const { sendEmail } = await import('../src/services/email.service.js');
const { ContactMessage } = await import('../src/models/index.js');
const { looksLikeSpam } = await import('../src/services/contact.service.js');
const { app, createUser, loginAgent } = await import('./helpers.js');

let ipCounter = 0;
/** Each test posts from its own address so the hourly limit doesn't leak between tests. */
const post = (body, { agent = request(app), ip } = {}) =>
  agent
    .post('/api/contact')
    .set('X-Forwarded-For', ip ?? `203.0.113.${(ipCounter += 1)}`)
    .send(body);

const valid = (extra = {}) => ({
  name: 'Asha Verma',
  email: 'Asha@Example.com',
  topic: 'payment',
  reference: 'pay_TestRef123',
  message: 'I paid for my lot but the page still says awaiting payment.',
  openedAt: Date.now() - 20_000,
  ...extra,
});

beforeEach(() => sendEmail.mockClear());

describe('contact form', () => {
  it('saves the message, emails the inbox with Reply-To, and acknowledges the sender', async () => {
    const res = await post(valid()).expect(201);
    expect(res.body.data).toEqual({ received: true });

    await vi.waitFor(async () => expect(await ContactMessage.findOne()).toMatchObject({ status: 'emailed' }));
    const saved = await ContactMessage.findOne();
    expect(saved).toMatchObject({ name: 'Asha Verma', email: 'asha@example.com', topic: 'payment' });

    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(2));
    const [inbox, ack] = sendEmail.mock.calls.map(([arg]) => arg);
    expect(inbox).toMatchObject({ to: 'inbox@artbid.test', replyTo: 'Asha Verma <asha@example.com>' });
    expect(inbox.subject).toBe('[ArtBid contact] Payment: Asha Verma');
    expect(inbox.text).toContain('Reference: pay_TestRef123');
    expect(ack).toMatchObject({ to: 'asha@example.com', subject: 'We received your message: ArtBid' });
  });

  it('links the message to the account when signed in', async () => {
    const { user } = await createUser();
    const agent = await loginAgent(user);
    await post(valid({ email: user.email }), { agent }).expect(201);
    expect(String((await ContactMessage.findOne()).user)).toBe(String(user._id));
    await vi.waitFor(async () => expect((await ContactMessage.findOne()).status).toBe('emailed'));
  });

  it('escapes HTML so a message cannot inject markup into the email', async () => {
    await post(valid({ message: '<img src=x onerror=alert(1)> please <b>help</b> with my payment' })).expect(201);
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalled());
    const [inbox] = sendEmail.mock.calls[0];
    expect(inbox.html).not.toContain('<img src=x');
    expect(inbox.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('rejects bad input with field messages', async () => {
    const res = await post(valid({ email: 'not-an-email', message: 'too short', topic: 'other', name: 'A\nBcc: x@y.z' })).expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'message', 'topic', 'name']));
    expect(await ContactMessage.countDocuments()).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('quietly drops bots: a filled hidden field or an instant submission', async () => {
    await post(valid({ website: 'http://spam.example' })).expect(201);
    await post(valid({ openedAt: Date.now() - 500 })).expect(201);
    expect(await ContactMessage.countDocuments()).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(looksLikeSpam({ website: '', openedAt: 0 })).toBe(false);
  });

  it('keeps the message when the email fails', async () => {
    sendEmail.mockRejectedValueOnce(new Error('SMTP down'));
    await post(valid()).expect(201);
    await vi.waitFor(async () => expect(await ContactMessage.findOne()).toMatchObject({ status: 'email_failed' }));
  });

  it('answers before the emails finish (mail servers can be slow)', async () => {
    let release;
    sendEmail.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    await post(valid()).expect(201); // answered while the email is still "sending"
    expect(await ContactMessage.findOne()).toMatchObject({ status: 'new' });
    release({ sent: true });
    await vi.waitFor(async () => expect(await ContactMessage.findOne()).toMatchObject({ status: 'emailed' }));
  });

  it('allows 5 messages an hour from one network, and typos do not count', async () => {
    const ip = '198.51.100.7';
    await post(valid({ email: 'oops' }), { ip }).expect(400);
    for (let i = 0; i < 5; i += 1) await post(valid(), { ip }).expect(201);
    const res = await post(valid(), { ip }).expect(429);
    expect(res.body.error.message).toMatch(/wait/i);
  });
});
