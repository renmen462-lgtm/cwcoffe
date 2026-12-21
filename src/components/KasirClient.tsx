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
    <div className="min-h-screen flex flex-col bg-[#F4F7FA] text-[#0B2154]">
      {/* POS Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#0B2154] text-white border-b border-[#D99B16]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/">
              <BrandLogo light compact />
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#07163A] border border-[#D99B16]/40 text-xs font-semibold text-[#F3C969]">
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold transition-colors"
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#DCE4EE] shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLeftTab('catalog')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  leftTab === 'catalog'
                    ? 'bg-[#0B2154] text-white shadow-xs'
                    : 'bg-[#F4F7FA] text-[#52627A] hover:text-[#0B2154]'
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
                    ? 'bg-[#0B2154] text-white shadow-xs'
                    : 'bg-[#F4F7FA] text-[#52627A] hover:text-[#0B2154]'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Antrean Self-Order</span>
                {pendingOrders.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#D99B16] text-[#07163A] text-[11px] font-bold">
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 text-xs font-semibold cursor-pointer"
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
                className="bg-white p-4 sm:p-5 rounded-3xl border border-[#DCE4EE] shadow-xs space-y-4"
              >
                <div className="relative">
                  <Search className="w-4 h-4 text-[#52627A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari menu cepat..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                  />
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {MENU_CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                          active ? 'text-white' : 'text-[#52627A] bg-[#F4F7FA]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="kasirCategoryPill"
                            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                            className="absolute inset-0 rounded-full bg-[#0B2154]"
                          />
                        )}
                        <span className="relative z-10">{cat}</span>
                      </button>
                    );
                  })}
                </div>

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
                        className={`text-left group rounded-2xl border border-[#DCE4EE] bg-[#F4F7FA] hover:border-[#D99B16] hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer ${
                          !item.is_available ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200">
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
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#B8820E]">
                              {item.category}
                            </p>
                            <p className="font-semibold text-sm text-[#0B2154] leading-snug mt-0.5">
                              {item.name}
                            </p>
                          </div>
                          <p className="font-mono text-sm font-bold text-[#0B2154]">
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
                className="bg-white p-4 sm:p-5 rounded-3xl border border-[#DCE4EE] shadow-xs space-y-3"
              >
                {pendingOrders.length === 0 ? (
                  <div className="text-center py-12 text-[#52627A]">
                    <CheckCircle2 className="w-10 h-10 mx-auto text-[#D99B16] mb-2 opacity-75" />
                    <p className="font-semibold text-[#0B2154]">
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
                          ? 'bg-[#EEF4FA] border-[#D99B16]'
                          : 'bg-[#F4F7FA] border-[#DCE4EE]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#0B2154]">
                            {order.order_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            MENUNGGU BAYAR
                          </span>
                          <span className="text-xs text-[#52627A] font-mono">
                            {formatJakartaTimeShort(order.created_at)} WIB
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#0B2154]">
                          {order.customer_name} • {order.order_type}
                          {order.table_number ? ` (${order.table_number})` : ''}
                        </p>
                        <p className="text-xs text-[#52627A]">
                          {(order.order_items ?? [])
                            .map((i) => `${i.menu_name} x${i.quantity}`)
                            .join(', ')}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="font-mono font-bold text-base text-[#0B2154]">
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
                            className="px-3.5 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold transition-colors cursor-pointer"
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
        <aside className="lg:col-span-5 xl:col-span-4 bg-white rounded-3xl border border-[#DCE4EE] shadow-sm overflow-hidden sticky top-20">
          <div className="px-5 py-4 bg-[#0B2154] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#F3C969]" />
              <div>
                <h2 className="font-display text-lg font-bold leading-none">
                  Menu Pembayaran
                </h2>
                <p className="text-[11px] text-slate-300 mt-1">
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
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {selectedPending ? (
                (selectedPending.order_items ?? []).map((item, idx) => (
                  <div
                    key={`${item.menu_name}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#0B2154]">{item.menu_name}</p>
                      <p className="font-mono text-[#52627A]">
                        {item.quantity} x {formatRupiah(item.unit_price)}
                      </p>
                    </div>
                    <span className="font-mono font-bold">
                      {formatRupiah(item.line_total)}
                    </span>
                  </div>
                ))
              ) : walkInLines.length === 0 ? (
                <div className="text-center py-8 px-3 rounded-2xl border border-dashed border-[#CBD5E1] text-xs text-[#52627A]">
                  Ketuk menu di sebelah kiri atau pilih antrean Self-Order untuk mulai transaksi pembayaran.
                </div>
              ) : (
                walkInLines.map((line) => (
                  <div
                    key={line.menu.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#0B2154] truncate">
                        {line.menu.name}
                      </p>
                      <p className="font-mono text-[#B8820E] font-bold">
                        {formatRupiah(line.menu.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateWalkInQty(line.menu.id, -1)}
                        className="w-6 h-6 rounded-lg bg-white border border-[#DCE4EE] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-mono font-bold">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateWalkInQty(line.menu.id, 1)}
                        className="w-6 h-6 rounded-lg bg-[#0B2154] text-white flex items-center justify-center cursor-pointer"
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

            {!selectedPending && walkInLines.length > 0 && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#DCE4EE]">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nama pelanggan"
                  className="col-span-2 px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                />
                <select
                  value={orderType}
                  onChange={(e) =>
                    setOrderType(
                      e.target.value === 'Takeaway' ? 'Takeaway' : 'Dine-In'
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-semibold"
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
                  className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs disabled:opacity-50"
                />
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-[#0B2154]/5 border border-[#DCE4EE] flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#52627A]">
                Total Bayar
              </span>
              <span className="font-mono text-xl font-bold text-[#0B2154]">
                {formatRupiah(activeTotal)}
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#52627A]">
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
                        ? 'bg-[#0B2154] text-white border-[#0B2154] shadow-xs'
                        : 'bg-[#F4F7FA] text-[#52627A] border-[#DCE4EE] hover:bg-slate-200'
                    }`}
                  >
                    <m.icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'TUNAI' && (
              <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
                <label
                  htmlFor="cash-received"
                  className="block text-xs font-semibold text-[#52627A]"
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE4EE] font-mono text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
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
                      className="py-1.5 px-1 rounded-lg bg-white border border-[#DCE4EE] hover:border-[#D99B16] text-[11px] font-semibold cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#DCE4EE] text-xs">
                  <span className="font-semibold text-[#52627A]">Kembalian</span>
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
              <div className="p-3.5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] text-center space-y-2">
                {settings.qris_image_url ? (
                  <img
                    src={settings.qris_image_url}
                    alt="QRIS CW Coffee"
                    className="w-36 h-36 mx-auto rounded-xl object-contain bg-white p-1 border border-[#DCE4EE]"
                  />
                ) : (
                  <div className="w-28 h-28 mx-auto rounded-2xl bg-white border border-[#DCE4EE] flex items-center justify-center text-[#0B2154]">
                    <QrCode className="w-16 h-16" />
                  </div>
                )}
                <p className="text-xs font-semibold text-[#0B2154]">
                  Scan QRIS {settings.store_name}
                </p>
                <p className="text-[11px] text-[#52627A]">
                  Pastikan nominal transfer QRIS sesuai ({formatRupiah(activeTotal)}) lalu klik konfirmasi lunas.
                </p>
              </div>
            )}

            {paymentMethod === 'TRANSFER' && (
              <div className="p-3.5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-1">
                <p className="text-xs font-semibold text-[#52627A]">
                  Rekening Tujuan Transfer:
                </p>
                <p className="font-mono text-xs font-bold text-[#0B2154]">
                  {settings.bank_info}
                </p>
                <p className="text-[11px] text-[#52627A] pt-1">
                  Periksa bukti mutasi masuk sebesar {formatRupiah(activeTotal)} sebelum menyelesaikan transaksi.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={processingPayment || activeTotal <= 0}
              className="w-full py-3.5 px-4 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] disabled:opacity-50 text-[#07163A] font-bold text-sm transition-all cursor-pointer shadow-md"
            >
              {processingPayment ? 'Memproses Pembayaran...' : 'Selesaikan Pembayaran & Struk'}
            </button>
          </form>
        </aside>
      </main>

      <AnimatePresence>
        {confirmCancelOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-[#DCE4EE] space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#0B2154]">
                Batalkan Antrean Pesanan?
              </h3>
              <p className="text-sm text-[#52627A]">
                Pesanan <strong className="font-mono">{confirmCancelOrder.order_code}</strong> milik{' '}
                <strong>{confirmCancelOrder.customer_name}</strong> akan ditandai sebagai dibatalkan.
              </p>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmCancelOrder(null)}
                  className="flex-1 py-2.5 rounded-xl border border-[#DCE4EE] text-sm font-semibold hover:bg-[#F4F7FA] cursor-pointer"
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
