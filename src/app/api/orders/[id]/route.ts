import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, isStaff, name } = await getAdminContext();
    if (!isStaff) {
      return NextResponse.json(
        { error: 'Akses ditolak. Login admin/kasir diperlukan.' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const orderId = Number.parseInt(id, 10);
    if (!Number.isFinite(orderId) || orderId <= 0) {
      return NextResponse.json({ error: 'ID order tidak valid.' }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? 'pay');

    if (action === 'cancel') {
      const { data, error } = await supabase
        .from('orders')
        .update({ status: 'CANCELLED' })
        .eq('id', orderId)
        .eq('status', 'PENDING')
        .select('*, order_items(*)')
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ order: data });
    }

    if (action === 'prep') {
      const prep_status = String(body.prep_status ?? 'PREPARING');
      if (!['QUEUED', 'PREPARING', 'READY'].includes(prep_status)) {
        return NextResponse.json({ error: 'Status persiapan tidak valid.' }, { status: 400 });
      }

      const { data, error } = await supabase
        .from('orders')
        .update({ prep_status })
        .eq('id', orderId)
        .select('*, order_items(*)')
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ order: data });
    }

    const payment_method = String(body.payment_method ?? 'TUNAI');
    const cash_received = Number(body.cash_received ?? 0);

    const { data, error } = await supabase.rpc('process_cw_payment', {
      p_order_id: orderId,
      p_payment_method: payment_method,
      p_cash_received: Math.round(cash_received),
      p_cashier_name: name,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const { data: items } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId);

    const settled =
      data && typeof data === 'object' ? { ...(data as Record<string, unknown>), items: items ?? [] } : data;

    return NextResponse.json({ order: settled });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses pembayaran.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Hanya Admin yang dapat menghapus transaksi.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const orderId = Number.parseInt(id, 10);
    if (!Number.isFinite(orderId) || orderId <= 0) {
      return NextResponse.json({ error: 'ID order tidak valid.' }, { status: 400 });
    }

    const { error } = await supabase.from('orders').delete().eq('id', orderId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghapus order.' },
      { status: 500 }
    );
  }
}
