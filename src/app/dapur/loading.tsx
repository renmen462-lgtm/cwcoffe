import React from 'react';

export default function DapurLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#07163A] text-white">
      <header className="h-16 bg-[#0B2154] border-b border-[#D99B16]/30 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 animate-pulse" />
          <div className="w-40 h-4 rounded bg-white/20 animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-24 h-9 rounded-xl bg-white/10 animate-pulse" />
          <div className="w-24 h-9 rounded-xl bg-[#D99B16]/50 animate-pulse" />
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-64 rounded-3xl bg-[#0B2154] border border-white/10 animate-pulse p-5"
          />
        ))}
      </main>
    </div>
  );
}
