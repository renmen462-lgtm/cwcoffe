'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Search,
  RefreshCw,
  Download,
  Store,
  Home,
  LogOut,
  TrendingUp,
  ShoppingBag,
  Coffee,
  X,
  Eye,
  Clock,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  LayoutTemplate,
  Users,
  Tag,
  Inbox,
  Copy,
  Shield,
  Ban,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  BarChart3,
  QrCode,
  ChefHat,
  Wallet,
  ExternalLink,
  Menu,
} from 'lucide-react';
import {
  CashierShift,
  ContactMessageItem,
  DEFAULT_LANDING_CONFIG,
  FinanceEntry,
  FinanceEntryType,
  LandingConfig,
  MENU_CATEGORIES,
  MenuAddonOption,
  MenuCategory,
  MenuCategoryFilter,
  MenuItem,
  MenuVariantOption,
  OrderRecord,
  PromoItem,
  SalesAnalyticsData,
  StaffUserItem,
  StoreSettings,
} from '@/types/database';
import { formatJakartaDateTime, formatRupiah } from '@/lib/format';
import { resolveStaffLoginEmail } from '@/lib/auth-identifier';
import { normalizeProductImageUrl } from '@/lib/image-url';
import { BrandLogo } from '@/components/BrandLogo';
import { ReceiptModal } from '@/components/ReceiptModal';
import { AdminQrTablesPanel } from '@/components/AdminQrTablesPanel';
import { AdminAnalyticsPanel } from '@/components/AdminAnalyticsPanel';
import { AdminFinancePanel, FinanceSummary30d } from '@/components/AdminFinancePanel';
import { useToast } from '@/components/ToastProvider';
import { createClient } from '@/lib/supabase/client';
import { cwSound } from '@/lib/sound';

interface AdminClientProps {
  initialMenus: MenuItem[];
  initialMenusTotal: number;
  initialSummary: {
    todayRevenue: number;
    todayPaidCount: number;
    pendingCount: number;
    totalMenus: number;
    totalMessages: number;
    activeShiftLabel: string | null;
  };
  initialSettings: StoreSettings;
  adminEmail: string;
  isSuperAdmin: boolean;
  currentUserId: string;
}

interface CachedAdminMenusPage {
  items: MenuItem[];
  total: number;
  totalPages: number;
}

const IMAGE_PRESETS = [
  { label: 'Kopi Susu Sahabat', url: '/images/menu/kopi-susu-sahabat.webp' },
  { label: 'Fresh Honey Lemon', url: '/images/menu/fresh-honey-lemon.webp' },
  { label: 'Milo Creamy', url: '/images/menu/milo-creamy.webp' },
  { label: 'Salted Caramel', url: '/images/menu/salted-caramel-latte.webp' },
  { label: 'Oreo Iced Latte', url: '/images/menu/oreo-iced-latte.webp' },
  { label: 'Black Creamy', url: '/images/menu/black-creamy.webp' },
  { label: 'Caffè Latte', url: '/images/menu/caffe-latte.webp' },
  { label: 'Americano', url: '/images/menu/americano.webp' },
  { label: 'Chocolate Croissant', url: '/images/menu/chocolate-croissant.webp' },
];

type AdminTab =
  | 'menus'
  | 'finance'
  | 'analytics'
  | 'qrmenu'
  | 'landing'
  | 'users'
  | 'orders'
  | 'promos'
  | 'inbox';

interface AdminNavItem {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV_GROUPS: { group: string; items: AdminNavItem[] }[] = [
  {
    group: 'Operasional & Katalog',
    items: [
      { id: 'menus', label: 'Kelola Menu', icon: Coffee },
      { id: 'orders', label: 'Transaksi & Shift 24J', icon: ShoppingBag },
      { id: 'promos', label: 'Promo & Voucher', icon: Tag },
      { id: 'qrmenu', label: 'QR Meja', icon: QrCode },
    ],
  },
  {
    group: 'Keuangan & Laporan',
    items: [
      { id: 'finance', label: 'Keuangan', icon: Wallet },
      { id: 'analytics', label: 'Grafik & Analitik', icon: BarChart3 },
    ],
  },
  {
    group: 'Konten & Sistem',
    items: [
      { id: 'landing', label: 'Editor Landing Page', icon: LayoutTemplate },
      { id: 'users', label: 'Login & Akun Admin', icon: Users },
      { id: 'inbox', label: 'Inbox & Pengaturan', icon: Inbox },
    ],
  },
];

const ADMIN_TAB_META: Record<AdminTab, { title: string; subtitle: string }> = {
  menus: {
    title: 'Kelola Menu & Ringkasan Harian',
    subtitle: 'Atur harga, stok harian, varian, dan foto produk Google Drive lh3.',
  },
  orders: {
    title: 'Transaksi & Shift Kasir 24 Jam',
    subtitle: 'Pantau riwayat order lunas/antrean, cetak struk, export CSV, dan tutup shift.',
  },
  promos: {
    title: 'Promo & Voucher Diskon',
    subtitle: 'Kelola kode diskon persentase maupun nominal untuk pelanggan CW Coffee.',
  },
  qrmenu: {
    title: 'Generator QR Code Meja',
    subtitle: 'Buat dan cetak stiker QR pemesanan otomatis per nomor meja.',
  },
  finance: {
    title: 'Catatan Keuangan Profesional',
    subtitle: 'Pembukuan uang masuk non-POS, pengeluaran operasional, dan arus kas bersih.',
  },
  analytics: {
    title: 'Dashboard 4 Grafik & Analitik',
    subtitle: 'Pantau grafik keuangan, pelanggan, menu best seller, dan kategori kas.',
  },
  landing: {
    title: 'Editor Landing Page CW Coffee',
    subtitle: 'Ubah teks Hero typing effect, poster promo, visibilitas, dan galeri outlet.',
  },
  users: {
    title: 'Login & Hak Akses Akun',
    subtitle: 'Kelola akun Super Admin, Admin, dan Kasir dengan proteksi akses penuh.',
  },
  inbox: {
    title: 'Inbox Reservasi & Pengaturan Toko',
    subtitle: 'Kelola pesan masuk CWClub, rekening transfer, QRIS toko, dan password akun.',
  },
};

export function AdminClient({
  initialMenus,
  initialMenusTotal,
  initialSummary,
  initialSettings,
  adminEmail,
  isSuperAdmin,
  currentUserId,
}: AdminClientProps) {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('menus');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [landingSection, setLandingSection] = useState<'hero' | 'story' | 'gallery'>('hero');
  const [summary, setSummary] = useState(initialSummary);

  // 1. MENUS STATE (Paginated 10/page + Cached)
  const [menus, setMenus] = useState<MenuItem[]>(initialMenus);
  const [menusTotal, setMenusTotal] = useState(initialMenusTotal);
  const [menuPage, setMenuPage] = useState(1);
  const [menusTotalPages, setMenusTotalPages] = useState(
    Math.max(1, Math.ceil(initialMenusTotal / 10))
  );
  const [menuCategory, setMenuCategory] = useState<MenuCategoryFilter>('All');
  const [menuSearch, setMenuSearch] = useState('');
  const [debouncedMenuSearch, setDebouncedMenuSearch] = useState('');
  const [loadingMenus, setLoadingMenus] = useState(false);
  const menuCacheRef = useRef<Map<string, CachedAdminMenusPage>>(
    new Map([
      [
        'All||1',
        {
          items: initialMenus,
          total: initialMenusTotal,
          totalPages: Math.max(1, Math.ceil(initialMenusTotal / 10)),
        },
      ],
    ])
  );

  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<MenuCategory>('Coffee');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formSortOrder, setFormSortOrder] = useState('10');
  const [formImageUrl, setFormImageUrl] = useState(
    '/images/menu/kopi-susu-sahabat.webp'
  );
  const [previewImgError, setPreviewImgError] = useState(false);
  const [formPopular, setFormPopular] = useState(false);
  const [formAvailable, setFormAvailable] = useState(true);
  const [formStockQty, setFormStockQty] = useState('');
  const [formVariants, setFormVariants] = useState<MenuVariantOption[]>([]);
  const [formAddons, setFormAddons] = useState<MenuAddonOption[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingMenu, setSavingMenu] = useState(false);

  const [deleteMenuTarget, setDeleteMenuTarget] = useState<MenuItem | null>(null);
  const [deletingMenu, setDeletingMenu] = useState(false);

  // 2. LANDING PAGE CMS STATE
  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [cms, setCms] = useState<LandingConfig>({
    ...DEFAULT_LANDING_CONFIG,
    ...(initialSettings.landing_config ?? {}),
  });
  const [savingCms, setSavingCms] = useState(false);
  const [uploadingCmsSlot, setUploadingCmsSlot] = useState<string | null>(null);

