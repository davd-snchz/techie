import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  // The optimizer has had critical flaws, and Techie has no photographs to make smaller.
  images: { unoptimized: true },
  poweredByHeader: false,
  // The lab builds inside the image, which has no tests to check. `npm run types` does it outside.
  typescript: { ignoreBuildErrors: Boolean(process.env.AUTH_SECRET) },
  // `localhost` already works. This is the other way to write it.
  allowedDevOrigins: ['127.0.0.1'],
  // A worktree lives inside another copy of the repo, and Next.js would take that one as the root.
  turbopack: { root: import.meta.dirname },
  // `next dev` would write its own instructions into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default createNextIntlPlugin()(nextConfig);
