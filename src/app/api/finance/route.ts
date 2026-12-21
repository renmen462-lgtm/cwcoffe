import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';
import { normalizeProductImageUrl } from '@/lib/image-url';

export async function GET(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Admin yang dapat melihat catatan keuangan.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const entryType = (searchParams.get('type') ?? 'ALL').trim().toUpperCase();
    const category = (searchParams.get('category') ?? 'ALL').trim();
    const search = (searchParams.get('search') ?? '').trim();
    const month = (searchParams.get('month') ?? '').trim(); // YYYY-MM optional
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get('page') ?? '1', 10) || 1
    );
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(searchParams.get('limit') ?? '12', 10) || 12)
    );
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from('finance_entries')
      .select('*', { count: 'exact' })
      .order('entry_date', { ascending: false })
      .order('id', { ascending: false });

    if (entryType === 'INCOME' || entryType === 'EXPENSE') {
      query = query.eq('entry_type', entryType);
    }
    if (category && category !== 'ALL') {
      query = query.eq('category', category);
    }
    if (search) {
      query = query.or(
        `title.ilike.%${search}%,entry_code.ilike.%${search}%,category.ilike.%${search}%`
      );
    }
    if (/^\d{4}-\d{2}$/.test(month)) {
      const [yStr, mStr] = month.split('-');
      const year = Number(yStr);
      const mon = Number(mStr);
      const startDate = `${yStr}-${mStr}-01`;
      const lastDay = new Date(year, mon, 0).getDate();
      const endDate = `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`;
      query = query.gte('entry_date', startDate).lte('entry_date', endDate);
    }

    const [{ data, error, count }, { data: summaryRpc }] = await Promise.all([
      query.range(from, to),
      supabase.rpc('get_cw_comprehensive_analytics', { p_days: 30 }),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const total = count ?? 0;
    const totals =
      summaryRpc && typeof summaryRpc === 'object'
        ? ((summaryRpc as { totals?: Record<string, number> }).totals ?? null)
        : null;

    return NextResponse.json({
      items: data ?? [],
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary: totals
        ? {
            posRevenue30d: totals.posRevenue ?? 0,
            manualIncome30d: totals.manualIncome ?? 0,
            totalIncome30d: totals.totalIncome ?? 0,
            totalExpense30d: totals.totalExpense ?? 0,
            netCashflow30d: totals.netCashflow ?? 0,
          }
        : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat catatan keuangan.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, isAdmin, name } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Admin yang dapat mencatat keuangan.' },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const entry_type = String(body.entry_type ?? 'EXPENSE').trim().toUpperCase();
    const category = String(body.category ?? 'Lainnya').trim();
    const title = String(body.title ?? '').trim();
    const amount = Math.round(Number(body.amount ?? 0));
    const payment_method = String(body.payment_method ?? 'TUNAI').trim().toUpperCase();
    const entry_date =
      typeof body.entry_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.entry_date)
        ? body.entry_date
        : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    let receipt_url: string | null = null;
    if (typeof body.receipt_url === 'string' && body.receipt_url.trim()) {
      const normalized = normalizeProductImageUrl(body.receipt_url);
      if (normalized.error || !normalized.url) {
        return NextResponse.json(
          { error: normalized.error ?? 'URL nota tidak valid.' },
          { status: 400 }
        );
      }
      receipt_url = normalized.url;
    }

    const { data, error } = await supabase.rpc('create_cw_finance_entry', {
      p_entry_type: entry_type,
      p_category: category,
      p_title: title,
      p_amount: amount,
      p_payment_method: payment_method,
      p_entry_date: entry_date,
      p_receipt_url: receipt_url,
      p_notes: notes,
      p_created_by: name,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan catatan keuangan.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = Number.parseInt(searchParams.get('id') ?? '', 10);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: 'ID catatan tidak valid.' }, { status: 400 });
    }

    const { error } = await supabase.from('finance_entries').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghapus catatan keuangan.' },
      { status: 500 }
    );
  }
}
