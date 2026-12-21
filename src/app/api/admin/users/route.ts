import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';

async function forwardToEdge(request: NextRequest, method: string) {
  const { supabase, isAdmin } = await getAdminContext();
  if (!isAdmin) {
    return NextResponse.json(
      { error: 'Akses ditolak. Hanya Admin yang dapat mengelola akun.' },
      { status: 403 }
    );
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return NextResponse.json(
      { error: 'Sesi auth tidak valid. Silakan login ulang.' },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

  let bodyText: string | undefined;
  if (method !== 'GET') {
    bodyText = await request.text();
  }

  const res = await fetch(`${supabaseUrl}/functions/v1/manage-admin-users`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: bodyText,
  });

  const payload = await res.json().catch(() => ({}));
  return NextResponse.json(payload, { status: res.status });
}

export async function GET(request: NextRequest) {
  return forwardToEdge(request, 'GET');
}

export async function POST(request: NextRequest) {
  return forwardToEdge(request, 'POST');
}

export async function PATCH(request: NextRequest) {
  return forwardToEdge(request, 'PATCH');
}

export async function DELETE(request: NextRequest) {
  return forwardToEdge(request, 'DELETE');
}
