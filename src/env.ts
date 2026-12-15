import { z } from 'zod';

/**
 * Centralized, validated environment access.
 * Import from here instead of touching `process.env` directly so a missing/invalid
 * variable fails loudly at startup rather than deep inside a request.
 */
const schema = z.object({
  DATABASE_URL: z.url(),

  BETTER_AUTH_SECRET: z.string().min(1),
  BETTER_AUTH_URL: z.url(),
  // Optional override for the base URL Playwright navigates to when rendering PDFs.
  // Defaults to BETTER_AUTH_URL. Set only if the internal URL differs from the public one.
  APP_URL: z.url().optional(),

  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).default('invoices@hapuk.io'),

  // Folder for uploaded files and generated PDFs (relative to the working directory).
  STORAGE_DIR: z.string().min(1).default('./storage'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    '❌ Invalid environment variables:',
    z.treeifyError(parsed.error),
  );
  throw new Error('Invalid environment variables');
}

export const env = parsed.data;
