import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminContext } from '@/lib/auth';
import { AdminClient } from '@/components/AdminClient';
import { MenuItem, OrderRecord, StoreSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const { supabase, isAdmin, email } = await getAdminContext();
  if (!isAdmin) {
    redirect('/login?next=/admin');
  }

  const jakartaToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const todayStart = new Date(`${jakartaToday}T00:00:00+07:00`).toISOString();
  const todayEnd = new Date(`${jakartaToday}T23:59:59.999+07:00`).toISOString();

  const [menusRes, ordersRes, todayRes, pendingRes, settingsRes] =
    await Promise.all([
      supabase
        .from('menus')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true })
        .limit(50),
      supabase
        .from('orders')
        .select('*, order_items(*)', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(0, 11),
      supabase
        .from('orders')
        .select('total_amount, status')
        .gte('created_at', todayStart)
        .lte('created_at', todayEnd),
      supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
      supabase.from('store_settings').select('*').eq('id', 1).single(),
    ]);

  const initialMenus = (menusRes.data ?? []) as MenuItem[];
  const initialOrders = (ordersRes.data ?? []) as OrderRecord[];
  const initialOrdersTotal = ordersRes.count ?? initialOrders.length;

  const todayPaid = (todayRes.data ?? []).filter((o) => o.status === 'PAID');
  const todayRevenue = todayPaid.reduce((s, o) => s + (o.total_amount ?? 0), 0);

  const initialSettings = (settingsRes.data as StoreSettings | null) ?? {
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
    <AdminClient
      initialMenus={initialMenus}
      initialOrders={initialOrders}
      initialOrdersTotal={initialOrdersTotal}
      initialSummary={{
        todayRevenue,
        todayPaidCount: todayPaid.length,
        pendingCount: pendingRes.count ?? 0,
      }}
      initialSettings={initialSettings}
      adminEmail={email ?? 'admin@cwcoffee.id'}
    />
  );
}
