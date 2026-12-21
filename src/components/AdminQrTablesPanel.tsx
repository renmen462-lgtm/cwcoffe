'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Plus, Printer, QrCode } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { cwSound } from '@/lib/sound';

interface QrTableCard {
  label: string;
  url: string;
  svg: string;
}

export function AdminQrTablesPanel() {
  const { showToast } = useToast();
  const [prefix, setPrefix] = useState('Meja');
  const [startNum, setStartNum] = useState('1');
  const [endNum, setEndNum] = useState('8');
  const [customTable, setCustomTable] = useState('');
  const [baseOrigin, setBaseOrigin] = useState('https://cwcoffe.vercel.app');
  const [cards, setCards] = useState<QrTableCard[]>([]);
  const [generating, setGenerating] = useState(false);

  const buildCards = async (labels: string[], origin: string) => {
    const cleanOrigin = origin.replace(/\/+$/, '');
    const results = await Promise.all(
      labels.map(async (label) => {
        const url = `${cleanOrigin}/?table=${encodeURIComponent(label)}`;
        const svg = await QRCode.toString(url, {
          type: 'svg',
          margin: 1,
          width: 200,
          color: { dark: '#0B2154', light: '#FFFFFF' },
        });
        return { label, url, svg };
      })
    );
    return results;
  };

  useEffect(() => {
    let active = true;
    const initialLabels = Array.from(
      { length: 6 },
      (_, idx) => `Meja ${String(idx + 1).padStart(2, '0')}`
    );
    void buildCards(initialLabels, 'https://cwcoffe.vercel.app').then((res) => {
      if (active) setCards(res);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = Math.max(1, Math.min(99, Number.parseInt(startNum, 10) || 1));
    const end = Math.max(s, Math.min(s + 24, Number.parseInt(endNum, 10) || s));
    const cleanPrefix = prefix.trim() || 'Meja';
    const labels = Array.from(
      { length: end - s + 1 },
      (_, idx) => `${cleanPrefix} ${String(s + idx).padStart(2, '0')}`
    );
    setGenerating(true);
    try {
      const res = await buildCards(labels, baseOrigin);
      setCards(res);
      cwSound.play('success');
      showToast(`${res.length} kartu QR meja berhasil dibuat!`, 'success');
    } finally {
      setGenerating(false);
    }
  };

  const handleAddCustom = async () => {
    const clean = customTable.trim();
    if (!clean) return;
    if (cards.some((c) => c.label.toLowerCase() === clean.toLowerCase())) {
      showToast(`Kartu QR "${clean}" sudah ada di daftar.`, 'info');
      return;
    }
    const [added] = await buildCards([clean], baseOrigin);
    if (added) {
      setCards((prev) => [added, ...prev]);
      setCustomTable('');
      cwSound.play('cart');
      showToast(`Kartu QR "${clean}" ditambahkan.`, 'success');
    }
  };

  const handleDownloadSvg = (card: QrTableCard) => {
    const blob = new Blob([card.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-${card.label.toLowerCase().replace(/\s+/g, '-')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="no-print bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4EE] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#D99B16]" />
              Generator QR Code Meja Otomatis
            </h2>
            <p className="text-xs text-[#52627A] mt-0.5">
              Pelanggan cukup scan QR di meja untuk langsung membuka menu dengan nomor meja otomatis terisi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs sm:text-sm font-bold cursor-pointer shadow-xs"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Semua Kartu QR</span>
          </button>
        </div>

        <form
          onSubmit={handleGenerateBatch}
          className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-[#52627A] mb-1">
              Label Awalan
            </label>
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="Meja / VIP / Outdoor"
              className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#52627A] mb-1">
              Dari Nomor
            </label>
            <input
              type="number"
              min={1}
              max={99}
              value={startNum}
              onChange={(e) => setStartNum(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#52627A] mb-1">
              Sampai Nomor
            </label>
            <input
              type="number"
              min={1}
              max={99}
              value={endNum}
              onChange={(e) => setEndNum(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#52627A] mb-1">
              Domain Aplikasi
            </label>
            <input
              type="url"
              value={baseOrigin}
              onChange={(e) => setBaseOrigin(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={generating}
            className="py-2.5 px-4 rounded-xl bg-[#0B2154] hover:bg-[#133275] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {generating ? 'Membuat...' : 'Buat Rentang QR'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F4F7FA]">
          <input
            type="text"
            value={customTable}
            onChange={(e) => setCustomTable(e.target.value)}
            placeholder="Tambah meja khusus (misal: VIP 1, Teras Bar, Lantai 2)"
            className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-xs sm:text-sm"
          />
          <button
            type="button"
            onClick={() => void handleAddCustom()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCE4EE] bg-[#F4F7FA] hover:bg-slate-200 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Satu Meja</span>
          </button>
        </div>
      </div>

      <div
        id="cw-printable-qr-grid"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 print:grid-cols-3"
      >
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-[#DCE4EE] p-4 flex flex-col items-center text-center shadow-xs break-inside-avoid hover:border-[#D99B16]/50 transition-colors"
          >
            <span className="px-3 py-1 rounded-full bg-[#0B2154] text-[#F3C969] text-[10px] font-bold uppercase tracking-widest">
              CW Coffee • Scan & Order
            </span>
            <h3 className="font-display text-lg font-bold text-[#0B2154] mt-2">
              {card.label}
            </h3>
            <div
              className="my-3 p-2.5 rounded-2xl bg-white border border-[#DCE4EE] [&>svg]:w-36 [&>svg]:h-36"
              dangerouslySetInnerHTML={{ __html: card.svg }}
            />
            <p className="text-[10px] font-mono text-[#52627A] break-all line-clamp-2">
              {card.url}
            </p>
            <button
              type="button"
              onClick={() => handleDownloadSvg(card)}
              className="no-print mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F4F7FA] hover:bg-slate-200 text-xs font-semibold text-[#0B2154] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh SVG</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
