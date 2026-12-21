import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';

export async function GET() {
  try {
    const { supabase, isStaff } = await getAdminContext();
    if (!isStaff) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('cashier_shifts')
      .select('*')
      .order('opened_at', { ascending: false })
      .limit(20);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const activeShift = (data ?? []).find((s) => s.status === 'OPEN') ?? null;

    // If an active shift exists, compute live sales totals since opened_at
    const liveTotals = {
      tunai: 0,
      qris: 0,
      transfer: 0,
      ordersCount: 0,
    };

    if (activeShift) {
      const { data: shiftOrders } = await supabase
        .from('orders')
        .select('payment_method, total_amount, status')
        .eq('status', 'PAID')
        .gte('paid_at', activeShift.opened_at);

      for (const ord of shiftOrders ?? []) {
        liveTotals.ordersCount += 1;
        if (ord.payment_method === 'TUNAI') liveTotals.tunai += ord.total_amount;
        else if (ord.payment_method === 'QRIS') liveTotals.qris += ord.total_amount;
        else if (ord.payment_method === 'TRANSFER') liveTotals.transfer += ord.total_amount;
      }
    }

    return NextResponse.json({
      shifts: data ?? [],
      activeShift,
      liveTotals,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat shift.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, isStaff, userId, name } = await getAdminContext();
    if (!isStaff) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
    }

    const { data: existingOpen } = await supabase
      .from('cashier_shifts')
      .select('id')
      .eq('status', 'OPEN')
      .limit(1);

    if (existingOpen && existingOpen.length > 0) {
      return NextResponse.json(
        { error: 'Masih ada shift yang berstatus OPEN. Tutup shift aktif terlebih dahulu.' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const shift_label = String(body.shift_label ?? 'Shift Pagi (06-14)').trim();
    const opening_cash = Math.max(0, Math.round(Number(body.opening_cash ?? 0)));
    const notes = body.notes ? String(body.notes).trim() : null;

    const { data, error } = await supabase
      .from('cashier_shifts')
      .insert({
        cashier_id: userId,
        cashier_name: name,
        shift_label,
        opening_cash,
        notes,
        status: 'OPEN',
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ shift: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuka shift.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { supabase, isStaff } = await getAdminContext();
    if (!isStaff) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const shiftId = Number(body.id);
    const closing_cash = Math.max(0, Math.round(Number(body.closing_cash ?? 0)));
    const notes = body.notes ? String(body.notes).trim() : null;

    const { data: shift, error: findErr } = await supabase
      .from('cashier_shifts')
      .select('*')
      .eq('id', shiftId)
      .eq('status', 'OPEN')
      .single();

    if (findErr || !shift) {
      return NextResponse.json({ error: 'Shift aktif tidak ditemukan.' }, { status: 404 });
    }

    const { data: shiftOrders } = await supabase
      .from('orders')
      .select('payment_method, total_amount')
      .eq('status', 'PAID')
      .gte('paid_at', shift.opened_at);

    let total_tunai = 0;
    let total_qris = 0;
    let total_transfer = 0;
    let orders_count = 0;

    for (const ord of shiftOrders ?? []) {
      orders_count += 1;
      if (ord.payment_method === 'TUNAI') total_tunai += ord.total_amount;
      else if (ord.payment_method === 'QRIS') total_qris += ord.total_amount;
      else if (ord.payment_method === 'TRANSFER') total_transfer += ord.total_amount;
    }

    const expected_cash = shift.opening_cash + total_tunai;
    const cash_variance = closing_cash - expected_cash;

    const { data: updated, error } = await supabase
      .from('cashier_shifts')
      .update({
        closing_cash,
        expected_cash,
        cash_variance,
        total_tunai,
        total_qris,
        total_transfer,
        orders_count,
        notes: notes ?? shift.notes,
        status: 'CLOSED',
        closed_at: new Date().toISOString(),
      })
      .eq('id', shiftId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ shift: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menutup shift.' },
      { status: 500 }
    );
  }
}
