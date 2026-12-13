import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: [
    '@trustlayer/ui-web',
    '@trustlayer/tokens',
    '@trustlayer/types',
    '@trustlayer/api-client',
  ],
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
};

export default nextConfig;

// Lets `next dev` use Cloudflare bindings when running locally.
import('@opennextjs/cloudflare').then((m) => m.initOpenNextCloudflareForDev());
