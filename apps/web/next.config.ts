import type { NextConfig } from 'next';
const config: NextConfig = { transpilePackages: ['@goway/domain'], poweredByHeader: false, experimental: { cpus: 2 },
  async headers() {
    return [{ source: '/staging/:path*', headers: [
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Frame-Options', value: 'DENY' },
    ] }];
  } };
export default config;
