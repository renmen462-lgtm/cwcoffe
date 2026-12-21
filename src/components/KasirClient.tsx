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
  Volume2,
  VolumeX,
  Tag,
  ChefHat,
  Wallet,
} from 'lucide-react';
import {
  CashierShift,
  MENU_CATEGORIES,
  MenuCategoryFilter,
  MenuItem,
  OrderRecord,
  PrepStatus,
  PromoItem,
  StoreSettings,
} from '@/types/database';
import { formatJakartaTimeShort, formatRupiah } from '@/lib/format';
import { resolveMenuVariantSelection } from '@/lib/menu-options';
import { BrandLogo } from '@/components/BrandLogo';
import { MenuVariantModal } from '@/components/MenuVariantModal';
import { ReceiptModal } from '@/components/ReceiptModal';
import { useToast } from '@/components/ToastProvider';
import { createClient } from '@/lib/supabase/client';
import { cwSound, useSoundMuted } from '@/lib/sound';

interface KasirClientProps {
  initialMenus: MenuItem[];
  initialPendingOrders: OrderRecord[];
  initialPrepOrders: OrderRecord[];
  initialActiveShift: CashierShift | null;
  settings: StoreSettings;
  adminName: string;
  isAdmin: boolean;
}

interface BillLine {
  cartKey: string;
  menu: MenuItem;
  quantity: number;
  variantName: string | null;
  addonNames: string[];
  unitPrice: number;
  variantLabel: string | null;
}

