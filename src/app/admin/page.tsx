import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminContext } from '@/lib/auth';
import { getCachedMenusPage, getCachedStoreSettings } from '@/lib/cache';
import { AdminClient } from '@/components/AdminClient';

export const dynamic = 'force-dynamic';

interface DashboardSummaryRpc {
  todayRevenue?: number;
  todayPaidCount?: number;
  pendingCount?: number;
  totalMenus?: number;
  totalMessages?: number;
  activeShiftLabel?: string | null;
}

export default async function AdminPage() {
  const { supabase, isAdmin, isStaff, isSuperAdmin, userId, email } =
    await getAdminContext();

  if (!isAdmin) {
    redirect(isStaff ? '/kasir' : '/login?next=/admin');
  }

  const [summaryRes, menusPage1, initialSettings] = await Promise.all([
    supabase.rpc('get_admin_dashboard_summary'),
    getCachedMenusPage({ category: 'All', search: '', page: 1, limit: 10 }),
    getCachedStoreSettings(),
  ]);

  const rpcData = (summaryRes.data ?? {}) as DashboardSummaryRpc;

  return (
    <AdminClient
      initialMenus={menusPage1.items}
      initialMenusTotal={menusPage1.total}
      initialSummary={{
        todayRevenue: rpcData.todayRevenue ?? 0,
        todayPaidCount: rpcData.todayPaidCount ?? 0,
        pendingCount: rpcData.pendingCount ?? 0,
        totalMenus: rpcData.totalMenus ?? menusPage1.total,
        totalMessages: rpcData.totalMessages ?? 0,
        activeShiftLabel: rpcData.activeShiftLabel ?? null,
      }}
      initialSettings={initialSettings}
      adminEmail={email ?? 'admin@cwcoffee.id'}
      isSuperAdmin={isSuperAdmin}
      currentUserId={userId ?? ''}
    />
  );
}
