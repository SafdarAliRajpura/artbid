import { describe, expect, it } from 'vitest';
import { applyLobbyUpdate, summaryNumbers } from '../bidSummary';

const data = () => ({
  joined: 4,
  won: 1,
  open: [
    { id: 'a1', viewerBidderId: 'b_me1', state: 'leading', currentPrice: 1500 },
    { id: 'a2', viewerBidderId: 'b_me2', state: 'outbid', currentPrice: 1800 },
  ],
});
const update = (over) => ({ auctionId: 'a1', status: 'live', highestBidderId: 'b_me1', currentPrice: 1500, ...over });

describe('My bids summary', () => {
  it('adds up the four numbers', () => {
    expect(summaryNumbers(data())).toEqual({ leading: 1, outbid: 1, won: 1, committed: 1500 });
  });

  it('follows a live outbid and a comeback', () => {
    const outbid = applyLobbyUpdate(data(), update({ highestBidderId: 'b_rival', currentPrice: 1600 }));
    expect(summaryNumbers(outbid)).toEqual({ leading: 0, outbid: 2, won: 1, committed: 0 });
    const back = applyLobbyUpdate(outbid, update({ auctionId: 'a2', highestBidderId: 'b_me2', currentPrice: 2000 }));
    expect(summaryNumbers(back)).toMatchObject({ leading: 1, committed: 2000 });
  });

  it('moves an auction to Won when it ends with you on top, and drops a lost one', () => {
    const won = applyLobbyUpdate(data(), update({ status: 'ended' }));
    expect(summaryNumbers(won)).toEqual({ leading: 0, outbid: 1, won: 2, committed: 0 });
    const lost = applyLobbyUpdate(won, update({ auctionId: 'a2', status: 'ended', highestBidderId: 'b_rival' }));
    expect(lost.open).toHaveLength(0);
    expect(lost.won).toBe(2);
  });

  it('ignores auctions you never joined', () => {
    const before = data();
    expect(applyLobbyUpdate(before, update({ auctionId: 'zz' }))).toBe(before);
    expect(applyLobbyUpdate(null, update())).toBeNull();
  });
});
