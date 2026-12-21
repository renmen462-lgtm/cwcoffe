import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as
    | { app_metadata?: { role?: string } }
    | undefined;
  const role = claims?.app_metadata?.role ?? '';
  const isAdmin = role === 'super_admin' || role === 'admin';
  const isStaff = isAdmin || role === 'kasir';

  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith('/admin') && !isAdmin) {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = isStaff ? '/kasir' : '/login';
    if (!isStaff) targetUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(targetUrl);
  }

  if (pathname.startsWith('/kasir') && !isStaff) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}
