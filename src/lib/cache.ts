import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import {
  DEFAULT_LANDING_CONFIG,
  MenuItem,
  PromoItem,
  StoreSettings,
} from '@/types/database';

export const CACHE_TAGS = {
  MENUS: 'cw-menus',
  SETTINGS: 'cw-settings',
  PROMOS: 'cw-promos',
} as const;

const FALLBACK_SETTINGS: StoreSettings = {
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
  updated_at: '2026-12-21T00:00:00.000Z',
};

/**
 * Stateless public client (no cookies()) so unstable_cache works safely in Next.js 16.
 */
function createPublicAnonClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}

export interface MenuPageQuery {
  category: string;
  search: string;
  page: number;
  limit: number;
  popularOnly?: boolean;
  availableOnly?: boolean;
}

export interface CachedMenusPageResult {
  items: MenuItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getCachedMenusPage({
  category,
  search,
  page,
  limit,
  popularOnly = false,
  availableOnly = false,
}: MenuPageQuery): Promise<CachedMenusPageResult> {
  const normalizedCategory = category.trim() || 'All';
  const normalizedSearch = search.trim().toLowerCase();
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));

  const runner = unstable_cache(
    async (): Promise<CachedMenusPageResult> => {
      const supabase = createPublicAnonClient();
      const from = (safePage - 1) * safeLimit;
      const to = from + safeLimit - 1;

      let query = supabase
        .from('menus')
        .select('*', { count: 'exact' })
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });

      if (normalizedCategory && normalizedCategory !== 'All') {
        query = query.eq('category', normalizedCategory);
      }

      if (popularOnly) {
        query = query.eq('is_popular', true);
      }

      if (availableOnly) {
        query = query.eq('is_available', true);
      }

      if (normalizedSearch) {
        query = query.or(
          `name.ilike.%${normalizedSearch}%,description.ilike.%${normalizedSearch}%`
        );
      }

      const { data, error, count } = await query.range(from, to);
      if (error) {
        throw new Error(error.message);
      }

      const items = (data ?? []) as MenuItem[];
      const total = count ?? items.length;
      return {
        items,
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      };
    },
    [
      'cw-menus-page',
      normalizedCategory,
      normalizedSearch,
      String(safePage),
      String(safeLimit),
      String(popularOnly),
      String(availableOnly),
    ],
    {
      tags: [CACHE_TAGS.MENUS],
      revalidate: 60,
    }
  );

  return runner();
}

export const getCachedPopularMenus = unstable_cache(
  async (): Promise<MenuItem[]> => {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from('menus')
      .select('*')
      .eq('is_popular', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .limit(4);

    return (data ?? []) as MenuItem[];
  },
  ['cw-popular-menus'],
  {
    tags: [CACHE_TAGS.MENUS],
    revalidate: 60,
  }
);

export const getCachedStoreSettings = unstable_cache(
  async (): Promise<StoreSettings> => {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .single();

    const raw = data as StoreSettings | null;
    if (!raw) return FALLBACK_SETTINGS;
    return {
      ...FALLBACK_SETTINGS,
      ...raw,
      landing_config: {
        ...DEFAULT_LANDING_CONFIG,
        ...(raw.landing_config ?? {}),
      },
    };
  },
  ['cw-store-settings'],
  {
    tags: [CACHE_TAGS.SETTINGS],
    revalidate: 120,
  }
);

export const getCachedActivePromos = unstable_cache(
  async (): Promise<PromoItem[]> => {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from('promos')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    return (data ?? []) as PromoItem[];
  },
  ['cw-active-promos'],
  {
    tags: [CACHE_TAGS.PROMOS],
    revalidate: 60,
  }
);

export function invalidateMenuCache() {
  revalidateTag(CACHE_TAGS.MENUS, { expire: 0 });
  revalidatePath('/');
  revalidatePath('/admin');
  revalidatePath('/kasir');
}

export function invalidateSettingsCache() {
  revalidateTag(CACHE_TAGS.SETTINGS, { expire: 0 });
  revalidatePath('/');
  revalidatePath('/admin');
  revalidatePath('/kasir');
}

export function invalidatePromoCache() {
  revalidateTag(CACHE_TAGS.PROMOS, { expire: 0 });
}
