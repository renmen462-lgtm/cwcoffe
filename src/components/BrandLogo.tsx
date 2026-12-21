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
        className={`relative flex items-center justify-center w-9 h-9 rounded-full border ${
          light
            ? 'bg-[#3D271C] border-[#9E6B43]/60 text-[#FBF7F2]'
            : 'bg-[#23150E] border-[#9E6B43] text-[#FBF7F2]'
        } shadow-sm`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-5 h-5"
          aria-hidden="true"
        >
          <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
          <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
          <path d="M6 2c0 1.4 1.2 1.6 1.2 3" />
          <path d="M10 2c0 1.4 1.2 1.6 1.2 3" />
          <path d="M14 2c0 1.4 1.2 1.6 1.2 3" />
        </svg>
      </div>
      <div className="leading-tight">
        <span
          className={`font-display text-base sm:text-lg font-bold tracking-wide block ${
            light ? 'text-[#FBF7F2]' : 'text-[#23150E]'
          }`}
        >
          CW COFFEE
        </span>
        {!compact && (
          <span
            className={`text-[10px] uppercase tracking-[0.18em] block ${
              light ? 'text-[#D6B99B]' : 'text-[#6E5A4F]'
            }`}
          >
            Coffee • Food • 24 Hours
          </span>
        )}
      </div>
    </div>
  );
}
