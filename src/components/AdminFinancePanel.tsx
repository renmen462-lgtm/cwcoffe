'use client';

import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  FINANCE_EXPENSE_CATEGORIES,
  FINANCE_INCOME_CATEGORIES,
  FinanceEntry,
  FinanceEntryType,
} from '@/types/database';
import { formatRupiah } from '@/lib/format';
import { normalizeProductImageUrl } from '@/lib/image-url';
import { useToast } from '@/components/ToastProvider';
import { cwSound } from '@/lib/sound';

export interface FinanceSummary30d {
  posRevenue30d: number;
  manualIncome30d: number;
  totalIncome30d: number;
  totalExpense30d: number;
  netCashflow30d: number;
}

interface AdminFinancePanelProps {
  entries: FinanceEntry[];
  total: number;
  page: number;
  totalPages: number;
  loading: boolean;
  summary: FinanceSummary30d | null;
  filterType: 'ALL' | FinanceEntryType;
  filterCategory: string;
  filterMonth: string;
  searchQuery: string;
  onFilterChange: (next: {
    type?: 'ALL' | FinanceEntryType;
    category?: string;
    month?: string;
    search?: string;
    page?: number;
  }) => void;
  onRefresh: () => void;
  onCreated: () => void;
  onDeleted: (id: number) => void;
  onUploadReceipt: (file: File) => Promise<string>;
}

