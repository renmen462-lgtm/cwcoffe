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
  Settings,
  X,
  Eye,
  Clock,
  ChevronLeft,
  ChevronRight,
  KeyRound,
} from 'lucide-react';
import {
  MENU_CATEGORIES,
  MenuCategoryFilter,
  MenuItem,
  OrderRecord,
  StoreSettings,
} from '@/types/database';
import { formatJakartaDateTime, formatRupiah } from '@/lib/format';
import { BrandLogo } from '@/components/BrandLogo';
import { ReceiptModal } from '@/components/ReceiptModal';
import { useToast } from '@/components/ToastProvider';
import { createClient } from '@/lib/supabase/client';

interface AdminClientProps {
  initialMenus: MenuItem[];
  initialOrders: OrderRecord[];
  initialOrdersTotal: number;
  initialSummary: {
    todayRevenue: number;
    todayPaidCount: number;
    pendingCount: number;
  };
  initialSettings: StoreSettings;
  adminEmail: string;
}

const IMAGE_PRESETS = [
  { label: 'Kopi Susu Sahabat', url: '/images/menu/kopi-susu-sahabat.png' },
  { label: 'Fresh Honey Lemon', url: '/images/menu/fresh-honey-lemon.png' },
  { label: 'Milo Creamy', url: '/images/menu/milo-creamy.png' },
  { label: 'Salted Caramel', url: '/images/menu/salted-caramel-latte.png' },
  { label: 'Oreo Iced Latte', url: '/images/menu/oreo-iced-latte.png' },
  { label: 'Black Creamy', url: '/images/menu/black-creamy.png' },
  { label: 'Caffè Latte', url: '/images/menu/caffe-latte.jpg' },
  { label: 'Americano', url: '/images/menu/americano.jpg' },
  { label: 'Chocolate Croissant', url: '/images/menu/chocolate-croissant.png' },
];

