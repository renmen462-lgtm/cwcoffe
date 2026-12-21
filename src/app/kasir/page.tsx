import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminContext } from '@/lib/auth';
import { KasirClient } from '@/components/KasirClient';
import { MenuItem, OrderRecord, StoreSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function KasirPage() {
  const { supabase, isAdmin, name } = await getAdminContext();
  if (!isAdmin) {
    redirect('/login?next=/kasir');
  }

  const [menusRes, pendingRes, settingsRes] = await Promise.all([
    supabase
      .from('menus')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .limit(40),
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false })
      .limit(30),
    supabase.from('store_settings').select('*').eq('id', 1).single(),
  ]);

  const initialMenus = (menusRes.data ?? []) as MenuItem[];
  const initialPendingOrders = (pendingRes.data ?? []) as OrderRecord[];
  const settings = (settingsRes.data as StoreSettings | null) ?? {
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

  return (
    <KasirClient
      initialMenus={initialMenus}
      initialPendingOrders={initialPendingOrders}
      settings={settings}
      adminName={name}
    />
  );
}
