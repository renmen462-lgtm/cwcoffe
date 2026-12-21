import React from 'react';

export default function LandingLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <header className="h-16 bg-[#0B2154] border-b border-[#D99B16]/30 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 animate-pulse" />
          <div className="space-y-1.5">
            <div className="w-28 h-4 rounded bg-white/20 animate-pulse" />
            <div className="w-20 h-2.5 rounded bg-white/10 animate-pulse" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-24 h-9 rounded-full bg-white/10 animate-pulse" />
          <div className="w-24 h-9 rounded-full bg-[#D99B16]/40 animate-pulse" />
        </div>
      </header>

      <div className="bg-[#07163A] py-16 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="w-48 h-7 rounded-full bg-white/10 animate-pulse" />
            <div className="w-full max-w-lg h-12 rounded-2xl bg-white/15 animate-pulse" />
            <div className="w-3/4 h-10 rounded-2xl bg-[#D99B16]/30 animate-pulse" />
            <div className="w-full max-w-md h-16 rounded-2xl bg-white/10 animate-pulse" />
            <div className="flex gap-3 pt-2">
              <div className="w-44 h-12 rounded-full bg-[#D99B16]/50 animate-pulse" />
              <div className="w-40 h-12 rounded-full bg-white/10 animate-pulse" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-3xl bg-white/10 animate-pulse" />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-12">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#DCE4EE] bg-white overflow-hidden p-3 space-y-3"
            >
              <div className="aspect-square rounded-xl bg-slate-200 animate-pulse" />
              <div className="h-4 w-3/4 rounded bg-slate-200 animate-pulse" />
              <div className="h-3 w-full rounded bg-slate-100 animate-pulse" />
              <div className="flex justify-between items-center pt-1">
                <div className="h-4 w-20 rounded bg-slate-200 animate-pulse" />
                <div className="h-8 w-16 rounded-xl bg-slate-200 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
