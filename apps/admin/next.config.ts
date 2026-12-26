import type { NextConfig } from "next";

import { BASE_PATH } from './src/lib/base-path';

const nextConfig: NextConfig = {
  // The dashboard lives at /admin on the same domain as the viewer app;
  // the root vercel.json routes /admin/* to this service.
  basePath: BASE_PATH,
  // Local dev only: serve the viewer (Expo web on :8081) at / so localhost:3000 works like the
  // Vercel project. `vercel dev` can't do this on Windows without symlink rights.
  async rewrites() {
    if (process.env.NODE_ENV !== 'development') return { fallback: [] };
    return { fallback: [{ source: '/:path*', destination: 'http://localhost:8081/:path*', basePath: false }] };
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The dashboard renders only in the browser (the Supabase session lives in
    // localStorage), so pages can't be checked for instant navigation on the
    // server. Validate only segments that opt in with `export const instant`.
    instantInsights: { validationLevel: 'manual-warning' },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
