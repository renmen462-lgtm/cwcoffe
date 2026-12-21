'use client';

import React from 'react';
import {
  BarChart3,
  Clock,
  Coffee,
  CreditCard,
  Printer,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { SalesAnalyticsData } from '@/types/database';
import { formatRupiah } from '@/lib/format';

interface AdminAnalyticsPanelProps {
  analytics: SalesAnalyticsData | null;
  loading: boolean;
  days: number;
  onChangeDays: (days: number) => void;
  onRefresh: () => void;
  storeName: string;
}

export function AdminAnalyticsPanel({
  analytics,
  loading,
  days,
  onChangeDays,
  onRefresh,
  storeName,
}: AdminAnalyticsPanelProps) {
  if (loading && !analytics) {
    return (
      <div className="bg-white rounded-3xl border border-[#DCE4EE] p-6 space-y-4">
        <div className="h-10 w-64 rounded-xl bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-3 gap-4">
          <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
          <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
          <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
        <div className="h-56 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  const hourly = analytics?.hourly ?? [];
  const maxHourOrders = Math.max(1, ...hourly.map((h) => h.ordersCount));
  const peakHour = hourly.reduce(
    (best, cur) => (cur.ordersCount > best.ordersCount ? cur : best),
    { hour: 0, label: '00:00', ordersCount: 0, revenue: 0 }
  );

  const topMenus = analytics?.topMenus ?? [];
  const maxQty = Math.max(1, ...topMenus.map((m) => m.qtySold));
  const paymentMethods = analytics?.paymentMethods ?? [];
  const totalPayRevenue = Math.max(
    1,
    paymentMethods.reduce((s, p) => s + p.revenue, 0)
  );

  return (
    <div id="cw-printable-analytics" className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4EE] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#D99B16]" />
              Analitik Jam Sibuk 24 Jam & Menu Terlaris ({storeName})
            </h2>
            <p className="text-xs text-[#52627A] mt-0.5">
              Agregasi transaksi lunas zona waktu Asia/Jakarta (WIB) untuk perencanaan shift & stok harian.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {[
              { d: 1, label: 'Hari Ini' },
              { d: 7, label: '7 Hari' },
              { d: 30, label: '30 Hari' },
              { d: 90, label: '90 Hari' },
            ].map((opt) => (
              <button
                key={opt.d}
                type="button"
                onClick={() => onChangeDays(opt.d)}
                className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  days === opt.d
                    ? 'bg-[#0B2154] text-white'
                    : 'bg-[#F4F7FA] text-[#52627A] hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onRefresh}
              className="p-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 cursor-pointer"
              title="Refresh analitik"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </div>

        {/* Period KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
            <span className="text-xs font-semibold text-[#52627A] flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-[#D99B16]" /> Omzet ({days}H)
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold text-[#0B2154] mt-1.5">
              {formatRupiah(analytics?.totals.totalRevenue ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
            <span className="text-xs font-semibold text-[#52627A] flex items-center gap-1">
              <ShoppingBag className="w-3.5 h-3.5 text-[#D99B16]" /> Order Lunas
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold text-[#0B2154] mt-1.5">
              {analytics?.totals.paidOrders ?? 0} Trx
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
            <span className="text-xs font-semibold text-[#52627A]">
              Rata-Rata / Order
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold text-[#0B2154] mt-1.5">
              {formatRupiah(analytics?.totals.avgOrderValue ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B2154] text-white">
            <span className="text-xs font-semibold text-[#F3C969] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Jam Tersibuk
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold mt-1.5">
              {peakHour.ordersCount > 0 ? `${peakHour.label} WIB` : 'Belum ada data'}
            </p>
            {peakHour.ordersCount > 0 && (
              <p className="text-[11px] text-slate-300 mt-0.5">
                {peakHour.ordersCount} transaksi • {formatRupiah(peakHour.revenue)}
              </p>
            )}
          </div>
        </div>

        {/* 24-Hour Distribution Bar Chart */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm text-[#0B2154]">
              Distribusi Keramaian per Jam (00:00 – 23:00 WIB)
            </h3>
            <span className="text-[11px] text-[#52627A]">
              Arahkan kursor ke batang untuk melihat nominal omzet
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] overflow-x-auto">
            <div className="min-w-[540px] h-44 flex items-end gap-1.5 pt-6">
              {hourly.map((h) => {
                const pct =
                  h.ordersCount === 0
                    ? 4
                    : Math.max(12, Math.round((h.ordersCount / maxHourOrders) * 100));
                const isPeak =
                  peakHour.ordersCount > 0 && h.hour === peakHour.hour;
                return (
                  <div
                    key={h.hour}
                    title={`${h.label} WIB: ${h.ordersCount} order (${formatRupiah(
                      h.revenue
                    )})`}
                    className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group"
                  >
                    <span className="text-[10px] font-mono font-bold text-[#0B2154] opacity-0 group-hover:opacity-100 transition-opacity">
                      {h.ordersCount}
                    </span>
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-t-lg transition-all ${
                        h.ordersCount === 0
                          ? 'bg-slate-200'
                          : isPeak
                          ? 'bg-[#D99B16]'
                          : 'bg-[#0B2154] group-hover:bg-[#133275]'
                      }`}
                    />
                    <span className="text-[10px] font-mono text-[#52627A]">
                      {String(h.hour).padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Grid: Top 6 Menus & Payment Breakdown */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-3">
            <h3 className="font-semibold text-sm text-[#0B2154] flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#D99B16]" />
              Top 6 Menu Terlaris ({days} Hari)
            </h3>
            {topMenus.length === 0 ? (
              <p className="text-xs text-[#52627A] py-6 text-center">
                Belum ada penjualan lunas pada rentang waktu ini.
              </p>
            ) : (
              <div className="space-y-3">
                {topMenus.map((m, idx) => {
                  const widthPct = Math.max(8, Math.round((m.qtySold / maxQty) * 100));
                  return (
                    <div key={m.menuName} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0B2154]">
                          {idx + 1}. {m.menuName}
                        </span>
                        <span className="font-mono text-[#52627A]">
                          <strong className="text-[#0B2154]">{m.qtySold} cup</strong> •{' '}
                          {formatRupiah(m.revenue)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white overflow-hidden border border-[#DCE4EE]">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-full bg-[#D99B16]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 p-5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-3">
            <h3 className="font-semibold text-sm text-[#0B2154] flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#D99B16]" />
              Komposisi Metode Pembayaran
            </h3>
            {paymentMethods.length === 0 ? (
              <p className="text-xs text-[#52627A] py-6 text-center">
                Belum ada transaksi lunas pada rentang ini.
              </p>
            ) : (
              <div className="space-y-3">
                {paymentMethods.map((p) => {
                  const share = Math.round((p.revenue / totalPayRevenue) * 100);
                  return (
                    <div
                      key={p.method}
                      className="p-3 rounded-xl bg-white border border-[#DCE4EE] flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#0B2154]">{p.method}</p>
                        <p className="text-[#52627A]">
                          {p.ordersCount} transaksi ({share}%)
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#0B2154]">
                        {formatRupiah(p.revenue)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
