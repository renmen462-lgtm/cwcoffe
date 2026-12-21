import React from 'react';

export default function KasirLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <header className="h-16 bg-[#0B2154] border-b border-[#D99B16]/30 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 animate-pulse" />
          <div className="w-32 h-4 rounded bg-white/20 animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-24 h-9 rounded-xl bg-white/10 animate-pulse" />
          <div className="w-24 h-9 rounded-xl bg-[#D99B16]/50 animate-pulse" />
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#DCE4EE] p-5 space-y-4">
          <div className="h-11 w-full rounded-xl bg-slate-100 animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 rounded-2xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#DCE4EE] p-5 space-y-4">
          <div className="h-8 w-40 rounded bg-slate-200 animate-pulse" />
          <div className="h-48 w-full rounded-2xl bg-slate-100 animate-pulse" />
          <div className="h-12 w-full rounded-xl bg-[#D99B16]/40 animate-pulse" />
        </div>
      </main>
    </div>
  );
}
