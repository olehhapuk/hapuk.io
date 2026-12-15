import { randomUUID } from 'crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'fs/promises';
import path from 'path';
import { env } from '@/env';

/**
 * Local file storage (avatars, signatures & PDFs).
 *
 * Objects live under `STORAGE_DIR` at `<scope>/<ownerId>/<file>`. The folder is never
 * served directly: rows store `fileUrl(key)`, an app route that checks access and then
 * streams the file.
 */

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

// Rejects empty segments, dotfiles, `..`, and separators smuggled in as %2F.
const SAFE_SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

export function isValidKey(key: string): boolean {
  return key.split('/').every((segment) => SAFE_SEGMENT.test(segment));
}

function resolveKey(key: string): string {
  if (!isValidKey(key)) throw new Error('Invalid storage key');
  // turbopackIgnore: a runtime path, so don't trace the project into the build output.
  return path.resolve(/* turbopackIgnore: true */ env.STORAGE_DIR, key);
}

/** Writes a file, replacing any existing one. Returns the object key. */
export async function putObject(params: {
  key: string;
  body: Uint8Array;
}): Promise<string> {
  const target = resolveKey(params.key);
  await mkdir(path.dirname(target), { recursive: true });
  // Write then rename, so readers never see a half-written file.
  const temp = `${target}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, params.body);
    await rename(temp, target);
  } catch (e) {
    await rm(temp, { force: true });
    throw e;
  }
  return params.key;
}

/** Reads a file, or returns null if it doesn't exist. */
export async function getObject(
  key: string,
): Promise<{ body: Uint8Array<ArrayBuffer>; contentType: string } | null> {
  const target = resolveKey(key);
  try {
    return {
      body: new Uint8Array(await readFile(target)),
      contentType:
        CONTENT_TYPES[path.extname(target)] ?? 'application/octet-stream',
    };
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'ENOTDIR' || code === 'EISDIR') {
      return null;
    }
    throw e;
  }
}

/**
 * App-relative URL for a stored object, served by `src/app/api/files/[...key]/route.ts`.
 * This is what rows persist.
 */
export function fileUrl(key: string): string {
  return `/api/files/${key.split('/').map(encodeURIComponent).join('/')}`;
}
