import React from 'react';

export default function AdminLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <header className="h-16 bg-[#0B2154] border-b border-[#D99B16]/30 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 animate-pulse" />
          <div className="w-36 h-4 rounded bg-white/20 animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-20 h-9 rounded-xl bg-white/10 animate-pulse" />
          <div className="w-28 h-9 rounded-xl bg-[#D99B16]/50 animate-pulse" />
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className={`bg-white rounded-2xl border border-[#DCE4EE] p-5 space-y-3 ${
                idx === 0 ? 'col-span-2 md:col-span-1' : ''
              }`}
            >
              <div className="h-3.5 w-28 rounded bg-slate-200 animate-pulse" />
              <div className="h-7 w-36 rounded bg-slate-200 animate-pulse" />
              <div className="h-3 w-24 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>

        <div className="h-14 rounded-2xl bg-white border border-[#DCE4EE] p-2.5 flex gap-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-full w-32 rounded-xl bg-slate-200 animate-pulse"
            />
          ))}
        </div>

        <div className="bg-white rounded-3xl border border-[#DCE4EE] p-6 space-y-4">
          <div className="flex justify-between gap-3">
            <div className="h-10 w-64 rounded-xl bg-slate-200 animate-pulse" />
            <div className="h-10 w-40 rounded-xl bg-[#D99B16]/40 animate-pulse" />
          </div>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 w-full rounded-xl bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
