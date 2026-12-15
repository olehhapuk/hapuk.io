import { and, eq } from 'drizzle-orm';
import type { NextRequest } from 'next/server';

import { getSession } from '@/server/auth/session';
import { db, schema } from '@/server/db';
import { getObject, isValidKey } from '@/server/storage/local';

export const runtime = 'nodejs';

/**
 * Gateway to the private storage folder. Stored file URLs point here (see
 * `fileUrl`); access is checked by key prefix, then the file is returned.
 *
 *   avatars/<userId>/…    any signed-in user (shown on member lists)
 *   signatures/<orgId>/…  members of that organization
 *   invoices/<orgId>/…    members of that organization
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key: segments } = await params;

  const session = await getSession();
  if (!session) return new Response('Unauthorized', { status: 401 });

  const key = segments.join('/');
  if (segments.length < 3 || !isValidKey(key)) {
    return new Response('Not found', { status: 404 });
  }

  const [scope, ownerId] = segments;
  if (scope === 'signatures' || scope === 'invoices') {
    const [membership] = await db
      .select({ id: schema.member.id })
      .from(schema.member)
      .where(
        and(
          eq(schema.member.organizationId, ownerId),
          eq(schema.member.userId, session.user.id),
        ),
      )
      .limit(1);
    if (!membership) return new Response('Not found', { status: 404 });
  } else if (scope !== 'avatars') {
    return new Response('Not found', { status: 404 });
  }

  const file = await getObject(key);
  if (!file) return new Response('Not found', { status: 404 });

  return new Response(file.body, {
    headers: {
      'Content-Type': file.contentType,
      // Uploads are user-supplied and served from the app's own origin.
      'X-Content-Type-Options': 'nosniff',
      // Invoice PDFs are overwritten in place; image keys are unique per upload.
      'Cache-Control':
        scope === 'invoices' ? 'private, no-store' : 'private, max-age=300',
    },
  });
}
