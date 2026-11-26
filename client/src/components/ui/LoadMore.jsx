import { Alert } from './Alert';
import { Button } from './Button';

/**
 * "Load more" for a usePagedList() result. If loading the next page fails, the reason is
 * shown above the button (which then retries) instead of the button silently reappearing.
 */
export function LoadMore({ list, label = 'Load more', variant = 'secondary', size, className = 'flex flex-col items-center gap-3' }) {
  const failed = list.status === 'error' && list.items.length > 0;
  if (!list.hasMore && !failed) return null;

  return (
    <div className={className}>
      {failed && <Alert>{list.error?.message || "Couldn't load more. Please try again."}</Alert>}
      <Button variant={variant} size={size} onClick={list.loadMore} loading={list.status === 'loading-more'}>
        {failed ? 'Try again' : label}
      </Button>
    </div>
  );
}
