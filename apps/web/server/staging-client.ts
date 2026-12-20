import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { stagingConfig } from './staging-config';

export const sessionName = '__Host-goway-stage-session';
const isSessionCookie = (name: string) => name === sessionName ||
  /^__Host-goway-stage-session\.[0-9]+$/.test(name);
const maxBrowserSessionAge = 8 * 60 * 60;
const cookiePolicy = { path: '/', secure: true, httpOnly: true, sameSite: 'lax' as const };
export function currentStagingConfig() {
  return stagingConfig({
    GOWAY_STAGING_SIGN_IN: process.env.GOWAY_STAGING_SIGN_IN,
    GOWAY_STAGING_ORIGIN: process.env.GOWAY_STAGING_ORIGIN,
    GOWAY_SUPABASE_URL: process.env.GOWAY_SUPABASE_URL,
    GOWAY_SUPABASE_PUBLISHABLE_KEY: process.env.GOWAY_SUPABASE_PUBLISHABLE_KEY,
  });
}
export async function stagingClient() {
  const config = currentStagingConfig();
  if (!config || (await headers()).get('origin') !== config.site) return null;
  const jar = await cookies();
  const fetchProvider: typeof fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== config.provider.origin) throw new Error('Unexpected Auth origin');
    return fetch(input, { ...init, redirect: 'error', cache: 'no-store',
      signal: AbortSignal.any([...(init?.signal ? [init.signal] : []), AbortSignal.timeout(5000)]) });
  };
  const client = createServerClient(config.provider.origin, config.provider.key, {
    global: { fetch: fetchProvider },
    cookieOptions: { ...cookiePolicy, name: sessionName },
    cookies: {
      getAll: () => jar.getAll().filter(cookie => isSessionCookie(cookie.name)),
      setAll: entries => {
        for (const { name, value, options } of entries) {
          if (!isSessionCookie(name)) continue;
          jar.set(name, value, { ...cookiePolicy, maxAge: value === '' || options.maxAge === 0 ? 0 :
            Math.min(options.maxAge ?? maxBrowserSessionAge, maxBrowserSessionAge) });
        }
      },
    },
  });
  return { client, config, clearSession: () => {
    for (const { name } of jar.getAll()) {
      if (isSessionCookie(name)) jar.set(name, '', { ...cookiePolicy, maxAge: 0 });
    }
  } };
}
