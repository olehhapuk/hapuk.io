'use server';

import { randomUUID } from 'crypto';
import { requireOrgContext, requireSession } from '@/server/db/queries/context';
import { fileUrl, putObject } from '@/server/storage/local';

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

// Keep below `serverActions.bodySizeLimit` in next.config.ts.
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

type UploadResult = { fileUrl: string } | { error: string };

async function storeImage(
  prefix: string,
  formData: FormData,
): Promise<UploadResult> {
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'No file provided.' };
  }
  if (!IMAGE_TYPES.has(file.type)) {
    return { error: 'Unsupported image type. Use PNG, JPEG, or WebP.' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { error: 'Image is too large (max 8 MB).' };
  }

  const ext = file.type.split('/')[1];
  const key = `${prefix}/${randomUUID()}.${ext}`;
  await putObject({ key, body: new Uint8Array(await file.arrayBuffer()) });
  return { fileUrl: fileUrl(key) };
}

/**
 * Stores an avatar (`file` field) for the current user. The client then persists
 * `fileUrl` via updateUser.
 */
export async function uploadAvatar(formData: FormData): Promise<UploadResult> {
  const session = await requireSession();
  return storeImage(`avatars/${session.user.id}`, formData);
}

/**
 * Stores a signature image (`file` field) for the active organization. The client then
 * persists `fileUrl` via organization.update.
 */
export async function uploadSignature(
  formData: FormData,
): Promise<UploadResult> {
  const ctx = await requireOrgContext();
  return storeImage(`signatures/${ctx.organizationId}`, formData);
}
