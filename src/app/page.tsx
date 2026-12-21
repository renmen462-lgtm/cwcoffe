import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { getAdminContext } from '@/lib/auth';
import { LandingClient } from '@/components/LandingClient';
import { MenuItem, StoreSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

const FALLBACK_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'CW Coffee',
  tagline: 'Good Coffee, Better Days — Open 24 Hours',
  is_open_24h: true,
  operating_hours_label: 'Open 24 Hours • Senin - Minggu',
  address: 'Jl. Kopi Nusantara No. 24, Jakarta Selatan',
  phone: '+62 812-2400-2026',
  email: 'hello@cwcoffee.id',
  qris_image_url: null,
  bank_info: 'BCA 8820-2400-24 a.n. CW Coffee Indonesia',
  updated_at: new Date().toISOString(),
};

export default async function HomePage() {
  const supabase = await createClient();
  const { isAdmin } = await getAdminContext();

  const [menusRes, popularRes, settingsRes] = await Promise.all([
    supabase
      .from('menus')
      .select('*', { count: 'exact' })
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .range(0, 7),
    supabase
      .from('menus')
      .select('*')
      .eq('is_popular', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .limit(4),
    supabase.from('store_settings').select('*').eq('id', 1).single(),
  ]);

  const initialMenus = (menusRes.data ?? []) as MenuItem[];
  const initialTotal = menusRes.count ?? initialMenus.length;
  const initialPopular = (popularRes.data ?? []) as MenuItem[];
  const settings = (settingsRes.data as StoreSettings | null) ?? FALLBACK_SETTINGS;

  return (
    <LandingClient
      initialMenus={initialMenus}
      initialTotal={initialTotal}
      initialPopular={initialPopular}
      settings={settings}
      isAdmin={isAdmin}
    />
  );
}
