import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)); // server/src/config

/** server/uploads (served at /uploads by app.js) */
export const UPLOAD_DIR = path.resolve(here, '..', '..', 'uploads');
