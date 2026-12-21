'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChefHat,
  CheckCircle2,
  Clock,
  Coffee,
  Home,
  LayoutDashboard,
  RefreshCw,
  RotateCcw,
  Store,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { OrderRecord, PrepStatus } from '@/types/database';
import { formatJakartaTimeShort } from '@/lib/format';
import { BrandLogo } from '@/components/BrandLogo';
import { useToast } from '@/components/ToastProvider';
import { createClient } from '@/lib/supabase/client';
import { cwSound, useSoundMuted } from '@/lib/sound';

interface DapurClientProps {
  initialActiveOrders: OrderRecord[];
  initialReadyOrders: OrderRecord[];
  adminName: string;
  isAdmin: boolean;
}

export function DapurClient({
  initialActiveOrders,
  initialReadyOrders,
  adminName,
  isAdmin,
}: DapurClientProps) {
  const { showToast } = useToast();

  const [activeOrders, setActiveOrders] =
    useState<OrderRecord[]>(initialActiveOrders);
  const [readyOrders, setReadyOrders] =
    useState<OrderRecord[]>(initialReadyOrders);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [jakartaClock, setJakartaClock] = useState('--:--:--');
  const [nowMs, setNowMs] = useState<number>(0);
  const [soundMuted, toggleSound] = useSoundMuted();

  useEffect(() => {
    const updateTime = () => {
      const current = Date.now();
      setNowMs(current);
      setJakartaClock(
        new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(current)
      );
    };
    const initTimer = setTimeout(updateTime, 0);
    const timer = setInterval(updateTime, 10000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, []);

  const refreshQueue = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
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

      if (activeRes.data) setActiveOrders(activeRes.data as OrderRecord[]);
      if (readyRes.data) setReadyOrders(readyRes.data as OrderRecord[]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Live Supabase Realtime listener for incoming PAID orders & prep updates
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('cw-dapur-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        async (payload) => {
          const row = payload.new as Partial<OrderRecord> | undefined;
          const oldRow = payload.old as Partial<OrderRecord> | undefined;
          if (!row?.id) return;

          if (row.status === 'PAID') {
            const becamePaid =
              payload.eventType === 'INSERT' ||
              (payload.eventType === 'UPDATE' && oldRow?.status !== 'PAID');
            if (becamePaid) {
              cwSound.play('alert');
              showToast(
                `Antrean dapur baru: ${row.order_code ?? 'Pesanan'}`,
                'info'
              );
            }
          }
          await refreshQueue();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refreshQueue, showToast]);

  const handleUpdatePrep = async (order: OrderRecord, prep_status: PrepStatus) => {
    setUpdatingId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'prep', prep_status }),
      });
      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? 'Gagal memperbarui status racikan.');
      }

      const updated = data.order;
      if (prep_status === 'READY') {
        setActiveOrders((prev) => prev.filter((o) => o.id !== order.id));
        setReadyOrders((prev) => [
          updated,
          ...prev.filter((o) => o.id !== order.id),
        ].slice(0, 10));
        cwSound.play('success');
        showToast(`${order.order_code} siap disajikan!`, 'success');
      } else {
        setReadyOrders((prev) => prev.filter((o) => o.id !== order.id));
        setActiveOrders((prev) => {
          const exists = prev.some((o) => o.id === order.id);
          return exists
            ? prev.map((o) => (o.id === order.id ? updated : o))
            : [...prev, updated];
        });
        cwSound.play('click');
        showToast(`${order.order_code} ditandai ${prep_status}.`, 'info');
      }
    } catch (err) {
      cwSound.play('error');
      showToast(err instanceof Error ? err.message : 'Gagal update.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const queuedCount = activeOrders.filter(
    (o) => (o.prep_status ?? 'QUEUED') === 'QUEUED'
  ).length;
  const preparingCount = activeOrders.filter(
    (o) => o.prep_status === 'PREPARING'
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#07163A] text-white">
      <header className="sticky top-0 z-30 bg-[#0B2154]/95 backdrop-blur-md border-b border-[#D99B16]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/">
              <BrandLogo light compact />
            </Link>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#07163A] border border-[#D99B16]/40 text-xs">
              <ChefHat className="w-4 h-4 text-[#F3C969]" />
              <span className="font-bold text-white">Kitchen Display</span>
              <span className="text-slate-300">• Barista: {adminName}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#07163A] border border-white/15 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono text-[#F3C969]">{jakartaClock} WIB</span>
            </div>

            <button
              type="button"
              onClick={() => {
                const muted = toggleSound();
                showToast(
                  muted ? 'Bel dapur dimatikan.' : 'Bel dapur diaktifkan.',
                  'info'
                );
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              title={soundMuted ? 'Aktifkan suara bel' : 'Matikan suara bel'}
            >
              {soundMuted ? (
                <VolumeX className="w-4 h-4 text-slate-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#F3C969]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void refreshQueue()}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              title="Refresh antrean dapur"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <Link
              href="/kasir"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Kasir</span>
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-[#F3C969]" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}

            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/20 hover:bg-white/10 text-xs font-semibold"
            >
              <Home className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* KDS Live Summary Strip */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-[#0B2154] border border-white/15 p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                Antrean Masuk
              </p>
              <p className="font-mono text-2xl font-bold text-[#F3C969] mt-1">
                {queuedCount}
              </p>
            </div>
            <Clock className="w-6 h-6 text-[#F3C969]/70" />
          </div>
          <div className="rounded-2xl bg-[#0B2154] border border-amber-400/35 p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-amber-200 font-semibold">
                Sedang Diracik
              </p>
              <p className="font-mono text-2xl font-bold text-amber-300 mt-1">
                {preparingCount}
              </p>
            </div>
            <Coffee className="w-6 h-6 text-amber-300/80" />
          </div>
          <div className="rounded-2xl bg-[#0B2154] border border-emerald-400/35 p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                Siap Diambil
              </p>
              <p className="font-mono text-2xl font-bold text-emerald-300 mt-1">
                {readyOrders.length}
              </p>
            </div>
            <CheckCircle2 className="w-6 h-6 text-emerald-300/80" />
          </div>
        </div>

        {/* Active FIFO Kitchen Tickets */}
        {activeOrders.length === 0 ? (
          <div className="rounded-3xl bg-[#0B2154] border border-white/10 py-20 text-center space-y-3">
            <ChefHat className="w-12 h-12 mx-auto text-[#F3C969] opacity-85" />
            <p className="font-display text-2xl font-bold">
              Semua Pesanan Selesai Diracik!
            </p>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Layar ini akan berbunyi dan menampilkan tiket baru otomatis begitu kasir menyelesaikan pembayaran.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {activeOrders.map((order) => {
                const startIso = order.paid_at ?? order.created_at;
                const waitMinutes = Math.max(
                  0,
                  Math.floor((nowMs - new Date(startIso).getTime()) / 60000)
                );
                const urgent = waitMinutes >= 12;
                const warning = waitMinutes >= 6 && waitMinutes < 12;
                const items = order.order_items ?? order.items ?? [];
                const isPreparing = order.prep_status === 'PREPARING';

                return (
                  <motion.article
                    key={order.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`rounded-3xl bg-white text-[#0B2154] border-2 overflow-hidden flex flex-col justify-between shadow-xl ${
                      urgent
                        ? 'border-red-500 ring-2 ring-red-400/40'
                        : isPreparing
                        ? 'border-[#D99B16]'
                        : 'border-[#DCE4EE]'
                    }`}
                  >
                    <div>
                      <div
                        className={`px-5 py-3.5 flex items-center justify-between gap-2 ${
                          urgent
                            ? 'bg-red-700 text-white'
                            : isPreparing
                            ? 'bg-[#D99B16] text-[#07163A]'
                            : 'bg-[#0B2154] text-white'
                        }`}
                      >
                        <div>
                          <p className="font-mono text-base font-bold leading-none">
                            {order.order_code}
                          </p>
                          <p className="text-[11px] opacity-90 mt-1 font-semibold">
                            {order.order_type}
                            {order.table_number ? ` • ${order.table_number}` : ''} •{' '}
                            {order.customer_name}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                              urgent
                                ? 'bg-white text-red-700'
                                : warning
                                ? 'bg-amber-950/20 text-white'
                                : 'bg-black/20 text-white'
                            }`}
                          >
                            <Timer className="w-3.5 h-3.5" />
                            {waitMinutes}m
                          </span>
                          <p className="text-[10px] font-mono opacity-80 mt-0.5">
                            {formatJakartaTimeShort(startIso)} WIB
                          </p>
                        </div>
                      </div>

                      <div className="p-5 space-y-2.5">
                        {items.map((it, idx) => (
                          <div
                            key={`${it.menu_name}-${idx}`}
                            className="p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] flex items-start justify-between gap-3"
                          >
                            <div>
                              <p className="font-bold text-sm text-[#0B2154]">
                                {it.menu_name}
                              </p>
                              {it.variant_label && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#0B2154] text-[#F3C969] text-[11px] font-semibold">
                                  {it.variant_label}
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-base font-bold px-2.5 py-1 rounded-lg bg-white border border-[#DCE4EE] shrink-0">
                              x{it.quantity}
                            </span>
                          </div>
                        ))}

                        {order.notes && (
                          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-900">
                            Catatan: {order.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-4 bg-[#F4F7FA] border-t border-[#DCE4EE] flex items-center gap-2">
                      {!isPreparing && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => handleUpdatePrep(order, 'PREPARING')}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-[#0B2154] hover:bg-[#133275] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                        >
                          Mulai Racik
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => handleUpdatePrep(order, 'READY')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Siap Disajikan</span>
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {/* Recently Completed Tray */}
        {readyOrders.length > 0 && (
          <section className="rounded-3xl bg-[#0B2154] border border-white/15 p-5 space-y-3">
            <h2 className="text-xs uppercase tracking-[0.2em] text-[#F3C969] font-bold">
              Baru Selesai Disajikan ({readyOrders.length} Terakhir)
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {readyOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3 rounded-2xl bg-[#07163A] border border-emerald-400/25 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-emerald-300 truncate">
                      {ord.order_code}
                    </p>
                    <p className="text-slate-300 truncate">
                      {ord.customer_name}
                      {ord.table_number ? ` (${ord.table_number})` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={updatingId === ord.id}
                    onClick={() => handleUpdatePrep(ord, 'PREPARING')}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
                    title="Kembalikan ke sedang diracik"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
