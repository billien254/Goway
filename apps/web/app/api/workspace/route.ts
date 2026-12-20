import { resolveWorkspace, workspaceConfig } from '../../../server/workspace';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return resolveWorkspace(request, workspaceConfig({
    GOWAY_SUPABASE_URL: process.env.GOWAY_SUPABASE_URL,
    GOWAY_SUPABASE_PUBLISHABLE_KEY: process.env.GOWAY_SUPABASE_PUBLISHABLE_KEY,
  }));
}
