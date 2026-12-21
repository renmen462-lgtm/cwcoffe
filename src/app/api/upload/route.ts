import { NextRequest, NextResponse } from 'next/server';
import { getAdminContext } from '@/lib/auth';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export async function POST(request: NextRequest) {
  try {
    const { supabase, isAdmin } = await getAdminContext();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Hanya Admin yang dapat mengunggah gambar.' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') ?? 'menus').replace(/[^a-z0-9_-]/gi, '');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File gambar tidak ditemukan.' }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Format gambar harus JPG, PNG, WebP, atau GIF.' },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Ukuran gambar maksimal 5 MB.' },
        { status: 400 }
      );
    }

    const ext = EXT_BY_MIME[file.type] ?? 'png';
    const fileName = `${folder || 'menus'}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);

    const { error: uploadError } = await supabase.storage
      .from('menu-images')
      .upload(fileName, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 400 });
    }

    const { data: publicUrlData } = supabase.storage
      .from('menu-images')
      .getPublicUrl(fileName);

    return NextResponse.json({
      url: publicUrlData.publicUrl,
      path: fileName,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengunggah gambar.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
