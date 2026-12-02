import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { prefillFromQuery, validateContact } from '../contactForm';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { name: 'Rohan Shah', email: 'rohan@artbid.test' } }) }));
vi.mock('@/hooks/usePageMeta', () => ({ usePageMeta: () => {} }));
vi.mock('../api', () => ({ contactApi: { send: vi.fn(async () => ({ received: true })) } }));

afterEach(() => vi.clearAllMocks());

describe('contact form rules', () => {
  const ok = { name: 'Asha', email: 'asha@example.com', topic: 'general', message: 'A question about my winning bid, please.' };

  it('accepts a complete message', () => {
    expect(validateContact(ok)).toEqual({});
  });

  it('explains what is missing', () => {
    const errors = validateContact({ name: 'A', email: 'nope', topic: 'other', message: 'short' });
    expect(Object.keys(errors).sort()).toEqual(['email', 'message', 'name', 'topic']);
  });

  it('pre-fills topic and reference from a link, ignoring unknown topics', () => {
    expect(prefillFromQuery(new URLSearchParams('topic=payment&ref=pay_Abc123'))).toEqual({
      topic: 'payment',
      reference: 'pay_Abc123',
    });
    expect(prefillFromQuery(new URLSearchParams('topic=hack'))).toEqual({ topic: 'general', reference: '' });
  });
});

describe('contact page', () => {
  const renderPage = async (url = '/contact') => {
    const { default: ContactPage } = await import('@/pages/info/ContactPage');
    return render(
      <MemoryRouter initialEntries={[url]}>
        <ContactPage />
      </MemoryRouter>
    );
  };

  it('fills in a signed-in user, sends the message with the spam fields, and confirms', async () => {
    const { contactApi } = await import('../api');
    await renderPage('/contact?topic=payment&ref=pay_Abc123');

    expect(screen.getByLabelText(/your name/i)).toHaveValue('Rohan Shah');
    expect(screen.getByLabelText(/^email/i)).toHaveValue('rohan@artbid.test');
    expect(screen.getByRole('radio', { name: 'Payment' })).toBeChecked();

    fireEvent.change(screen.getByLabelText(/^message/i), {
      target: { value: 'My payment went through but the lot is not marked paid.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => expect(screen.getByText(/message sent/i)).toBeInTheDocument());
    expect(contactApi.send).toHaveBeenCalledWith(
      expect.objectContaining({ topic: 'payment', reference: 'pay_Abc123', website: '', openedAt: expect.any(Number) })
    );
  }, 15_000); // the first test loads the page cold, which can pass 5 s while the whole suite runs at once

  it('does not send until the message is long enough', async () => {
    const { contactApi } = await import('../api');
    await renderPage();
    fireEvent.change(screen.getByLabelText(/^message/i), { target: { value: 'Too short' } });
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));
    expect(await screen.findByText(/at least 20 characters/i)).toBeInTheDocument();
    expect(contactApi.send).not.toHaveBeenCalled();
  });
});
