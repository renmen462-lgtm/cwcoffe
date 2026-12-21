'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Coffee, Plus, X } from 'lucide-react';
import { MenuItem } from '@/types/database';
import { formatRupiah } from '@/lib/format';
import { cwSound } from '@/lib/sound';

interface MenuVariantModalProps {
  menu: MenuItem | null;
  onClose: () => void;
  onConfirm: (
    menu: MenuItem,
    variantName: string | null,
    addonNames: string[]
  ) => void;
}

function VariantModalBody({
  menu,
  onClose,
  onConfirm,
}: {
  menu: MenuItem;
  onClose: () => void;
  onConfirm: (
    menu: MenuItem,
    variantName: string | null,
    addonNames: string[]
  ) => void;
}) {
  const variants = Array.isArray(menu.variants) ? menu.variants : [];
  const addons = Array.isArray(menu.addons) ? menu.addons : [];

  const [selectedVariant, setSelectedVariant] = useState<string | null>(
    variants[0]?.name ?? null
  );
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);

  const variantDelta =
    variants.find((v) => v.name === selectedVariant)?.price_delta ?? 0;
  const addonSum = selectedAddons.reduce((sum, name) => {
    const found = addons.find((a) => a.name === name);
    return sum + (found?.price ?? 0);
  }, 0);
  const finalUnitPrice = Math.max(0, menu.price + variantDelta + addonSum);

  const toggleAddon = (name: string) => {
    cwSound.play('click');
    setSelectedAddons((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 12 }}
      className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#DCE4EE] overflow-hidden"
    >
      <div className="flex items-center justify-between px-5 py-4 bg-[#0B2154] text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <Coffee className="w-5 h-5 text-[#F3C969] shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold truncate">
              {menu.name}
            </h3>
            <p className="text-[11px] text-slate-300">{menu.category}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
          aria-label="Tutup pilihan varian"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
        <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE]">
          <img
            src={menu.image_url}
            alt={menu.name}
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#DCE4EE]"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-[#52627A] line-clamp-2">
              {menu.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="font-mono font-bold text-sm text-[#0B2154]">
                Harga Dasar: {formatRupiah(menu.price)}
              </span>
              {menu.stock_qty !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    menu.stock_qty <= 5
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  Sisa {menu.stock_qty} porsi
                </span>
              )}
            </div>
          </div>
        </div>

        {variants.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#52627A]">
              Pilih Varian / Ukuran
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {variants.map((v) => {
                const active = selectedVariant === v.name;
                return (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => {
                      cwSound.play('click');
                      setSelectedVariant(v.name);
                    }}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0B2154] text-white border-[#0B2154] shadow-xs'
                        : 'bg-[#F4F7FA] text-[#0B2154] border-[#DCE4EE] hover:border-[#0B2154]/40'
                    }`}
                  >
                    <span className="truncate">{v.name}</span>
                    <span
                      className={`font-mono ml-2 shrink-0 ${
                        active ? 'text-[#F3C969]' : 'text-[#B8820E]'
                      }`}
                    >
                      {v.price_delta > 0
                        ? `+${formatRupiah(v.price_delta)}`
                        : 'Standar'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {addons.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#52627A]">
              Tambahan / Preferensi (Opsional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {addons.map((a) => {
                const active = selectedAddons.includes(a.name);
                return (
                  <button
                    key={a.name}
                    type="button"
                    onClick={() => toggleAddon(a.name)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#D99B16]/20 text-[#0B2154] border-[#D99B16] ring-1 ring-[#D99B16]'
                        : 'bg-[#F4F7FA] text-[#0B2154] border-[#DCE4EE] hover:bg-slate-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-[#B8820E]' : 'text-transparent'
                        }`}
                      />
                      <span className="truncate">{a.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#B8820E] ml-2 shrink-0">
                      {a.price > 0 ? `+${formatRupiah(a.price)}` : 'Gratis'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="p-5 bg-[#F4F7FA] border-t border-[#DCE4EE] flex items-center justify-between gap-4">
        <div>
          <span className="text-[11px] text-[#52627A] block">Harga Satuan</span>
          <span className="font-mono text-lg font-bold text-[#0B2154]">
            {formatRupiah(finalUnitPrice)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            onConfirm(menu, selectedVariant, selectedAddons);
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-sm font-bold cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Pesanan</span>
        </button>
      </div>
    </motion.div>
  );
}

export function MenuVariantModal({
  menu,
  onClose,
  onConfirm,
}: MenuVariantModalProps) {
  return (
    <AnimatePresence>
      {menu && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <VariantModalBody
            key={menu.id}
            menu={menu}
            onClose={onClose}
            onConfirm={onConfirm}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
