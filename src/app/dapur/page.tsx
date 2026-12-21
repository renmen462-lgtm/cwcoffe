import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminContext } from '@/lib/auth';
import { DapurClient } from '@/components/DapurClient';
import { OrderRecord } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function DapurPage() {
  const { supabase, isStaff, isAdmin, name } = await getAdminContext();
  if (!isStaff) {
    redirect('/login?next=/dapur');
  }

  const [activeRes, readyRes] = await Promise.all([
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('status', 'PAID')
      .neq('prep_status', 'READY')
      .order('paid_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(30),
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('status', 'PAID')
      .eq('prep_status', 'READY')
      .order('paid_at', { ascending: false })
      .limit(10),
  ]);

  return (
    <DapurClient
      initialActiveOrders={(activeRes.data ?? []) as OrderRecord[]}
      initialReadyOrders={(readyRes.data ?? []) as OrderRecord[]}
      adminName={name}
      isAdmin={isAdmin}
    />
  );
}
