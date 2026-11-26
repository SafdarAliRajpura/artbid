import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BidForm } from '@/features/auctions/BidForm';

const auction = { nextMinBid: 32000, minIncrement: 500 };

describe('BidForm', () => {
  it('starts at the minimum bid and offers quick amounts', () => {
    render(<BidForm auction={auction} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/your bid/i)).toHaveValue('32000');
    expect(screen.getByRole('button', { name: '₹33,000' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '₹34,500' })).toBeInTheDocument();
  });

  it('blocks a bid below the minimum without calling the API', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<BidForm auction={auction} onSubmit={onSubmit} />);

    const input = screen.getByLabelText(/your bid/i);
    await user.clear(input);
    await user.type(input, '31000');
    await user.click(screen.getByRole('button', { name: /place bid/i }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Bid at least ₹32,000');
  });

  it('submits the chosen quick amount', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<BidForm auction={auction} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: '₹33,000' }));
    await user.click(screen.getByRole('button', { name: /place bid/i }));

    expect(onSubmit).toHaveBeenCalledWith(33000);
  });

  it('keeps the reason on screen when someone else bid first', async () => {
    const user = userEvent.setup();
    const conflict = Object.assign(new Error('Bid must be at least ₹32,500.'), { status: 409 });
    const onSubmit = vi.fn().mockRejectedValue(conflict);
    const { rerender } = render(<BidForm auction={auction} onSubmit={onSubmit} onConflict={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /place bid/i }));
    // The room reloads and the minimum moves up — this used to wipe the message.
    rerender(<BidForm auction={{ ...auction, nextMinBid: 32500 }} onSubmit={onSubmit} onConflict={vi.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Bid must be at least ₹32,500.');
    expect(screen.getByLabelText(/your bid/i)).toHaveValue('32500');
  });

  it('re-checks the auction when a bid times out instead of guessing', async () => {
    const user = userEvent.setup();
    const onConflict = vi.fn();
    const timeout = Object.assign(new Error('waking'), { status: 0, transient: true });
    render(<BidForm auction={auction} onSubmit={vi.fn().mockRejectedValue(timeout)} onConflict={onConflict} />);

    await user.click(screen.getByRole('button', { name: /place bid/i }));
    expect(onConflict).toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn't confirm your bid/i);
  });

  it('is disabled while the user is already the highest bidder', () => {
    render(<BidForm auction={auction} onSubmit={vi.fn()} disabled />);
    expect(screen.getByRole('button', { name: /highest bidder/i })).toBeDisabled();
  });
});