export function KasirClient({
  initialMenus,
  initialPendingOrders,
  initialPrepOrders,
  initialActiveShift,
  settings,
  adminName,
  isAdmin,
}: KasirClientProps) {
  const { showToast } = useToast();

  const [jakartaClock, setJakartaClock] = useState('--:--:--');
  const [soundMuted, toggleSound] = useSoundMuted();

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

  const [leftTab, setLeftTab] = useState<'catalog' | 'pending' | 'prep'>('catalog');
  const [category, setCategory] = useState<MenuCategoryFilter>('All');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [menus, setMenus] = useState<MenuItem[]>(initialMenus);
  const [loadingMenus, setLoadingMenus] = useState(false);

  const [pendingOrders, setPendingOrders] =
    useState<OrderRecord[]>(initialPendingOrders);
  const [prepOrders, setPrepOrders] = useState<OrderRecord[]>(initialPrepOrders);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Active Shift state
  const [activeShift, setActiveShift] = useState<CashierShift | null>(
    initialActiveShift
  );
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftLabel, setShiftLabel] = useState('Shift Pagi (06-14)');
  const [openingCashInput, setOpeningCashInput] = useState('300000');
  const [closingCashInput, setClosingCashInput] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');
  const [shiftLiveTotals, setShiftLiveTotals] = useState({
    tunai: 0,
    qris: 0,
    transfer: 0,
    ordersCount: 0,
  });
  const [savingShift, setSavingShift] = useState(false);

  // Payment Panel state
  const [selectedPending, setSelectedPending] = useState<OrderRecord | null>(null);
  const [walkInLines, setWalkInLines] = useState<BillLine[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [orderType, setOrderType] = useState<'Dine-In' | 'Takeaway'>('Dine-In');
  const [tableNumber, setTableNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoItem | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'TUNAI' | 'QRIS' | 'TRANSFER'>(
    'TUNAI'
  );
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [variantPickerMenu, setVariantPickerMenu] = useState<MenuItem | null>(
    null
  );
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

  const refreshQueues = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const [pendRes, paidRes] = await Promise.all([
        fetch('/api/orders?status=PENDING&limit=40&page=1'),
        fetch('/api/orders?status=PAID&limit=25&page=1'),
      ]);
      const pendData = (await pendRes.json()) as { items?: OrderRecord[] };
      const paidData = (await paidRes.json()) as { items?: OrderRecord[] };
      if (pendRes.ok) setPendingOrders(pendData.items ?? []);
      if (paidRes.ok) {
        setPrepOrders(
          (paidData.items ?? []).filter((o) => o.prep_status !== 'READY')
        );
      }
    } catch {
      // ignore transient error
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  // Supabase Realtime Subscription for instant Self-Order Bell at POS
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('cw-kasir-orders-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newOrder = payload.new as { order_code?: string; status?: string };
            if (newOrder.status === 'PENDING') {
              cwSound.play('alert');
              showToast(
                `Pesanan baru ${newOrder.order_code ?? ''} masuk ke antrean!`,
                'info'
              );
            }
          }
          void refreshQueues();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refreshQueues, showToast]);

  const openShiftModal = async () => {
    try {
      const res = await fetch('/api/shifts');
      const data = (await res.json()) as {
        activeShift?: CashierShift | null;
        liveTotals?: {
          tunai: number;
          qris: number;
          transfer: number;
          ordersCount: number;
        };
      };
      if (res.ok) {
        setActiveShift(data.activeShift ?? null);
        if (data.liveTotals) setShiftLiveTotals(data.liveTotals);
        if (data.activeShift && data.liveTotals) {
          setClosingCashInput(
            String(data.activeShift.opening_cash + data.liveTotals.tunai)
          );
        }
      }
    } catch {
      // fallback to existing state
    }
    setShiftModalOpen(true);
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShift(true);
    try {
      const res = await fetch('/api/shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shift_label: shiftLabel,
          opening_cash: Number(openingCashInput || 0),
          notes: shiftNotes,
        }),
      });
      const data = (await res.json()) as { shift?: CashierShift; error?: string };
      if (!res.ok || !data.shift) throw new Error(data.error ?? 'Gagal buka shift.');
      setActiveShift(data.shift);
      setShiftNotes('');
      cwSound.play('success');
      showToast(`${data.shift.shift_label} resmi dibuka!`, 'success');
      setShiftModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal buka shift.', 'error');
    } finally {
      setSavingShift(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    setSavingShift(true);
    try {
      const res = await fetch('/api/shifts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeShift.id,
          closing_cash: Number(closingCashInput || 0),
          notes: shiftNotes,
        }),
      });
      const data = (await res.json()) as { shift?: CashierShift; error?: string };
      if (!res.ok || !data.shift) throw new Error(data.error ?? 'Gagal tutup shift.');
      const variance = data.shift.cash_variance ?? 0;
      setActiveShift(null);
      setShiftNotes('');
      cwSound.play('success');
      showToast(
        `Shift ditutup! Selisih kas: ${formatRupiah(variance)}`,
        variance === 0 ? 'success' : 'info'
      );
      setShiftModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal tutup shift.', 'error');
    } finally {
      setSavingShift(false);
    }
  };

  const commitMenuToBill = (
    menu: MenuItem,
    variantName: string | null,
    addonNames: string[]
  ) => {
    if (!menu.is_available || (menu.stock_qty !== null && menu.stock_qty <= 0)) {
      cwSound.play('error');
      showToast(`${menu.name} sedang ditandai Habis.`, 'error');
      return;
    }

    const totalForMenu = walkInLines
      .filter((l) => l.menu.id === menu.id)
      .reduce((s, l) => s + l.quantity, 0);
    if (menu.stock_qty !== null && totalForMenu + 1 > menu.stock_qty) {
      cwSound.play('error');
      showToast(
        `Stok "${menu.name}" tersisa ${menu.stock_qty} porsi.`,
        'error'
      );
      return;
    }

    const resolved = resolveMenuVariantSelection(menu, variantName, addonNames);
    cwSound.play('cart');
    if (selectedPending) {
      setSelectedPending(null);
    }
    setWalkInLines((prev) => {
      const found = prev.find((l) => l.cartKey === resolved.cartKey);
      if (found) {
        return prev.map((l) =>
          l.cartKey === resolved.cartKey
            ? { ...l, quantity: l.quantity + 1 }
            : l
        );
      }
      return [
        ...prev,
        {
          cartKey: resolved.cartKey,
          menu,
          quantity: 1,
          variantName: resolved.variantName,
          addonNames: resolved.addonNames,
          unitPrice: resolved.unitPrice,
          variantLabel: resolved.variantLabel,
        },
      ];
    });
  };

  const addMenuToBill = (menu: MenuItem) => {
    if (!menu.is_available || (menu.stock_qty !== null && menu.stock_qty <= 0)) {
      cwSound.play('error');
      showToast(`${menu.name} sedang ditandai Habis.`, 'error');
      return;
    }
    const hasChoices =
      (Array.isArray(menu.variants) && menu.variants.length > 0) ||
      (Array.isArray(menu.addons) && menu.addons.length > 0);
    if (hasChoices) {
      cwSound.play('click');
      setVariantPickerMenu(menu);
      return;
    }
    commitMenuToBill(menu, null, []);
  };

  const updateWalkInQty = (cartKey: string, delta: number) => {
    cwSound.play('click');
    setWalkInLines((prev) => {
      const target = prev.find((l) => l.cartKey === cartKey);
      if (target && delta > 0 && target.menu.stock_qty !== null) {
        const totalInBill = prev
          .filter((l) => l.menu.id === target.menu.id)
          .reduce((s, l) => s + l.quantity, 0);
        if (totalInBill + delta > target.menu.stock_qty) {
          cwSound.play('error');
          showToast(
            `Stok "${target.menu.name}" tersisa ${target.menu.stock_qty} porsi.`,
            'error'
          );
          return prev;
        }
      }
      return prev
        .map((l) =>
          l.cartKey === cartKey ? { ...l, quantity: l.quantity + delta } : l
        )
        .filter((l) => l.quantity > 0);
    });
  };

  const walkInSubtotal = walkInLines.reduce(
    (sum, l) => sum + l.unitPrice * l.quantity,
    0
  );

  const walkInDiscount = (() => {
    if (!appliedPromo || walkInSubtotal < appliedPromo.min_order) return 0;
    if (appliedPromo.discount_type === 'PERCENT') {
      return Math.min(
        walkInSubtotal,
        Math.floor((walkInSubtotal * appliedPromo.discount_value) / 100)
      );
    }
    return Math.min(walkInSubtotal, appliedPromo.discount_value);
  })();

  const activeTotal = selectedPending
    ? selectedPending.total_amount
    : Math.max(0, walkInSubtotal - walkInDiscount);

  const cashReceivedNum = Number.parseInt(
    cashReceivedInput.replace(/[^0-9]/g, '') || '0',
    10
  );
  const changeAmount =
    paymentMethod === 'TUNAI' ? Math.max(0, cashReceivedNum - activeTotal) : 0;

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    try {
      const res = await fetch(
        `/api/promos?code=${encodeURIComponent(code)}&subtotal=${walkInSubtotal}`
      );
      const data = (await res.json()) as { promo?: PromoItem; error?: string };
      if (!res.ok || !data.promo) throw new Error(data.error ?? 'Promo tidak valid.');
      setAppliedPromo(data.promo);
      cwSound.play('cart');
      showToast(`Promo ${data.promo.code} diterapkan!`, 'success');
    } catch (err) {
      cwSound.play('error');
      setAppliedPromo(null);
      showToast(err instanceof Error ? err.message : 'Promo tidak berlaku.', 'error');
    }
  };

  const handleLoadPendingOrder = (order: OrderRecord) => {
    cwSound.play('click');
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
      cwSound.play('error');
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
        setPrepOrders((prev) => [data.order!, ...prev]);
        setSelectedPending(null);
        setCashReceivedInput('');
        setReceiptOrder(data.order);
        cwSound.play('success');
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
            promo_code:
              appliedPromo && walkInSubtotal >= appliedPromo.min_order
                ? appliedPromo.code
                : null,
            payment_method: paymentMethod,
            cash_received: paymentMethod === 'TUNAI' ? cashReceivedNum : activeTotal,
            items: walkInLines.map((l) => ({
              menu_id: Number(l.menu.id),
              quantity: Number(l.quantity),
              variant_name: l.variantName,
              addon_names: l.addonNames,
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
        setPromoInput('');
        setAppliedPromo(null);
        setCashReceivedInput('');
        setPrepOrders((prev) => [data.order!, ...prev]);
        setReceiptOrder(data.order);
        menuCacheRef.current.clear();
        void loadMenus(category, debouncedSearch, true);
        cwSound.play('success');
        showToast(`Transaksi ${data.order.order_code} berhasil dibayar!`, 'success');
      }
    } catch (err) {
      cwSound.play('error');
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses pembayaran.',
        'error'
      );
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleUpdatePrepStatus = async (orderId: number, nextPrep: PrepStatus) => {
    cwSound.play('click');
    setPrepOrders((prev) =>
      nextPrep === 'READY'
        ? prev.filter((o) => o.id !== orderId)
        : prev.map((o) => (o.id === orderId ? { ...o, prep_status: nextPrep } : o))
    );
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'prep', prep_status: nextPrep }),
      });
      if (!res.ok) throw new Error('Gagal update status barista.');
      showToast(
        nextPrep === 'READY'
          ? 'Pesanan ditandai SIAP DISAJIKAN!'
          : 'Pesanan masuk proses racikan Barista.',
        'success'
      );
    } catch (err) {
      void refreshQueues();
      showToast(err instanceof Error ? err.message : 'Gagal update.', 'error');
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
      menuCacheRef.current.clear();
      void loadMenus(category, debouncedSearch, true);
      showToast(`Pesanan ${confirmCancelOrder.order_code} dibatalkan (stok dikembalikan).`, 'info');
      setConfirmCancelOrder(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membatalkan.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA] text-[#0B2154]">
      <header className="sticky top-0 z-30 bg-[#0B2154] text-white border-b border-[#D99B16]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5">
            <Link href="/">
              <BrandLogo light compact />
            </Link>
            <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#07163A] border border-[#D99B16]/40 text-xs font-semibold text-[#F3C969]">
              <Clock className="w-3.5 h-3.5" />
              POS 24 Jam • {jakartaClock} WIB
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={openShiftModal}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                activeShift
                  ? 'bg-emerald-950/70 border-emerald-400/50 text-emerald-200'
                  : 'bg-amber-950/60 border-amber-400/50 text-amber-200'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {activeShift ? activeShift.shift_label : 'Buka Shift'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleSound}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              title={soundMuted ? 'Aktifkan suara' : 'Matikan suara'}
            >
              {soundMuted ? (
                <VolumeX className="w-4 h-4 text-slate-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#F3C969]" />
              )}
            </button>

            <Link
              href="/dapur"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
              title="Buka Layar Monitor Dapur / Barista"
            >
              <ChefHat className="w-3.5 h-3.5 text-[#F3C969]" />
              <span className="hidden sm:inline">Layar Dapur</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Landing</span>
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            )}

            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-white/20 hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer"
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
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-2xl border border-[#DCE4EE] shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  cwSound.play('click');
                  setLeftTab('catalog');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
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
                  cwSound.play('click');
                  setLeftTab('pending');
                  void refreshQueues();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  leftTab === 'pending'
                    ? 'bg-[#0B2154] text-white shadow-xs'
                    : 'bg-[#F4F7FA] text-[#52627A] hover:text-[#0B2154]'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Antrean Bayar</span>
                {pendingOrders.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#D99B16] text-[#07163A] text-[11px] font-bold">
                    {pendingOrders.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  cwSound.play('click');
                  setLeftTab('prep');
                  void refreshQueues();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  leftTab === 'prep'
                    ? 'bg-[#0B2154] text-white shadow-xs'
                    : 'bg-[#F4F7FA] text-[#52627A] hover:text-[#0B2154]'
                }`}
              >
                <ChefHat className="w-4 h-4" />
                <span>Dapur Barista</span>
                {prepOrders.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                    {prepOrders.length}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                cwSound.play('click');
                if (leftTab === 'catalog') {
                  menuCacheRef.current.clear();
                  void loadMenus(category, debouncedSearch, true);
                } else {
                  void refreshQueues();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  loadingMenus || loadingOrders ? 'animate-spin' : ''
                }`}
              />
              <span>Refresh</span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            {leftTab === 'catalog' && (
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
                        onClick={() => {
                          cwSound.play('click');
                          setCategory(cat);
                        }}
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
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-2 sm:grid-cols-3 gap-3"
                  >
                    {menus.map((item, idx) => (
                      <motion.button
                        key={item.id}
                        type="button"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.18, delay: idx * 0.02 }}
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
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          {!item.is_available && (
                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-red-700 text-white text-[10px] font-bold">
                              Habis
                            </span>
                          )}
                          {item.is_available && item.stock_qty !== null && (
                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-amber-400 text-[#07163A] text-[10px] font-bold">
                              Stok: {item.stock_qty}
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
                      </motion.button>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            )}

            {leftTab === 'pending' && (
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
                      Pesanan baru dari pelanggan muncul otomatis secara real-time di sini.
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
                            .map(
                              (i) =>
                                `${i.menu_name}${
                                  i.variant_label ? ` (${i.variant_label})` : ''
                                } x${i.quantity}`
                            )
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

            {leftTab === 'prep' && (
              <motion.div
                key="tab-prep"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-[#DCE4EE] shadow-xs space-y-3"
              >
                {prepOrders.length === 0 ? (
                  <div className="text-center py-12 text-[#52627A]">
                    <ChefHat className="w-10 h-10 mx-auto text-[#D99B16] mb-2 opacity-75" />
                    <p className="font-semibold text-[#0B2154]">
                      Tidak ada minuman yang sedang antri diracik
                    </p>
                  </div>
                ) : (
                  prepOrders.map((order) => (
                    <div
                      key={order.id}
                      className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#0B2154]">
                            {order.order_code}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              order.prep_status === 'PREPARING'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {order.prep_status === 'PREPARING'
                              ? 'SEDANG DIRACIK'
                              : 'ANTRI BARISTA'}
                          </span>
                        </div>
                        <p className="text-sm font-semibold">
                          {order.customer_name} • {order.order_type}
                          {order.table_number ? ` (${order.table_number})` : ''}
                        </p>
                        <p className="text-xs text-[#52627A]">
                          {(order.order_items ?? [])
                            .map(
                              (i) =>
                                `${i.menu_name}${
                                  i.variant_label ? ` (${i.variant_label})` : ''
                                } x${i.quantity}`
                            )
                            .join(', ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {order.prep_status !== 'PREPARING' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdatePrepStatus(order.id, 'PREPARING')
                            }
                            className="px-3 py-2 rounded-xl bg-[#0B2154] text-white text-xs font-semibold cursor-pointer"
                          >
                            Mulai Racik
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUpdatePrepStatus(order.id, 'READY')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Siap Disajikan
                        </button>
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
                  setAppliedPromo(null);
                  setPromoInput('');
                  setCashReceivedInput('');
                }}
                className="text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <form onSubmit={handleCompletePayment} className="p-5 space-y-4">
            <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
              {selectedPending ? (
                (selectedPending.order_items ?? []).map((item, idx) => (
                  <div
                    key={`${item.menu_name}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#0B2154]">{item.menu_name}</p>
                      {item.variant_label && (
                        <p className="text-[10px] text-[#B8820E] font-semibold">
                          {item.variant_label}
                        </p>
                      )}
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
                  Ketuk menu di sebelah kiri atau pilih antrean bayar untuk memulai transaksi.
                </div>
              ) : (
                walkInLines.map((line) => (
                  <div
                    key={line.cartKey}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#0B2154] truncate">
                        {line.menu.name}
                      </p>
                      {line.variantLabel && (
                        <p className="text-[10px] text-[#52627A] truncate">
                          {line.variantLabel}
                        </p>
                      )}
                      <p className="font-mono text-[#B8820E] font-bold">
                        {formatRupiah(line.unitPrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateWalkInQty(line.cartKey, -1)}
                        className="w-6 h-6 rounded-lg bg-white border border-[#DCE4EE] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-mono font-bold">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateWalkInQty(line.cartKey, 1)}
                        className="w-6 h-6 rounded-lg bg-[#0B2154] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateWalkInQty(line.cartKey, -line.quantity)
                        }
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
              <div className="space-y-2 pt-2 border-t border-[#DCE4EE]">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nama pelanggan"
                    className="col-span-2 px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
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
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#52627A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Kode promo..."
                      className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-xs uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-3 py-1.5 rounded-lg bg-[#0B2154] text-white text-xs font-semibold cursor-pointer"
                  >
                    Pakai
                  </button>
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-[#0B2154]/5 border border-[#DCE4EE] space-y-1">
              {walkInDiscount > 0 && !selectedPending && (
                <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
                  <span>Diskon ({appliedPromo?.code})</span>
                  <span className="font-mono">-{formatRupiah(walkInDiscount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#52627A]">
                  Total Bayar
                </span>
                <span className="font-mono text-xl font-bold text-[#0B2154]">
                  {formatRupiah(activeTotal)}
                </span>
              </div>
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
                    onClick={() => {
                      cwSound.play('click');
                      setPaymentMethod(m.id);
                    }}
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
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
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

      {/* Shift 24h Modal */}
      <AnimatePresence>
        {shiftModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-[#DCE4EE] space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-[#0B2154]">
                  {activeShift ? 'Tutup Shift Kasir 24 Jam' : 'Buka Shift Kasir Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShiftModalOpen(false)}
                  className="text-xs text-[#52627A] hover:text-[#0B2154] font-semibold cursor-pointer"
                >
                  Tutup
                </button>
              </div>

              {activeShift ? (
                <form onSubmit={handleCloseShift} className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-1.5">
                    <div className="flex justify-between">
                      <span>Shift Aktif</span>
                      <strong>{activeShift.shift_label}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Modal Kas Awal</span>
                      <span className="font-mono font-bold">
                        {formatRupiah(activeShift.opening_cash)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Penjualan Tunai ({shiftLiveTotals.ordersCount} order)</span>
                      <span className="font-mono font-bold">
                        {formatRupiah(shiftLiveTotals.tunai)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Penjualan QRIS & Transfer</span>
                      <span className="font-mono">
                        {formatRupiah(shiftLiveTotals.qris + shiftLiveTotals.transfer)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#DCE4EE] font-bold text-[#0B2154]">
                      <span>Estimasi Uang Laci Tunai</span>
                      <span className="font-mono">
                        {formatRupiah(activeShift.opening_cash + shiftLiveTotals.tunai)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#52627A] mb-1">
                      Jumlah Uang Tunai Fisik di Laci (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={closingCashInput}
                      onChange={(e) => setClosingCashInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#52627A] mb-1">
                      Catatan Serah Terima Shift
                    </label>
                    <input
                      type="text"
                      value={shiftNotes}
                      onChange={(e) => setShiftNotes(e.target.value)}
                      placeholder="Misal: Laci aman, lanjut shift malam"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingShift}
                    className="w-full py-3 rounded-xl bg-[#0B2154] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {savingShift ? 'Menutup Shift...' : 'Konfirmasi Tutup Shift'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleOpenShift} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-[#52627A] mb-1">
                      Pilih Jadwal Shift 24 Jam
                    </label>
                    <select
                      value={shiftLabel}
                      onChange={(e) => setShiftLabel(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-semibold"
                    >
                      <option value="Shift Pagi (06-14)">Shift Pagi (06:00 - 14:00)</option>
                      <option value="Shift Sore (14-22)">Shift Sore (14:00 - 22:00)</option>
                      <option value="Shift Malam (22-06)">Shift Malam (22:00 - 06:00)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#52627A] mb-1">
                      Modal Kas Awal Laci (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={openingCashInput}
                      onChange={(e) => setOpeningCashInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingShift}
                    className="w-full py-3 rounded-xl bg-[#D99B16] text-[#07163A] font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {savingShift ? 'Membuka Shift...' : 'Mulai Shift Kasir'}
                  </button>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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

      <MenuVariantModal
        menu={variantPickerMenu}
        onClose={() => setVariantPickerMenu(null)}
        onConfirm={commitMenuToBill}
      />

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
