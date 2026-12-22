import type { NextConfig } from 'next';

// Export statique (Cloudflare Pages). Les en-têtes HTTP sont dans public/_headers.
const config: NextConfig = { output: 'export', poweredByHeader: false };

export default config;
