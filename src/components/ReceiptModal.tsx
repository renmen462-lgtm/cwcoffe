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
  storeName = 'CW Coffee',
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
        (it) => `${it.menu_name} x${it.quantity} = ${formatRupiah(it.line_total)}`
      ),
      '--------------------------------',
      `Total: ${formatRupiah(order.total_amount)}`,
      `Metode: ${order.payment_method}`,
      ...(order.payment_method === 'TUNAI'
        ? [
            `Tunai: ${formatRupiah(order.cash_received)}`,
            `Kembalian: ${formatRupiah(order.change_amount)}`,
          ]
        : []),
      `Status: ${order.status}`,
      'Terima kasih telah berkunjung ke CW Coffee!',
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
          className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E6D9CB] overflow-hidden"
        >
          <div className="no-print flex items-center justify-between px-5 py-4 bg-[#23150E] text-[#FBF7F2]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#D9A273]" />
              <span className="font-semibold text-sm">Struk Digital CW Coffee</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Tutup struk"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            id="cw-printable-receipt"
            className="p-6 text-[#23150E] text-sm max-h-[70vh] overflow-y-auto"
          >
            <div className="text-center border-b border-dashed border-[#D6C5B3] pb-4 mb-4">
              <h3 className="font-display text-xl font-bold tracking-wide uppercase">
                {storeName}
              </h3>
              <p className="text-[11px] uppercase tracking-widest text-[#9E6B43] font-semibold mt-0.5 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3" /> Open 24 Hours
              </p>
              <p className="text-xs text-[#6E5A4F] mt-1">{storeAddress}</p>
              <p className="text-xs text-[#6E5A4F]">{storePhone}</p>
            </div>

            <div className="space-y-1.5 text-xs border-b border-dashed border-[#D6C5B3] pb-3 mb-3">
              <div className="flex justify-between gap-2">
                <span className="text-[#6E5A4F]">No. Order</span>
                <span className="font-mono font-bold text-[#23150E]">
                  {order.order_code}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6E5A4F]">Waktu (WIB)</span>
                <span className="font-mono">
                  {formatJakartaDateTime(order.paid_at ?? order.created_at)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6E5A4F]">Pelanggan</span>
                <span className="font-medium text-right">
                  {order.customer_name} • {order.order_type}
                  {order.table_number ? ` (${order.table_number})` : ''}
                </span>
              </div>
              {order.cashier_name && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E5A4F]">Kasir</span>
                  <span>{order.cashier_name}</span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-b border-dashed border-[#D6C5B3] pb-3 mb-3">
              {lineItems.map((item, idx) => (
                <div
                  key={`${item.menu_name}-${idx}`}
                  className="flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#23150E]">{item.menu_name}</p>
                    <p className="text-[#6E5A4F] font-mono">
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
              <div className="flex justify-between text-base font-bold text-[#23150E]">
                <span>TOTAL</span>
                <span className="font-mono">{formatRupiah(order.total_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E5A4F]">Metode Bayar</span>
                <span className="font-semibold">{order.payment_method}</span>
              </div>
              {order.payment_method === 'TUNAI' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#6E5A4F]">Tunai Diterima</span>
                    <span className="font-mono">
                      {formatRupiah(order.cash_received)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-[#2E6F40]">
                    <span>Kembalian</span>
                    <span className="font-mono">
                      {formatRupiah(order.change_amount)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between pt-1">
                <span className="text-[#6E5A4F]">Status</span>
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
              <div className="mt-3 p-2.5 rounded-lg bg-[#FBF7F2] border border-[#E6D9CB] text-xs text-[#6E5A4F]">
                <span className="font-semibold text-[#23150E]">Catatan:</span>{' '}
                {order.notes}
              </div>
            )}

            <p className="text-center text-[11px] text-[#6E5A4F] mt-5 pt-3 border-t border-[#E6D9CB]">
              Good Coffee, Better Days — Terima kasih!
            </p>
          </div>

          <div className="no-print flex items-center gap-2.5 px-5 py-4 bg-[#FBF7F2] border-t border-[#E6D9CB]">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D6C5B3] bg-white text-[#23150E] text-sm font-semibold hover:bg-[#F4ECE2] transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              Salin Struk
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#9E6B43] text-white text-sm font-semibold hover:bg-[#835533] transition-colors cursor-pointer shadow-sm"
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
