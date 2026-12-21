import { createClient } from '@/lib/supabase/server';

export interface AdminContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  isAdmin: boolean;
  email: string | null;
  name: string;
}

export async function getAdminContext(): Promise<AdminContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    return {
      supabase,
      isAdmin: false,
      email: null,
      name: 'Guest',
    };
  }

  const claims = data.claims as {
    email?: string;
    app_metadata?: { role?: string; name?: string };
  };

  const isAdmin = claims.app_metadata?.role === 'admin';
  const email = claims.email ?? null;
  const name = claims.app_metadata?.name ?? email ?? 'Admin CW Coffee';

  return { supabase, isAdmin, email, name };
}
