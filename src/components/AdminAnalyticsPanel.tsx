'use client';

import React from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Clock,
  Coffee,
  CreditCard,
  PieChart,
  Printer,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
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

const CHART_PALETTE = [
  '#0B2154',
  '#D99B16',
  '#059669',
  '#E11D48',
  '#2563EB',
  '#7C3AED',
  '#0D9488',
];

function SvgDonutBreakdown({
  title,
  emptyLabel,
  slices,
}: {
  title: string;
  emptyLabel: string;
  slices: { label: string; value: number; subtitle?: string }[];
}) {
  const clean = slices.filter((s) => s.value > 0);
  const total = clean.reduce((sum, s) => sum + s.value, 0);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  // Compute cumulative ring offsets cleanly
  const segments = clean.reduce<
    {
      label: string;
      value: number;
      subtitle?: string;
      color: string;
      pct: number;
      dashLength: number;
      offset: number;
    }[]
  >((acc, item, idx) => {
    const prevSum = acc.reduce((s, x) => s + x.dashLength, 0);
    const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
    const dashLength = total > 0 ? (item.value / total) * circumference : 0;
    acc.push({
      label: item.label,
      value: item.value,
      subtitle: item.subtitle,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
      pct,
      dashLength,
      offset: prevSum,
    });
    return acc;
  }, []);

  return (
    <div className="p-5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-4">
      <h4 className="font-semibold text-xs sm:text-sm text-[#0B2154] flex items-center gap-1.5">
        <PieChart className="w-4 h-4 text-[#D99B16]" />
        {title}
      </h4>

      {clean.length === 0 ? (
        <p className="text-xs text-[#52627A] py-8 text-center">{emptyLabel}</p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="relative w-32 h-32 shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="14"
              />
              {segments.map((seg) => (
                <circle
                  key={seg.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="14"
                  strokeDasharray={`${seg.dashLength} ${circumference}`}
                  strokeDashoffset={-seg.offset}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-[10px] text-[#52627A] font-semibold">
                Total
              </span>
              <span className="font-mono text-xs font-bold text-[#0B2154]">
                {segments.length} grup
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2">
            {segments.map((seg) => (
              <div
                key={seg.label}
                className="flex items-center justify-between gap-2 text-xs bg-white px-3 py-2 rounded-xl border border-[#DCE4EE]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    style={{ backgroundColor: seg.color }}
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0B2154] truncate">
                      {seg.label}
                    </p>
                    {seg.subtitle && (
                      <p className="text-[10px] text-[#52627A]">{seg.subtitle}</p>
                    )}
                  </div>
                </div>
                <span className="font-mono font-bold text-[#0B2154] shrink-0">
                  {seg.pct}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  const totals = analytics?.totals;
  const dailySeries = analytics?.dailySeries ?? [];
  const visibleDaily =
    dailySeries.length > 14 ? dailySeries.slice(-14) : dailySeries;
  const maxCashDaily = Math.max(
    1,
    ...visibleDaily.map((d) => Math.max(d.totalIncome, d.totalExpense))
  );
  const maxOrderDaily = Math.max(1, ...visibleDaily.map((d) => d.ordersCount));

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

  const serviceSplit = analytics?.customerMetrics?.serviceSplit ?? [];
  const topCustomers = analytics?.customerMetrics?.topCustomers ?? [];
  const incomeCats = analytics?.financeBreakdown?.incomeCategories ?? [];
  const expenseCats = analytics?.financeBreakdown?.expenseCategories ?? [];

  return (
    <div id="cw-printable-analytics" className="space-y-6">
      <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-6">
        {/* Header & Range Picker */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4EE] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#D99B16]" />
              Dashboard 4 Grafik Lengkap — Keuangan, Pelanggan & Best Seller ({storeName})
            </h2>
            <p className="text-xs text-[#52627A] mt-0.5">
              Seluruh metrik dihitung langsung di PostgreSQL zona waktu Asia/Jakarta (WIB).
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

        {/* Executive Financial & Customer KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
            <span className="text-xs font-semibold text-[#52627A] flex items-center gap-1">
              <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-600" /> Total Uang Masuk
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold text-emerald-700 mt-1.5">
              {formatRupiah(totals?.totalIncome ?? 0)}
            </p>
            <p className="text-[11px] text-[#52627A] mt-0.5">
              POS {formatRupiah(totals?.posRevenue ?? 0)} + Manual{' '}
              {formatRupiah(totals?.manualIncome ?? 0)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
            <span className="text-xs font-semibold text-[#52627A] flex items-center gap-1">
              <ArrowDownCircle className="w-3.5 h-3.5 text-rose-600" /> Total Uang Keluar
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold text-rose-700 mt-1.5">
              {formatRupiah(totals?.totalExpense ?? 0)}
            </p>
            <p className="text-[11px] text-[#52627A] mt-0.5">
              {totals?.financeEntriesCount ?? 0} catatan buku kas ({days}H)
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#0B2154] text-white">
            <span className="text-xs font-semibold text-[#F3C969] flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" /> Laba / Arus Kas Bersih
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold mt-1.5">
              {(totals?.netCashflow ?? 0) < 0 ? '-' : ''}
              {formatRupiah(Math.abs(totals?.netCashflow ?? 0))}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {totals?.paidOrders ?? 0} order • AOV{' '}
              {formatRupiah(totals?.avgOrderValue ?? 0)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
            <span className="text-xs font-semibold text-[#52627A] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#D99B16]" /> Jam Tersibuk (24J)
            </span>
            <p className="font-mono text-lg sm:text-xl font-bold text-[#0B2154] mt-1.5">
              {peakHour.ordersCount > 0 ? `${peakHour.label} WIB` : 'Belum ada data'}
            </p>
            {peakHour.ordersCount > 0 && (
              <p className="text-[11px] text-[#52627A] mt-0.5">
                {peakHour.ordersCount} transaksi • {formatRupiah(peakHour.revenue)}
              </p>
            )}
          </div>
        </div>

        {/* GRAFIK 1: GRAFIK KEUANGAN HARIAN (UANG MASUK VS UANG KELUAR) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-sm text-[#0B2154] flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#D99B16]" />
              1. Grafik Keuangan Harian — Uang Masuk vs Uang Keluar ({visibleDaily.length} Hari Terakhir)
            </h3>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-[#0B2154]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0B2154]" />
                Uang Masuk
              </span>
              <span className="inline-flex items-center gap-1 text-rose-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" />
                Uang Keluar
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] overflow-x-auto">
            <div className="min-w-[520px] h-48 flex items-end gap-2 pt-5">
              {visibleDaily.map((d) => {
                const inPct =
                  d.totalIncome === 0
                    ? 3
                    : Math.max(10, Math.round((d.totalIncome / maxCashDaily) * 100));
                const outPct =
                  d.totalExpense === 0
                    ? 3
                    : Math.max(10, Math.round((d.totalExpense / maxCashDaily) * 100));
                return (
                  <div
                    key={d.date}
                    title={`${d.label}: Masuk ${formatRupiah(
                      d.totalIncome
                    )} | Keluar ${formatRupiah(d.totalExpense)} | Bersih ${formatRupiah(
                      d.netCashflow
                    )}`}
                    className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group"
                  >
                    <div className="w-full h-full flex items-end justify-center gap-1">
                      <div
                        style={{ height: `${inPct}%` }}
                        className={`w-2.5 sm:w-3.5 rounded-t-md transition-all ${
                          d.totalIncome === 0 ? 'bg-slate-200' : 'bg-[#0B2154]'
                        }`}
                      />
                      <div
                        style={{ height: `${outPct}%` }}
                        className={`w-2.5 sm:w-3.5 rounded-t-md transition-all ${
                          d.totalExpense === 0 ? 'bg-slate-200' : 'bg-rose-600'
                        }`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-[#52627A]">
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* GRAFIK 2: GRAFIK PELANGGAN (TREN HARIAN + SEGMENTASI + TOP PELANGGAN) */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm text-[#0B2154] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#D99B16]" />
            2. Grafik Pelanggan — Tren Order Harian, Segmentasi Meja & Pelanggan Teraktif
          </h3>
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0B2154]">
                  Tren Order Pelanggan Harian
                </span>
                <span className="font-mono font-bold text-[#B8820E]">
                  {totals?.paidOrders ?? 0} total order
                </span>
              </div>
              <div className="h-36 flex items-end gap-1.5 pt-4">
                {visibleDaily.map((d) => {
                  const pct =
                    d.ordersCount === 0
                      ? 4
                      : Math.max(12, Math.round((d.ordersCount / maxOrderDaily) * 100));
                  return (
                    <div
                      key={`cust-${d.date}`}
                      title={`${d.label}: ${d.ordersCount} pelanggan (${formatRupiah(
                        d.posRevenue
                      )})`}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1 group"
                    >
                      <span className="text-[9px] font-mono font-bold text-[#0B2154] opacity-0 group-hover:opacity-100">
                        {d.ordersCount}
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t-md ${
                          d.ordersCount === 0
                            ? 'bg-slate-200'
                            : 'bg-emerald-600 group-hover:bg-emerald-700'
                        }`}
                      />
                      <span className="text-[9px] font-mono text-[#52627A]">
                        {d.label.slice(0, 2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4">
              <SvgDonutBreakdown
                title="Segmentasi Pelanggan (Dine-In / Takeaway)"
                emptyLabel="Belum ada transaksi pelanggan."
                slices={serviceSplit.map((s) => ({
                  label: s.segment,
                  value: s.ordersCount,
                  subtitle: `${s.ordersCount} order • ${formatRupiah(s.revenue)}`,
                }))}
              />
            </div>

            <div className="lg:col-span-3 p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-2.5">
              <p className="text-xs font-semibold text-[#0B2154]">
                Top Pelanggan ({days}H)
              </p>
              {topCustomers.length === 0 ? (
                <p className="text-xs text-[#52627A] py-4">Belum ada data.</p>
              ) : (
                <div className="space-y-2">
                  {topCustomers.map((c, idx) => (
                    <div
                      key={`${c.customerName}-${idx}`}
                      className="px-3 py-2 rounded-xl bg-white border border-[#DCE4EE] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0B2154] truncate">
                          {c.customerName}
                        </p>
                        <p className="text-[10px] text-[#52627A]">
                          {c.ordersCount}x order
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#B8820E] shrink-0">
                        {formatRupiah(c.totalSpent)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* GRAFIK 3: GRAFIK MENU BEST SELLER + JAM SIBUK 24 JAM */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 p-5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-3">
            <h3 className="font-semibold text-sm text-[#0B2154] flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#D99B16]" />
              3. Grafik Menu Best Seller (Top 8 • {days} Hari)
            </h3>
            {topMenus.length === 0 ? (
              <p className="text-xs text-[#52627A] py-6 text-center">
                Belum ada penjualan menu lunas pada rentang waktu ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {topMenus.map((m, idx) => {
                  const widthPct = Math.max(8, Math.round((m.qtySold / maxQty) * 100));
                  return (
                    <div key={m.menuName} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-[#0B2154] truncate">
                          {idx + 1}. {m.menuName}{' '}
                          <span className="text-[10px] text-[#52627A] font-normal">
                            ({m.sharePct}%)
                          </span>
                        </span>
                        <span className="font-mono text-[#52627A] shrink-0">
                          <strong className="text-[#0B2154]">{m.qtySold}x</strong> •{' '}
                          {formatRupiah(m.revenue)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white overflow-hidden border border-[#DCE4EE]">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className={`h-full rounded-full ${
                            idx === 0 ? 'bg-[#D99B16]' : 'bg-[#0B2154]'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 p-5 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <h3 className="font-semibold text-sm text-[#0B2154] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#D99B16]" />
                Distribusi Jam Sibuk 24 Jam (00:00 – 23:00 WIB)
              </h3>
              <div className="overflow-x-auto">
                <div className="min-w-[440px] h-36 flex items-end gap-1 pt-4">
                  {hourly.map((h) => {
                    const pct =
                      h.ordersCount === 0
                        ? 4
                        : Math.max(
                            12,
                            Math.round((h.ordersCount / maxHourOrders) * 100)
                          );
                    const isPeak =
                      peakHour.ordersCount > 0 && h.hour === peakHour.hour;
                    return (
                      <div
                        key={h.hour}
                        title={`${h.label} WIB: ${h.ordersCount} order (${formatRupiah(
                          h.revenue
                        )})`}
                        className="flex-1 flex flex-col items-center justify-end h-full gap-1 group"
                      >
                        <div
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-t-sm transition-all ${
                            h.ordersCount === 0
                              ? 'bg-slate-200'
                              : isPeak
                              ? 'bg-[#D99B16]'
                              : 'bg-[#0B2154]'
                          }`}
                        />
                        <span className="text-[9px] font-mono text-[#52627A]">
                          {String(h.hour).padStart(2, '0')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0B2154] flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#D99B16]" /> Metode Bayar
              </p>
              <div className="grid grid-cols-3 gap-2">
                {paymentMethods.map((p) => {
                  const share = Math.round((p.revenue / totalPayRevenue) * 100);
                  return (
                    <div
                      key={p.method}
                      className="p-2.5 rounded-xl bg-white border border-[#DCE4EE] text-xs"
                    >
                      <p className="font-bold text-[#0B2154]">{p.method}</p>
                      <p className="font-mono text-[11px] text-[#B8820E] font-bold">
                        {share}%
                      </p>
                      <p className="text-[10px] text-[#52627A]">
                        {formatRupiah(p.revenue)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* GRAFIK 4: GRAFIK CATATAN KEUANGAN (DONUT KATEGORI MASUK & KELUAR) */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm text-[#0B2154] flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-[#D99B16]" />
            4. Grafik Catatan Keuangan — Komposisi Kategori Pemasukan & Pengeluaran ({days} Hari)
          </h3>
          <div className="grid lg:grid-cols-2 gap-6">
            <SvgDonutBreakdown
              title="Komposisi Uang Masuk (POS + Catatan Kas Masuk)"
              emptyLabel="Belum ada pemasukan tercatat pada rentang ini."
              slices={incomeCats.map((c) => ({
                label: c.category,
                value: c.totalAmount,
                subtitle: `${c.entryCount} transaksi • ${formatRupiah(c.totalAmount)}`,
              }))}
            />
            <SvgDonutBreakdown
              title="Komposisi Uang Keluar (Pengeluaran Operasional)"
              emptyLabel="Belum ada catatan pengeluaran di tab Keuangan."
              slices={expenseCats.map((c) => ({
                label: c.category,
                value: c.totalAmount,
                subtitle: `${c.entryCount} catatan • ${formatRupiah(c.totalAmount)}`,
              }))}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
