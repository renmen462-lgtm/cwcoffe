import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';
import { invalidateMenuCache } from '@/lib/cache';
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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Akses ditolak. Login admin diperlukan.' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const menuId = Number.parseInt(id, 10);
    if (!Number.isFinite(menuId) || menuId <= 0) {
      return NextResponse.json({ error: 'ID menu tidak valid.' }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2) {
        return NextResponse.json({ error: 'Nama menu minimal 2 karakter.' }, { status: 400 });
      }
      updates.name = name;
    }

    if (body.category !== undefined) {
      const category = String(body.category).trim();
      if (!VALID_CATEGORIES.has(category)) {
        return NextResponse.json({ error: 'Kategori tidak valid.' }, { status: 400 });
      }
      updates.category = category;
    }

    if (body.description !== undefined) {
      updates.description = String(body.description).trim();
    }

    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price < 0) {
        return NextResponse.json({ error: 'Harga harus berupa angka >= 0.' }, { status: 400 });
      }
      updates.price = Math.round(price);
    }

    if (body.image_url !== undefined) {
      const img = String(body.image_url).trim();
      if (!img) {
        return NextResponse.json({ error: 'URL gambar tidak boleh kosong.' }, { status: 400 });
      }
      const normalizedImg = normalizeProductImageUrl(img);
      if (normalizedImg.error || !normalizedImg.url) {
        return NextResponse.json(
          { error: normalizedImg.error ?? 'URL gambar tidak valid.' },
          { status: 400 }
        );
      }
      updates.image_url = normalizedImg.url;
    }

    if (body.is_popular !== undefined) {
      updates.is_popular = Boolean(body.is_popular);
    }

    if (body.is_available !== undefined) {
      updates.is_available = Boolean(body.is_available);
    }

    if (body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))) {
      updates.sort_order = Math.round(Number(body.sort_order));
    }

    if (body.variants !== undefined) {
      updates.variants = sanitizeVariants(body.variants);
    }

    if (body.addons !== undefined) {
      updates.addons = sanitizeAddons(body.addons);
    }

    if (body.stock_qty !== undefined) {
      const parsedStock = parseNullableStock(body.stock_qty);
      updates.stock_qty = parsedStock;
      if (parsedStock === 0) {
        updates.is_available = false;
      } else if (parsedStock !== null && parsedStock > 0 && body.is_available === undefined) {
        updates.is_available = true;
      }
    }

    const { data, error } = await supabase
      .from('menus')
      .update(updates)
      .eq('id', menuId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    invalidateMenuCache();
    return NextResponse.json({ item: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memperbarui menu.';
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
        { error: 'Akses ditolak. Login admin diperlukan.' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const menuId = Number.parseInt(id, 10);
    if (!Number.isFinite(menuId) || menuId <= 0) {
      return NextResponse.json({ error: 'ID menu tidak valid.' }, { status: 400 });
    }

    const { error } = await supabase.from('menus').delete().eq('id', menuId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    invalidateMenuCache();
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghapus menu.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
