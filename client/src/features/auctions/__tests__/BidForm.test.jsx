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

  it('is disabled while the user is already the highest bidder', () => {
    render(<BidForm auction={auction} onSubmit={vi.fn()} disabled />);
    expect(screen.getByRole('button', { name: /highest bidder/i })).toBeDisabled();
  });
});
