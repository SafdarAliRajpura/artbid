import { describe, expect, it } from 'vitest';
import { leadBidId } from '../BidHistory';

const bids = [{ id: 'b3' }, { id: 'b2' }, { id: 'b1' }];

describe('leadBidId', () => {
  it('badges the top bid while the auction runs', () => {
    expect(leadBidId(bids, 'live', null)).toBe('b3');
  });

  it('badges the winning bid once it ends, even after a pass to the runner-up', () => {
    expect(leadBidId(bids, 'ended', 'b2')).toBe('b2');
    expect(leadBidId(bids, 'ended', { id: 'b2' })).toBe('b2');
  });

  it('falls back to the top bid when the winning bid is not known yet', () => {
    expect(leadBidId(bids, 'ended', null)).toBe('b3');
  });

  it('badges nothing on a cancelled auction or an empty feed', () => {
    expect(leadBidId(bids, 'cancelled', 'b2')).toBeNull();
    expect(leadBidId([], 'live', null)).toBeNull();
  });
});
