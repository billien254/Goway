import type { NextConfig } from 'next';
const config: NextConfig = { transpilePackages: ['@goway/domain'], poweredByHeader: false, experimental: { cpus: 2 } };
export default config;
