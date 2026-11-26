// Vercel serves dist/404.html (with HTTP status 404) for URLs that match no route.
// Making it a copy of the app shell lets the SPA render its own "Not found" page while
// crawlers and tools still see a real 404 instead of a "200 OK" page saying "not found".
import { copyFileSync } from 'node:fs';

copyFileSync(new URL('../dist/index.html', import.meta.url), new URL('../dist/404.html', import.meta.url));
console.log('✓ dist/404.html');
