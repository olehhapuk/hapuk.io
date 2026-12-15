import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Lean, self-contained server output for container deploys.
  output: 'standalone',
  experimental: {
    // Avatar/signature uploads go through server actions (default limit is 1 MB).
    // Stay under the 10 MB cap Next puts on bodies that pass through src/proxy.ts.
    serverActions: { bodySizeLimit: '9mb' },
  },
  // Playwright is a native Node dependency — keep it external to the server bundle.
  serverExternalPackages: ['playwright', 'playwright-core'],
};

export default nextConfig;
