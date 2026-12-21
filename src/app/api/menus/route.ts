import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAdminContext } from '@/lib/auth';
import { slugifyMenuName } from '@/lib/format';
import { getCachedMenusPage, invalidateMenuCache } from '@/lib/cache';
import { normalizeProductImageUrl } from '@/lib/image-url';
import {
  parseNullableStock,
  sanitizeAddons,
  sanitizeVariants,
} from '@/lib/menu-options';

const VALID_CATEGORIES = new Set([
  'Coffee',
  'Non-Coffee',
  'Cold Drinks',
  'Pastry & Food',
  'Eatery & Food',
]);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') ?? '').trim();
    const category = (searchParams.get('category') ?? 'All').trim();
    const popularOnly = searchParams.get('popular') === 'true';
    const availableOnly = searchParams.get('available') === 'true';
    const fresh = searchParams.get('fresh') === '1';
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get('page') ?? '1', 10) || 1
    );
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(searchParams.get('limit') ?? '8', 10) || 8)
    );

    if (!fresh) {
      const result = await getCachedMenusPage({
        category,
        search,
        page,
        limit,
        popularOnly,
        availableOnly,
      });

      return NextResponse.json(result, {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        },
      });
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const supabase = await createClient();
    let query = supabase
      .from('menus')
      .select('*', { count: 'exact' })
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });

    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    if (popularOnly) {
      query = query.eq('is_popular', true);
    }
    if (availableOnly) {
      query = query.eq('is_available', true);
    }
    if (search) {
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    const { data, error, count } = await query.range(from, to);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const total = count ?? 0;
    return NextResponse.json({
      items: data ?? [],
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat menu.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Akses ditolak. Login admin diperlukan.' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name ?? '').trim();
    const category = String(body.category ?? 'Coffee').trim();
    const description = String(body.description ?? '').trim();
    const price = Number(body.price);
    const rawImageUrl = String(
      body.image_url ?? '/images/menu/kopi-susu-sahabat.webp'
    ).trim();
    const normalizedImg = normalizeProductImageUrl(rawImageUrl);
    if (normalizedImg.error || !normalizedImg.url) {
      return NextResponse.json(
        { error: normalizedImg.error ?? 'URL gambar tidak valid.' },
        { status: 400 }
      );
    }
    const image_url = normalizedImg.url;
    const is_popular = Boolean(body.is_popular);
    const is_available =
      body.is_available === undefined ? true : Boolean(body.is_available);
    const sort_order = Number.isFinite(Number(body.sort_order))
      ? Math.round(Number(body.sort_order))
      : 20;
    const variants = sanitizeVariants(body.variants);
    const addons = sanitizeAddons(body.addons);
    const stock_qty = parseNullableStock(body.stock_qty);
    const finalAvailable = stock_qty === 0 ? false : is_available;

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: 'Nama menu minimal 2 karakter.' },
        { status: 400 }
      );
    }
    if (!VALID_CATEGORIES.has(category)) {
      return NextResponse.json(
        { error: 'Kategori tidak valid.' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: 'Harga harus berupa angka >= 0.' },
        { status: 400 }
      );
    }
    if (!image_url) {
      return NextResponse.json(
        { error: 'Gambar menu wajib diisi.' },
        { status: 400 }
      );
    }

    const baseSlug = slugifyMenuName(name) || 'menu-cw';
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

    const { data, error } = await supabase
      .from('menus')
      .insert({
        name,
        slug: uniqueSlug,
        category,
        description:
          description || `Menu spesial ${name} segar setiap saat di CW Coffee.`,
        price: Math.round(price),
        image_url,
        is_popular,
        is_available: finalAvailable,
        sort_order,
        variants,
        addons,
        stock_qty,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    invalidateMenuCache();
    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menambah menu.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
