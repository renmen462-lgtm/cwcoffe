import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAdminContext } from '@/lib/auth';
import { getCachedStoreSettings, invalidateSettingsCache } from '@/lib/cache';
import { normalizeProductImageUrl } from '@/lib/image-url';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fresh = searchParams.get('fresh') === '1';

    if (!fresh) {
      const settings = await getCachedStoreSettings();
      return NextResponse.json(
        { settings },
        {
          headers: {
            'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
          },
        }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ settings: data });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal memuat pengaturan toko.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Akses ditolak. Login admin diperlukan.' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    const textFields = [
      'store_name',
      'tagline',
      'operating_hours_label',
      'address',
      'phone',
      'email',
      'qris_image_url',
      'bank_info',
    ] as const;

    for (const key of textFields) {
      if (body[key] !== undefined) {
        updates[key] = body[key] === null ? null : String(body[key]).trim();
      }
    }

    if (body.is_open_24h !== undefined) {
      updates.is_open_24h = Boolean(body.is_open_24h);
    }

    if (body.qris_image_url !== undefined) {
      if (body.qris_image_url === null || body.qris_image_url === '') {
        updates.qris_image_url = null;
      } else {
        const res = normalizeProductImageUrl(String(body.qris_image_url));
        if (res.error) {
          return NextResponse.json({ error: res.error }, { status: 400 });
        }
        updates.qris_image_url = res.url;
      }
    }

    if (
      body.landing_config !== undefined &&
      typeof body.landing_config === 'object'
    ) {
      const lc = { ...(body.landing_config as Record<string, unknown>) };
      for (const slot of ['hero_image_url', 'hero_spotlight_url', 'story_image_url'] as const) {
        if (typeof lc[slot] === 'string' && lc[slot]) {
          const norm = normalizeProductImageUrl(String(lc[slot]));
          if (!norm.error && norm.url) lc[slot] = norm.url;
        }
      }
      if (Array.isArray(lc.gallery)) {
        lc.gallery = lc.gallery.map((g) => {
          if (g && typeof g === 'object' && typeof (g as Record<string, unknown>).src === 'string') {
            const norm = normalizeProductImageUrl(String((g as Record<string, unknown>).src));
            return {
              ...(g as Record<string, unknown>),
              src: !norm.error && norm.url ? norm.url : (g as Record<string, unknown>).src,
            };
          }
          return g;
        });
      }
      updates.landing_config = lc;
    }

    const { data, error } = await supabase
      .from('store_settings')
      .update(updates)
      .eq('id', 1)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    invalidateSettingsCache();
    return NextResponse.json({ settings: data });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
