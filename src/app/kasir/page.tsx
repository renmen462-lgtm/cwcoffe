import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminContext } from '@/lib/auth';
import { KasirClient } from '@/components/KasirClient';
import {
  CashierShift,
  DEFAULT_LANDING_CONFIG,
  MenuItem,
  OrderRecord,
  StoreSettings,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function KasirPage() {
  const { supabase, isStaff, isAdmin, name } = await getAdminContext();
  if (!isStaff) {
    redirect('/login?next=/kasir');
  }

  const [menusRes, pendingRes, paidRes, shiftRes, settingsRes] =
    await Promise.all([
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
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('status', 'PAID')
        .neq('prep_status', 'READY')
        .order('paid_at', { ascending: false })
        .limit(20),
      supabase
        .from('cashier_shifts')
        .select('*')
        .eq('status', 'OPEN')
        .order('opened_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.from('store_settings').select('*').eq('id', 1).single(),
    ]);

  const initialMenus = (menusRes.data ?? []) as MenuItem[];
  const initialPendingOrders = (pendingRes.data ?? []) as OrderRecord[];
  const initialPrepOrders = (paidRes.data ?? []) as OrderRecord[];
  const initialActiveShift = (shiftRes.data as CashierShift | null) ?? null;

  const rawSettings = settingsRes.data as StoreSettings | null;
  const settings: StoreSettings = rawSettings
    ? {
        ...rawSettings,
        landing_config: {
          ...DEFAULT_LANDING_CONFIG,
          ...(rawSettings.landing_config ?? {}),
        },
      }
    : {
        id: 1,
        store_name: 'CW Coffee & Eatery',
        tagline: 'Coffee & Eatery • #SemangatTiadaBatas • Open 24 Hours',
        is_open_24h: true,
        operating_hours_label: 'Open 24 Hours • Senin - Minggu',
        address: 'Jl. Kopi Nusantara No. 24, Jakarta Selatan',
        phone: '+62 812-2400-2026',
        email: 'hello@cwcoffee.id',
        qris_image_url: null,
        bank_info: 'BCA 8820-2400-24 a.n. CW Coffee Indonesia',
        landing_config: DEFAULT_LANDING_CONFIG,
        updated_at: new Date().toISOString(),
      };

  return (
    <KasirClient
      initialMenus={initialMenus}
      initialPendingOrders={initialPendingOrders}
      initialPrepOrders={initialPrepOrders}
      initialActiveShift={initialActiveShift}
      settings={settings}
      adminName={name}
      isAdmin={isAdmin}
    />
  );
}
