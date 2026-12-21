'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { MENU_CATEGORIES, MenuCategoryFilter } from '@/types/database';
import { cwSound } from '@/lib/sound';

export interface WheelCategoryMeta {
  img: string;
  wheelImg: string;
  shortLabel: string;
  caption: string;
}

export const WHEEL_CATEGORY_ASSETS: Record<
  MenuCategoryFilter,
  WheelCategoryMeta
> = {
  All: {
    img: '/images/canva/cat-all.webp',
    wheelImg: '/images/brand/cw-drinks-lineup.jpg',
    shortLabel: 'Semua',
    caption:
      'Semua Menu Pilihan — Kopi, Non-Kopi, Minuman Dingin & Pastry 24 Jam',
  },
  Coffee: {
    img: '/images/canva/cat-coffee.webp',
    wheelImg: '/images/menu/cappuccino.webp',
    shortLabel: 'Coffee',
    caption: 'Racikan Espresso Segar — Black Creamy, Americano, Caffè Latte',
  },
  'Non-Coffee': {
    img: '/images/canva/cat-noncoffee.webp',
    wheelImg: '/images/menu/matcha-latte.webp',
    shortLabel: 'Non-Coffee',
    caption: 'Segar & Creamy — Fresh Honey Lemon, Milo Creamy, Matcha Latte',
  },
  'Cold Drinks': {
    img: '/images/canva/cat-cold.webp',
    wheelImg: '/images/menu/kopi-susu-sahabat.webp',
    shortLabel: 'Cold',
    caption:
      'Favorit Tunjangan Produktif — Kopi Susu Sahabat, Salted Caramel & Cold Brew',
  },
  'Pastry & Food': {
    img: '/images/canva/cat-pastry.webp',
    wheelImg: '/images/menu/chocolate-croissant.webp',
    shortLabel: 'Pastry',
    caption: 'Pastry Panggang Hangat — Chocolate & French Butter Croissant',
  },
  'Eatery & Food': {
    img: '/images/canva/cat-pastry.webp',
    wheelImg: '/images/menu/butter-croissant.webp',
    shortLabel: 'Eatery',
    caption: 'Eatery & Sajian Pengisi Energi 24 Jam CW Coffee',
  },
};

interface MenuWheelSwitcherProps {
  activeCategory: MenuCategoryFilter;
  totalInView: number;
  onSelectCategory: (cat: MenuCategoryFilter, direction: number) => void;
  onPrefetchCategory: (cat: MenuCategoryFilter) => void;
}

const SLICE_COUNT = MENU_CATEGORIES.length; // 6 slices -> 60deg step
const SLICE_STEP = 360 / SLICE_COUNT;
const ORBIT_RADIUS = 114;