  // 3. ADMIN & STAFF USERS STATE (Lazy-loaded on tab click/hover)
  const [staffUsers, setStaffUsers] = useState<StaffUserItem[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const usersLoadedRef = useRef(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUserItem | null>(null);
  const [userFormName, setUserFormName] = useState('');
  const [userFormEmail, setUserFormEmail] = useState('');
  const [userFormPassword, setUserFormPassword] = useState('');
  const [userFormRole, setUserFormRole] = useState<StaffUserItem['role']>('kasir');
  const [savingUser, setSavingUser] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<StaffUserItem | null>(
    null
  );
  const [deletingUser, setDeletingUser] = useState(false);

  // 4. ORDERS & SHIFTS STATE (Lazy-loaded on tab click/hover)
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [orderSearch, setOrderSearch] = useState('');
  const [debouncedOrderSearch, setDebouncedOrderSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('ALL');
  const [orderMethod, setOrderMethod] = useState('ALL');
  const [orderDate, setOrderDate] = useState('');
  const [loadingOrders, setLoadingOrders] = useState(false);
  const ordersLoadedRef = useRef(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<OrderRecord | null>(
    null
  );
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [shifts, setShifts] = useState<CashierShift[]>([]);

  // 5. PROMOS STATE (Lazy-loaded on tab click/hover)
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [loadingPromos, setLoadingPromos] = useState(false);
  const promosLoadedRef = useRef(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoDescInput, setPromoDescInput] = useState('');
  const [promoTypeInput, setPromoTypeInput] = useState<'PERCENT' | 'FIXED'>(
    'PERCENT'
  );
  const [promoValueInput, setPromoValueInput] = useState('10');
  const [promoMinInput, setPromoMinInput] = useState('30000');
  const [savingPromo, setSavingPromo] = useState(false);

  // 6. INBOX & ACCOUNT SETTINGS STATE (Messages lazy-loaded on tab click/hover)
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const inboxLoadedRef = useRef(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQris, setUploadingQris] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // 7. ANALYTICS STATE (Lazy-loaded on tab click/hover)
  const [analytics, setAnalytics] = useState<SalesAnalyticsData | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState(7);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const analyticsLoadedRef = useRef(false);

  // 8. FINANCE LEDGER STATE (Lazy-loaded on tab click/hover)
  const [financeEntries, setFinanceEntries] = useState<FinanceEntry[]>([]);
  const [financeTotal, setFinanceTotal] = useState(0);
  const [financePage, setFinancePage] = useState(1);
  const [financeTotalPages, setFinanceTotalPages] = useState(1);
  const [financeSummary, setFinanceSummary] = useState<FinanceSummary30d | null>(null);
  const [financeTypeFilter, setFinanceTypeFilter] = useState<'ALL' | FinanceEntryType>('ALL');
  const [financeCategoryFilter, setFinanceCategoryFilter] = useState('ALL');
  const [financeMonthFilter, setFinanceMonthFilter] = useState('');
  const [financeSearchQuery, setFinanceSearchQuery] = useState('');
  const [loadingFinance, setLoadingFinance] = useState(false);
  const financeLoadedRef = useRef(false);
  const financeSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (financeSearchTimerRef.current) {
        clearTimeout(financeSearchTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedMenuSearch(menuSearch.trim());
      setMenuPage(1);
    }, 260);
    return () => clearTimeout(t);
  }, [menuSearch]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedOrderSearch(orderSearch.trim());
      setOrdersPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [orderSearch]);

  const prefetchAdminMenus = useCallback(
    async (cat: MenuCategoryFilter, q: string, targetPage: number) => {
      const key = `${cat}|${q}|${targetPage}`;
      if (menuCacheRef.current.has(key)) return;
      try {
        const params = new URLSearchParams({
          category: cat,
          search: q,
          limit: '10',
          page: String(targetPage),
        });
        const res = await fetch(`/api/menus?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          items?: MenuItem[];
          total?: number;
          totalPages?: number;
        };
        menuCacheRef.current.set(key, {
          items: data.items ?? [],
          total: data.total ?? 0,
          totalPages: data.totalPages ?? 1,
        });
      } catch {
        // Silent background prefetch
      }
    },
    []
  );

  // Prefetch menu page 2 gently after initial render
  useEffect(() => {
    if (initialMenusTotal <= 10) return;
    const t = setTimeout(() => {
      void prefetchAdminMenus('All', '', 2);
    }, 650);
    return () => clearTimeout(t);
  }, [initialMenusTotal, prefetchAdminMenus]);

  const fetchAdminMenus = useCallback(
    async (
      cat: MenuCategoryFilter,
      q: string,
      targetPage: number,
      force = false
    ) => {
      const key = `${cat}|${q}|${targetPage}`;
      if (!force && menuCacheRef.current.has(key)) {
        const cached = menuCacheRef.current.get(key)!;
        setMenus(cached.items);
        setMenusTotal(cached.total);
        setMenusTotalPages(cached.totalPages);
        return;
      }

      setLoadingMenus(true);
      try {
        const params = new URLSearchParams({
          category: cat,
          search: q,
          limit: '10',
          page: String(targetPage),
        });
        if (force) params.set('fresh', '1');
        const res = await fetch(`/api/menus?${params.toString()}`);
        const data = (await res.json()) as {
          items?: MenuItem[];
          total?: number;
          totalPages?: number;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error ?? 'Gagal memuat menu.');
        const payload: CachedAdminMenusPage = {
          items: data.items ?? [],
          total: data.total ?? 0,
          totalPages: data.totalPages ?? 1,
        };
        menuCacheRef.current.set(key, payload);
        setMenus(payload.items);
        setMenusTotal(payload.total);
        setMenusTotalPages(payload.totalPages);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat menu.', 'error');
      } finally {
        setLoadingMenus(false);
      }
    },
    [showToast]
  );

  const menuFirstMount = useRef(true);
  useEffect(() => {
    if (menuFirstMount.current) {
      menuFirstMount.current = false;
      return;
    }
    void fetchAdminMenus(menuCategory, debouncedMenuSearch, menuPage);
  }, [menuCategory, debouncedMenuSearch, menuPage, fetchAdminMenus]);

  const fetchOrders = useCallback(async () => {
    ordersLoadedRef.current = true;
    setLoadingOrders(true);
    try {
      const params = new URLSearchParams({
        search: debouncedOrderSearch,
        status: orderStatus,
        method: orderMethod,
        date: orderDate,
        page: String(ordersPage),
        limit: '12',
      });
      const [ordRes, shiftRes] = await Promise.all([
        fetch(`/api/orders?${params.toString()}`),
        fetch('/api/shifts'),
      ]);
      const data = (await ordRes.json()) as {
        items?: OrderRecord[];
        total?: number;
        totalPages?: number;
        summary?: {
          todayRevenue: number;
          todayPaidCount: number;
          pendingCount: number;
          totalMenus?: number;
          totalMessages?: number;
          activeShiftLabel?: string | null;
        };
        error?: string;
      };
      if (!ordRes.ok) throw new Error(data.error ?? 'Gagal memuat transaksi.');
      setOrders(data.items ?? []);
      setOrdersTotal(data.total ?? 0);
      setOrdersTotalPages(data.totalPages ?? 1);
      if (data.summary) {
        setSummary((prev) => ({
          ...prev,
          todayRevenue: data.summary!.todayRevenue,
          todayPaidCount: data.summary!.todayPaidCount,
          pendingCount: data.summary!.pendingCount,
          totalMenus: data.summary!.totalMenus ?? prev.totalMenus,
          totalMessages: data.summary!.totalMessages ?? prev.totalMessages,
          activeShiftLabel:
            data.summary!.activeShiftLabel !== undefined
              ? data.summary!.activeShiftLabel
              : prev.activeShiftLabel,
        }));
      }

      if (shiftRes.ok) {
        const sData = (await shiftRes.json()) as { shifts?: CashierShift[] };
        if (sData.shifts) setShifts(sData.shifts);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat laporan.', 'error');
    } finally {
      setLoadingOrders(false);
    }
  }, [debouncedOrderSearch, orderStatus, orderMethod, orderDate, ordersPage, showToast]);

  const ordersFirstMount = useRef(true);
  useEffect(() => {
    if (ordersFirstMount.current) {
      ordersFirstMount.current = false;
      return;
    }
    if (!ordersLoadedRef.current) return;
    void fetchOrders();
  }, [fetchOrders]);

  const fetchStaffUsers = useCallback(async () => {
    usersLoadedRef.current = true;
    setLoadingUsers(true);
    try {
      const res = await fetch('/api/admin/users');
      const data = (await res.json()) as { users?: StaffUserItem[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal memuat akun.');
      setStaffUsers(data.users ?? []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat akun.', 'error');
    } finally {
      setLoadingUsers(false);
    }
  }, [showToast]);

  const fetchPromos = useCallback(async () => {
    promosLoadedRef.current = true;
    setLoadingPromos(true);
    try {
      const res = await fetch('/api/promos');
      const data = (await res.json()) as { items?: PromoItem[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal memuat promo.');
      setPromos(data.items ?? []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat promo.', 'error');
    } finally {
      setLoadingPromos(false);
    }
  }, [showToast]);

  const fetchMessages = useCallback(async () => {
    inboxLoadedRef.current = true;
    setLoadingMessages(true);
    try {
      const res = await fetch('/api/contact');
      const data = (await res.json()) as {
        items?: ContactMessageItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? 'Gagal memuat kotak masuk.');
      const items = data.items ?? [];
      setMessages(items);
      setSummary((prev) => ({ ...prev, totalMessages: items.length }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat pesan.', 'error');
    } finally {
      setLoadingMessages(false);
    }
  }, [showToast]);

  const fetchAnalytics = useCallback(
    async (targetDays = analyticsDays) => {
      analyticsLoadedRef.current = true;
      setLoadingAnalytics(true);
      try {
        const res = await fetch(`/api/analytics?days=${targetDays}`);
        const data = (await res.json()) as {
          analytics?: SalesAnalyticsData;
          error?: string;
        };
        if (!res.ok || !data.analytics) {
          throw new Error(data.error ?? 'Gagal memuat analitik.');
        }
        setAnalytics(data.analytics);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memuat analitik.',
          'error'
        );
      } finally {
        setLoadingAnalytics(false);
      }
    },
    [analyticsDays, showToast]
  );

  const fetchFinance = useCallback(
    async (opts?: {
      type?: 'ALL' | FinanceEntryType;
      category?: string;
      month?: string;
      search?: string;
      page?: number;
    }) => {
      const nextType = opts?.type ?? financeTypeFilter;
      const nextCategory = opts?.category ?? financeCategoryFilter;
      const nextMonth = opts?.month ?? financeMonthFilter;
      const nextSearch = opts?.search ?? financeSearchQuery;
      const nextPage = opts?.page ?? financePage;

      financeLoadedRef.current = true;
      setLoadingFinance(true);
      try {
        const params = new URLSearchParams({
          type: nextType,
          category: nextCategory,
          month: nextMonth,
          search: nextSearch.trim(),
          page: String(nextPage),
          limit: '15',
        });
        const res = await fetch(`/api/finance?${params.toString()}`);
        const data = (await res.json()) as {
          items?: FinanceEntry[];
          total?: number;
          page?: number;
          totalPages?: number;
          summary?: FinanceSummary30d;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error ?? 'Gagal memuat catatan keuangan.');
        }
        setFinanceEntries(data.items ?? []);
        setFinanceTotal(data.total ?? 0);
        setFinancePage(data.page ?? nextPage);
        setFinanceTotalPages(data.totalPages ?? 1);
        if (data.summary) {
          setFinanceSummary(data.summary);
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memuat catatan keuangan.',
          'error'
        );
      } finally {
        setLoadingFinance(false);
      }
    },
    [
      financeTypeFilter,
      financeCategoryFilter,
      financeMonthFilter,
      financeSearchQuery,
      financePage,
      showToast,
    ]
  );

  const handleFinanceFilterChange = (next: {
    type?: 'ALL' | FinanceEntryType;
    category?: string;
    month?: string;
    search?: string;
    page?: number;
  }) => {
    const resolvedType = next.type ?? financeTypeFilter;
    const resolvedCategory = next.category ?? financeCategoryFilter;
    const resolvedMonth = next.month ?? financeMonthFilter;
    const resolvedSearch = next.search ?? financeSearchQuery;
    const resolvedPage = next.page ?? 1;

    if (next.type !== undefined) setFinanceTypeFilter(next.type);
    if (next.category !== undefined) setFinanceCategoryFilter(next.category);
    if (next.month !== undefined) setFinanceMonthFilter(next.month);
    if (next.search !== undefined) setFinanceSearchQuery(next.search);
    setFinancePage(resolvedPage);

    if (next.search !== undefined) {
      if (financeSearchTimerRef.current) {
        clearTimeout(financeSearchTimerRef.current);
      }
      financeSearchTimerRef.current = setTimeout(() => {
        void fetchFinance({
          type: resolvedType,
          category: resolvedCategory,
          month: resolvedMonth,
          search: resolvedSearch,
          page: 1,
        });
      }, 260);
      return;
    }

    void fetchFinance({
      type: resolvedType,
      category: resolvedCategory,
      month: resolvedMonth,
      search: resolvedSearch,
      page: resolvedPage,
    });
  };

  const warmTabData = (tabId: AdminTab) => {
    if (tabId === 'users' && !usersLoadedRef.current) {
      void fetchStaffUsers();
    } else if (tabId === 'orders' && !ordersLoadedRef.current) {
      void fetchOrders();
    } else if (tabId === 'promos' && !promosLoadedRef.current) {
      void fetchPromos();
    } else if (tabId === 'inbox' && !inboxLoadedRef.current) {
      void fetchMessages();
    } else if (tabId === 'analytics' && !analyticsLoadedRef.current) {
      void fetchAnalytics(analyticsDays);
    } else if (tabId === 'finance' && !financeLoadedRef.current) {
      void fetchFinance();
    }
  };

  // --- Helper upload to Supabase Storage ---
  const uploadFileToStorage = async (file: File, folder: string): Promise<string> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', folder);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.error ?? 'Upload gambar gagal.');
    }
    return data.url;
  };

  // --- MENU HANDLERS ---
  const openCreateModal = () => {
    setEditingMenu(null);
    setFormName('');
    setFormCategory('Coffee');
    setFormDescription('');
    setFormPrice('20000');
    setFormSortOrder('15');
    setFormImageUrl('/images/menu/kopi-susu-sahabat.webp');
    setPreviewImgError(false);
    setFormPopular(false);
    setFormAvailable(true);
    setFormStockQty('');
    setFormVariants([]);
    setFormAddons([]);
    setMenuModalOpen(true);
  };

  const openEditModal = (menu: MenuItem) => {
    setEditingMenu(menu);
    setFormName(menu.name);
    setFormCategory(menu.category);
    setFormDescription(menu.description);
    setFormPrice(String(menu.price));
    setFormSortOrder(String(menu.sort_order ?? 10));
    setFormImageUrl(menu.image_url);
    setPreviewImgError(false);
    setFormPopular(menu.is_popular);
    setFormAvailable(menu.is_available);
    setFormStockQty(menu.stock_qty === null || menu.stock_qty === undefined ? '' : String(menu.stock_qty));
    setFormVariants(Array.isArray(menu.variants) ? menu.variants : []);
    setFormAddons(Array.isArray(menu.addons) ? menu.addons : []);
    setMenuModalOpen(true);
  };

  const openDuplicateModal = (menu: MenuItem) => {
    setEditingMenu(null);
    setFormName(`${menu.name} (Varian)`);
    setFormCategory(menu.category);
    setFormDescription(menu.description);
    setFormPrice(String(menu.price));
    setFormSortOrder(String((menu.sort_order ?? 10) + 1));
    setFormImageUrl(menu.image_url);
    setPreviewImgError(false);
    setFormPopular(false);
    setFormAvailable(true);
    setFormStockQty(menu.stock_qty === null || menu.stock_qty === undefined ? '' : String(menu.stock_qty));
    setFormVariants(Array.isArray(menu.variants) ? menu.variants : []);
    setFormAddons(Array.isArray(menu.addons) ? menu.addons : []);
    setMenuModalOpen(true);
  };

  const handleUploadMenuImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await uploadFileToStorage(file, 'menus');
      setFormImageUrl(url);
      setPreviewImgError(false);
      cwSound.play('cart');
      showToast('Gambar berhasil diunggah ke Supabase Storage Singapore!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload gagal.', 'error');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(formPrice);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      showToast('Harga harus angka valid (>= 0).', 'error');
      return;
    }

    const normalizedImg = normalizeProductImageUrl(formImageUrl);
    if (normalizedImg.error) {
      showToast(normalizedImg.error, 'error');
      return;
    }

    setSavingMenu(true);
    try {
      const trimmedStock = formStockQty.trim();
      const parsedStock =
        trimmedStock === '' ? null : Math.max(0, Math.round(Number(trimmedStock) || 0));

      const payload = {
        name: formName.trim(),
        category: formCategory,
        description: formDescription.trim(),
        price: Math.round(numericPrice),
        sort_order: Math.round(Number(formSortOrder) || 10),
        image_url: normalizedImg.url,
        is_popular: formPopular,
        is_available: parsedStock === 0 ? false : formAvailable,
        stock_qty: parsedStock,
        variants: formVariants.filter((v) => v.name.trim() !== ''),
        addons: formAddons.filter((a) => a.name.trim() !== ''),
      };

      if (editingMenu) {
        const res = await fetch(`/api/menus/${editingMenu.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { item?: MenuItem; error?: string };
        if (!res.ok || !data.item) {
          throw new Error(data.error ?? 'Gagal memperbarui menu.');
        }

        menuCacheRef.current.clear();
        setMenus((prev) =>
          prev
            .map((m) => (m.id === editingMenu.id ? data.item! : m))
            .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        );
        cwSound.play('success');
        showToast(`Menu "${data.item.name}" berhasil diperbarui!`, 'success');
      } else {
        const res = await fetch('/api/menus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { item?: MenuItem; error?: string };
        if (!res.ok || !data.item) {
          throw new Error(data.error ?? 'Gagal menambah menu.');
        }

        menuCacheRef.current.clear();
        setMenusTotal((t) => t + 1);
        setSummary((prev) => ({ ...prev, totalMenus: prev.totalMenus + 1 }));
        void fetchAdminMenus(menuCategory, debouncedMenuSearch, menuPage, true);
        cwSound.play('success');
        showToast(`Menu baru "${data.item.name}" ditambahkan!`, 'success');
      }

      setMenuModalOpen(false);
    } catch (err) {
      cwSound.play('error');
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan menu.', 'error');
    } finally {
      setSavingMenu(false);
    }
  };

  const handleQuickMenuPatch = async (
    menu: MenuItem,
    patch: Partial<MenuItem>,
    label: string
  ) => {
    setMenus((prev) =>
      prev
        .map((m) => (m.id === menu.id ? { ...m, ...patch } : m))
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
    );
    try {
      const res = await fetch(`/api/menus/${menu.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Gagal memperbarui menu.');
      menuCacheRef.current.clear();
      cwSound.play('click');
      showToast(label, 'info');
    } catch (err) {
      setMenus((prev) => prev.map((m) => (m.id === menu.id ? menu : m)));
      showToast(err instanceof Error ? err.message : 'Gagal update.', 'error');
    }
  };

  const handleDeleteMenu = async () => {
    if (!deleteMenuTarget) return;
    setDeletingMenu(true);
    try {
      const res = await fetch(`/api/menus/${deleteMenuTarget.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal menghapus menu.');

      menuCacheRef.current.clear();
      setMenus((prev) => prev.filter((m) => m.id !== deleteMenuTarget.id));
      setMenusTotal((t) => Math.max(0, t - 1));
      setSummary((prev) => ({
        ...prev,
        totalMenus: Math.max(0, prev.totalMenus - 1),
      }));
      cwSound.play('click');
      showToast(`Menu "${deleteMenuTarget.name}" telah dihapus.`, 'info');
      setDeleteMenuTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus.', 'error');
    } finally {
      setDeletingMenu(false);
    }
  };

  // --- LANDING PAGE CMS HANDLERS ---
  const handleUploadCmsImage = async (
    slot: 'hero_image_url' | 'hero_spotlight_url' | 'story_image_url' | `gallery-${number}`,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCmsSlot(slot);
    try {
      const url = await uploadFileToStorage(file, 'landing');
      if (slot.startsWith('gallery-')) {
        const idx = Number(slot.split('-')[1]);
        setCms((prev) => ({
          ...prev,
          gallery: prev.gallery.map((g, i) => (i === idx ? { ...g, src: url } : g)),
        }));
      } else {
        setCms((prev) => ({ ...prev, [slot]: url }));
      }
      cwSound.play('cart');
      showToast('Gambar berhasil diunggah! Jangan lupa klik Simpan Landing Page.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload gagal.', 'error');
    } finally {
      setUploadingCmsSlot(null);
      e.target.value = '';
    }
  };

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCms(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ landing_config: cms }),
      });
      const data = (await res.json()) as { settings?: StoreSettings; error?: string };
      if (!res.ok || !data.settings) {
        throw new Error(data.error ?? 'Gagal menyimpan Landing Page.');
      }
      setSettings(data.settings);
      cwSound.play('success');
      showToast('Tampilan Landing Page resmi diperbarui!', 'success');
    } catch (err) {
      cwSound.play('error');
      showToast(err instanceof Error ? err.message : 'Gagal simpan.', 'error');
    } finally {
      setSavingCms(false);
    }
  };

  // --- STAFF & ADMIN USERS HANDLERS ---
  const openCreateUserModal = () => {
    setEditingUser(null);
    setUserFormName('');
    setUserFormEmail('');
    setUserFormPassword('');
    setUserFormRole('kasir');
    setUserModalOpen(true);
  };

  const openEditUserModal = (u: StaffUserItem) => {
    setEditingUser(u);
    setUserFormName(u.name);
    setUserFormEmail(u.email);
    setUserFormPassword('');
    setUserFormRole(u.role);
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      const normalizedEmail = resolveStaffLoginEmail(userFormEmail);
      if (!normalizedEmail) {
        throw new Error('Username atau email tidak valid.');
      }

      if (editingUser) {
        const res = await fetch('/api/admin/users', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingUser.id,
            name: userFormName.trim(),
            email: normalizedEmail,
            role: userFormRole,
            ...(userFormPassword ? { password: userFormPassword } : {}),
          }),
        });
        const data = (await res.json()) as { user?: StaffUserItem; error?: string };
        if (!res.ok || !data.user) {
          throw new Error(data.error ?? 'Gagal update akun.');
        }
        setStaffUsers((prev) =>
          prev.map((u) => (u.id === editingUser.id ? data.user! : u))
        );
        cwSound.play('success');
        showToast(`Akun ${data.user.email} berhasil diperbarui.`, 'success');
      } else {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: userFormName.trim(),
            email: normalizedEmail,
            password: userFormPassword,
            role: userFormRole,
          }),
        });
        const data = (await res.json()) as { user?: StaffUserItem; error?: string };
        if (!res.ok || !data.user) {
          throw new Error(data.error ?? 'Gagal menambah akun.');
        }
        setStaffUsers((prev) => [data.user!, ...prev]);
        cwSound.play('success');
        showToast(`Akun ${data.user.email} berhasil dibuat!`, 'success');
      }
      setUserModalOpen(false);
    } catch (err) {
      cwSound.play('error');
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan akun.', 'error');
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUserBan = async (u: StaffUserItem) => {
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, is_banned: !u.is_banned }),
      });
      const data = (await res.json()) as { user?: StaffUserItem; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error ?? 'Gagal ubah status akses.');
      }
      setStaffUsers((prev) => prev.map((x) => (x.id === u.id ? data.user! : x)));
      cwSound.play('click');
      showToast(
        `${u.email} ${data.user.is_banned ? 'dinonaktifkan' : 'diaktifkan kembali'}.`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal update.', 'error');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setDeletingUser(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deleteUserTarget.id }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal menghapus akun.');
      setStaffUsers((prev) => prev.filter((u) => u.id !== deleteUserTarget.id));
      cwSound.play('click');
      showToast(`Akun ${deleteUserTarget.email} dihapus.`, 'info');
      setDeleteUserTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus.', 'error');
    } finally {
      setDeletingUser(false);
    }
  };

  // --- ORDERS & EXPORT ---
  const handleDeleteOrder = async () => {
    if (!deleteOrderTarget) return;
    setDeletingOrder(true);
    try {
      const res = await fetch(`/api/orders/${deleteOrderTarget.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal menghapus transaksi.');
      setOrders((prev) => prev.filter((o) => o.id !== deleteOrderTarget.id));
      showToast(`Transaksi ${deleteOrderTarget.order_code} dihapus.`, 'info');
      setDeleteOrderTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal hapus.', 'error');
    } finally {
      setDeletingOrder(false);
    }
  };

  const handleExportCsv = () => {
    if (orders.length === 0) {
      showToast('Tidak ada data transaksi untuk diekspor.', 'error');
      return;
    }
    const headers = [
      'No Order',
      'Waktu (WIB)',
      'Pelanggan',
      'Tipe',
      'Meja',
      'Subtotal',
      'Diskon',
      'Total (IDR)',
      'Metode Bayar',
      'Status',
      'Kasir',
    ];
    const rows = orders.map((o) => [
      o.order_code,
      formatJakartaDateTime(o.paid_at ?? o.created_at),
      `"${(o.customer_name || '').replace(/"/g, '""')}"`,
      o.order_type,
      `"${(o.table_number || '-').replace(/"/g, '""')}"`,
      String(o.subtotal),
      String(o.discount_amount ?? 0),
      String(o.total_amount),
      o.payment_method,
      o.status,
      `"${(o.cashier_name || '-').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cw-coffee-laporan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Laporan CSV berhasil diunduh.', 'success');
  };

  // --- PROMOS HANDLERS ---
  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPromo(true);
    try {
      const res = await fetch('/api/promos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: promoCodeInput,
          description: promoDescInput,
          discount_type: promoTypeInput,
          discount_value: Number(promoValueInput),
          min_order: Number(promoMinInput),
        }),
      });
      const data = (await res.json()) as { item?: PromoItem; error?: string };
      if (!res.ok || !data.item) throw new Error(data.error ?? 'Gagal buat promo.');
      setPromos((prev) => [data.item!, ...prev]);
      setPromoCodeInput('');
      setPromoDescInput('');
      cwSound.play('success');
      showToast(`Kode promo ${data.item.code} berhasil dibuat!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat promo.', 'error');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleTogglePromo = async (promo: PromoItem) => {
    const next = !promo.is_active;
    setPromos((prev) =>
      prev.map((p) => (p.id === promo.id ? { ...p, is_active: next } : p))
    );
    try {
      const res = await fetch('/api/promos', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: promo.id, is_active: next }),
      });
      if (!res.ok) throw new Error('Gagal ubah status promo.');
    } catch {
      setPromos((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, is_active: promo.is_active } : p))
      );
    }
  };

  const handleDeletePromo = async (id: number) => {
    try {
      const res = await fetch(`/api/promos?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal hapus promo.');
      setPromos((prev) => prev.filter((p) => p.id !== id));
      showToast('Promo dihapus.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal hapus.', 'error');
    }
  };

  // --- INBOX & STORE SETTINGS HANDLERS ---
  const handleDeleteMessage = async (id: number) => {
    try {
      const res = await fetch(`/api/contact?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus pesan.');
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setSummary((prev) => ({
        ...prev,
        totalMessages: Math.max(0, prev.totalMessages - 1),
      }));
      showToast('Pesan dihapus dari kotak masuk.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal hapus pesan.', 'error');
    }
  };

  const handleUploadQris = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQris(true);
    try {
      const url = await uploadFileToStorage(file, 'qris');
      setSettings((s) => ({ ...s, qris_image_url: url }));
      showToast('Gambar QRIS diunggah! Klik Simpan Pengaturan Toko.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload QRIS gagal.', 'error');
    } finally {
      setUploadingQris(false);
      e.target.value = '';
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_name: settings.store_name,
          tagline: settings.tagline,
          is_open_24h: settings.is_open_24h,
          operating_hours_label: settings.operating_hours_label,
          address: settings.address,
          phone: settings.phone,
          email: settings.email,
          qris_image_url: settings.qris_image_url,
          bank_info: settings.bank_info,
        }),
      });
      const data = (await res.json()) as { settings?: StoreSettings; error?: string };
      if (!res.ok || !data.settings) {
        throw new Error(data.error ?? 'Gagal menyimpan pengaturan.');
      }
      setSettings(data.settings);
      cwSound.play('success');
      showToast('Pengaturan toko CW Coffee berhasil disimpan!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal simpan.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('Password baru minimal 8 karakter.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      setNewPassword('');
      cwSound.play('success');
      showToast('Password akun Anda berhasil diperbarui!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal ubah password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const activeOpenShift = shifts.find((s) => s.status === 'OPEN') ?? null;

  const selectAdminTab = (tabId: AdminTab) => {
    cwSound.play('click');
    setActiveTab(tabId);
    setMobileNavOpen(false);
    warmTabData(tabId);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FA] text-[#0B2154]">
      {/* DESKTOP FIXED SIDEBAR */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#07163A] text-white border-r border-[#D99B16]/25 z-30">
        <div className="px-4 h-16 flex items-center justify-between border-b border-white/10">
          <Link href="/" className="flex items-center gap-2">
            <BrandLogo light compact />
          </Link>
          <span className="px-2 py-0.5 rounded-md bg-[#D99B16]/20 border border-[#D99B16]/40 text-[10px] font-bold uppercase tracking-wider text-[#F3C969]">
            Backoffice
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.group} className="space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {group.group}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => warmTabData(item.id)}
                      onClick={() => selectAdminTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                        isActive
                          ? 'bg-[#D99B16] text-[#07163A] font-bold shadow-sm'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <item.icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#07163A]' : 'text-[#F3C969]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2.5 bg-[#061230]">
          <div className="p-2.5 rounded-xl bg-[#0B2154] border border-white/10">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#F3C969]">
              <Shield className="w-3 h-3 shrink-0" />
              <span>{isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
            </div>
            <p className="text-[11px] font-mono text-slate-300 truncate mt-0.5">
              {adminEmail}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href="/kasir"
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-[11px] font-bold transition-colors"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Kasir POS</span>
            </Link>
            <Link
              href="/dapur"
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors"
            >
              <ChefHat className="w-3.5 h-3.5 text-[#F3C969]" />
              <span>Dapur</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-white/15 hover:bg-white/10 text-slate-200 text-[11px] font-semibold transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Landing</span>
            </Link>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-red-400/30 hover:bg-red-500/20 text-red-200 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* MOBILE NAVIGATION DRAWER */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="no-print fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-72 max-w-[85vw] bg-[#07163A] text-white flex flex-col h-full shadow-2xl border-r border-[#D99B16]/30"
            >
              <div className="px-4 h-16 flex items-center justify-between border-b border-white/10">
                <BrandLogo light compact />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-2 rounded-xl hover:bg-white/10 cursor-pointer"
                  aria-label="Tutup menu admin"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                {ADMIN_NAV_GROUPS.map((group) => (
                  <div key={group.group} className="space-y-1">
                    <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      {group.group}
                    </p>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => selectAdminTab(item.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                              isActive
                                ? 'bg-[#D99B16] text-[#07163A] font-bold'
                                : 'text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            <item.icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-[#07163A]' : 'text-[#F3C969]'
                              }`}
                            />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              <div className="p-3 border-t border-white/10 space-y-2 bg-[#061230]">
                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/kasir"
                    onClick={() => setMobileNavOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#D99B16] text-[#07163A] text-xs font-bold"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Kasir POS</span>
                  </Link>
                  <Link
                    href="/dapur"
                    onClick={() => setMobileNavOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/10 text-white text-xs font-semibold"
                  >
                    <ChefHat className="w-3.5 h-3.5 text-[#F3C969]" />
                    <span>Dapur</span>
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/"
                    onClick={() => setMobileNavOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-white/15 text-slate-200 text-xs font-semibold"
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>Landing</span>
                  </Link>
                  <form action="/auth/signout" method="post">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-red-400/30 text-red-200 text-xs font-semibold cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar</span>
                    </button>
                  </form>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* MAIN WORKSPACE WRAPPER */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#DCE4EE]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0B2154] text-white text-xs font-semibold cursor-pointer shrink-0"
                aria-label="Buka navigasi admin"
              >
                <Menu className="w-4 h-4" />
                <span>Menu</span>
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold text-[#0B2154] truncate">
                  {ADMIN_TAB_META[activeTab].title}
                </h1>
                <p className="hidden sm:block text-xs text-[#52627A] truncate">
                  {ADMIN_TAB_META[activeTab].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                <Clock className="w-3 h-3 text-emerald-600" />
                {activeOpenShift?.shift_label || summary.activeShiftLabel
                  ? `Shift: ${activeOpenShift?.shift_label ?? summary.activeShiftLabel}`
                  : 'Open 24 Jam'}
              </span>
              <Link
                href="/kasir"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold transition-colors shadow-xs"
              >
                <Store className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Buka Kasir POS</span>
                <span className="sm:hidden">Kasir</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          <AnimatePresence mode="wait">
            {/* TAB 1: MANAJEMEN MENU (+ RINGKASAN OPERASIONAL HARIAN) */}
            {activeTab === 'menus' && (
              <motion.section
                key="admin-menus"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* Compact 3-Column Metrics Grid (Home Tab Only — No Double Stack on Finance/Analytics) */}
                <div className="no-print grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                  <div className="col-span-2 md:col-span-1 bg-white rounded-2xl border border-[#DCE4EE] p-4 sm:p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#52627A]">
                        Omzet Hari Ini (24 Jam)
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-[#0B2154]/8 flex items-center justify-center">
                        <TrendingUp className="w-4 h-4 text-[#D99B16]" />
                      </div>
                    </div>
                    <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B2154] mt-2 tabular-nums">
                      {formatRupiah(summary.todayRevenue)}
                    </p>
                    <p className="text-[11px] text-[#52627A] mt-1">
                      {activeOpenShift?.shift_label || summary.activeShiftLabel
                        ? `Shift Aktif: ${activeOpenShift?.shift_label ?? summary.activeShiftLabel}`
                        : 'Belum ada shift kasir dibuka'}
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#DCE4EE] p-4 sm:p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#52627A]">
                        Transaksi Hari Ini
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-[#0B2154]/8 flex items-center justify-center">
                        <ShoppingBag className="w-4 h-4 text-[#D99B16]" />
                      </div>
                    </div>
                    <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B2154] mt-2 tabular-nums">
                      {summary.todayPaidCount} Lunas
                    </p>
                    <p className="text-[11px] text-[#B8820E] font-semibold mt-1">
                      {summary.pendingCount} antrean menunggu bayar
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#DCE4EE] p-4 sm:p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#52627A]">
                        Katalog &amp; Pesan Masuk
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-[#0B2154]/8 flex items-center justify-center">
                        <Coffee className="w-4 h-4 text-[#D99B16]" />
                      </div>
                    </div>
                    <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B2154] mt-2 tabular-nums">
                      {summary.totalMenus} Menu
                    </p>
                    <p className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {summary.totalMessages} pesan/reservasi • Open 24h
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <div className="relative flex-1 min-w-[200px] max-w-xs">
                        <Search className="w-4 h-4 text-[#52627A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          value={menuSearch}
                          onChange={(e) => setMenuSearch(e.target.value)}
                          placeholder="Cari nama menu..."
                          className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                        />
                      </div>
                      <select
                        value={menuCategory}
                        onChange={(e) => {
                          setMenuCategory(e.target.value as MenuCategoryFilter);
                          setMenuPage(1);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm font-semibold"
                      >
                        {MENU_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          menuCacheRef.current.clear();
                          void fetchAdminMenus(
                            menuCategory,
                            debouncedMenuSearch,
                            menuPage,
                            true
                          );
                        }}
                        className="p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 cursor-pointer"
                        title="Refresh data"
                      >
                        <RefreshCw
                          className={`w-4 h-4 ${loadingMenus ? 'animate-spin' : ''}`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-sm font-bold transition-colors cursor-pointer shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Menu Baru</span>
                    </button>
                  </div>

                  <div className="rounded-2xl border border-[#DCE4EE] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#F4F7FA] border-b border-[#DCE4EE] text-[#52627A] text-[11px] uppercase tracking-wider">
                            <th className="py-3 px-3">Urut</th>
                            <th className="py-3 px-3">Menu</th>
                            <th className="py-3 px-3">Kategori</th>
                            <th className="py-3 px-3 text-right">Harga</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                  <tbody className="divide-y divide-[#F4F7FA]">
                    {menus.map((menu) => (
                      <tr
                        key={menu.id}
                        className="hover:bg-[#F4F7FA] transition-colors"
                      >
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickMenuPatch(
                                  menu,
                                  { sort_order: Math.max(0, menu.sort_order - 1) },
                                  `Urutan ${menu.name} dinaikkan`
                                )
                              }
                              className="p-1 rounded bg-[#F4F7FA] hover:bg-slate-200 cursor-pointer"
                              title="Naikkan urutan"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickMenuPatch(
                                  menu,
                                  { sort_order: menu.sort_order + 1 },
                                  `Urutan ${menu.name} diturunkan`
                                )
                              }
                              className="p-1 rounded bg-[#F4F7FA] hover:bg-slate-200 cursor-pointer"
                              title="Turunkan urutan"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-2 sm:px-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={menu.image_url}
                              alt={menu.name}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#DCE4EE] bg-slate-100"
                            />
                            <div>
                              <p className="font-semibold text-[#0B2154] leading-snug">
                                {menu.name}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickMenuPatch(
                                    menu,
                                    { is_popular: !menu.is_popular },
                                    `${menu.name} ${
                                      !menu.is_popular
                                        ? 'ditampilkan di Popular Picks'
                                        : 'dikeluarkan dari Popular Picks'
                                    }`
                                  )
                                }
                                className={`mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                                  menu.is_popular
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-[#52627A]'
                                }`}
                              >
                                {menu.is_popular ? '★ Popular Pick' : 'Set Popular'}
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#52627A] font-medium whitespace-nowrap">
                          {menu.category}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-[#0B2154] tabular-nums whitespace-nowrap">
                          {formatRupiah(menu.price)}
                        </td>
                        <td className="py-3 px-2 sm:px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickMenuPatch(
                                  menu,
                                  { is_available: !menu.is_available },
                                  `${menu.name} sekarang ${
                                    !menu.is_available ? 'Tersedia' : 'Habis'
                                  }`
                                )
                              }
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                                menu.is_available
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-red-100 text-red-700 hover:bg-red-200'
                              }`}
                            >
                              {menu.is_available ? 'Tersedia' : 'Habis'}
                            </button>
                            {menu.stock_qty !== null && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickMenuPatch(
                                    menu,
                                    {
                                      stock_qty: menu.stock_qty! + 10,
                                      is_available: true,
                                    },
                                    `Stok ${menu.name} ditambah +10`
                                  )
                                }
                                title="Klik untuk tambah +10 stok cepat"
                                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold cursor-pointer ${
                                  menu.stock_qty <= 5
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-[#0B2154]'
                                }`}
                              >
                                Stok: {menu.stock_qty} (+10)
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2 sm:px-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDuplicateModal(menu)}
                              className="p-1.5 rounded-lg bg-[#F4F7FA] hover:bg-slate-200 text-[#52627A] cursor-pointer"
                              title="Duplikat menu"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(menu)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4F7FA] hover:bg-slate-200 text-[#0B2154] text-xs font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteMenuTarget(menu)}
                              className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                              aria-label={`Hapus ${menu.name}`}
                              title="Kurangi / Hapus menu"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                    </div>
                  </div>

              {menusTotalPages > 1 && (
                <div className="pt-4 border-t border-[#DCE4EE] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                  <span className="text-[#52627A]">
                    Menampilkan <strong>{menus.length}</strong> dari{' '}
                    <strong>{menusTotal}</strong> menu (Halaman{' '}
                    <strong>{menuPage}</strong>/{menusTotalPages})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={menuPage <= 1}
                      onMouseEnter={() => {
                        if (menuPage > 1) {
                          void prefetchAdminMenus(
                            menuCategory,
                            debouncedMenuSearch,
                            menuPage - 1
                          );
                        }
                      }}
                      onClick={() => {
                        cwSound.play('click');
                        setMenuPage((p) => Math.max(1, p - 1));
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE4EE] bg-[#F4F7FA] hover:bg-slate-200 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" /> Prev
                    </button>
                    {Array.from(
                      { length: menusTotalPages },
                      (_, idx) => idx + 1
                    ).map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onMouseEnter={() =>
                          void prefetchAdminMenus(
                            menuCategory,
                            debouncedMenuSearch,
                            pNum
                          )
                        }
                        onClick={() => {
                          cwSound.play('click');
                          setMenuPage(pNum);
                        }}
                        className={`w-8 h-8 rounded-xl text-xs font-bold cursor-pointer ${
                          menuPage === pNum
                            ? 'bg-[#0B2154] text-white shadow-xs'
                            : 'bg-[#F4F7FA] text-[#52627A] hover:bg-slate-200'
                        }`}
                      >
                        {pNum}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={menuPage >= menusTotalPages}
                      onMouseEnter={() => {
                        if (menuPage < menusTotalPages) {
                          void prefetchAdminMenus(
                            menuCategory,
                            debouncedMenuSearch,
                            menuPage + 1
                          );
                        }
                      }}
                      onClick={() => {
                        cwSound.play('click');
                        setMenuPage((p) => Math.min(menusTotalPages, p + 1));
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE4EE] bg-[#F4F7FA] hover:bg-slate-200 disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
                </div>
              </motion.section>
          )}

          {/* TAB: CATATAN KEUANGAN PROFESIONAL (UANG MASUK & KELUAR) */}
          {activeTab === 'finance' && (
            <motion.section
              key="admin-finance"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <AdminFinancePanel
                entries={financeEntries}
                total={financeTotal}
                page={financePage}
                totalPages={financeTotalPages}
                loading={loadingFinance}
                summary={financeSummary}
                filterType={financeTypeFilter}
                filterCategory={financeCategoryFilter}
                filterMonth={financeMonthFilter}
                searchQuery={financeSearchQuery}
                onFilterChange={handleFinanceFilterChange}
                onRefresh={() => void fetchFinance()}
                onCreated={() => {
                  analyticsLoadedRef.current = false;
                  void fetchFinance({ page: 1 });
                }}
                onDeleted={() => {
                  analyticsLoadedRef.current = false;
                  const nextPage =
                    financeEntries.length <= 1 && financePage > 1
                      ? financePage - 1
                      : financePage;
                  void fetchFinance({ page: nextPage });
                }}
                onUploadReceipt={(file) => uploadFileToStorage(file, 'finance')}
              />
            </motion.section>
          )}

          {/* TAB: ANALITIK 24 JAM & REKAP PDF */}
          {activeTab === 'analytics' && (
            <motion.section
              key="admin-analytics"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <AdminAnalyticsPanel
                analytics={analytics}
                loading={loadingAnalytics}
                days={analyticsDays}
                onChangeDays={(d) => {
                  setAnalyticsDays(d);
                  void fetchAnalytics(d);
                }}
                onRefresh={() => void fetchAnalytics(analyticsDays)}
                storeName={settings.store_name}
              />
            </motion.section>
          )}

          {/* TAB: GENERATOR QR CODE MEJA */}
          {activeTab === 'qrmenu' && (
            <motion.section
              key="admin-qrmenu"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <AdminQrTablesPanel />
            </motion.section>
          )}

          {/* TAB 2: EDITOR LANDING PAGE (CMS) */}
          {activeTab === 'landing' && (
            <motion.form
              key="admin-landing"
              onSubmit={handleSaveCms}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4EE] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'hero' as const, label: '1. Hero & Typing Text' },
                    { id: 'story' as const, label: '2. Promo Story & Visibilitas' },
                    { id: 'gallery' as const, label: `3. Galeri Outlet (${cms.gallery.length})` },
                  ].map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        cwSound.play('click');
                        setLandingSection(sec.id);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        landingSection === sec.id
                          ? 'bg-[#0B2154] text-white shadow-xs'
                          : 'bg-[#F4F7FA] text-[#52627A] hover:bg-slate-200'
                      }`}
                    >
                      {sec.label}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={savingCms}
                  className="px-5 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] disabled:opacity-60 text-[#07163A] text-xs sm:text-sm font-bold cursor-pointer shadow-xs"
                >
                  {savingCms ? 'Menyimpan...' : 'Simpan Landing Page'}
                </button>
              </div>

              {/* Section Visibility Toggles */}
              {landingSection === 'story' && (
              <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-2">
                <p className="text-xs font-bold text-[#0B2154] uppercase tracking-wider">
                  Visibilitas Section Landing Page
                </p>
                <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
                  {[
                    { key: 'show_popular' as const, label: 'Tampilkan Popular Picks' },
                    { key: 'show_tracker' as const, label: 'Tampilkan Lacak Order' },
                    { key: 'show_story' as const, label: 'Tampilkan Tunjangan Produktif' },
                    { key: 'show_gallery' as const, label: 'Tampilkan Galeri Outlet' },
                    { key: 'show_contact' as const, label: 'Tampilkan Contact & Reservasi' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="inline-flex items-center gap-2 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={cms[item.key]}
                        onChange={(e) =>
                          setCms((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#0B2154]"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              )}

              {/* Hero Section CMS */}
              {landingSection === 'hero' && (
              <div className="grid lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 space-y-3">
                  <h3 className="font-semibold text-sm text-[#0B2154]">
                    1. Bagian Hero Utama
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Judul Baris 1
                      </label>
                      <input
                        type="text"
                        value={cms.hero_title}
                        onChange={(e) =>
                          setCms({ ...cms, hero_title: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Judul Sorotan Emas
                      </label>
                      <input
                        type="text"
                        value={cms.hero_highlight}
                        onChange={(e) =>
                          setCms({ ...cms, hero_highlight: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Badge Tagline
                      </label>
                      <input
                        type="text"
                        value={cms.hero_badge}
                        onChange={(e) =>
                          setCms({ ...cms, hero_badge: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Teks Tombol Utama
                      </label>
                      <input
                        type="text"
                        value={cms.hero_cta_text}
                        onChange={(e) =>
                          setCms({ ...cms, hero_cta_text: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Deskripsi Hero
                    </label>
                    <textarea
                      rows={2}
                      value={cms.hero_subtitle}
                      onChange={(e) =>
                        setCms({ ...cms, hero_subtitle: e.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Daftar Judul Efek Ketik Bergantian (1 baris = 1 kalimat)
                    </label>
                    <textarea
                      rows={3}
                      value={(
                        cms.hero_typing_phrases ??
                        DEFAULT_LANDING_CONFIG.hero_typing_phrases ??
                        []
                      ).join('\n')}
                      onChange={(e) =>
                        setCms({
                          ...cms,
                          hero_typing_phrases: e.target.value
                            .split('\n')
                            .map((line) => line.trim()),
                        })
                      }
                      placeholder="Better Productivity&#10;Open 24 Hours Non-Stop&#10;Tunjangan Produktif 12K"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-3">
                  <h3 className="font-semibold text-sm text-[#0B2154]">
                    Gambar Hero & Spotlight
                  </h3>
                  <div className="p-3 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex items-center gap-3">
                    <img
                      src={cms.hero_image_url}
                      alt="Hero Banner"
                      referrerPolicy="no-referrer"
                      className="w-20 h-14 rounded-lg object-cover border border-[#DCE4EE]"
                    />
                    <div className="flex-1 space-y-1.5">
                      <p className="text-xs font-semibold">Backdrop Hero</p>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B2154] text-white text-[11px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>
                          {uploadingCmsSlot === 'hero_image_url'
                            ? 'Mengunggah...'
                            : 'Ganti Backdrop'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadCmsImage('hero_image_url', e)
                          }
                        />
                      </label>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex items-center gap-3">
                    <img
                      src={cms.hero_spotlight_url}
                      alt="Hero Spotlight"
                      referrerPolicy="no-referrer"
                      className="w-20 h-14 rounded-lg object-cover border border-[#DCE4EE]"
                    />
                    <div className="flex-1 space-y-1.5">
                      <p className="text-xs font-semibold">Kartu Spotlight Kanan</p>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B2154] text-white text-[11px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>
                          {uploadingCmsSlot === 'hero_spotlight_url'
                            ? 'Mengunggah...'
                            : 'Ganti Spotlight'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadCmsImage('hero_spotlight_url', e)
                          }
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
              )}

              {/* Story / Promo Section CMS */}
              {landingSection === 'story' && (
              <div className="grid lg:grid-cols-12 gap-5 pt-2">
                <div className="lg:col-span-7 space-y-3">
                  <h3 className="font-semibold text-sm text-[#0B2154]">
                    2. Section Cerita & Promo Utama
                  </h3>
                  <input
                    type="text"
                    value={cms.story_badge}
                    onChange={(e) => setCms({ ...cms, story_badge: e.target.value })}
                    placeholder="Label badge promo"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                  />
                  <input
                    type="text"
                    value={cms.story_title}
                    onChange={(e) => setCms({ ...cms, story_title: e.target.value })}
                    placeholder="Judul cerita/promo"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm font-semibold"
                  />
                  <textarea
                    rows={3}
                    value={cms.story_body}
                    onChange={(e) => setCms({ ...cms, story_body: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                  />
                </div>
                <div className="lg:col-span-5 space-y-2">
                  <h3 className="font-semibold text-sm text-[#0B2154]">
                    Poster / Foto Promo Story
                  </h3>
                  <div className="p-3 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex items-center gap-3">
                    <img
                      src={cms.story_image_url}
                      alt="Story Image"
                      referrerPolicy="no-referrer"
                      className="w-20 h-24 rounded-lg object-cover border border-[#DCE4EE]"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B2154] text-white text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingCmsSlot === 'story_image_url'
                          ? 'Mengunggah...'
                          : 'Upload Poster Baru'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadCmsImage('story_image_url', e)
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>
              )}

              {/* Gallery CMS */}
              {landingSection === 'gallery' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-[#0B2154]">
                    3. Galeri Outlet & Signature
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setCms((prev) => ({
                        ...prev,
                        gallery: [
                          ...prev.gallery,
                          {
                            src: '/images/brand/cw-outlet-courtyard.jpg',
                            title: 'Foto Baru CW Coffee',
                            tag: 'CW Coffee 24H',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Foto Galeri
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {cms.gallery.map((g, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-2"
                    >
                      <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-200">
                        <img
                          src={g.src}
                          alt={g.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {cms.gallery.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCms((prev) => ({
                                ...prev,
                                gallery: prev.gallery.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-red-700 text-white cursor-pointer"
                            title="Hapus foto ini"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={g.title}
                        onChange={(e) =>
                          setCms((prev) => ({
                            ...prev,
                            gallery: prev.gallery.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE4EE] text-xs font-semibold"
                        placeholder="Judul foto"
                      />
                      <input
                        type="text"
                        value={g.tag}
                        onChange={(e) =>
                          setCms((prev) => ({
                            ...prev,
                            gallery: prev.gallery.map((item, i) =>
                              i === idx ? { ...item, tag: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE4EE] text-xs"
                        placeholder="Tag label"
                      />
                      <label className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[#0B2154] text-white text-[11px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>
                          {uploadingCmsSlot === `gallery-${idx}`
                            ? 'Mengunggah...'
                            : 'Ganti Foto'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadCmsImage(`gallery-${idx}`, e)
                          }
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
              )}
            </motion.form>
          )}

          {/* TAB 3: LOGIN & AKUN ADMIN / KASIR */}
          {activeTab === 'users' && (
            <motion.section
              key="admin-users"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B2154]">
                    Daftar Akun Admin &amp; Kasir ({staffUsers.length})
                  </h2>
                  <p className="text-xs text-[#52627A] mt-0.5">
                    Tambah akun kasir shift 24 jam, atur role (Super Admin / Admin / Kasir), reset password, atau nonaktifkan akses.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void fetchStaffUsers()}
                    className="p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 cursor-pointer"
                    title="Refresh daftar akun"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${loadingUsers ? 'animate-spin' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={openCreateUserModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs sm:text-sm font-bold cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Akun Staf/Admin</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#DCE4EE] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#F4F7FA] border-b border-[#DCE4EE] text-[#52627A] text-[11px] uppercase tracking-wider">
                        <th className="py-3 px-3">Nama &amp; Email Login</th>
                        <th className="py-3 px-3">Hak Akses (Role)</th>
                        <th className="py-3 px-3">Login Terakhir</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                  <tbody className="divide-y divide-[#F4F7FA]">
                    {staffUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-[#52627A]">
                          {loadingUsers
                            ? 'Memuat daftar akun dari Supabase Auth...'
                            : 'Tidak ada data akun.'}
                        </td>
                      </tr>
                    ) : (
                      staffUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-[#F4F7FA]">
                          <td className="py-3 px-3">
                            <p className="font-semibold text-[#0B2154]">
                              {u.name}
                              {u.id === currentUserId && (
                                <span className="ml-2 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px]">
                                  Anda
                                </span>
                              )}
                            </p>
                            <p className="text-xs font-mono text-[#52627A]">
                              {u.email}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                                u.role === 'super_admin'
                                  ? 'bg-[#0B2154] text-[#F3C969]'
                                  : u.role === 'admin'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-200 text-[#0B2154]'
                              }`}
                            >
                              {u.role.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-[#52627A]">
                            {u.last_sign_in_at
                              ? formatJakartaDateTime(u.last_sign_in_at)
                              : 'Belum pernah login'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                u.is_banned
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {u.is_banned ? (
                                <>
                                  <Ban className="w-3 h-3" /> Nonaktif
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3 h-3" /> Aktif
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditUserModal(u)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#F4F7FA] hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                              >
                                Edit
                              </button>
                              {u.id !== currentUserId && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUserBan(u)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#DCE4EE] text-xs font-semibold cursor-pointer"
                                  >
                                    {u.is_banned ? 'Aktifkan' : 'Blokir'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteUserTarget(u)}
                                    className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                </div>
              </div>
            </motion.section>
          )}

          {/* TAB 4: LAPORAN TRANSAKSI & SHIFT 24 JAM */}
          {activeTab === 'orders' && (
            <motion.section
              key="admin-orders"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B2154]">
                      Riwayat Transaksi POS &amp; Self-Order ({ordersTotal})
                    </h2>
                    <p className="text-xs text-[#52627A] mt-0.5">
                      Filter transaksi per status, metode pembayaran, atau tanggal operasional 24 jam.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void fetchOrders()}
                      className="p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 cursor-pointer"
                      title="Refresh laporan"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${loadingOrders ? 'animate-spin' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B2154] hover:bg-[#133275] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#52627A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Kode CW-... / pelanggan"
                      className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs sm:text-sm"
                    />
                  </div>
                  <select
                    value={orderStatus}
                    onChange={(e) => {
                      setOrderStatus(e.target.value);
                      setOrdersPage(1);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs sm:text-sm font-semibold"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="PAID">Lunas (PAID)</option>
                    <option value="PENDING">Menunggu Bayar</option>
                    <option value="CANCELLED">Dibatalkan</option>
                  </select>
                  <select
                    value={orderMethod}
                    onChange={(e) => {
                      setOrderMethod(e.target.value);
                      setOrdersPage(1);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs sm:text-sm font-semibold"
                  >
                    <option value="ALL">Semua Metode</option>
                    <option value="TUNAI">Tunai</option>
                    <option value="QRIS">QRIS</option>
                    <option value="TRANSFER">Transfer</option>
                  </select>
                  <input
                    type="date"
                    value={orderDate}
                    onChange={(e) => {
                      setOrderDate(e.target.value);
                      setOrdersPage(1);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="rounded-2xl border border-[#DCE4EE] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#F4F7FA] border-b border-[#DCE4EE] text-[#52627A] text-[11px] uppercase tracking-wider">
                          <th className="py-3 px-3">Kode &amp; Waktu</th>
                          <th className="py-3 px-3">Pelanggan</th>
                          <th className="py-3 px-3">Metode</th>
                          <th className="py-3 px-3 text-right">Total</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                    <tbody className="divide-y divide-[#F4F7FA]">
                      {loadingOrders && orders.length === 0 ? (
                        Array.from({ length: 5 }).map((_, idx) => (
                          <tr key={idx}>
                            <td colSpan={6} className="py-3 px-2">
                              <div className="h-9 rounded-xl bg-slate-100 animate-pulse" />
                            </td>
                          </tr>
                        ))
                      ) : orders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-10 text-center text-[#52627A]"
                          >
                            Belum ada transaksi yang sesuai filter.
                          </td>
                        </tr>
                      ) : (
                        orders.map((order) => (
                          <tr key={order.id} className="hover:bg-[#F4F7FA]">
                            <td className="py-3 px-2 sm:px-3">
                              <p className="font-mono font-bold text-[#0B2154]">
                                {order.order_code}
                              </p>
                              <p className="font-mono text-[11px] text-[#52627A]">
                                {formatJakartaDateTime(
                                  order.paid_at ?? order.created_at
                                )}
                              </p>
                            </td>
                            <td className="py-3 px-2 sm:px-3">
                              <p className="font-semibold">{order.customer_name}</p>
                              <p className="text-[11px] text-[#52627A]">
                                {order.order_type}
                                {order.table_number ? ` • ${order.table_number}` : ''}
                              </p>
                            </td>
                            <td className="py-3 px-3 font-semibold text-xs">
                              {order.payment_method}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                              {formatRupiah(order.total_amount)}
                            </td>
                            <td className="py-3 px-2 sm:px-3">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                  order.status === 'PAID'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : order.status === 'PENDING'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {order.status}
                              </span>
                            </td>
                            <td className="py-3 px-2 sm:px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setReceiptOrder(order)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4F7FA] hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Struk</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteOrderTarget(order)}
                                  className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                                  title="Hapus transaksi"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  </div>
                </div>

                {ordersTotalPages > 1 && (
                  <div className="pt-4 border-t border-[#DCE4EE] flex items-center justify-between text-xs">
                    <span className="text-[#52627A]">
                      Halaman {ordersPage} dari {ordersTotalPages} ({ordersTotal}{' '}
                      transaksi)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={ordersPage <= 1}
                        onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE4EE] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Prev
                      </button>
                      <button
                        type="button"
                        disabled={ordersPage >= ordersTotalPages}
                        onClick={() =>
                          setOrdersPage((p) => Math.min(ordersTotalPages, p + 1))
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE4EE] disabled:opacity-40 cursor-pointer"
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Shifts History */}
              <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-4">
                <h3 className="font-display text-lg font-bold text-[#0B2154]">
                  Rekap Shift Kasir 24 Jam
                </h3>
                <div className="rounded-2xl border border-[#DCE4EE] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F4F7FA] border-b border-[#DCE4EE] text-[#52627A] uppercase tracking-wider text-[11px]">
                          <th className="py-2.5 px-3">Shift &amp; Kasir</th>
                          <th className="py-2.5 px-3">Waktu Buka / Tutup</th>
                          <th className="py-2.5 px-3">Modal Awal</th>
                          <th className="py-2.5 px-3">Tunai / QRIS / Transfer</th>
                          <th className="py-2.5 px-3">Selisih Kas</th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                    <tbody className="divide-y divide-[#F4F7FA]">
                      {shifts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-[#52627A]">
                            Belum ada riwayat shift kasir.
                          </td>
                        </tr>
                      ) : (
                        shifts.map((s) => (
                          <tr key={s.id}>
                            <td className="py-2.5 px-3">
                              <p className="font-bold text-[#0B2154]">{s.shift_label}</p>
                              <p className="text-[#52627A]">{s.cashier_name}</p>
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              <p>{formatJakartaDateTime(s.opened_at)}</p>
                              {s.closed_at && (
                                <p className="text-[#52627A]">
                                  s.d. {formatJakartaDateTime(s.closed_at)}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold">
                              {formatRupiah(s.opening_cash)}
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              T: {formatRupiah(s.total_tunai)} • Q:{' '}
                              {formatRupiah(s.total_qris)} • TR:{' '}
                              {formatRupiah(s.total_transfer)}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold">
                              {s.cash_variance === null
                                ? '-'
                                : formatRupiah(s.cash_variance)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full font-bold ${
                                  s.status === 'OPEN'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-200 text-[#0B2154]'
                                }`}
                              >
                                {s.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* TAB 5: PROMO & VOUCHER */}
          {activeTab === 'promos' && (
            <motion.section
              key="admin-promos"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="grid lg:grid-cols-12 gap-6"
            >
              <form
                onSubmit={handleCreatePromo}
                className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4 shadow-xs h-fit"
              >
                <h2 className="font-display text-xl font-bold">
                  Buat Kode Promo Baru
                </h2>
                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    Kode Voucher (Tanpa Spasi)
                  </label>
                  <input
                    type="text"
                    required
                    value={promoCodeInput}
                    onChange={(e) =>
                      setPromoCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="Contoh: NGOPI24JAM"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm uppercase font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Tipe Diskon
                    </label>
                    <select
                      value={promoTypeInput}
                      onChange={(e) =>
                        setPromoTypeInput(
                          e.target.value === 'FIXED' ? 'FIXED' : 'PERCENT'
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm font-semibold"
                    >
                      <option value="PERCENT">Persen (%)</option>
                      <option value="FIXED">Nominal (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Nilai Diskon
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={promoValueInput}
                      onChange={(e) => setPromoValueInput(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    Minimal Belanja (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={promoMinInput}
                    onChange={(e) => setPromoMinInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    Keterangan Promo
                  </label>
                  <input
                    type="text"
                    value={promoDescInput}
                    onChange={(e) => setPromoDescInput(e.target.value)}
                    placeholder="Misal: Diskon khusus begadang jam 22.00 - 04.00"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPromo}
                  className="w-full py-3 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {savingPromo ? 'Menyimpan...' : 'Aktifkan Kode Promo'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold">
                    Daftar Promo & Voucher Aktif
                  </h2>
                  <button
                    type="button"
                    onClick={() => void fetchPromos()}
                    className="p-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 cursor-pointer"
                    title="Refresh promo"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${loadingPromos ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
                <div className="space-y-3">
                  {loadingPromos && promos.length === 0 ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-16 rounded-2xl bg-slate-100 animate-pulse"
                      />
                    ))
                  ) : (
                    promos.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-base text-[#0B2154]">
                            {p.code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#0B2154] text-[#F3C969] text-[11px] font-bold">
                            {p.discount_type === 'PERCENT'
                              ? `${p.discount_value}%`
                              : formatRupiah(p.discount_value)}
                          </span>
                        </div>
                        <p className="text-xs text-[#52627A] mt-0.5">
                          {p.description} (Min. {formatRupiah(p.min_order)})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePromo(p)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                            p.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-[#52627A]'
                          }`}
                        >
                          {p.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePromo(p.id)}
                          className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                  )}
                </div>
              </div>
            </motion.section>
          )}

          {/* TAB 6: INBOX RESERVASI & PENGATURAN TOKO */}
          {activeTab === 'inbox' && (
            <motion.section
              key="admin-inbox"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Kotak Masuk Reservasi & CWClub */}
              <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold">
                    Kotak Masuk Reservasi Meja & Member CWClub
                  </h2>
                  <button
                    type="button"
                    onClick={() => void fetchMessages()}
                    className="p-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 cursor-pointer"
                    title="Refresh inbox"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${loadingMessages ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
                {loadingMessages && messages.length === 0 ? (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-24 rounded-2xl bg-slate-100 animate-pulse"
                      />
                    ))}
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-[#52627A]">
                    Belum ada pesan masuk dari landing page.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                m.kind === 'club'
                                  ? 'bg-[#D99B16]/20 text-[#B8820E]'
                                  : 'bg-[#0B2154] text-white'
                              }`}
                            >
                              {m.kind === 'club' ? 'CWClub' : 'Reservasi / Pesan'}
                            </span>
                            <p className="font-semibold text-sm text-[#0B2154] mt-1">
                              {m.name}
                            </p>
                            <p className="text-xs font-mono text-[#52627A]">
                              {m.email}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(m.id)}
                            className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                            title="Hapus pesan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-[#0B2154] leading-relaxed">
                          {m.message}
                        </p>
                        <span className="text-[11px] font-mono text-[#52627A]">
                          {formatJakartaDateTime(m.created_at)} WIB
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSaveSettings}
                  className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4 shadow-xs"
                >
                  <h2 className="font-display text-xl font-bold">
                    Pengaturan Toko 24 Jam & Pembayaran
                  </h2>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Nama Kedai
                      </label>
                      <input
                        type="text"
                        value={settings.store_name}
                        onChange={(e) =>
                          setSettings({ ...settings, store_name: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Label Jam Operasional
                      </label>
                      <input
                        type="text"
                        value={settings.operating_hours_label}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            operating_hours_label: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Informasi Rekening Transfer
                    </label>
                    <input
                      type="text"
                      value={settings.bank_info}
                      onChange={(e) =>
                        setSettings({ ...settings, bank_info: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Alamat Outlet
                      </label>
                      <input
                        type="text"
                        value={settings.address}
                        onChange={(e) =>
                          setSettings({ ...settings, address: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#52627A] mb-1">
                        Telepon / WhatsApp
                      </label>
                      <input
                        type="text"
                        value={settings.phone}
                        onChange={(e) =>
                          setSettings({ ...settings, phone: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-16 h-16 rounded-xl bg-white border border-[#DCE4EE] flex items-center justify-center overflow-hidden shrink-0">
                          {settings.qris_image_url ? (
                            <img
                              src={settings.qris_image_url}
                              alt="Preview QRIS Toko"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <QrCode className="w-8 h-8 text-[#52627A]" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#0B2154]">
                            Gambar QRIS Toko
                          </p>
                          <p className="text-xs text-[#52627A] mt-0.5">
                            Tampil otomatis di kasir saat memilih pembayaran QRIS.
                          </p>
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B2154] text-white text-xs font-semibold cursor-pointer hover:bg-[#133275] shrink-0">
                        <Upload className="w-4 h-4" />
                        <span>{uploadingQris ? 'Mengunggah...' : 'Upload QRIS'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadQris}
                          className="hidden"
                          disabled={uploadingQris}
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={settings.qris_image_url ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const conv = normalizeProductImageUrl(raw);
                        setSettings({
                          ...settings,
                          qris_image_url: conv.convertedFromDrive && conv.url ? conv.url : raw,
                        });
                      }}
                      placeholder="URL gambar QRIS atau tempel link Google Drive lh3..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE4EE] text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-6 py-3 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] disabled:opacity-60 text-[#07163A] text-sm font-bold cursor-pointer"
                  >
                    {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Toko'}
                  </button>
                </form>

                <form
                  onSubmit={handleChangePassword}
                  className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4 shadow-xs h-fit"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-[#D99B16]" />
                    <h2 className="font-display text-xl font-bold">
                      Password Akun Saya
                    </h2>
                  </div>
                  <p className="text-xs text-[#52627A]">
                    Ubah password pribadi akun Anda ({adminEmail}).
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Password Baru (min. 8 karakter)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Password baru..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0B2154] hover:bg-[#133275] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {savingPassword ? 'Memperbarui...' : 'Perbarui Password'}
                  </button>
                </form>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
      </div>

      {/* MENU ADD / EDIT MODAL */}
      <AnimatePresence>
        {menuModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#DCE4EE] overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 bg-[#0B2154] text-white">
                <h3 className="font-display text-lg font-bold">
                  {editingMenu ? `Edit Menu: ${editingMenu.name}` : 'Tambah Menu Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setMenuModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleSaveMenu}
                className="p-6 space-y-4 max-h-[80vh] overflow-y-auto"
              >
                {(() => {
                  const drivePreview = normalizeProductImageUrl(formImageUrl);
                  return (
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-4">
                        <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-[#DCE4EE] shrink-0 bg-slate-100">
                          <img
                            src={drivePreview.url || '/images/menu/kopi-susu-sahabat.webp'}
                            alt="Preview menu"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onLoad={() => setPreviewImgError(false)}
                            onError={() => setPreviewImgError(true)}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>
                                {uploadingImage
                                  ? 'Mengunggah ke Supabase...'
                                  : 'Upload Gambar Baru'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleUploadMenuImage}
                                disabled={uploadingImage}
                                className="hidden"
                              />
                            </label>
                            {drivePreview.isGoogleDrive && drivePreview.url && (
                              <a
                                href={drivePreview.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold hover:bg-emerald-100"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Uji Link lh3
                              </a>
                            )}
                          </div>
                          <input
                            type="text"
                            value={formImageUrl}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const converted = normalizeProductImageUrl(raw);
                              setPreviewImgError(false);
                              if (converted.convertedFromDrive && converted.url) {
                                setFormImageUrl(converted.url);
                                showToast(
                                  'Link Google Drive otomatis dikonversi ke format lh3 agar gambar tetap utuh!',
                                  'info'
                                );
                              } else {
                                setFormImageUrl(raw);
                              }
                            }}
                            placeholder="Tempel link Google Drive (/file/d/.../view) atau URL lh3 / gambar..."
                            className="w-full px-3 py-1.5 rounded-lg bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
                          />
                        </div>
                      </div>

                      {drivePreview.isGoogleDrive && !previewImgError && (
                        <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 flex items-center justify-between gap-2">
                          <span>
                            Link Google Drive memakai format CDN <code className="font-mono font-bold">lh3.googleusercontent.com/d/...=w1200</code> agar rasio &amp; resolusi gambar tetap utuh.
                          </span>
                        </div>
                      )}

                      {previewImgError && (
                        <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-[11px] text-amber-900">
                          Preview gambar gagal dimuat. Jika memakai Google Drive, pastikan sharing file diset ke <strong>&quot;Anyone with the link / Siapa saja yang memiliki link&quot; (Viewer)</strong>.
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div>
                  <p className="text-[11px] font-semibold text-[#52627A] mb-1.5">
                    Pilih Cepat Foto Bawaan / Canva:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {IMAGE_PRESETS.map((p) => (
                      <button
                        key={p.url}
                        type="button"
                        onClick={() => {
                          setFormImageUrl(p.url);
                          setPreviewImgError(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                          formImageUrl === p.url
                            ? 'bg-[#0B2154] text-white border-[#0B2154]'
                            : 'bg-[#F4F7FA] text-[#52627A] border-[#DCE4EE]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Nama Menu
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Contoh: Nasi Goreng CW"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Kategori
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) =>
                        setFormCategory(e.target.value as MenuCategory)
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm font-semibold"
                    >
                      <option value="Coffee">Coffee</option>
                      <option value="Non-Coffee">Non-Coffee</option>
                      <option value="Cold Drinks">Cold Drinks</option>
                      <option value="Pastry & Food">Pastry & Food</option>
                      <option value="Eatery & Food">Eatery & Food</option>
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Harga Jual (Rupiah)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      required
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#52627A] mb-1">
                      Urutan Tampil (Angka Kecil = Teratas)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formSortOrder}
                      onChange={(e) => setFormSortOrder(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    Deskripsi Singkat
                  </label>
                  <textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Deskripsi cita rasa menu..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                  />
                </div>

                {/* Kuota Stok Harian */}
                <div className="p-3.5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#0B2154]">
                      Kuota Stok Harian (Kosongkan = Unlimited)
                    </label>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setFormStockQty('')}
                        className="px-2 py-0.5 rounded bg-white border border-[#DCE4EE] text-[10px] font-semibold cursor-pointer"
                      >
                        Unlimited
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormStockQty('15')}
                        className="px-2 py-0.5 rounded bg-white border border-[#DCE4EE] text-[10px] font-semibold cursor-pointer"
                      >
                        15
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormStockQty('25')}
                        className="px-2 py-0.5 rounded bg-white border border-[#DCE4EE] text-[10px] font-semibold cursor-pointer"
                      >
                        25
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={formStockQty}
                    onChange={(e) => setFormStockQty(e.target.value)}
                    placeholder="Unlimited (tidak dibatasi)"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DCE4EE] font-mono text-sm"
                  />
                </div>

                {/* Varian Menu */}
                <div className="p-3.5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0B2154]">
                      Varian Ukuran / Suhu (Opsional)
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormVariants([
                            { name: 'Iced (Regular)', price_delta: 0 },
                            { name: 'Hot (Regular)', price_delta: 0 },
                            { name: 'Iced (Large)', price_delta: 5000 },
                          ])
                        }
                        className="px-2 py-1 rounded-lg bg-white border border-[#DCE4EE] text-[10px] font-bold text-[#0B2154] cursor-pointer"
                      >
                        + Preset Kopi
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormVariants((prev) => [
                            ...prev,
                            { name: '', price_delta: 0 },
                          ])
                        }
                        className="px-2 py-1 rounded-lg bg-[#0B2154] text-white text-[10px] font-bold cursor-pointer"
                      >
                        + Varian
                      </button>
                    </div>
                  </div>
                  {formVariants.map((v, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={v.name}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Misal: Iced (Large)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE4EE] text-xs"
                      />
                      <input
                        type="number"
                        step={500}
                        value={v.price_delta}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, price_delta: Number(e.target.value) || 0 }
                                : x
                            )
                          )
                        }
                        placeholder="+Rp"
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE4EE] font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFormVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-red-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Addons / Modifier */}
                <div className="p-3.5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0B2154]">
                      Tambahan / Addon (Opsional)
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormAddons([
                            { name: 'Less Sugar', price: 0 },
                            { name: 'Extra Espresso Shot', price: 5000 },
                            { name: 'Oat Milk', price: 7000 },
                          ])
                        }
                        className="px-2 py-1 rounded-lg bg-white border border-[#DCE4EE] text-[10px] font-bold text-[#0B2154] cursor-pointer"
                      >
                        + Preset Addon
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormAddons((prev) => [...prev, { name: '', price: 0 }])
                        }
                        className="px-2 py-1 rounded-lg bg-[#0B2154] text-white text-[10px] font-bold cursor-pointer"
                      >
                        + Addon
                      </button>
                    </div>
                  </div>
                  {formAddons.map((a, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={a.name}
                        onChange={(e) =>
                          setFormAddons((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Misal: Extra Shot"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE4EE] text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={a.price}
                        onChange={(e) =>
                          setFormAddons((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, price: Number(e.target.value) || 0 }
                                : x
                            )
                          )
                        }
                        placeholder="Rp"
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE4EE] font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFormAddons((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-red-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPopular}
                      onChange={(e) => setFormPopular(e.target.checked)}
                      className="w-4 h-4 accent-[#0B2154]"
                    />
                    <span>Tampilkan di Popular Picks</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formAvailable}
                      onChange={(e) => setFormAvailable(e.target.checked)}
                      className="w-4 h-4 accent-[#0B2154]"
                    />
                    <span>Stok Tersedia</span>
                  </label>
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-[#DCE4EE]">
                  <button
                    type="button"
                    onClick={() => setMenuModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-[#DCE4EE] text-sm font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingMenu || uploadingImage}
                    className="flex-1 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] disabled:opacity-60 text-[#07163A] text-sm font-bold cursor-pointer"
                  >
                    {savingMenu ? 'Menyimpan...' : 'Simpan Menu'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* STAFF / ADMIN ADD & EDIT MODAL */}
      <AnimatePresence>
        {userModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#DCE4EE] overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 bg-[#0B2154] text-white">
                <h3 className="font-display text-lg font-bold">
                  {editingUser ? `Edit Akun: ${editingUser.name}` : 'Tambah Akun Admin / Kasir'}
                </h3>
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveUser} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    Nama Lengkap Staf / Admin
                  </label>
                  <input
                    type="text"
                    required
                    value={userFormName}
                    onChange={(e) => setUserFormName(e.target.value)}
                    placeholder="Contoh: Kasir Shift Malam"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    Username atau Email Login
                  </label>
                  <input
                    type="text"
                    required
                    value={userFormEmail}
                    onChange={(e) => setUserFormEmail(e.target.value)}
                    placeholder="kasir.malam atau kasir@cwcoffee.id"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    {editingUser
                      ? 'Password Baru (kosongkan jika tidak diubah)'
                      : 'Password Awal (min. 8 karakter)'}
                  </label>
                  <input
                    type="password"
                    minLength={editingUser ? 0 : 8}
                    required={!editingUser}
                    value={userFormPassword}
                    onChange={(e) => setUserFormPassword(e.target.value)}
                    placeholder="Minimal 8 karakter..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52627A] mb-1">
                    Hak Akses (Role)
                  </label>
                  <select
                    value={userFormRole}
                    onChange={(e) =>
                      setUserFormRole(e.target.value as StaffUserItem['role'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm font-semibold"
                  >
                    <option value="kasir">Kasir (Hanya Kasir POS & Shift)</option>
                    <option value="admin">Admin (Kelola Menu, Landing, Laporan & Kasir)</option>
                    {isSuperAdmin && (
                      <option value="super_admin">Super Admin (Hak Akses Penuh)</option>
                    )}
                  </select>
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setUserModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-[#DCE4EE] text-sm font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingUser}
                    className="flex-1 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingUser ? 'Menyimpan...' : 'Simpan Akun'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CONFIRM DELETE MENU MODAL */}
      <AnimatePresence>
        {deleteMenuTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-[#DCE4EE] space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#0B2154]">
                Hapus Menu?
              </h3>
              <p className="text-sm text-[#52627A]">
                Menu <strong>{deleteMenuTarget.name}</strong> akan dihapus permanen dari katalog.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteMenuTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-[#DCE4EE] text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingMenu}
                  onClick={handleDeleteMenu}
                  className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {deletingMenu ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CONFIRM DELETE USER MODAL */}
      <AnimatePresence>
        {deleteUserTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-[#DCE4EE] space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#0B2154]">
                Hapus Akun Staf/Admin?
              </h3>
              <p className="text-sm text-[#52627A]">
                Akun <strong className="font-mono">{deleteUserTarget.email}</strong> tidak akan bisa login lagi.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteUserTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-[#DCE4EE] text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingUser}
                  onClick={handleDeleteUser}
                  className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {deletingUser ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CONFIRM DELETE ORDER MODAL */}
      <AnimatePresence>
        {deleteOrderTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-[#DCE4EE] space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#0B2154]">
                Hapus Transaksi?
              </h3>
              <p className="text-sm text-[#52627A]">
                Transaksi <strong className="font-mono">{deleteOrderTarget.order_code}</strong> senilai{' '}
                <strong>{formatRupiah(deleteOrderTarget.total_amount)}</strong> akan dihapus permanen.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteOrderTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-[#DCE4EE] text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingOrder}
                  onClick={handleDeleteOrder}
                  className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {deletingOrder ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ReceiptModal
        order={receiptOrder}
        storeName={settings.store_name}
        storeAddress={settings.address}
        storePhone={settings.phone}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
