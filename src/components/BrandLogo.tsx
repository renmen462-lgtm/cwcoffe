import React from 'react';

export function BrandLogo({
  light = true,
  compact = false,
}: {
  light?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`relative w-10 h-10 rounded-xl overflow-hidden shrink-0 shadow-sm border ${
          light ? 'border-[#D99B16]/60' : 'border-[#0B2154]/20'
        }`}
      >
        <img
          src="/images/brand/cw-logo.png"
          alt="Logo CW Coffee & Eatery"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="leading-tight">
        <span
          className={`font-display text-base sm:text-lg font-bold tracking-wide block ${
            light ? 'text-white' : 'text-[#0B2154]'
          }`}
        >
          CW COFFEE
        </span>
        {!compact && (
          <span
            className={`text-[10px] uppercase tracking-[0.18em] font-semibold block ${
              light ? 'text-[#F3C969]' : 'text-[#52627A]'
            }`}
          >
            Coffee & Eatery • 24 Hours
          </span>
        )}
      </div>
    </div>
  );
}
