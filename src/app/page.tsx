import React from 'react';
import { cookies } from 'next/headers';
import { getAdminContext } from '@/lib/auth';
import {
  getCachedMenusPage,
  getCachedPopularMenus,
  getCachedStoreSettings,
} from '@/lib/cache';
import { sanitizeTableParam } from '@/lib/menu-options';
import { LandingClient } from '@/components/LandingClient';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  const [cookieStore, params] = await Promise.all([cookies(), searchParams]);
  const hasSessionCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));
  const initialTable = sanitizeTableParam(params.table ?? null);

  const [menusRes, initialPopular, settings, authCtx] = await Promise.all([
    getCachedMenusPage({ category: 'All', search: '', page: 1, limit: 8 }),
    getCachedPopularMenus(),
    getCachedStoreSettings(),
    hasSessionCookie
      ? getAdminContext()
      : Promise.resolve({ isAdmin: false, isStaff: false }),
  ]);

  return (
    <LandingClient
      initialMenus={menusRes.items}
      initialTotal={menusRes.total}
      initialPopular={initialPopular}
      settings={settings}
      isAdmin={authCtx.isAdmin}
      isStaff={authCtx.isStaff}
      initialTable={initialTable}
    />
  );
}