export function AdminClient({
  initialMenus,
  initialOrders,
  initialOrdersTotal,
  initialSummary,
  initialSettings,
  adminEmail,
}: AdminClientProps) {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'menus' | 'orders' | 'settings'>(
    'menus'
  );

  const [summary, setSummary] = useState(initialSummary);

  const [menus, setMenus] = useState<MenuItem[]>(initialMenus);
  const [menuCategory, setMenuCategory] = useState<MenuCategoryFilter>('All');
  const [menuSearch, setMenuSearch] = useState('');
  const [debouncedMenuSearch, setDebouncedMenuSearch] = useState('');
  const [loadingMenus, setLoadingMenus] = useState(false);
  const menuCacheRef = useRef<Map<string, MenuItem[]>>(
    new Map([['All|', initialMenus]])
  );

  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] =
    useState<MenuItem['category']>('Coffee');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('/images/menu/kopi-susu-sahabat.png');
  const [formPopular, setFormPopular] = useState(false);
  const [formAvailable, setFormAvailable] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingMenu, setSavingMenu] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [deletingMenu, setDeletingMenu] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [ordersTotal, setOrdersTotal] = useState(initialOrdersTotal);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(
    Math.max(1, Math.ceil(initialOrdersTotal / 12))
  );
  const [orderSearch, setOrderSearch] = useState('');
  const [debouncedOrderSearch, setDebouncedOrderSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('ALL');
  const [orderMethod, setOrderMethod] = useState('ALL');
  const [orderDate, setOrderDate] = useState('');
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);

  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQris, setUploadingQris] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedMenuSearch(menuSearch.trim()), 260);
    return () => clearTimeout(t);
  }, [menuSearch]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedOrderSearch(orderSearch.trim());
      setOrdersPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [orderSearch]);

  const fetchAdminMenus = useCallback(
    async (cat: MenuCategoryFilter, q: string, force = false) => {
      const key = `${cat}|${q}`;
      if (!force && menuCacheRef.current.has(key)) {
        setMenus(menuCacheRef.current.get(key) ?? []);
        return;
      }

      setLoadingMenus(true);
      try {
        const params = new URLSearchParams({
          category: cat,
          search: q,
          limit: '50',
          page: '1',
        });
        const res = await fetch(`/api/menus?${params.toString()}`);
        const data = (await res.json()) as { items?: MenuItem[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? 'Gagal memuat menu.');
        const items = data.items ?? [];
        menuCacheRef.current.set(key, items);
        setMenus(items);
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
    void fetchAdminMenus(menuCategory, debouncedMenuSearch);
  }, [menuCategory, debouncedMenuSearch, fetchAdminMenus]);

  const fetchOrders = useCallback(async () => {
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
      const res = await fetch(`/api/orders?${params.toString()}`);
      const data = (await res.json()) as {
        items?: OrderRecord[];
        total?: number;
        totalPages?: number;
        summary?: {
          todayRevenue: number;
          todayPaidCount: number;
          pendingCount: number;
        };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? 'Gagal memuat transaksi.');
      setOrders(data.items ?? []);
      setOrdersTotal(data.total ?? 0);
      setOrdersTotalPages(data.totalPages ?? 1);
      if (data.summary) setSummary(data.summary);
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
    void fetchOrders();
  }, [fetchOrders]);

  const openCreateModal = () => {
    setEditingMenu(null);
    setFormName('');
    setFormCategory('Coffee');
    setFormDescription('');
    setFormPrice('20000');
    setFormImageUrl('/images/menu/kopi-susu-sahabat.png');
    setFormPopular(false);
    setFormAvailable(true);
    setMenuModalOpen(true);
  };

  const openEditModal = (menu: MenuItem) => {
    setEditingMenu(menu);
    setFormName(menu.name);
    setFormCategory(menu.category);
    setFormDescription(menu.description);
    setFormPrice(String(menu.price));
    setFormImageUrl(menu.image_url);
    setFormPopular(menu.is_popular);
    setFormAvailable(menu.is_available);
    setMenuModalOpen(true);
  };

  const handleUploadMenuImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'menus');

      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error ?? 'Gagal mengunggah gambar.');
      }
      setFormImageUrl(data.url);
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

    setSavingMenu(true);
    try {
      const payload = {
        name: formName.trim(),
        category: formCategory,
        description: formDescription.trim(),
        price: Math.round(numericPrice),
        image_url: formImageUrl.trim(),
        is_popular: formPopular,
        is_available: formAvailable,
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
          prev.map((m) => (m.id === editingMenu.id ? data.item! : m))
        );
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
        setMenus((prev) => [...prev, data.item!]);
        showToast(`Menu baru "${data.item.name}" ditambahkan!`, 'success');
      }

      setMenuModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan menu.', 'error');
    } finally {
      setSavingMenu(false);
    }
  };

  const handleToggleAvailability = async (menu: MenuItem) => {
    const nextVal = !menu.is_available;
    setMenus((prev) =>
      prev.map((m) => (m.id === menu.id ? { ...m, is_available: nextVal } : m))
    );
    try {
      const res = await fetch(`/api/menus/${menu.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_available: nextVal }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal mengubah status menu.');
      menuCacheRef.current.clear();
      showToast(
        `${menu.name} sekarang ${nextVal ? 'Tersedia' : 'Habis'}.`,
        'info'
      );
    } catch (err) {
      setMenus((prev) =>
        prev.map((m) =>
          m.id === menu.id ? { ...m, is_available: menu.is_available } : m
        )
      );
      showToast(err instanceof Error ? err.message : 'Gagal update.', 'error');
    }
  };

  const handleDeleteMenu = async () => {
    if (!deleteTarget) return;
    setDeletingMenu(true);
    try {
      const res = await fetch(`/api/menus/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal menghapus menu.');

      menuCacheRef.current.clear();
      setMenus((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      showToast(`Menu "${deleteTarget.name}" telah dihapus.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus.', 'error');
    } finally {
      setDeletingMenu(false);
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
      'Total (IDR)',
      'Metode Bayar',
      'Tunai Diterima',
      'Kembalian',
      'Status',
      'Kasir',
    ];
    const rows = orders.map((o) => [
      o.order_code,
      formatJakartaDateTime(o.paid_at ?? o.created_at),
      `"${(o.customer_name || '').replace(/"/g, '""')}"`,
      o.order_type,
      `"${(o.table_number || '-').replace(/"/g, '""')}"`,
      String(o.total_amount),
      o.payment_method,
      String(o.cash_received),
      String(o.change_amount),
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

  const handleUploadQris = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQris(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'qris');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? 'Upload QRIS gagal.');
      setSettings((s) => ({ ...s, qris_image_url: data.url! }));
      showToast('Gambar QRIS diunggah! Klik Simpan Pengaturan untuk menerapkannya.', 'success');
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
      showToast('Password Admin berhasil diperbarui!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal ubah password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA] text-[#0B2154]">
      <header className="sticky top-0 z-30 bg-[#0B2154] text-white border-b border-[#D99B16]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/">
              <BrandLogo light compact />
            </Link>
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#07163A] border border-[#D99B16]/40 text-xs font-semibold text-[#F3C969]">
              Dashboard Admin • {adminEmail}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Landing</span>
            </Link>
            <Link
              href="/kasir"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold transition-colors"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Buka Kasir POS</span>
            </Link>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/20 hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <section className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5">
          <div className="col-span-2 md:col-span-1 bg-white rounded-2xl border border-[#DCE4EE] p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#52627A]">
                Omzet Hari Ini (24 Jam)
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#0B2154]/8 text-[#0B2154] flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-[#D99B16]" />
              </div>
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B2154] mt-2">
              {formatRupiah(summary.todayRevenue)}
            </p>
            <p className="text-[11px] text-[#52627A] mt-1">
              Zona waktu Asia/Jakarta • Terhitung real-time
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE4EE] p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#52627A]">
                Transaksi Hari Ini
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#0B2154]/8 text-[#0B2154] flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-[#D99B16]" />
              </div>
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B2154] mt-2">
              {summary.todayPaidCount} Lunas
            </p>
            <p className="text-[11px] text-[#B8820E] font-semibold mt-1">
              {summary.pendingCount} antrean menunggu bayar
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE4EE] p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#52627A]">
                Katalog Menu
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#0B2154]/8 text-[#0B2154] flex items-center justify-center">
                <Coffee className="w-4 h-4 text-[#D99B16]" />
              </div>
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B2154] mt-2">
              {menus.length} Item
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {settings.is_open_24h ? 'Status: Buka 24 Jam' : 'Mode Terjadwal'}
            </p>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-2xl border border-[#DCE4EE] shadow-xs">
          {[
            { id: 'menus' as const, label: 'Kelola Menu (Harga & Gambar)', icon: Coffee },
            { id: 'orders' as const, label: 'Laporan Transaksi 24 Jam', icon: ShoppingBag },
            { id: 'settings' as const, label: 'Pengaturan Toko & Akun', icon: Settings },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#0B2154] text-white shadow-xs'
                  : 'text-[#52627A] hover:bg-[#F4F7FA] hover:text-[#0B2154]'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'menus' && (
            <motion.section
              key="admin-menus"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-3xl border border-[#DCE4EE] p-4 sm:p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 text-[#52627A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Cari menu..."
                      className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                    />
                  </div>
                  <select
                    value={menuCategory}
                    onChange={(e) =>
                      setMenuCategory(e.target.value as MenuCategoryFilter)
                    }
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
                      void fetchAdminMenus(menuCategory, debouncedMenuSearch, true);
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
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-sm font-bold transition-colors cursor-pointer shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Menu Baru</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE4EE] text-[#52627A] text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-2 sm:px-3">Menu</th>
                      <th className="py-3 px-2 sm:px-3">Kategori</th>
                      <th className="py-3 px-2 sm:px-3">Harga</th>
                      <th className="py-3 px-2 sm:px-3">Status</th>
                      <th className="py-3 px-2 sm:px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4F7FA]">
                    {menus.map((menu) => (
                      <tr
                        key={menu.id}
                        className="hover:bg-[#F4F7FA] transition-colors"
                      >
                        <td className="py-3 px-2 sm:px-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={menu.image_url}
                              alt={menu.name}
                              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#DCE4EE] bg-slate-100"
                            />
                            <div>
                              <p className="font-semibold text-[#0B2154] leading-snug">
                                {menu.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                {menu.is_popular && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                    Popular Pick
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2 sm:px-3 text-[#52627A] font-medium whitespace-nowrap">
                          {menu.category}
                        </td>
                        <td className="py-3 px-2 sm:px-3 font-mono font-bold text-[#0B2154] whitespace-nowrap">
                          {formatRupiah(menu.price)}
                        </td>
                        <td className="py-3 px-2 sm:px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(menu)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                              menu.is_available
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-red-100 text-red-700 hover:bg-red-200'
                            }`}
                          >
                            {menu.is_available ? 'Tersedia' : 'Habis'}
                          </button>
                        </td>
                        <td className="py-3 px-2 sm:px-3">
                          <div className="flex items-center justify-end gap-1.5">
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
                              onClick={() => setDeleteTarget(menu)}
                              className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                              aria-label={`Hapus ${menu.name}`}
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
            </motion.section>
          )}

          {activeTab === 'orders' && (
            <motion.section
              key="admin-orders"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-3xl border border-[#DCE4EE] p-4 sm:p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px] flex-1 sm:flex-none">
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
                    className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs sm:text-sm"
                  />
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

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE4EE] text-[#52627A] text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-2 sm:px-3">Kode & Waktu</th>
                      <th className="py-3 px-2 sm:px-3">Pelanggan</th>
                      <th className="py-3 px-2 sm:px-3">Metode</th>
                      <th className="py-3 px-2 sm:px-3">Total</th>
                      <th className="py-3 px-2 sm:px-3">Status</th>
                      <th className="py-3 px-2 sm:px-3 text-right">Struk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4F7FA]">
                    {orders.length === 0 ? (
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
                          <td className="py-3 px-2 sm:px-3 font-semibold text-xs">
                            {order.payment_method}
                          </td>
                          <td className="py-3 px-2 sm:px-3 font-mono font-bold whitespace-nowrap">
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
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4F7FA] hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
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
            </motion.section>
          )}

          {activeTab === 'settings' && (
            <motion.section
              key="admin-settings"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="grid lg:grid-cols-12 gap-6"
            >
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-8 bg-white rounded-3xl border border-[#DCE4EE] p-6 space-y-4 shadow-xs"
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

                <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold">Upload Gambar QRIS Toko</p>
                    <p className="text-xs text-[#52627A] mt-0.5">
                      Gambar QRIS ini muncul otomatis saat kasir memilih metode bayar QRIS.
                    </p>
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
                className="lg:col-span-4 bg-white rounded-3xl border border-[#DCE4EE] p-6 space-y-4 shadow-xs h-fit"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#D99B16]" />
                  <h2 className="font-display text-xl font-bold">
                    Keamanan Akun
                  </h2>
                </div>
                <p className="text-xs text-[#52627A]">
                  Ubah password akun Admin ({adminEmail}) kapan saja.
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
            </motion.section>
          )}
        </AnimatePresence>
      </main>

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
                <div className="flex items-center gap-4">
                  <img
                    src={formImageUrl || '/images/menu/kopi-susu-sahabat.png'}
                    alt="Preview menu"
                    className="w-20 h-20 rounded-2xl object-cover border border-[#DCE4EE] shrink-0 bg-slate-100"
                  />
                  <div className="flex-1 space-y-2">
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
                    <input
                      type="text"
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      placeholder="Atau tempel URL gambar..."
                      className="w-full px-3 py-1.5 rounded-lg bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
                    />
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-[#52627A] mb-1.5">
                    Pilih Cepat Foto Bawaan / Canva:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {IMAGE_PRESETS.map((p) => (
                      <button
                        key={p.url}
                        type="button"
                        onClick={() => setFormImageUrl(p.url)}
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
                      placeholder="Contoh: Kopi Susu Sahabat"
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
                        setFormCategory(e.target.value as MenuItem['category'])
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm font-semibold"
                    >
                      <option value="Coffee">Coffee</option>
                      <option value="Non-Coffee">Non-Coffee</option>
                      <option value="Cold Drinks">Cold Drinks</option>
                      <option value="Pastry & Food">Pastry & Food</option>
                    </select>
                  </div>
                </div>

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

      <AnimatePresence>
        {deleteTarget && (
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
                Menu <strong>{deleteTarget.name}</strong> akan dihapus dari daftar aktif. Riwayat transaksi lama tetap tersimpan aman.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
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
