import { workspaceConfig } from './workspace.ts';

type Environment = {
  GOWAY_STAGING_SIGN_IN?: string;
  GOWAY_STAGING_ORIGIN?: string;
  GOWAY_SUPABASE_URL?: string;
  GOWAY_SUPABASE_PUBLISHABLE_KEY?: string;
};

export function stagingConfig(env: Environment) {
  const provider = workspaceConfig(env);
  if (env.GOWAY_STAGING_SIGN_IN !== '1' || !provider || !env.GOWAY_STAGING_ORIGIN) return null;
  try {
    const site = new URL(env.GOWAY_STAGING_ORIGIN);
    // Chromium treats the explicit IPv4 loopback origin as trustworthy for local QA.
    if ((site.protocol !== 'https:' && !(site.protocol === 'http:' && site.hostname === '127.0.0.1')) ||
        site.username || site.password || site.pathname !== '/' || site.search || site.hash) return null;
    return { site: site.origin, provider };
  } catch { return null; }
}

const orgId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validOrgId = (value: unknown): value is string => typeof value === 'string' && orgId.test(value);
export const validWorkspaceName = (value: unknown): value is string =>
  typeof value === 'string' && !!value.trim() && value.length <= 120;
