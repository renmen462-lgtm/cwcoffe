import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtectedRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/kasir') ||
    pathname.startsWith('/dapur');
  const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/auth');
  const hasSessionCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));

  // Skip Supabase network verification for unauthenticated public traffic (zero TTFB overhead)
  if (!isProtectedRoute && !isAuthPage && !hasSessionCookie) {
    return NextResponse.next({ request });
  }

  // Protected route without any Supabase cookie can redirect immediately without network wait
  if (isProtectedRoute && !hasSessionCookie) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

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

  if (pathname.startsWith('/admin') && !isAdmin) {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = isStaff ? '/kasir' : '/login';
    if (!isStaff) targetUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(targetUrl);
  }

  if ((pathname.startsWith('/kasir') || pathname.startsWith('/dapur')) && !isStaff) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}
