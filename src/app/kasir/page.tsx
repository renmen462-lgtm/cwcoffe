import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminContext } from '@/lib/auth';
import { getCachedMenusPage, getCachedStoreSettings } from '@/lib/cache';
import { KasirClient } from '@/components/KasirClient';
import { CashierShift, OrderRecord } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function KasirPage() {
  const { supabase, isStaff, isAdmin, name } = await getAdminContext();
  if (!isStaff) {
    redirect('/login?next=/kasir');
  }

  const [menusRes, pendingRes, paidRes, shiftRes, settings] = await Promise.all([
    getCachedMenusPage({ category: 'All', search: '', page: 1, limit: 50 }),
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
    getCachedStoreSettings(),
  ]);

  return (
    <KasirClient
      initialMenus={menusRes.items}
      initialPendingOrders={(pendingRes.data ?? []) as OrderRecord[]}
      initialPrepOrders={(paidRes.data ?? []) as OrderRecord[]}
      initialActiveShift={(shiftRes.data as CashierShift | null) ?? null}
      settings={settings}
      adminName={name}
      isAdmin={isAdmin}
    />
  );
}