export function AdminFinancePanel({
  entries,
  total,
  page,
  totalPages,
  loading,
  summary,
  filterType,
  filterCategory,
  filterMonth,
  searchQuery,
  onFilterChange,
  onRefresh,
  onCreated,
  onDeleted,
  onUploadReceipt,
}: AdminFinancePanelProps) {
  const { showToast } = useToast();

  const [entryType, setEntryType] = useState<FinanceEntryType>('EXPENSE');
  const [category, setCategory] = useState<string>(FINANCE_EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'TUNAI' | 'QRIS' | 'TRANSFER'>(
    'TUNAI'
  );
  const [entryDate, setEntryDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  );
  const [receiptUrl, setReceiptUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  const activeCategoryOptions =
    entryType === 'INCOME'
      ? FINANCE_INCOME_CATEGORIES
      : FINANCE_EXPENSE_CATEGORIES;

  const handleSwitchType = (nextType: FinanceEntryType) => {
    cwSound.play('click');
    setEntryType(nextType);
    setCategory(
      nextType === 'INCOME'
        ? FINANCE_INCOME_CATEGORIES[0]
        : FINANCE_EXPENSE_CATEGORIES[0]
    );
  };

  const handleReceiptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    try {
      const url = await onUploadReceipt(file);
      setReceiptUrl(url);
      cwSound.play('cart');
      showToast('Foto bukti nota berhasil diunggah.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal unggah nota.', 'error');
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Math.round(Number(amount));
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      showToast('Nominal uang harus lebih besar dari Rp 0.', 'error');
      return;
    }

    setSaving(true);
    try {
      const normalizedReceipt = receiptUrl.trim()
        ? normalizeProductImageUrl(receiptUrl).url
        : null;

      const res = await fetch('/api/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entry_type: entryType,
          category,
          title: title.trim(),
          amount: numAmount,
          payment_method: paymentMethod,
          entry_date: entryDate,
          receipt_url: normalizedReceipt,
          notes: notes.trim() || null,
        }),
      });
      const data = (await res.json()) as { item?: FinanceEntry; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error ?? 'Gagal menyimpan catatan keuangan.');
      }

      setTitle('');
      setAmount('');
      setReceiptUrl('');
      setNotes('');
      cwSound.play('success');
      showToast(
        `${data.item.entry_code} (${
          entryType === 'INCOME' ? 'Uang Masuk' : 'Uang Keluar'
        }) dicatat!`,
        'success'
      );
      onCreated();
    } catch (err) {
      cwSound.play('error');
      showToast(err instanceof Error ? err.message : 'Gagal mencatat.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (item: FinanceEntry) => {
    try {
      const res = await fetch(`/api/finance?id=${item.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal menghapus catatan.');
      cwSound.play('click');
      showToast(`Catatan ${item.entry_code} dihapus.`, 'info');
      onDeleted(item.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal hapus.', 'error');
    }
  };

  const handleExportCsv = () => {
    if (entries.length === 0) {
      showToast('Tidak ada data catatan keuangan untuk diekspor.', 'error');
      return;
    }
    const headers = [
      'Kode',
      'Tanggal',
      'Tipe',
      'Kategori',
      'Judul / Keterangan',
      'Nominal (IDR)',
      'Metode',
      'Catatan',
      'Dicatat Oleh',
    ];
    const rows = entries.map((f) => [
      f.entry_code,
      f.entry_date,
      f.entry_type === 'INCOME' ? 'UANG_MASUK' : 'UANG_KELUAR',
      `"${f.category.replace(/"/g, '""')}"`,
      `"${f.title.replace(/"/g, '""')}"`,
      String(f.amount),
      f.payment_method,
      `"${(f.notes ?? '').replace(/"/g, '""')}"`,
      `"${(f.created_by ?? '-').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cw-coffee-keuangan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Laporan CSV catatan keuangan diunduh.', 'success');
  };

  const allCategoryFilterOptions = [
    ...FINANCE_INCOME_CATEGORIES,
    ...FINANCE_EXPENSE_CATEGORIES,
  ];

  const netCash = summary?.netCashflow30d ?? 0;

  return (
    <div className="space-y-6">
      {/* 4 Financial KPI Cards (30-Day Rolling Summary) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE4EE] shadow-xs">
          <span className="text-xs font-semibold text-[#52627A] flex items-center gap-1.5">
            <ArrowUpCircle className="w-4 h-4 text-emerald-600" />
            Total Uang Masuk (30H)
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold text-emerald-700 mt-1.5">
            {formatRupiah(summary?.totalIncome30d ?? 0)}
          </p>
          <p className="text-[11px] text-[#52627A] mt-0.5">
            POS + {formatRupiah(summary?.manualIncome30d ?? 0)} kas masuk
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE4EE] shadow-xs">
          <span className="text-xs font-semibold text-[#52627A]">
            Penjualan POS Lunas (30H)
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#0B2154] mt-1.5">
            {formatRupiah(summary?.posRevenue30d ?? 0)}
          </p>
          <p className="text-[11px] text-[#52627A] mt-0.5">
            Otomatis dari transaksi kasir
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE4EE] shadow-xs">
          <span className="text-xs font-semibold text-[#52627A] flex items-center gap-1.5">
            <ArrowDownCircle className="w-4 h-4 text-rose-600" />
            Total Uang Keluar (30H)
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold text-rose-700 mt-1.5">
            {formatRupiah(summary?.totalExpense30d ?? 0)}
          </p>
          <p className="text-[11px] text-[#52627A] mt-0.5">
            Bahan baku, gaji, listrik 24J
          </p>
        </div>

        <div
          className={`p-4 sm:p-5 rounded-2xl shadow-xs border ${
            netCash >= 0
              ? 'bg-[#0B2154] text-white border-[#D99B16]/50'
              : 'bg-rose-950 text-white border-rose-500/40'
          }`}
        >
          <span className="text-xs font-semibold text-[#F3C969] flex items-center gap-1.5">
            <Wallet className="w-4 h-4" />
            Arus Kas Bersih (30H)
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold mt-1.5">
            {netCash < 0 ? '-' : ''}
            {formatRupiah(Math.abs(netCash))}
          </p>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Uang Masuk − Uang Keluar
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Form Catat Keuangan */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B2154]">
              Catat Uang Masuk / Keluar
            </h2>
            <p className="text-xs text-[#52627A] mt-0.5">
              Pembukuan kas operasional resmi CW Coffee (tersimpan aman khusus Admin).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSwitchType('EXPENSE')}
              className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                entryType === 'EXPENSE'
                  ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                  : 'bg-[#F4F7FA] text-[#52627A] border-[#DCE4EE]'
              }`}
            >
              <ArrowDownCircle className="w-4 h-4" />
              <span>Uang Keluar</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchType('INCOME')}
              className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                entryType === 'INCOME'
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'bg-[#F4F7FA] text-[#52627A] border-[#DCE4EE]'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4" />
              <span>Uang Masuk</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#52627A] mb-1">
              Judul Transaksi
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                entryType === 'EXPENSE'
                  ? 'Misal: Beli Susu UHT & Biji Espresso'
                  : 'Misal: Modal Kas Laci Shift Pagi'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#52627A] mb-1">
                Nominal (Rupiah)
              </label>
              <input
                type="number"
                min={1}
                step={500}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="150000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52627A] mb-1">
                Tanggal (WIB)
              </label>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#52627A] mb-1">
                Kategori Akuntansi
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-semibold"
              >
                {activeCategoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52627A] mb-1">
                Metode Kas
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value === 'QRIS'
                      ? 'QRIS'
                      : e.target.value === 'TRANSFER'
                      ? 'TRANSFER'
                      : 'TUNAI'
                  )
                }
                className="w-full px-3 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-semibold"
              >
                <option value="TUNAI">Tunai (Kas)</option>
                <option value="TRANSFER">Transfer Bank</option>
                <option value="QRIS">QRIS / E-Wallet</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[#52627A]">
                Foto Nota / Link Google Drive (Opsional)
              </label>
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B2154] hover:text-[#B8820E] cursor-pointer">
                <Upload className="w-3 h-3" />
                <span>{uploadingReceipt ? 'Mengunggah...' : 'Upload Nota'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptFile}
                  className="hidden"
                  disabled={uploadingReceipt}
                />
              </label>
            </div>
            <input
              type="text"
              value={receiptUrl}
              onChange={(e) => setReceiptUrl(e.target.value)}
              placeholder="Tempel link Google Drive (otomatis ke lh3) atau URL nota..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#52627A] mb-1">
              Catatan Detail (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nomor faktur supplier, nama toko, dll..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] disabled:opacity-60 text-[#07163A] text-sm font-bold cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>
              {saving
                ? 'Menyimpan Catatan...'
                : entryType === 'INCOME'
                ? 'Simpan Uang Masuk'
                : 'Simpan Uang Keluar'}
            </span>
          </button>
        </form>

        {/* RIGHT: Tabel Riwayat Keuangan */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B2154]">
                Buku Kas Uang Masuk & Keluar ({total})
              </h3>
              <p className="text-[11px] text-[#52627A]">
                Riwayat seluruh pemasukan manual & pengeluaran operasional kedai.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                className="p-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 cursor-pointer"
                title="Refresh buku kas"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B2154] hover:bg-[#133275] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-2">
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search className="w-4 h-4 text-[#52627A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) =>
                  onFilterChange({ search: e.target.value, page: 1 })
                }
                placeholder="Cari keterangan atau FIN-..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) =>
                onFilterChange({
                  type: e.target.value as 'ALL' | FinanceEntryType,
                  page: 1,
                })
              }
              className="lg:col-span-3 px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-semibold"
            >
              <option value="ALL">Semua Arus Kas</option>
              <option value="INCOME">Uang Masuk</option>
              <option value="EXPENSE">Uang Keluar</option>
            </select>
            <select
              value={filterCategory}
              onChange={(e) =>
                onFilterChange({ category: e.target.value, page: 1 })
              }
              className="lg:col-span-3 px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-semibold"
            >
              <option value="ALL">Semua Kategori</option>
              {allCategoryFilterOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => onFilterChange({ month: e.target.value, page: 1 })}
              className="lg:col-span-2 px-2.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-mono"
            />
          </div>

          <div className="rounded-2xl border border-[#DCE4EE] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F4F7FA] border-b border-[#DCE4EE] text-[#52627A] uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Tanggal & Kode</th>
                    <th className="py-2.5 px-3">Keterangan & Kategori</th>
                    <th className="py-2.5 px-3 text-right">Nominal</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F7FA]">
                  {loading && entries.length === 0 ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={idx}>
                        <td colSpan={4} className="p-2.5">
                          <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                        </td>
                      </tr>
                    ))
                  ) : entries.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-[#52627A]">
                        Belum ada catatan uang masuk/keluar sesuai filter ini.
                      </td>
                    </tr>
                  ) : (
                    entries.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F4F7FA]/80 transition-colors">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <p className="font-mono font-bold text-[#0B2154]">
                            {item.entry_date}
                          </p>
                          <p className="font-mono text-[10px] text-[#52627A]">
                            {item.entry_code} • {item.payment_method}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-[#0B2154]">
                            {item.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                item.entry_type === 'INCOME'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {item.entry_type === 'INCOME' ? 'Masuk' : 'Keluar'}
                            </span>
                            <span className="text-[11px] text-[#52627A]">
                              {item.category}
                            </span>
                            {item.receipt_url && (
                              <a
                                href={item.receipt_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#0B2154] underline"
                              >
                                Nota <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            item.entry_type === 'INCOME'
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {item.entry_type === 'INCOME' ? '+' : '-'}
                          {formatRupiah(item.amount)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(item)}
                            className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                            title="Hapus catatan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="pt-3 border-t border-[#DCE4EE] flex items-center justify-between text-xs">
              <span className="text-[#52627A]">
                Halaman {page} / {totalPages} ({total} catatan)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => onFilterChange({ page: Math.max(1, page - 1) })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE4EE] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() =>
                    onFilterChange({ page: Math.min(totalPages, page + 1) })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE4EE] disabled:opacity-40 cursor-pointer"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
