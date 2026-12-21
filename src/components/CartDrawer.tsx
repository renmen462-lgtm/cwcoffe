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
  Tag,
} from 'lucide-react';
import { MenuItem, OrderRecord, PromoItem } from '@/types/database';
import { formatRupiah } from '@/lib/format';
import { useToast } from '@/components/ToastProvider';
import { cwSound } from '@/lib/sound';

export interface CartEntry {
  cartKey: string;
  menu: MenuItem;
  quantity: number;
  variantName: string | null;
  addonNames: string[];
  unitPrice: number;
  variantLabel: string | null;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  initialTable?: string;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderCreated: (order: OrderRecord) => void;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  initialTable = '',
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: CartDrawerProps) {
  const { showToast } = useToast();
  const [customerName, setCustomerName] = useState('');
  const [orderType, setOrderType] = useState<'Dine-In' | 'Takeaway'>('Dine-In');
  const [tableNumber, setTableNumber] = useState(initialTable);
  const [notes, setNotes] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoItem | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const subtotal = cart.reduce(
    (sum, entry) => sum + entry.unitPrice * entry.quantity,
    0
  );

  const discountAmount = (() => {
    if (!appliedPromo || subtotal < appliedPromo.min_order) return 0;
    if (appliedPromo.discount_type === 'PERCENT') {
      return Math.min(
        subtotal,
        Math.floor((subtotal * appliedPromo.discount_value) / 100)
      );
    }
    return Math.min(subtotal, appliedPromo.discount_value);
  })();

  const finalTotal = Math.max(0, subtotal - discountAmount);

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      showToast('Masukkan kode promo terlebih dahulu.', 'info');
      return;
    }
    setCheckingPromo(true);
    try {
      const res = await fetch(
        `/api/promos?code=${encodeURIComponent(code)}&subtotal=${subtotal}`
      );
      const data = (await res.json()) as { promo?: PromoItem; error?: string };
      if (!res.ok || !data.promo) {
        throw new Error(data.error ?? 'Kode promo tidak berlaku.');
      }
      setAppliedPromo(data.promo);
      cwSound.play('cart');
      showToast(`Promo ${data.promo.code} berhasil diterapkan!`, 'success');
    } catch (err) {
      cwSound.play('error');
      setAppliedPromo(null);
      showToast(err instanceof Error ? err.message : 'Promo tidak valid.', 'error');
    } finally {
      setCheckingPromo(false);
    }
  };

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
        promo_code:
          appliedPromo && subtotal >= appliedPromo.min_order
            ? appliedPromo.code
            : null,
        items: cart.map((entry) => ({
          menu_id: Number(entry.menu.id),
          quantity: Number(entry.quantity),
          variant_name: entry.variantName,
          addon_names: entry.addonNames,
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

      cwSound.play('success');
      showToast(
        `Pesanan ${data.order.order_code} berhasil dibuat! Silakan bayar di kasir.`,
        'success'
      );
      onClearCart();
      setCustomerName('');
      setTableNumber(initialTable);
      setNotes('');
      setPromoInput('');
      setAppliedPromo(null);
      onClose();
      onOrderCreated(data.order);
    } catch (err) {
      cwSound.play('error');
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
            className="relative z-10 w-full max-w-md bg-[#F4F7FA] h-full flex flex-col shadow-2xl border-l border-[#DCE4EE]"
          >
            <div className="flex items-center justify-between px-5 py-4 bg-[#0B2154] text-white">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#F3C969]" />
                <div>
                  <h2 className="font-display text-lg font-bold leading-none">
                    Keranjang Pesanan
                  </h2>
                  <p className="text-[11px] text-slate-300 mt-1">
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
                  <div className="w-14 h-14 mx-auto rounded-full bg-white border border-[#DCE4EE] flex items-center justify-center text-[#0B2154] mb-3">
                    <Coffee className="w-7 h-7 text-[#D99B16]" />
                  </div>
                  <p className="font-semibold text-[#0B2154]">
                    Belum ada menu di keranjang
                  </p>
                  <p className="text-sm text-[#52627A] mt-1">
                    Pilih minuman atau makanan favoritmu dari daftar menu lalu tekan tombol pesan.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    <AnimatePresence initial={false}>
                      {cart.map((entry) => (
                        <motion.div
                          key={entry.cartKey}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 24 }}
                          className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#DCE4EE] shadow-xs"
                        >
                          <img
                            src={entry.menu.image_url}
                            alt={entry.menu.name}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-lg object-cover shrink-0 bg-slate-100"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-[#0B2154] truncate">
                              {entry.menu.name}
                            </p>
                            {entry.variantLabel && (
                              <p className="text-[11px] font-medium text-[#52627A] truncate">
                                {entry.variantLabel}
                              </p>
                            )}
                            <p className="text-xs font-mono text-[#B8820E] font-bold mt-0.5">
                              {formatRupiah(entry.unitPrice)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                cwSound.play('click');
                                onUpdateQty(entry.cartKey, -1);
                              }}
                              className="w-7 h-7 rounded-lg bg-[#F4F7FA] hover:bg-slate-200 flex items-center justify-center text-[#0B2154] transition-colors cursor-pointer"
                              aria-label="Kurangi jumlah"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-mono font-semibold">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                cwSound.play('click');
                                onUpdateQty(entry.cartKey, 1);
                              }}
                              className="w-7 h-7 rounded-lg bg-[#0B2154] hover:bg-[#133275] flex items-center justify-center text-white transition-colors cursor-pointer"
                              aria-label="Tambah jumlah"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(entry.cartKey)}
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

                  {/* Promo Code Box */}
                  <div className="p-3.5 rounded-xl bg-white border border-[#DCE4EE] space-y-2">
                    <label
                      htmlFor="cart-promo-code"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[#52627A]"
                    >
                      <Tag className="w-3.5 h-3.5 text-[#D99B16]" />
                      Kode Promo / Voucher (Opsional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="cart-promo-code"
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="Misal: BEGADANG10"
                        className="flex-1 px-3 py-2 rounded-lg bg-[#F4F7FA] border border-[#DCE4EE] text-xs font-mono uppercase"
                      />
                      {appliedPromo ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedPromo(null);
                            setPromoInput('');
                          }}
                          className="px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-semibold cursor-pointer"
                        >
                          Lepas
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={checkingPromo}
                          onClick={handleApplyPromo}
                          className="px-3.5 py-2 rounded-lg bg-[#0B2154] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {checkingPromo ? 'Cek...' : 'Pakai'}
                        </button>
                      )}
                    </div>
                    {appliedPromo && (
                      <p className="text-[11px] text-emerald-700 font-semibold">
                        Aktif: {appliedPromo.code} — {appliedPromo.description}
                      </p>
                    )}
                  </div>

                  <form
                    id="cw-self-order-form"
                    onSubmit={handleSubmitOrder}
                    className="space-y-3 pt-3 border-t border-[#DCE4EE]"
                  >
                    <div>
                      <label
                        htmlFor="order-customer-name"
                        className="block text-xs font-semibold text-[#52627A] mb-1"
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOrderType('Dine-In')}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          orderType === 'Dine-In'
                            ? 'bg-[#0B2154] text-white border-[#0B2154]'
                            : 'bg-white text-[#52627A] border-[#DCE4EE] hover:bg-slate-50'
                        }`}
                      >
                        Dine-In (Di Tempat)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderType('Takeaway')}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          orderType === 'Takeaway'
                            ? 'bg-[#0B2154] text-white border-[#0B2154]'
                            : 'bg-white text-[#52627A] border-[#DCE4EE] hover:bg-slate-50'
                        }`}
                      >
                        Takeaway (Bawa Pulang)
                      </button>
                    </div>

                    {orderType === 'Dine-In' && (
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label
                            htmlFor="order-table-number"
                            className="block text-xs font-semibold text-[#52627A]"
                          >
                            Nomor Meja (Opsional)
                          </label>
                          {initialTable && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              QR: {initialTable}
                            </span>
                          )}
                        </div>
                        <input
                          id="order-table-number"
                          type="text"
                          value={tableNumber}
                          onChange={(e) => setTableNumber(e.target.value)}
                          placeholder="Contoh: Meja 05"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="order-notes"
                        className="block text-xs font-semibold text-[#52627A] mb-1"
                      >
                        Catatan Barista (Opsional)
                      </label>
                      <textarea
                        id="order-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Less sugar, extra ice, dll..."
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                      />
                    </div>
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 bg-white border-t border-[#DCE4EE] space-y-2.5">
                {discountAmount > 0 && (
                  <>
                    <div className="flex items-center justify-between text-xs text-[#52627A]">
                      <span>Subtotal</span>
                      <span className="font-mono">{formatRupiah(subtotal)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                      <span>Diskon ({appliedPromo?.code})</span>
                      <span className="font-mono">-{formatRupiah(discountAmount)}</span>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#52627A]">Total Tagihan</span>
                  <span className="font-mono text-lg font-bold text-[#0B2154]">
                    {formatRupiah(finalTotal)}
                  </span>
                </div>
                <p className="text-[11px] text-[#52627A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D99B16] shrink-0" />
                  Pembayaran (Tunai / QRIS / Transfer) diproses langsung di kasir dengan kode order Anda.
                </p>
                <button
                  type="submit"
                  form="cw-self-order-form"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] disabled:opacity-60 text-[#07163A] font-bold text-sm transition-all cursor-pointer shadow-md"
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
