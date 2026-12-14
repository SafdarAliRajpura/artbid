import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Card } from '../Card';
import { Chip } from '../Chip';
import { SegmentedControl } from '../SegmentedControl';
import { ArtworkStatusBadge } from '@/features/artworks/ArtworkStatusBadge';
import { auctionStatusOf, isUpcomingLot } from '@/features/artworks/status';

describe('Card sizes', () => {
  it('pairs each size with its radius and padding, and bleed drops the padding', () => {
    const { rerender, container } = render(<Card size="md">x</Card>);
    expect(container.firstChild.className).toMatch(/rounded-2xl/);
    expect(container.firstChild.className).toMatch(/p-5/);
    rerender(<Card size="md" bleed>x</Card>);
    expect(container.firstChild.className).toMatch(/rounded-2xl/);
    expect(container.firstChild.className).not.toMatch(/\bp-5\b/);
    rerender(<Card>x</Card>);
    expect(container.firstChild.className).toMatch(/rounded-xl/);
  });
});

describe('Chip', () => {
  it('is a button by default and can wrap a hidden radio as a label', () => {
    const { rerender } = render(<Chip active>Paid</Chip>);
    expect(screen.getByRole('button', { name: 'Paid' })).toHaveAttribute('type', 'button');
    rerender(
      <Chip as="label" active>
        <input type="radio" name="t" className="sr-only" /> Payment
      </Chip>
    );
    expect(screen.getByRole('radio', { name: 'Payment' })).toBeInTheDocument();
  });
});

describe('SegmentedControl', () => {
  it('shows counts and dots, and arrows choose the next option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="Status"
        value="live"
        onChange={onChange}
        options={[
          { value: 'live', label: 'Live now', count: 10, dot: 'bg-live' },
          { value: 'ended', label: 'Results', count: 3 },
        ]}
      />
    );
    const live = screen.getByRole('radio', { name: /Live now/ });
    expect(live).toHaveAttribute('aria-checked', 'true');
    expect(live).toHaveTextContent('10');
    live.focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('ended');
    expect(screen.getByRole('radio', { name: /Results/ })).toHaveFocus();
  });
});

describe('ArtworkStatusBadge', () => {
  it('reads Upcoming for a work whose auction has not opened yet', () => {
    const { rerender } = render(<ArtworkStatusBadge status="in_auction" auctionStatus="scheduled" />);
    expect(screen.getByText('Upcoming')).toBeInTheDocument();
    rerender(<ArtworkStatusBadge status="in_auction" auctionStatus="live" />);
    expect(screen.queryByText('Upcoming')).toBeNull();
  });
});

describe('upcoming lots', () => {
  it('reads the auction status from a list item or a single artwork', () => {
    expect(auctionStatusOf({ status: 'in_auction', auctionStatus: 'live' })).toBe('live');
    expect(auctionStatusOf({ status: 'in_auction', latestAuction: { status: 'scheduled' } })).toBe('scheduled');
    expect(isUpcomingLot({ status: 'in_auction', auctionStatus: 'scheduled' })).toBe(true);
    expect(isUpcomingLot({ status: 'in_auction', auctionStatus: 'live' })).toBe(false);
    // a sold work's old auction never makes it "upcoming"
    expect(isUpcomingLot({ status: 'sold', latestAuction: { status: 'scheduled' } })).toBe(false);
  });
});
