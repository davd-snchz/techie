import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  // The optimizer has had critical flaws, and Techie has no photographs to make smaller.
  images: { unoptimized: true },
  poweredByHeader: false,
  // Inside a page of someone else, a person could press “Connect” without knowing it.
  headers: async () => [
    {
      source: '/connect',
      headers: [
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        { key: 'X-Frame-Options', value: 'DENY' },
      ],
    },
  ],
  // `npm run measure` is the only build with the pages called `page.measure.tsx`, so production does not have them.
  pageExtensions: ['tsx', 'ts', ...(process.env.TECHIE_MEASURE ? ['measure.tsx'] : [])],
  // `localhost` already works. This is the other way to write it.
  allowedDevOrigins: ['127.0.0.1'],
  // A worktree lives inside another copy of the repo, and Next.js would take that one as the root.
  turbopack: { root: import.meta.dirname },
  // `next dev` would write its own instructions into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default createNextIntlPlugin()(nextConfig);
