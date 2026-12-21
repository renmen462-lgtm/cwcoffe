import { createClient } from '@/lib/supabase/server';

export type StaffRole = 'super_admin' | 'admin' | 'kasir' | null;

export interface AdminContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  isAdmin: boolean;
  isStaff: boolean;
  isSuperAdmin: boolean;
  role: StaffRole;
  userId: string | null;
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
      isStaff: false,
      isSuperAdmin: false,
      role: null,
      userId: null,
      email: null,
      name: 'Guest',
    };
  }

  const claims = data.claims as {
    sub?: string;
    email?: string;
    app_metadata?: { role?: string; name?: string };
  };

  const rawRole = claims.app_metadata?.role ?? '';
  const role: StaffRole =
    rawRole === 'super_admin' || rawRole === 'admin' || rawRole === 'kasir'
      ? rawRole
      : null;

  const isSuperAdmin = role === 'super_admin';
  const isAdmin = role === 'super_admin' || role === 'admin';
  const isStaff = isAdmin || role === 'kasir';
  const email = claims.email ?? null;
  const name = claims.app_metadata?.name ?? email ?? 'Staf CW Coffee';

  return {
    supabase,
    isAdmin,
    isStaff,
    isSuperAdmin,
    role,
    userId: claims.sub ?? null,
    email,
    name,
  };
}
