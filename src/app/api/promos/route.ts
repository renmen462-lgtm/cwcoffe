import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';
import { getCachedActivePromos, invalidatePromoCache } from '@/lib/cache';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get('code') ?? '').trim().toUpperCase();
    const subtotal = Number(searchParams.get('subtotal') ?? '0');

    if (code) {
      const activePromos = await getCachedActivePromos();
      const promo = activePromos.find(
        (p) => p.code.toUpperCase() === code && p.is_active
      );

      if (!promo) {
        return NextResponse.json(
          { error: `Kode promo "${code}" tidak valid atau sudah nonaktif.` },
          { status: 404 }
        );
      }

      if (subtotal > 0 && subtotal < promo.min_order) {
        return NextResponse.json(
          {
            error: `Promo ${promo.code} membutuhkan minimal belanja Rp ${promo.min_order.toLocaleString('id-ID')}.`,
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { promo },
        {
          headers: {
            'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
          },
        }
      );
    }

    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      const activePromos = await getCachedActivePromos();
      return NextResponse.json(
        { items: activePromos },
        {
          headers: {
            'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
          },
        }
      );
    }

    const { data, error } = await supabase
      .from('promos')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ items: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat promo.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const code = String(body.code ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const description = String(body.description ?? '').trim();
    const discount_type = body.discount_type === 'FIXED' ? 'FIXED' : 'PERCENT';
    const discount_value = Number(body.discount_value);
    const min_order = Math.max(0, Number(body.min_order ?? 0));

    if (!code || code.length < 3) {
      return NextResponse.json({ error: 'Kode promo minimal 3 karakter.' }, { status: 400 });
    }
    if (!Number.isFinite(discount_value) || discount_value <= 0) {
      return NextResponse.json({ error: 'Nilai diskon harus > 0.' }, { status: 400 });
    }
    if (discount_type === 'PERCENT' && discount_value > 100) {
      return NextResponse.json({ error: 'Diskon persen maksimal 100%.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('promos')
      .insert({
        code,
        description: description || `Promo ${code}`,
        discount_type,
        discount_value: Math.round(discount_value),
        min_order: Math.round(min_order),
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    invalidatePromoCache();
    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuat promo.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const id = Number(body.id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: 'ID promo tidak valid.' }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);
    if (body.description !== undefined) updates.description = String(body.description).trim();

    const { data, error } = await supabase
      .from('promos')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    invalidatePromoCache();
    return NextResponse.json({ item: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal update promo.' },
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
    const id = Number(searchParams.get('id'));
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: 'ID promo tidak valid.' }, { status: 400 });
    }
    const { error } = await supabase.from('promos').delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    invalidatePromoCache();
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghapus promo.' },
      { status: 500 }
    );
  }
}
