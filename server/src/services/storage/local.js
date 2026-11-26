import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { UPLOAD_DIR } from '../../config/paths.js';

const PREFIX = 'local:';

export async function save({ buffer, width, height }, kind) {
  const dir = path.join(UPLOAD_DIR, kind);
  await fs.mkdir(dir, { recursive: true });

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
  await fs.writeFile(path.join(dir, filename), buffer);

  return {
    url: `/uploads/${kind}/${filename}`,
    publicId: `${PREFIX}${kind}/${filename}`,
    width,
    height,
  };
}

export async function remove(publicId) {
  const target = path.resolve(UPLOAD_DIR, publicId.slice(PREFIX.length));
  if (!target.startsWith(UPLOAD_DIR + path.sep)) return; // path traversal guard
  await fs.rm(target, { force: true });
}
