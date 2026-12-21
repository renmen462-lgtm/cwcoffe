'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Printer, Copy, CheckCircle2, X, Clock } from 'lucide-react';
import { formatJakartaDateTime, formatRupiah } from '@/lib/format';
import { OrderRecord } from '@/types/database';
import { useToast } from '@/components/ToastProvider';

interface ReceiptModalProps {
  order: OrderRecord | null;
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  onClose: () => void;
}

export function ReceiptModal({
  order,
  storeName = 'CW Coffee & Eatery',
  storeAddress = 'Jl. Kopi Nusantara No. 24, Jakarta Selatan',
  storePhone = '+62 812-2400-2026',
  onClose,
}: ReceiptModalProps) {
  const { showToast } = useToast();

  if (!order) return null;

  const lineItems = order.items ?? order.order_items ?? [];

  const handleCopy = async () => {
    const lines = [
      `=== ${storeName.toUpperCase()} (OPEN 24 HOURS) ===`,
      `No. Order: ${order.order_code}`,
      `Waktu: ${formatJakartaDateTime(order.paid_at ?? order.created_at)} WIB`,
      `Pelanggan: ${order.customer_name} (${order.order_type}${
        order.table_number ? ` - ${order.table_number}` : ''
      })`,
      '--------------------------------',
      ...lineItems.map(
        (it) =>
          `${it.menu_name}${
            it.variant_label ? ` (${it.variant_label})` : ''
          } x${it.quantity} = ${formatRupiah(it.line_total)}`
      ),
      '--------------------------------',
      ...(order.discount_amount > 0
        ? [
            `Subtotal: ${formatRupiah(order.subtotal)}`,
            `Diskon (${order.promo_code ?? 'PROMO'}): -${formatRupiah(order.discount_amount)}`,
          ]
        : []),
      `Total: ${formatRupiah(order.total_amount)}`,
      `Metode: ${order.payment_method}`,
      ...(order.payment_method === 'TUNAI'
        ? [
            `Tunai: ${formatRupiah(order.cash_received)}`,
            `Kembalian: ${formatRupiah(order.change_amount)}`,
          ]
        : []),
      `Status: ${order.status} | Dapur: ${order.prep_status ?? 'QUEUED'}`,
      '#SemangatTiadaBatas • Terima kasih!',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Ringkasan struk berhasil disalin.', 'success');
    } catch {
      showToast('Gagal menyalin ke clipboard.', 'error');
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#DCE4EE] overflow-hidden"
        >
          <div className="no-print flex items-center justify-between px-5 py-4 bg-[#0B2154] text-white">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#F3C969]" />
              <span className="font-semibold text-sm">Struk Digital CW Coffee</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Tutup struk"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            id="cw-printable-receipt"
            className="p-6 text-[#0B2154] text-sm max-h-[70vh] overflow-y-auto"
          >
            <div className="text-center border-b border-dashed border-[#CBD5E1] pb-4 mb-4">
              <img
                src="/images/brand/cw-logo.png"
                alt="CW Coffee"
                className="w-12 h-12 mx-auto rounded-xl object-cover mb-2 border border-[#D99B16]/40"
              />
              <h3 className="font-display text-xl font-bold tracking-wide uppercase">
                {storeName}
              </h3>
              <p className="text-[11px] uppercase tracking-widest text-[#B8820E] font-bold mt-0.5 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3" /> Open 24 Hours
              </p>
              <p className="text-xs text-[#52627A] mt-1">{storeAddress}</p>
              <p className="text-xs text-[#52627A]">{storePhone}</p>
            </div>

            <div className="space-y-1.5 text-xs border-b border-dashed border-[#CBD5E1] pb-3 mb-3">
              <div className="flex justify-between gap-2">
                <span className="text-[#52627A]">No. Order</span>
                <span className="font-mono font-bold text-[#0B2154]">
                  {order.order_code}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52627A]">Waktu (WIB)</span>
                <span className="font-mono">
                  {formatJakartaDateTime(order.paid_at ?? order.created_at)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52627A]">Pelanggan</span>
                <span className="font-medium text-right">
                  {order.customer_name} • {order.order_type}
                  {order.table_number ? ` (${order.table_number})` : ''}
                </span>
              </div>
              {order.cashier_name && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#52627A]">Kasir</span>
                  <span>{order.cashier_name}</span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-b border-dashed border-[#CBD5E1] pb-3 mb-3">
              {lineItems.map((item, idx) => (
                <div
                  key={`${item.menu_name}-${idx}`}
                  className="flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0B2154]">{item.menu_name}</p>
                    {item.variant_label && (
                      <p className="text-[11px] font-medium text-[#B8820E]">
                        {item.variant_label}
                      </p>
                    )}
                    <p className="text-[#52627A] font-mono">
                      {item.quantity} x {formatRupiah(item.unit_price)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold whitespace-nowrap">
                    {formatRupiah(item.line_total)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-xs">
              {order.discount_amount > 0 && (
                <>
                  <div className="flex justify-between text-[#52627A]">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatRupiah(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Promo ({order.promo_code ?? 'DISKON'})</span>
                    <span className="font-mono">
                      -{formatRupiah(order.discount_amount)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-base font-bold text-[#0B2154]">
                <span>TOTAL</span>
                <span className="font-mono">{formatRupiah(order.total_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52627A]">Metode Bayar</span>
                <span className="font-semibold">{order.payment_method}</span>
              </div>
              {order.payment_method === 'TUNAI' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#52627A]">Tunai Diterima</span>
                    <span className="font-mono">
                      {formatRupiah(order.cash_received)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-emerald-700">
                    <span>Kembalian</span>
                    <span className="font-mono">
                      {formatRupiah(order.change_amount)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between pt-1">
                <span className="text-[#52627A]">Status</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    order.status === 'PAID'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {order.status === 'PAID' ? 'LUNAS' : 'MENUNGGU BAYAR DI KASIR'}
                </span>
              </div>
            </div>

            {order.notes && (
              <div className="mt-3 p-2.5 rounded-lg bg-[#F4F7FA] border border-[#DCE4EE] text-xs text-[#52627A]">
                <span className="font-semibold text-[#0B2154]">Catatan:</span>{' '}
                {order.notes}
              </div>
            )}

            <p className="text-center text-[11px] text-[#52627A] mt-5 pt-3 border-t border-[#DCE4EE]">
              #SemangatTiadaBatas — @cwcoffee.id
            </p>
          </div>

          <div className="no-print flex items-center gap-2.5 px-5 py-4 bg-[#F4F7FA] border-t border-[#DCE4EE]">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE4EE] bg-white text-[#0B2154] text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              Salin Struk
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-sm font-bold transition-colors cursor-pointer shadow-sm"
            >
              <Printer className="w-4 h-4" />
              Cetak Struk
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
