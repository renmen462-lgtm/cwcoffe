'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  CheckCircle2,
  Coffee,
  ArrowRight,
} from 'lucide-react';
import { MenuItem, OrderRecord } from '@/types/database';
import { formatRupiah } from '@/lib/format';
import { useToast } from '@/components/ToastProvider';

export interface CartEntry {
  menu: MenuItem;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  onUpdateQty: (menuId: number, delta: number) => void;
  onRemoveItem: (menuId: number) => void;
  onClearCart: () => void;
  onOrderCreated: (order: OrderRecord) => void;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: CartDrawerProps) {
  const { showToast } = useToast();
  const [customerName, setCustomerName] = useState('');
  const [orderType, setOrderType] = useState<'Dine-In' | 'Takeaway'>('Dine-In');
  const [tableNumber, setTableNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const subtotal = cart.reduce(
    (sum, entry) => sum + entry.menu.price * entry.quantity,
    0
  );

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast('Keranjang masih kosong. Pilih menu terlebih dahulu.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        mode: 'self_order',
        customer_name: customerName.trim() || 'Pelanggan CW',
        order_type: orderType,
        table_number: orderType === 'Dine-In' ? tableNumber.trim() : '',
        notes: notes.trim(),
        items: cart.map((entry) => ({
          menu_id: Number(entry.menu.id),
          quantity: Number(entry.quantity),
        })),
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? 'Gagal mengirim pesanan.');
      }

      showToast(
        `Pesanan ${data.order.order_code} berhasil dibuat! Silakan bayar di kasir.`,
        'success'
      );
      onClearCart();
      setCustomerName('');
      setTableNumber('');
      setNotes('');
      onClose();
      onOrderCreated(data.order);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan.';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-md bg-[#FBF7F2] h-full flex flex-col shadow-2xl border-l border-[#E6D9CB]"
          >
            <div className="flex items-center justify-between px-5 py-4 bg-[#23150E] text-[#FBF7F2]">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#D9A273]" />
                <div>
                  <h2 className="font-display text-lg font-bold leading-none">
                    Keranjang Pesanan
                  </h2>
                  <p className="text-[11px] text-[#D6B99B] mt-1">
                    Self-Order CW Coffee • Open 24 Hours
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Tutup keranjang"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-14 px-4">
                  <div className="w-14 h-14 mx-auto rounded-full bg-[#F4ECE2] flex items-center justify-center text-[#9E6B43] mb-3">
                    <Coffee className="w-7 h-7" />
                  </div>
                  <p className="font-semibold text-[#23150E]">
                    Belum ada menu di keranjang
                  </p>
                  <p className="text-sm text-[#6E5A4F] mt-1">
                    Pilih kopi atau pastry favoritmu dari daftar menu lalu tekan tombol keranjang.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    <AnimatePresence initial={false}>
                      {cart.map((entry) => (
                        <motion.div
                          key={entry.menu.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 24 }}
                          className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#E6D9CB] shadow-xs"
                        >
                          <img
                            src={entry.menu.image_url}
                            alt={entry.menu.name}
                            className="w-14 h-14 rounded-lg object-cover shrink-0 bg-[#F4ECE2]"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-[#23150E] truncate">
                              {entry.menu.name}
                            </p>
                            <p className="text-xs font-mono text-[#9E6B43] font-semibold mt-0.5">
                              {formatRupiah(entry.menu.price)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(entry.menu.id, -1)}
                              className="w-7 h-7 rounded-lg bg-[#F4ECE2] hover:bg-[#E6D9CB] flex items-center justify-center text-[#23150E] transition-colors cursor-pointer"
                              aria-label="Kurangi jumlah"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-mono font-semibold">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(entry.menu.id, 1)}
                              className="w-7 h-7 rounded-lg bg-[#23150E] hover:bg-[#3D271C] flex items-center justify-center text-white transition-colors cursor-pointer"
                              aria-label="Tambah jumlah"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(entry.menu.id)}
                              className="w-7 h-7 rounded-lg text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer ml-1"
                              aria-label="Hapus item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>

                  <form
                    id="cw-self-order-form"
                    onSubmit={handleSubmitOrder}
                    className="space-y-3 pt-3 border-t border-[#E6D9CB]"
                  >
                    <div>
                      <label
                        htmlFor="order-customer-name"
                        className="block text-xs font-semibold text-[#6E5A4F] mb-1"
                      >
                        Nama Pemesan
                      </label>
                      <input
                        id="order-customer-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Misal: Budi / Meja Bar"
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOrderType('Dine-In')}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          orderType === 'Dine-In'
                            ? 'bg-[#23150E] text-white border-[#23150E]'
                            : 'bg-white text-[#6E5A4F] border-[#E6D9CB] hover:bg-[#F4ECE2]'
                        }`}
                      >
                        Dine-In (Makan di Tempat)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderType('Takeaway')}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          orderType === 'Takeaway'
                            ? 'bg-[#23150E] text-white border-[#23150E]'
                            : 'bg-white text-[#6E5A4F] border-[#E6D9CB] hover:bg-[#F4ECE2]'
                        }`}
                      >
                        Takeaway (Bawa Pulang)
                      </button>
                    </div>

                    {orderType === 'Dine-In' && (
                      <div>
                        <label
                          htmlFor="order-table-number"
                          className="block text-xs font-semibold text-[#6E5A4F] mb-1"
                        >
                          Nomor Meja (Opsional)
                        </label>
                        <input
                          id="order-table-number"
                          type="text"
                          value={tableNumber}
                          onChange={(e) => setTableNumber(e.target.value)}
                          placeholder="Contoh: Meja 05"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="order-notes"
                        className="block text-xs font-semibold text-[#6E5A4F] mb-1"
                      >
                        Catatan Barista (Opsional)
                      </label>
                      <textarea
                        id="order-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Less sugar, extra ice, dll..."
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                      />
                    </div>
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 bg-white border-t border-[#E6D9CB] space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#6E5A4F]">Total Tagihan</span>
                  <span className="font-mono text-lg font-bold text-[#23150E]">
                    {formatRupiah(subtotal)}
                  </span>
                </div>
                <p className="text-[11px] text-[#6E5A4F] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#9E6B43] shrink-0" />
                  Pembayaran (Tunai / QRIS / Transfer) diproses langsung di kasir dengan kode order Anda.
                </p>
                <button
                  type="submit"
                  form="cw-self-order-form"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#9E6B43] hover:bg-[#835533] disabled:opacity-60 text-white font-semibold text-sm transition-all cursor-pointer shadow-md"
                >
                  {submitting ? (
                    'Mengirim Pesanan...'
                  ) : (
                    <>
                      <span>Kirim Pesanan ke Kasir</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
