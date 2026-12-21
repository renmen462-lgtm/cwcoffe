'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  RefreshCw,
  Plus,
  Minus,
  Trash2,
  Banknote,
  QrCode,
  Landmark,
  Clock,
  CheckCircle2,
  XCircle,
  LayoutDashboard,
  Home,
  LogOut,
  Receipt,
  Coffee,
  ClipboardList,
} from 'lucide-react';
import {
  MENU_CATEGORIES,
  MenuCategoryFilter,
  MenuItem,
  OrderRecord,
  StoreSettings,
} from '@/types/database';
import { formatJakartaTimeShort, formatRupiah } from '@/lib/format';
import { BrandLogo } from '@/components/BrandLogo';
import { ReceiptModal } from '@/components/ReceiptModal';
import { useToast } from '@/components/ToastProvider';

interface KasirClientProps {
  initialMenus: MenuItem[];
  initialPendingOrders: OrderRecord[];
  settings: StoreSettings;
  adminName: string;
}

interface BillLine {
  menu: MenuItem;
  quantity: number;
}

export function KasirClient({
  initialMenus,
  initialPendingOrders,
  settings,
  adminName,
}: KasirClientProps) {
  const { showToast } = useToast();

  // Live 24h Jakarta clock
  const [jakartaClock, setJakartaClock] = useState('--:--:--');
  useEffect(() => {
    const tick = () => {
      setJakartaClock(
        new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date())
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const [leftTab, setLeftTab] = useState<'catalog' | 'pending'>('catalog');
  const [category, setCategory] = useState<MenuCategoryFilter>('All');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [menus, setMenus] = useState<MenuItem[]>(initialMenus);
  const [loadingMenus, setLoadingMenus] = useState(false);

  const [pendingOrders, setPendingOrders] =
    useState<OrderRecord[]>(initialPendingOrders);
  const [loadingPending, setLoadingPending] = useState(false);

  // Payment Panel State (Walk-In Bill OR Selected Pending Order)
  const [selectedPending, setSelectedPending] = useState<OrderRecord | null>(null);
  const [walkInLines, setWalkInLines] = useState<BillLine[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [orderType, setOrderType] = useState<'Dine-In' | 'Takeaway'>('Dine-In');
  const [tableNumber, setTableNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'TUNAI' | 'QRIS' | 'TRANSFER'>(
    'TUNAI'
  );
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState<OrderRecord | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const menuCacheRef = useRef<Map<string, MenuItem[]>>(
    new Map([['All|', initialMenus]])
  );

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 260);
    return () => clearTimeout(t);
  }, [search]);

  const loadMenus = useCallback(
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
          limit: '40',
          page: '1',
        });
        const res = await fetch(`/api/menus?${params.toString()}`);
        const data = (await res.json()) as { items?: MenuItem[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? 'Gagal memuat katalog menu.');
        const list = data.items ?? [];
        menuCacheRef.current.set(key, list);
        setMenus(list);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat menu.', 'error');
      } finally {
        setLoadingMenus(false);
      }
    },
    [showToast]
  );

  const firstMountRef = useRef(true);
  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    void loadMenus(category, debouncedSearch);
  }, [category, debouncedSearch, loadMenus]);

  const refreshPendingOrders = useCallback(async () => {
    setLoadingPending(true);
    try {
      const res = await fetch('/api/orders?status=PENDING&limit=40&page=1');
      const data = (await res.json()) as { items?: OrderRecord[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal memuat antrean.');
      setPendingOrders(data.items ?? []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat antrean.', 'error');
    } finally {
      setLoadingPending(false);
    }
  }, [showToast]);

  const addMenuToBill = (menu: MenuItem) => {
    if (!menu.is_available) {
      showToast(`${menu.name} sedang ditandai Habis.`, 'error');
      return;
    }
    if (selectedPending) {
      setSelectedPending(null);
    }
    setWalkInLines((prev) => {
      const found = prev.find((l) => l.menu.id === menu.id);
      if (found) {
        return prev.map((l) =>
          l.menu.id === menu.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { menu, quantity: 1 }];
    });
  };

  const updateWalkInQty = (menuId: number, delta: number) => {
    setWalkInLines((prev) =>
      prev
        .map((l) =>
          l.menu.id === menuId ? { ...l, quantity: l.quantity + delta } : l
        )
        .filter((l) => l.quantity > 0)
    );
  };

  const activeTotal = selectedPending
    ? selectedPending.total_amount
    : walkInLines.reduce((sum, l) => sum + l.menu.price * l.quantity, 0);

  const cashReceivedNum = Number.parseInt(
    cashReceivedInput.replace(/[^0-9]/g, '') || '0',
    10
  );
  const changeAmount =
    paymentMethod === 'TUNAI' ? Math.max(0, cashReceivedNum - activeTotal) : 0;

  const handleLoadPendingOrder = (order: OrderRecord) => {
    setSelectedPending(order);
    setCashReceivedInput(String(order.total_amount));
    showToast(`Order ${order.order_code} dimuat ke panel pembayaran.`, 'info');
  };

  const handleCompletePayment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (activeTotal <= 0) {
      showToast('Pilih menu atau antrean pesanan terlebih dahulu.', 'error');
      return;
    }

    if (paymentMethod === 'TUNAI' && cashReceivedNum < activeTotal) {
      showToast(
        `Uang tunai kurang ${formatRupiah(activeTotal - cashReceivedNum)}.`,
        'error'
      );
      return;
    }

    setProcessingPayment(true);
    try {
      if (selectedPending) {
        const res = await fetch(`/api/orders/${selectedPending.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'pay',
            payment_method: paymentMethod,
            cash_received: paymentMethod === 'TUNAI' ? cashReceivedNum : activeTotal,
          }),
        });
        const data = (await res.json()) as { order?: OrderRecord; error?: string };
        if (!res.ok || !data.order) {
          throw new Error(data.error ?? 'Gagal menyelesaikan pembayaran.');
        }

        // Optimistic update: remove paid order from pending list immediately
        setPendingOrders((prev) => prev.filter((o) => o.id !== selectedPending.id));
        setSelectedPending(null);
        setCashReceivedInput('');
        setReceiptOrder(data.order);
        showToast(`Pembayaran ${data.order.order_code} LUNAS!`, 'success');
      } else {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'walkin_pay',
            customer_name: customerName.trim() || 'Walk-in Customer',
            order_type: orderType,
            table_number: orderType === 'Dine-In' ? tableNumber.trim() : '',
            notes: notes.trim(),
            payment_method: paymentMethod,
            cash_received: paymentMethod === 'TUNAI' ? cashReceivedNum : activeTotal,
            items: walkInLines.map((l) => ({
              menu_id: Number(l.menu.id),
              quantity: Number(l.quantity),
            })),
          }),
        });
        const data = (await res.json()) as { order?: OrderRecord; error?: string };
        if (!res.ok || !data.order) {
          throw new Error(data.error ?? 'Gagal memproses transaksi kasir.');
        }

        setWalkInLines([]);
        setCustomerName('Walk-in Customer');
        setTableNumber('');
        setNotes('');
        setCashReceivedInput('');
        setReceiptOrder(data.order);
        showToast(`Transaksi ${data.order.order_code} berhasil dibayar!`, 'success');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses pembayaran.',
        'error'
      );
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleConfirmCancelPending = async () => {
    if (!confirmCancelOrder) return;
    setCancellingId(confirmCancelOrder.id);
    try {
      const res = await fetch(`/api/orders/${confirmCancelOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal membatalkan pesanan.');

      setPendingOrders((prev) =>
        prev.filter((o) => o.id !== confirmCancelOrder.id)
      );
      if (selectedPending?.id === confirmCancelOrder.id) {
        setSelectedPending(null);
      }
      showToast(`Pesanan ${confirmCancelOrder.order_code} dibatalkan.`, 'info');
      setConfirmCancelOrder(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membatalkan.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF7F2] text-[#23150E]">
      {/* POS Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#23150E] text-[#FBF7F2] border-b border-[#9E6B43]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/">
              <BrandLogo light compact />
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3D271C] border border-[#9E6B43]/40 text-xs font-semibold text-[#D9A273]">
              <Clock className="w-3.5 h-3.5" />
              POS 24 Jam • {jakartaClock} WIB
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
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#9E6B43] hover:bg-[#835533] text-white text-xs font-semibold transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/20 hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer"
                title={`Keluar (${adminName})`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Split Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Menu Catalog + Self-Order Queue */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Switch Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#E6D9CB] shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLeftTab('catalog')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  leftTab === 'catalog'
                    ? 'bg-[#23150E] text-white shadow-xs'
                    : 'bg-[#FBF7F2] text-[#6E5A4F] hover:text-[#23150E]'
                }`}
              >
                <Coffee className="w-4 h-4" />
                <span>Menu Kasir</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeftTab('pending');
                  void refreshPendingOrders();
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  leftTab === 'pending'
                    ? 'bg-[#23150E] text-white shadow-xs'
                    : 'bg-[#FBF7F2] text-[#6E5A4F] hover:text-[#23150E]'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Antrean Self-Order</span>
                {pendingOrders.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#9E6B43] text-white text-[11px] font-bold">
                    {pendingOrders.length}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (leftTab === 'catalog') {
                  menuCacheRef.current.clear();
                  void loadMenus(category, debouncedSearch, true);
                } else {
                  void refreshPendingOrders();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] hover:bg-[#F4ECE2] text-xs font-semibold cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  loadingMenus || loadingPending ? 'animate-spin' : ''
                }`}
              />
              <span>Refresh</span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            {leftTab === 'catalog' ? (
              <motion.div
                key="tab-catalog"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-[#E6D9CB] shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6E5A4F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari menu cepat..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                    />
                  </div>
                </div>

                {/* Animated Category Filter Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {MENU_CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                          active ? 'text-white' : 'text-[#6E5A4F] bg-[#FBF7F2]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="kasirCategoryPill"
                            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                            className="absolute inset-0 rounded-full bg-[#9E6B43]"
                          />
                        )}
                        <span className="relative z-10">{cat}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Menu Grid */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${category}-${debouncedSearch}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-2 sm:grid-cols-3 gap-3"
                  >
                    {menus.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!item.is_available}
                        onClick={() => addMenuToBill(item)}
                        className={`text-left group rounded-2xl border border-[#E6D9CB] bg-[#FBF7F2] hover:border-[#9E6B43] hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer ${
                          !item.is_available ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4ECE2]">
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          {!item.is_available && (
                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-red-700 text-white text-[10px] font-bold">
                              Habis
                            </span>
                          )}
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between gap-1.5">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E6B43]">
                              {item.category}
                            </p>
                            <p className="font-semibold text-sm text-[#23150E] leading-snug mt-0.5">
                              {item.name}
                            </p>
                          </div>
                          <p className="font-mono text-sm font-bold text-[#23150E]">
                            {formatRupiah(item.price)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div
                key="tab-pending"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-[#E6D9CB] shadow-xs space-y-3"
              >
                {pendingOrders.length === 0 ? (
                  <div className="text-center py-12 text-[#6E5A4F]">
                    <CheckCircle2 className="w-10 h-10 mx-auto text-[#9E6B43] mb-2 opacity-70" />
                    <p className="font-semibold text-[#23150E]">
                      Semua antrean self-order sudah lunas
                    </p>
                    <p className="text-xs mt-1">
                      Pesanan baru dari pelanggan di landing page akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  pendingOrders.map((order) => (
                    <div
                      key={order.id}
                      className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        selectedPending?.id === order.id
                          ? 'bg-[#F4ECE2] border-[#9E6B43]'
                          : 'bg-[#FBF7F2] border-[#E6D9CB]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#23150E]">
                            {order.order_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            MENUNGGU BAYAR
                          </span>
                          <span className="text-xs text-[#6E5A4F] font-mono">
                            {formatJakartaTimeShort(order.created_at)} WIB
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#23150E]">
                          {order.customer_name} • {order.order_type}
                          {order.table_number ? ` (${order.table_number})` : ''}
                        </p>
                        <p className="text-xs text-[#6E5A4F]">
                          {(order.order_items ?? [])
                            .map((i) => `${i.menu_name} x${i.quantity}`)
                            .join(', ')}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="font-mono font-bold text-base text-[#23150E]">
                          {formatRupiah(order.total_amount)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmCancelOrder(order)}
                            className="p-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Batalkan order"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadPendingOrder(order)}
                            className="px-3.5 py-2 rounded-xl bg-[#9E6B43] hover:bg-[#835533] text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Proses Bayar
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* RIGHT: Payment Terminal Panel */}
        <aside className="lg:col-span-5 xl:col-span-4 bg-white rounded-3xl border border-[#E6D9CB] shadow-sm overflow-hidden sticky top-20">
          <div className="px-5 py-4 bg-[#23150E] text-[#FBF7F2] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#D9A273]" />
              <div>
                <h2 className="font-display text-lg font-bold leading-none">
                  Menu Pembayaran
                </h2>
                <p className="text-[11px] text-[#D6B99B] mt-1">
                  {selectedPending
                    ? `Order Antrean: ${selectedPending.order_code}`
                    : 'Pesanan Baru (Walk-In POS)'}
                </p>
              </div>
            </div>
            {(selectedPending || walkInLines.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedPending(null);
                  setWalkInLines([]);
                  setCashReceivedInput('');
                }}
                className="text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <form onSubmit={handleCompletePayment} className="p-5 space-y-4">
            {/* Active Bill Items */}
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {selectedPending ? (
                (selectedPending.order_items ?? []).map((item, idx) => (
                  <div
                    key={`${item.menu_name}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#23150E]">{item.menu_name}</p>
                      <p className="font-mono text-[#6E5A4F]">
                        {item.quantity} x {formatRupiah(item.unit_price)}
                      </p>
                    </div>
                    <span className="font-mono font-bold">
                      {formatRupiah(item.line_total)}
                    </span>
                  </div>
                ))
              ) : walkInLines.length === 0 ? (
                <div className="text-center py-8 px-3 rounded-2xl border border-dashed border-[#D6C5B3] text-xs text-[#6E5A4F]">
                  Ketuk menu di sebelah kiri atau pilih antrean Self-Order untuk mulai transaksi pembayaran.
                </div>
              ) : (
                walkInLines.map((line) => (
                  <div
                    key={line.menu.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#23150E] truncate">
                        {line.menu.name}
                      </p>
                      <p className="font-mono text-[#9E6B43]">
                        {formatRupiah(line.menu.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateWalkInQty(line.menu.id, -1)}
                        className="w-6 h-6 rounded-lg bg-white border border-[#E6D9CB] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-mono font-bold">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateWalkInQty(line.menu.id, 1)}
                        className="w-6 h-6 rounded-lg bg-[#23150E] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWalkInQty(line.menu.id, -line.quantity)}
                        className="w-6 h-6 rounded-lg text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Walk-in Customer Metadata */}
            {!selectedPending && walkInLines.length > 0 && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E6D9CB]">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nama pelanggan"
                  className="col-span-2 px-3 py-2 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-xs focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                />
                <select
                  value={orderType}
                  onChange={(e) =>
                    setOrderType(
                      e.target.value === 'Takeaway' ? 'Takeaway' : 'Dine-In'
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-xs font-semibold"
                >
                  <option value="Dine-In">Dine-In</option>
                  <option value="Takeaway">Takeaway</option>
                </select>
                <input
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder={orderType === 'Dine-In' ? 'No. Meja' : 'Takeaway'}
                  disabled={orderType === 'Takeaway'}
                  className="px-3 py-2 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-xs disabled:opacity-50"
                />
              </div>
            )}

            {/* Total Summary */}
            <div className="p-3.5 rounded-2xl bg-[#F4ECE2] border border-[#E6D9CB] flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6E5A4F]">
                Total Bayar
              </span>
              <span className="font-mono text-xl font-bold text-[#23150E]">
                {formatRupiah(activeTotal)}
              </span>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#6E5A4F]">
                Metode Pembayaran
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'TUNAI' as const, label: 'Tunai', icon: Banknote },
                  { id: 'QRIS' as const, label: 'QRIS', icon: QrCode },
                  { id: 'TRANSFER' as const, label: 'Transfer', icon: Landmark },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      paymentMethod === m.id
                        ? 'bg-[#23150E] text-white border-[#23150E] shadow-xs'
                        : 'bg-[#FBF7F2] text-[#6E5A4F] border-[#E6D9CB] hover:bg-[#F4ECE2]'
                    }`}
                  >
                    <m.icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Payment Method Detail Area */}
            {paymentMethod === 'TUNAI' && (
              <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#FBF7F2] border border-[#E6D9CB]">
                <label
                  htmlFor="cash-received"
                  className="block text-xs font-semibold text-[#6E5A4F]"
                >
                  Uang Tunai Diterima (Rp)
                </label>
                <input
                  id="cash-received"
                  type="number"
                  min={0}
                  value={cashReceivedInput}
                  onChange={(e) => setCashReceivedInput(e.target.value)}
                  placeholder="Contoh: 50000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6D9CB] font-mono text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'Uang Pas', val: activeTotal },
                    { label: '50rb', val: 50000 },
                    { label: '100rb', val: 100000 },
                    { label: '150rb', val: 150000 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCashReceivedInput(String(preset.val))}
                      className="py-1.5 px-1 rounded-lg bg-white border border-[#E6D9CB] hover:border-[#9E6B43] text-[11px] font-semibold cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#E6D9CB] text-xs">
                  <span className="font-semibold text-[#6E5A4F]">Kembalian</span>
                  <span
                    className={`font-mono text-sm font-bold ${
                      cashReceivedNum >= activeTotal
                        ? 'text-emerald-700'
                        : 'text-red-600'
                    }`}
                  >
                    {cashReceivedNum >= activeTotal
                      ? formatRupiah(changeAmount)
                      : `Kurang ${formatRupiah(activeTotal - cashReceivedNum)}`}
                  </span>
                </div>
              </div>
            )}

            {paymentMethod === 'QRIS' && (
              <div className="p-3.5 rounded-2xl bg-[#FBF7F2] border border-[#E6D9CB] text-center space-y-2">
                {settings.qris_image_url ? (
                  <img
                    src={settings.qris_image_url}
                    alt="QRIS CW Coffee"
                    className="w-36 h-36 mx-auto rounded-xl object-contain bg-white p-1 border border-[#E6D9CB]"
                  />
                ) : (
                  <div className="w-28 h-28 mx-auto rounded-2xl bg-white border border-[#E6D9CB] flex items-center justify-center text-[#23150E]">
                    <QrCode className="w-16 h-16" />
                  </div>
                )}
                <p className="text-xs font-semibold text-[#23150E]">
                  Scan QRIS {settings.store_name}
                </p>
                <p className="text-[11px] text-[#6E5A4F]">
                  Pastikan nominal transfer QRIS sesuai ({formatRupiah(activeTotal)}) lalu klik konfirmasi lunas.
                </p>
              </div>
            )}

            {paymentMethod === 'TRANSFER' && (
              <div className="p-3.5 rounded-2xl bg-[#FBF7F2] border border-[#E6D9CB] space-y-1">
                <p className="text-xs font-semibold text-[#6E5A4F]">
                  Rekening Tujuan Transfer:
                </p>
                <p className="font-mono text-xs font-bold text-[#23150E]">
                  {settings.bank_info}
                </p>
                <p className="text-[11px] text-[#6E5A4F] pt-1">
                  Periksa bukti mutasi masuk sebesar {formatRupiah(activeTotal)} sebelum menyelesaikan transaksi.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={processingPayment || activeTotal <= 0}
              className="w-full py-3.5 px-4 rounded-xl bg-[#9E6B43] hover:bg-[#835533] disabled:opacity-50 text-white font-semibold text-sm transition-all cursor-pointer shadow-md"
            >
              {processingPayment ? 'Memproses Pembayaran...' : 'Selesaikan Pembayaran & Struk'}
            </button>
          </form>
        </aside>
      </main>

      {/* Cancel Order Confirmation Modal */}
      <AnimatePresence>
        {confirmCancelOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-[#E6D9CB] space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#23150E]">
                Batalkan Antrean Pesanan?
              </h3>
              <p className="text-sm text-[#6E5A4F]">
                Pesanan <strong className="font-mono">{confirmCancelOrder.order_code}</strong> milik{' '}
                <strong>{confirmCancelOrder.customer_name}</strong> akan ditandai sebagai dibatalkan.
              </p>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmCancelOrder(null)}
                  className="flex-1 py-2.5 rounded-xl border border-[#E6D9CB] text-sm font-semibold hover:bg-[#FBF7F2] cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={cancellingId === confirmCancelOrder.id}
                  onClick={handleConfirmCancelPending}
                  className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {cancellingId === confirmCancelOrder.id
                    ? 'Membatalkan...'
                    : 'Ya, Batalkan'}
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
