import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EmptyState } from '../EmptyState';
import { PageLoader } from '../PageLoader';

describe('page headings', () => {
  it('EmptyState is an h2 by default, and can be the page h1', () => {
    const { rerender } = render(<EmptyState title="Nothing here" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Nothing here' })).toBeInTheDocument();
    rerender(<EmptyState as="h1" title="Nothing here" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Nothing here' })).toBeInTheDocument();
  });

  it('PageLoader gives a whole-page load its h1 only when asked', () => {
    const { rerender } = render(<PageLoader label="Loading profile" />);
    expect(screen.queryByRole('heading')).toBeNull();
    rerender(<PageLoader label="Loading profile" title="How collectors see you" />);
    expect(screen.getByRole('heading', { level: 1, name: 'How collectors see you' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading profile');
  });
});
