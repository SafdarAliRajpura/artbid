import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError, Link } from 'react-router';
import { Button } from '@/components/ui';
import { hideBootLoader } from '@/lib/bootLoader';

export default function RouteError() {
  useEffect(() => {
    hideBootLoader();
  }, []);

  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} — ${error.statusText}`
    : error?.message || 'Unexpected error';

  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md text-center">
        <p className="eyebrow text-danger">Something went wrong</p>
        <h1 className="mt-4 text-display-md">The exhibit is temporarily closed</h1>
        <p className="mt-3 break-words text-sm text-fg-muted">{message}</p>
        <Button as={Link} to="/" variant="outline" className="mt-8">
          Go home
        </Button>
      </div>
    </div>
  );
}
