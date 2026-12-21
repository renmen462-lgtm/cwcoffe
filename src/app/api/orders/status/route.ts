import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get('code') ?? '').trim().toUpperCase();
    if (!code || code.length < 6) {
      return NextResponse.json(
        { error: 'Masukkan kode order yang valid (contoh: CW-20261221-001).' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('get_cw_order_status', {
      p_order_code: code,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data) {
      return NextResponse.json(
        { error: `Order dengan kode ${code} tidak ditemukan.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ order: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal melacak order.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
