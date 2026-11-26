import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError, Link } from 'react-router';
import { Button } from '@/components/ui';
import { hideBootLoader } from '@/lib/bootLoader';

const RELOAD_KEY = 'artbid_chunk_reload';

/** After a deploy, an open tab may ask for page chunks that no longer exist. */
export const isChunkLoadError = (error) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i.test(
    error?.message ?? ''
  );

export default function RouteError() {
  const error = useRouteError();
  const staleBuild = isChunkLoadError(error);

  useEffect(() => {
    hideBootLoader();
    // Reload once to pick up the new build; the flag stops a reload loop if it keeps failing.
    if (!staleBuild) return;
    try {
      if (!sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1');
        window.location.reload();
      }
    } catch {
      /* storage unavailable: the Reload button below still works */
    }
  }, [staleBuild]);

  const message = staleBuild
    ? 'ArtBid was just updated. Reload the page to get the latest version.'
    : isRouteErrorResponse(error)
      ? `${error.status} — ${error.statusText}`
      : error?.message || 'Unexpected error';

  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md text-center">
        <p className="eyebrow text-danger">{staleBuild ? 'New version available' : 'Something went wrong'}</p>
        <h1 className="mt-4 text-display-md">{staleBuild ? 'The gallery has been rehung' : 'The exhibit is temporarily closed'}</h1>
        <p className="mt-3 break-words text-sm text-fg-muted">{message}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button onClick={() => window.location.reload()}>Reload page</Button>
          <Button as={Link} to="/" variant="outline" reloadDocument>
            Go home
          </Button>
        </div>
      </div>
    </div>
  );
}
