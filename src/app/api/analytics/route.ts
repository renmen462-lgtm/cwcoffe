import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Akses ditolak. Login admin diperlukan.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const daysParam = Number.parseInt(searchParams.get('days') ?? '7', 10);
    const days = [1, 7, 30, 90].includes(daysParam) ? daysParam : 7;

    const { data, error } = await supabase.rpc(
      'get_cw_comprehensive_analytics',
      { p_days: days }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ analytics: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat analitik.' },
      { status: 500 }
    );
  }
}