export function MenuWheelSwitcher({
  activeCategory,
  totalInView,
  onSelectCategory,
  onPrefetchCategory,
}: MenuWheelSwitcherProps) {
  const activeIdx = Math.max(0, MENU_CATEGORIES.indexOf(activeCategory));
  const [wheelAngle, setWheelAngle] = useState<number>(-activeIdx * SLICE_STEP);

  const rotateToCategory = (
    targetCat: MenuCategoryFilter,
    forcedStepDir?: number
  ) => {
    const nextIdx = Math.max(0, MENU_CATEGORIES.indexOf(targetCat));
    const curMod = ((wheelAngle % 360) + 360) % 360;
    const targetMod = (((-nextIdx * SLICE_STEP) % 360) + 360) % 360;
    let delta = targetMod - curMod;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;

    if (forcedStepDir !== undefined && forcedStepDir !== 0) {
      if (forcedStepDir > 0 && delta > 0) delta -= 360;
      if (forcedStepDir < 0 && delta < 0) delta += 360;
    }

    const dir = delta === 0 ? 1 : delta < 0 ? 1 : -1;
    setWheelAngle((prev) => prev + delta);
    cwSound.play('click');
    onSelectCategory(targetCat, dir);
  };

  const stepCategory = (step: -1 | 1) => {
    const nextIdx = (activeIdx + step + SLICE_COUNT) % SLICE_COUNT;
    rotateToCategory(MENU_CATEGORIES[nextIdx], step);
  };

  const activeMeta =
    WHEEL_CATEGORY_ASSETS[activeCategory] ?? WHEEL_CATEGORY_ASSETS.All;

  return (
    <div className="my-6 rounded-3xl bg-gradient-to-br from-[#07163A] via-[#0B2154] to-[#0E2A68] text-white p-5 sm:p-7 border border-[#D99B16]/45 shadow-xl overflow-hidden">
      <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* LEFT: DESKTOP 360-DEGREE ROTARY COFFEE WHEEL */}
        <div className="hidden md:flex lg:col-span-5 flex-col items-center justify-center">
          <div className="relative w-[332px] h-[332px] flex items-center justify-center select-none">
            {/* Active 12-o'clock Golden Selector Pointer */}
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
              <span className="px-2.5 py-0.5 rounded-full bg-[#D99B16] text-[#07163A] text-[9px] font-extrabold uppercase tracking-widest shadow-md">
                Aktif
              </span>
              <div className="w-0 h-0 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent border-t-[#D99B16]" />
            </div>

            {/* Ornate Brass Dial Ticks & Ambient SVG Ring */}
            <svg
              viewBox="0 0 332 332"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="cwWheelGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(217,155,22,0.22)" />
                  <stop offset="65%" stopColor="rgba(11,33,84,0.12)" />
                  <stop offset="100%" stopColor="rgba(7,22,58,0)" />
                </radialGradient>
              </defs>
              <circle cx="166" cy="166" r="158" fill="url(#cwWheelGlow)" />
              <circle
                cx="166"
                cy="166"
                r="148"
                fill="none"
                stroke="rgba(217,155,22,0.28)"
                strokeWidth="1.5"
                strokeDasharray="4 6"
              />
              <circle
                cx="166"
                cy="166"
                r="114"
                fill="none"
                stroke="rgba(243,201,105,0.28)"
                strokeWidth="1.5"
              />
              <circle
                cx="166"
                cy="166"
                r="62"
                fill="none"
                stroke="rgba(217,155,22,0.45)"
                strokeWidth="1"
              />
              {Array.from({ length: 24 }).map((_, tick) => {
                const rad = (tick * 15 * Math.PI) / 180;
                const inner = tick % 4 === 0 ? 149 : 153;
                const outer = 160;
                return (
                  <line
                    key={tick}
                    x1={166 + inner * Math.cos(rad)}
                    y1={166 + inner * Math.sin(rad)}
                    x2={166 + outer * Math.cos(rad)}
                    y2={166 + outer * Math.sin(rad)}
                    stroke={
                      tick % 4 === 0
                        ? 'rgba(243,201,105,0.85)'
                        : 'rgba(255,255,255,0.22)'
                    }
                    strokeWidth={tick % 4 === 0 ? '2' : '1'}
                  />
                );
              })}
            </svg>

            {/* Fixed Highlight Spotlight Glow at 12-o'clock */}
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 w-24 h-24 rounded-full bg-[#D99B16]/30 blur-xl pointer-events-none"
              aria-hidden="true"
            />

            {/* Rotating Wheel Body */}
            <motion.div
              animate={{ rotate: wheelAngle }}
              transition={{ type: 'spring', stiffness: 155, damping: 20, mass: 0.9 }}
              className="relative w-full h-full flex items-center justify-center"
            >
              {/* Center Official CW Coffee Hub Medallion */}
              <button
                type="button"
                onClick={() => rotateToCategory('All')}
                title="Klik untuk reset ke All Menu"
                className="relative z-20 w-24 h-24 rounded-full overflow-hidden border-2 border-[#D99B16] ring-4 ring-[#07163A]/80 shadow-2xl cursor-pointer group bg-[#0B2154] focus:outline-none focus:ring-[#F3C969]"
              >
                <motion.img
                  src="/images/brand/cw-logo.png"
                  alt="CW Coffee Dial Hub"
                  decoding="async"
                  animate={{ rotate: -wheelAngle }}
                  transition={{ type: 'spring', stiffness: 155, damping: 20 }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 rounded-full ring-inset ring-2 ring-[#F3C969]/35 pointer-events-none" />
              </button>

              {/* 6 Counter-Rotating Product Medallions */}
              {MENU_CATEGORIES.map((category, idx) => {
                const isSelected = activeCategory === category;
                const thetaRad = ((idx * SLICE_STEP - 90) * Math.PI) / 180;
                const offsetX = ORBIT_RADIUS * Math.cos(thetaRad);
                const offsetY = ORBIT_RADIUS * Math.sin(thetaRad);
                const meta = WHEEL_CATEGORY_ASSETS[category];

                return (
                  <button
                    key={category}
                    type="button"
                    onMouseEnter={() => onPrefetchCategory(category)}
                    onClick={() => rotateToCategory(category)}
                    style={{
                      left: `calc(50% + ${offsetX.toFixed(1)}px)`,
                      top: `calc(50% + ${offsetY.toFixed(1)}px)`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute z-20 cursor-pointer focus:outline-none group ${
                      isSelected ? 'z-30' : ''
                    }`}
                    aria-label={`Pilih kategori ${category}`}
                    aria-pressed={isSelected}
                  >
                    <motion.div
                      animate={{
                        rotate: -wheelAngle,
                        scale: isSelected ? 1.18 : 0.92,
                      }}
                      whileHover={{ scale: isSelected ? 1.2 : 1.06 }}
                      transition={{ type: 'spring', stiffness: 200, damping: 22 }}
                      className="flex flex-col items-center"
                    >
                      <div
                        className={`relative w-16 h-16 rounded-full overflow-hidden border-2 transition-all shadow-lg bg-[#07163A] ${
                          isSelected
                            ? 'border-[#F3C969] ring-4 ring-[#D99B16]/45 shadow-[#D99B16]/40'
                            : 'border-[#D99B16]/40 group-hover:border-[#F3C969] opacity-85 group-hover:opacity-100'
                        }`}
                      >
                        <img
                          src={meta.wheelImg}
                          alt={category}
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 rounded-full bg-gradient-to-t from-[#07163A]/40 via-transparent to-transparent pointer-events-none" />
                      </div>
                      <span
                        className={`mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide whitespace-nowrap transition-all shadow-sm ${
                          isSelected
                            ? 'bg-[#D99B16] text-[#07163A]'
                            : 'bg-[#07163A]/95 text-slate-200 border border-[#D99B16]/35'
                        }`}
                      >
                        {meta.shortLabel}
                      </span>
                    </motion.div>
                  </button>
                );
              })}
            </motion.div>
          </div>
        </div>

        {/* MOBILE CURVED ARC ROTARY DOCK (< md) */}
        <div className="md:hidden space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#F3C969] font-bold">
              <Compass className="w-3.5 h-3.5" /> CW Menu Wheel
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepCategory(-1)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="Putar kategori sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepCategory(1)}
                className="p-2 rounded-full bg-[#D99B16] text-[#07163A] cursor-pointer"
                aria-label="Putar kategori berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
            {MENU_CATEGORIES.map((category, idx) => {
              const isSelected = activeCategory === category;
              const meta = WHEEL_CATEGORY_ASSETS[category];
              const arcLift =
                idx === 1 || idx === 4 ? -4 : idx === 2 || idx === 3 ? -8 : 0;
              return (
                <motion.button
                  key={category}
                  type="button"
                  onClick={() => rotateToCategory(category)}
                  whileTap={{ scale: 0.92 }}
                  animate={{
                    y: isSelected ? -6 : arcLift,
                    scale: isSelected ? 1.06 : 0.95,
                  }}
                  transition={{ type: 'spring', stiffness: 300, damping: 22 }}
                  className={`flex flex-col items-center p-2 rounded-2xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#D99B16]/20 border-[#F3C969] shadow-lg'
                      : 'bg-[#07163A]/70 border-white/10 opacity-80'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-full overflow-hidden border-2 ${
                      isSelected ? 'border-[#F3C969]' : 'border-[#D99B16]/45'
                    }`}
                  >
                    <img
                      src={meta.wheelImg}
                      alt={category}
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span
                    className={`mt-1.5 text-[10px] font-bold truncate max-w-full ${
                      isSelected ? 'text-[#F3C969]' : 'text-slate-200'
                    }`}
                  >
                    {meta.shortLabel}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: ACTIVE CATEGORY SPOTLIGHT + CANVA BANNER + DIAL CONTROLS */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D99B16]/20 border border-[#D99B16]/45 text-[#F3C969] text-[10px] font-bold uppercase tracking-widest">
                <RotateCw className="w-3 h-3" />
                CW Rotary Wheel • {activeIdx + 1}/{SLICE_COUNT}
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {activeCategory === 'All' ? 'Semua Kategori Menu' : activeCategory}
              </h3>
            </div>

            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onMouseEnter={() => {
                  const prevCat =
                    MENU_CATEGORIES[(activeIdx - 1 + SLICE_COUNT) % SLICE_COUNT];
                  onPrefetchCategory(prevCat);
                }}
                onClick={() => stepCategory(-1)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold cursor-pointer transition-colors"
                aria-label="Putar Roda ke Kiri"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Putar</span>
              </button>
              <button
                type="button"
                onMouseEnter={() => {
                  const nextCat = MENU_CATEGORIES[(activeIdx + 1) % SLICE_COUNT];
                  onPrefetchCategory(nextCat);
                }}
                onClick={() => stepCategory(1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold cursor-pointer transition-colors shadow-sm"
                aria-label="Putar Roda ke Kanan"
              >
                <span>Putar</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Animated Canva Spotlight Banner inside Wheel Companion Panel */}
          <div className="overflow-hidden rounded-2xl border border-[#D99B16]/35 bg-[#07163A]">
            <AnimatePresence mode="wait">
              <motion.div
                key={`wheel-banner-${activeCategory}`}
                initial={{ opacity: 0, x: 24, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -24, scale: 0.98 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="relative h-36 sm:h-44 lg:h-48 overflow-hidden flex items-end"
              >
                <img
                  src={activeMeta.img}
                  alt={`Banner ${activeCategory}`}
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07163A]/95 via-[#07163A]/35 to-transparent" />
                <div className="relative z-10 w-full p-4 sm:p-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
                      {activeMeta.caption}
                    </p>
                    <p className="text-[11px] font-mono text-[#F3C969] mt-1">
                      Menampilkan {totalInView} menu pilihan
                    </p>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D99B16] text-[#07163A] text-[10px] font-bold uppercase tracking-wider shrink-0">
                    <Sparkles className="w-3 h-3" />
                    CW Design
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <p className="text-[11px] text-slate-300">
            Klik langsung kategori pada roda sebelah kiri atau tekan tombol{' '}
            <strong className="text-[#F3C969]">Putar</strong> untuk memutar roda kategori 360°.
          </p>
        </div>
      </div>
    </div>
  );
}
