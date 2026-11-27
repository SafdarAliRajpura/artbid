import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RollingPrice } from '../RollingPrice';
import { FINAL_WINDOW_MS, fuseFraction } from '../AuctionFuse';

describe('RollingPrice', () => {
  it('reads as a plain price for screen readers', () => {
    render(<RollingPrice value={57000} />);
    expect(screen.getByText('₹57,000')).toHaveClass('sr-only');
  });

  it('positions each digit wheel on its digit', () => {
    const { container } = render(<RollingPrice value={57000} />);
    const strips = [...container.querySelectorAll('[style*="translateY"]')].map((el) => el.style.transform);
    expect(strips).toEqual(['translateY(-50%)', 'translateY(-70%)', 'translateY(-0%)', 'translateY(-0%)', 'translateY(-0%)']);
  });
});

describe('fuseFraction', () => {
  const HOUR = 3_600_000;

  it('tracks the whole auction while there is plenty of time', () => {
    expect(fuseFraction(12 * HOUR, 24 * HOUR)).toBeCloseTo(0.5);
  });

  it('rescales to the final five minutes so the last stretch visibly burns', () => {
    expect(fuseFraction(FINAL_WINDOW_MS, 24 * HOUR)).toBe(1);
    expect(fuseFraction(60_000, 24 * HOUR)).toBeCloseTo(0.2);
  });

  it('is empty once the auction is over', () => {
    expect(fuseFraction(0, HOUR)).toBe(0);
  });
});
