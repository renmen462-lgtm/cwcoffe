import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAdminContext } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const { supabase, isStaff } = await getAdminContext();
    if (!isStaff) {
      return NextResponse.json(
        { error: 'Akses ditolak. Login admin/kasir diperlukan.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') ?? '').trim();
    const status = (searchParams.get('status') ?? 'ALL').trim();
    const method = (searchParams.get('method') ?? 'ALL').trim();
    const dateStr = (searchParams.get('date') ?? '').trim();
    const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(searchParams.get('limit') ?? '12', 10) || 12));
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from('orders')
      .select('*, order_items(*)', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (status && status !== 'ALL') {
      query = query.eq('status', status);
    }

    if (method && method !== 'ALL') {
      query = query.eq('payment_method', method);
    }

    if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const startIso = new Date(`${dateStr}T00:00:00+07:00`).toISOString();
      const endIso = new Date(`${dateStr}T23:59:59.999+07:00`).toISOString();
      query = query.gte('created_at', startIso).lte('created_at', endIso);
    }

    if (search) {
      query = query.or(`order_code.ilike.%${search}%,customer_name.ilike.%${search}%`);
    }

    const { data, error, count } = await query.range(from, to);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const jakartaToday = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const todayStart = new Date(`${jakartaToday}T00:00:00+07:00`).toISOString();
    const todayEnd = new Date(`${jakartaToday}T23:59:59.999+07:00`).toISOString();

    const [{ data: todayOrders }, { count: pendingCount }] = await Promise.all([
      supabase
        .from('orders')
        .select('total_amount, status')
        .gte('created_at', todayStart)
        .lte('created_at', todayEnd),
      supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ]);

    const todayPaid = (todayOrders ?? []).filter((o) => o.status === 'PAID');
    const todayRevenue = todayPaid.reduce((sum, o) => sum + (o.total_amount ?? 0), 0);

    const total = count ?? 0;
    return NextResponse.json({
      items: data ?? [],
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary: {
        todayRevenue,
        todayPaidCount: todayPaid.length,
        pendingCount: pendingCount ?? 0,
        jakartaDate: jakartaToday,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat daftar pesanan.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const mode = String(body.mode ?? 'self_order');
    const customer_name = String(body.customer_name ?? 'Pelanggan CW').trim();
    const order_type = body.order_type === 'Takeaway' ? 'Takeaway' : 'Dine-In';
    const table_number = body.table_number ? String(body.table_number).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;
    const promo_code = body.promo_code ? String(body.promo_code).trim().toUpperCase() : null;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    const items = rawItems.map((it: Record<string, unknown>) => ({
      menu_id: Number(it.menu_id),
      quantity: Number(it.quantity),
    }));

    if (items.length === 0) {
      return NextResponse.json({ error: 'Keranjang pesanan kosong.' }, { status: 400 });
    }

    if (mode === 'walkin_pay') {
      const { supabase, isStaff, name } = await getAdminContext();
      if (!isStaff) {
        return NextResponse.json(
          { error: 'Hanya Kasir/Admin yang bisa menyelesaikan pembayaran langsung.' },
          { status: 401 }
        );
      }

      const payment_method = String(body.payment_method ?? 'TUNAI');
      const cash_received = Number(body.cash_received ?? 0);

      const { data, error } = await supabase.rpc('create_and_pay_cw_order', {
        p_customer_name: customer_name || 'Walk-in Customer',
        p_order_type: order_type,
        p_table_number: table_number,
        p_notes: notes,
        p_items: items,
        p_payment_method: payment_method,
        p_cash_received: Math.round(cash_received),
        p_cashier_name: name,
        p_promo_code: promo_code,
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ order: data }, { status: 201 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('create_cw_order', {
      p_customer_name: customer_name || 'Pelanggan CW',
      p_order_type: order_type,
      p_table_number: table_number,
      p_notes: notes,
      p_items: items,
      p_promo_code: promo_code,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ order: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses pesanan.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
