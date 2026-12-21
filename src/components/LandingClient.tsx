'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ShoppingCart,
  Search,
  Clock,
  Coffee,
  Leaf,
  Users,
  CreditCard,
  ArrowRight,
  MapPin,
  Phone,
  Mail,
  Menu as MenuIcon,
  X,
  RefreshCw,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Store,
  Send,
} from 'lucide-react';
import {
  MENU_CATEGORIES,
  MenuCategoryFilter,
  MenuItem,
  OrderRecord,
  StoreSettings,
} from '@/types/database';
import { formatRupiah } from '@/lib/format';
import { BrandLogo } from '@/components/BrandLogo';
import { CartDrawer, CartEntry } from '@/components/CartDrawer';
import { ReceiptModal } from '@/components/ReceiptModal';
import { useToast } from '@/components/ToastProvider';

interface CachedMenuPage {
  items: MenuItem[];
  total: number;
  totalPages: number;
}

interface LandingClientProps {
  initialMenus: MenuItem[];
  initialTotal: number;
  initialPopular: MenuItem[];
  settings: StoreSettings;
  isAdmin: boolean;
}

const CANVA_SHOWCASE = [
  {
    src: '/images/canva/promo-1.png',
    title: 'Artisan Caffè Latte & Espresso',
    subtitle: 'Craftsmanship in every pour — seduh segar 24 jam',
  },
  {
    src: '/images/canva/promo-2.png',
    title: 'Bold Americano & Cold Brew',
    subtitle: 'Teman produktif begadang dan shift malam',
  },
  {
    src: '/images/canva/promo-3.png',
    title: 'Signature Caramel Macchiato',
    subtitle: 'Lapisan espresso, susu lembut & karamel keemasan',
  },
  {
    src: '/images/canva/promo-4.png',
    title: 'Chocolate Croissant & Café Story',
    subtitle: 'Dipanggang hangat menemani setiap obrolan',
  },
];

export function LandingClient({
  initialMenus,
  initialTotal,
  initialPopular,
  settings,
  isAdmin,
}: LandingClientProps) {
  const { showToast } = useToast();

  // Live 24h Jakarta clock
  const [jakartaClock, setJakartaClock] = useState<string>('--:--:--');
  useEffect(() => {
    const updateClock = () => {
      setJakartaClock(
        new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date())
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // Navigation & mobile drawer state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);

  // Menu category + search + pagination + client-side in-memory cache
  const [activeCategory, setActiveCategory] = useState<MenuCategoryFilter>('All');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [menus, setMenus] = useState<MenuItem[]>(initialMenus);
  const [totalMenus, setTotalMenus] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(Math.max(1, Math.ceil(initialTotal / 8)));
  const [loadingMenu, setLoadingMenu] = useState(false);

  // Canva showcase carousel active card
  const [canvaIdx, setCanvaIdx] = useState(0);

  // Contact & Coffee Club form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingContact, setSendingContact] = useState(false);
  const [clubEmail, setClubEmail] = useState('');
  const [sendingClub, setSendingClub] = useState(false);

  const menuCacheRef = useRef<Map<string, CachedMenuPage>>(
    new Map([
      [
        'All||1',
        {
          items: initialMenus,
          total: initialTotal,
          totalPages: Math.max(1, Math.ceil(initialTotal / 8)),
        },
      ],
    ])
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchMenus = useCallback(
    async (
      targetCategory: MenuCategoryFilter,
      targetSearch: string,
      targetPage: number,
      forceRefresh = false
    ) => {
      const cacheKey = `${targetCategory}|${targetSearch}|${targetPage}`;
      if (!forceRefresh) {
        const cached = menuCacheRef.current.get(cacheKey);
        if (cached) {
          setMenus(cached.items);
          setTotalMenus(cached.total);
          setTotalPages(cached.totalPages);
          return;
        }
      }

      setLoadingMenu(true);
      try {
        const params = new URLSearchParams({
          category: targetCategory,
          search: targetSearch,
          page: String(targetPage),
          limit: '8',
        });
        const res = await fetch(`/api/menus?${params.toString()}`);
        const data = (await res.json()) as {
          items?: MenuItem[];
          total?: number;
          totalPages?: number;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error ?? 'Gagal memuat daftar menu.');
        }

        const result: CachedMenuPage = {
          items: data.items ?? [],
          total: data.total ?? 0,
          totalPages: data.totalPages ?? 1,
        };
        menuCacheRef.current.set(cacheKey, result);
        setMenus(result.items);
        setTotalMenus(result.total);
        setTotalPages(result.totalPages);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal memuat menu.';
        showToast(msg, 'error');
      } finally {
        setLoadingMenu(false);
      }
    },
    [showToast]
  );

  const firstMountRef = useRef(true);
  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    void fetchMenus(activeCategory, debouncedSearch, page);
  }, [activeCategory, debouncedSearch, page, fetchMenus]);

  const handleCategoryChange = (cat: MenuCategoryFilter) => {
    setActiveCategory(cat);
    setPage(1);
  };

  const handleRefreshMenus = () => {
    menuCacheRef.current.clear();
    void fetchMenus(activeCategory, debouncedSearch, page, true);
    showToast('Daftar menu diperbarui dari database.', 'info');
  };

  const addToCart = (menu: MenuItem) => {
    if (!menu.is_available) {
      showToast(`${menu.name} sedang habis.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((e) => e.menu.id === menu.id);
      if (existing) {
        return prev.map((e) =>
          e.menu.id === menu.id ? { ...e, quantity: e.quantity + 1 } : e
        );
      }
      return [...prev, { menu, quantity: 1 }];
    });
    showToast(`${menu.name} ditambahkan ke keranjang.`, 'success');
  };

  const updateCartQty = (menuId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) =>
          e.menu.id === menuId ? { ...e, quantity: e.quantity + delta } : e
        )
        .filter((e) => e.quantity > 0)
    );
  };

  const removeCartItem = (menuId: number) => {
    setCart((prev) => prev.filter((e) => e.menu.id !== menuId));
  };

  const totalCartItems = cart.reduce((sum, e) => sum + e.quantity, 0);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingContact(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          message: contactMessage,
          kind: 'contact',
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal mengirim pesan.');
      showToast('Pesan & reservasi Anda sudah terkirim ke tim CW Coffee!', 'success');
      setContactName('');
      setContactEmail('');
      setContactMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim pesan.', 'error');
    } finally {
      setSendingContact(false);
    }
  };

  const handleClubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingClub(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Coffee Club Subscriber',
          email: clubEmail,
          message: 'Bergabung ke CW Coffee Club untuk promo 24 jam.',
          kind: 'club',
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal mendaftar Coffee Club.');
      showToast('Selamat! Anda resmi bergabung di CW Coffee Club.', 'success');
      setClubEmail('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mendaftar.', 'error');
    } finally {
      setSendingClub(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF7F2] text-[#23150E]">
      {/* Sticky Top Navbar — Espresso Dark */}
      <header className="sticky top-0 z-40 bg-[#23150E]/95 backdrop-blur-md border-b border-[#9E6B43]/25 text-[#FBF7F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <BrandLogo light />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#EFE6DB]">
            <a href="#home" className="hover:text-[#D9A273] transition-colors">
              Home
            </a>
            <a href="#menu" className="hover:text-[#D9A273] transition-colors">
              Menu
            </a>
            <a href="#story" className="hover:text-[#D9A273] transition-colors">
              Our Story
            </a>
            <a href="#galeri" className="hover:text-[#D9A273] transition-colors">
              Canva Gallery
            </a>
            <a href="#contact" className="hover:text-[#D9A273] transition-colors">
              Contact
            </a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Open 24h Badge */}
            <div className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#3D271C] border border-[#9E6B43]/40 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-semibold text-[#FBF7F2]">OPEN 24H</span>
              <span className="font-mono text-[#D6B99B]">{jakartaClock} WIB</span>
            </div>

            <a
              href="#menu"
              className="hidden sm:inline-flex p-2 rounded-full hover:bg-white/10 transition-colors"
              aria-label="Cari Menu"
            >
              <Search className="w-4 h-4 text-[#EFE6DB]" />
            </a>

            {/* Cart Button */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center justify-center p-2.5 rounded-full bg-[#3D271C] hover:bg-[#4F3325] border border-[#9E6B43]/40 transition-colors cursor-pointer"
              aria-label="Buka Keranjang Pesanan"
            >
              <ShoppingCart className="w-4 h-4 text-[#FBF7F2]" />
              {totalCartItems > 0 && (
                <motion.span
                  key={totalCartItems}
                  initial={{ scale: 0.6 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#9E6B43] text-white text-[11px] font-bold flex items-center justify-center shadow-sm"
                >
                  {totalCartItems}
                </motion.span>
              )}
            </button>

            {/* Cashier / Admin Route */}
            <Link
              href={isAdmin ? '/kasir' : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#9E6B43]/50 text-xs font-semibold text-[#FBF7F2] hover:bg-white/10 transition-colors"
            >
              {isAdmin ? (
                <>
                  <Store className="w-3.5 h-3.5 text-[#D9A273]" />
                  <span>Kasir POS</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D9A273]" />
                  <span>Login Admin</span>
                </>
              )}
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#9E6B43] hover:bg-[#835533] text-white text-xs font-semibold transition-colors shadow-sm"
              >
                Admin
              </Link>
            )}

            {!isAdmin && (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#9E6B43] hover:bg-[#835533] text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Order Now
              </button>
            )}

            {/* Mobile Overflow Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Menu Navigasi"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <MenuIcon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden bg-[#2B1B12] border-t border-[#9E6B43]/25"
            >
              <div className="px-4 py-4 space-y-2 text-sm">
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#3D271C] text-xs mb-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Buka 24 Jam Penuh
                  </span>
                  <span className="font-mono text-[#D6B99B]">{jakartaClock} WIB</span>
                </div>
                <a
                  href="#home"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg hover:bg-white/10"
                >
                  Home
                </a>
                <a
                  href="#menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg hover:bg-white/10"
                >
                  Menu & Pemesanan
                </a>
                <a
                  href="#story"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg hover:bg-white/10"
                >
                  Our Story
                </a>
                <a
                  href="#galeri"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg hover:bg-white/10"
                >
                  Canva Gallery
                </a>
                <a
                  href="#contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg hover:bg-white/10"
                >
                  Contact & Lokasi
                </a>
                <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                  <Link
                    href={isAdmin ? '/kasir' : '/login'}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#9E6B43] text-white font-semibold text-center"
                  >
                    {isAdmin ? 'Buka Kasir POS' : 'Login Admin / Kasir'}
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      className="w-full py-2.5 px-4 rounded-xl border border-[#9E6B43]/50 text-[#FBF7F2] font-semibold text-center"
                    >
                      Dashboard Admin
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* HERO BANNER — Inspired directly by uploaded mockup + Canva Hero Artwork */}
      <section
        id="home"
        className="relative overflow-hidden bg-[#1D110B] text-[#FBF7F2]"
      >
        <div className="absolute inset-0">
          <img
            src="/images/canva/hero-banner.png"
            alt="CW Coffee Hero Banner — Canva Design"
            className="w-full h-full object-cover object-center opacity-55 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1D110B] via-[#1D110B]/85 to-[#1D110B]/40" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1D110B] via-transparent to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/75 border border-emerald-400/40 text-emerald-200 text-xs font-semibold tracking-wide">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {settings.operating_hours_label}
                </span>
                <span className="text-xs uppercase tracking-[0.22em] text-[#D9A273] font-semibold">
                  CW COFFEE • PREMIUM COFFEE & FRESH PASTRY
                </span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-white">
                Good Coffee
                <br />
                Better Days
              </h1>

              <p className="text-sm sm:text-base text-[#E5D7C8] max-w-xl leading-relaxed">
                Di <strong className="text-white">{settings.store_name}</strong>, kami
                menghadirkan seduhan espresso artisan, pastry panggang hangat, dan
                ruang nyaman yang siap melayani Anda <strong>24 jam non-stop</strong>{' '}
                — dari kopi pagi hingga begadang malam.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#menu"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#9E6B43] hover:bg-[#835533] text-white text-sm font-semibold shadow-lg transition-all hover:-translate-y-0.5"
                >
                  <span>Explore Our Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#D6B99B]/50 bg-[#23150E]/60 hover:bg-[#3D271C] text-[#FBF7F2] text-sm font-semibold transition-all cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4 text-[#D9A273]" />
                  <span>Pesan Sekarang ({totalCartItems})</span>
                </button>
              </div>
            </motion.div>

            {/* Right Visual Showcase Card (Canva Design Spotlight) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="lg:col-span-5 hidden sm:block"
            >
              <div className="relative rounded-2xl overflow-hidden border border-[#9E6B43]/40 shadow-2xl bg-[#23150E]">
                <img
                  src="/images/canva/hero-banner.png"
                  alt="Desain Visual Canva CW Coffee"
                  className="w-full aspect-video object-cover"
                />
                <div className="p-4 flex items-center justify-between bg-[#23150E]/95 border-t border-[#9E6B43]/30">
                  <div>
                    <p className="text-xs font-semibold text-[#D9A273] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Canva Brand Visual
                    </p>
                    <p className="text-sm font-medium text-[#FBF7F2] mt-0.5">
                      CW Coffee • Open 24 Hours
                    </p>
                  </div>
                  <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-[#3D271C] text-[#D6B99B]">
                    {jakartaClock} WIB
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 4 PILLARS STRIP */}
      <section className="bg-white border-b border-[#E6D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[
              {
                icon: Clock,
                title: 'Open 24 Hours',
                desc: 'Melayani tanpa henti Senin sampai Minggu, pagi hingga dini hari.',
              },
              {
                icon: Coffee,
                title: 'Premium Quality',
                desc: 'Biji kopi pilihan diseduh fresh sesuai pesanan setiap waktu.',
              },
              {
                icon: Users,
                title: 'Cozy Atmosphere',
                desc: 'Wi-Fi kencang, colokan di tiap meja, nyaman untuk kerja & santai.',
              },
              {
                icon: CreditCard,
                title: 'Fast POS Payment',
                desc: 'Terima pembayaran Tunai, QRIS, maupun Transfer instan di kasir.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex flex-col items-center text-center p-4 rounded-2xl hover:bg-[#FBF7F2] transition-colors"
              >
                <div className="w-11 h-11 rounded-full bg-[#F4ECE2] text-[#9E6B43] flex items-center justify-center mb-3">
                  <item.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-sm sm:text-base text-[#23150E]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#6E5A4F] mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* POPULAR PICKS SECTION */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-14 pb-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#9E6B43] font-semibold">
              Our Featured Menu
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#23150E] mt-1">
              Popular Picks
            </h2>
          </div>
          <a
            href="#menu"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9E6B43] hover:text-[#835533] transition-colors"
          >
            <span>Lihat Semua Menu</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {initialPopular.slice(0, 4).map((item, idx) => (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              whileHover={{ y: -4 }}
              className="group bg-white rounded-2xl border border-[#E6D9CB] overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col"
            >
              <div className="relative aspect-square overflow-hidden bg-[#F4ECE2]">
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#23150E]/85 text-[#FBF7F2] text-[10px] font-semibold tracking-wide">
                  {item.category}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#23150E]">
                    {item.name}
                  </h3>
                  <p className="text-xs text-[#6E5A4F] mt-1 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#F4ECE2]">
                  <span className="font-mono font-bold text-sm sm:text-base text-[#23150E]">
                    {formatRupiah(item.price)}
                  </span>
                  <button
                    type="button"
                    disabled={!item.is_available}
                    onClick={() => addToCart(item)}
                    className="w-9 h-9 rounded-xl bg-[#9E6B43] hover:bg-[#835533] disabled:bg-stone-300 text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow-xs"
                    aria-label={`Tambah ${item.name} ke keranjang`}
                  >
                    <ShoppingCart className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* FULL MENU SECTION WITH ANIMATED TRANSITIONS */}
      <section
        id="menu"
        className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12"
      >
        <div className="bg-white rounded-3xl border border-[#E6D9CB] p-5 sm:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-[#E6D9CB]">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#9E6B43] font-semibold">
                CW Coffee Full Menu
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#23150E] mt-1">
                Pilih Menu Favorit Anda
              </h2>
            </div>

            {/* Search & Refresh */}
            <div className="flex items-center gap-2 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-72">
                <Search className="w-4 h-4 text-[#6E5A4F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari kopi, matcha, croissant..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                />
              </div>
              <button
                type="button"
                onClick={handleRefreshMenus}
                className="p-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] hover:bg-[#F4ECE2] text-[#23150E] transition-colors cursor-pointer"
                title="Sinkronkan menu terbaru"
                aria-label="Refresh daftar menu"
              >
                <RefreshCw className={`w-4 h-4 ${loadingMenu ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Animated Category Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto py-5 no-scrollbar">
            {MENU_CATEGORIES.map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleCategoryChange(category)}
                  className={`relative px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'text-[#6E5A4F] hover:text-[#23150E] bg-[#FBF7F2]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="cwMenuCategoryPill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#23150E]"
                    />
                  )}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}
          </div>

          {/* Menu Grid with Smooth Category & Page Transitions */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeCategory}-${debouncedSearch}-${page}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            >
              {menus.length === 0 ? (
                <div className="text-center py-14">
                  <Leaf className="w-10 h-10 mx-auto text-[#9E6B43] mb-3 opacity-80" />
                  <p className="font-semibold text-[#23150E]">
                    Menu tidak ditemukan
                  </p>
                  <p className="text-sm text-[#6E5A4F] mt-1">
                    Coba kata kunci lain atau pilih kategori &ldquo;All&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                  {menus.map((item, idx) => (
                    <motion.article
                      key={item.id}
                      initial={{ opacity: 0, scale: 0.96, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: idx * 0.03 }}
                      whileHover={{ y: -3 }}
                      className={`group rounded-2xl border border-[#E6D9CB] bg-[#FBF7F2] overflow-hidden flex flex-col transition-shadow hover:shadow-md ${
                        !item.is_available ? 'opacity-70' : ''
                      }`}
                    >
                      <div className="relative aspect-square overflow-hidden bg-[#F4ECE2]">
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {!item.is_available && (
                          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                            <span className="px-3 py-1 rounded-full bg-red-700 text-white text-xs font-bold uppercase tracking-wider">
                              Habis
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#9E6B43]">
                            {item.category}
                          </span>
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#23150E] mt-0.5">
                            {item.name}
                          </h3>
                          <p className="text-xs text-[#6E5A4F] mt-1 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#E6D9CB]">
                          <span className="font-mono font-bold text-sm text-[#23150E]">
                            {formatRupiah(item.price)}
                          </span>
                          <button
                            type="button"
                            disabled={!item.is_available}
                            onClick={() => addToCart(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#9E6B43] hover:bg-[#835533] disabled:bg-stone-300 text-white text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>Pesan</span>
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Backend Pagination Bar */}
          {totalPages > 1 && (
            <div className="mt-8 pt-5 border-t border-[#E6D9CB] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <span className="text-[#6E5A4F]">
                Menampilkan halaman <strong>{page}</strong> dari{' '}
                <strong>{totalPages}</strong> ({totalMenus} menu)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-[#E6D9CB] bg-[#FBF7F2] hover:bg-[#F4ECE2] disabled:opacity-40 font-semibold cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-[#E6D9CB] bg-[#FBF7F2] hover:bg-[#F4ECE2] disabled:opacity-40 font-semibold cursor-pointer"
                >
                  Berikutnya
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* OUR STORY + CANVA GRAPHICS GALLERY */}
      <section id="story" className="bg-[#F4ECE2]/70 border-y border-[#E6D9CB] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          {/* Split Story Block matching mockup */}
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-5"
            >
              <div className="relative rounded-3xl overflow-hidden shadow-xl border border-[#E6D9CB]">
                <img
                  src="/images/canva/open-all-night.png"
                  alt="CW Coffee Open 24 Hours Story"
                  className="w-full aspect-square object-cover"
                />
              </div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 16 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-4"
            >
              <p className="text-xs uppercase tracking-[0.22em] text-[#9E6B43] font-semibold">
                About CW Coffee
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#23150E]">
                A Space for Good Moments — 24 Hours a Day
              </h2>
              <p className="text-sm sm:text-base text-[#6E5A4F] leading-relaxed">
                CW Coffee lahir dari gagasan sederhana: secangkir kopi berkualitas
                tidak seharusnya terbatas oleh jam tutup. Baik Anda datang pukul 6
                pagi sebelum rapat, atau pukul 2 dini hari menuntaskan ide, barista
                kami selalu siap menyeduh dengan standar rasa yang konsisten.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3.5 rounded-2xl bg-white border border-[#E6D9CB]">
                  <p className="font-mono text-lg sm:text-xl font-bold text-[#9E6B43]">
                    24/7
                  </p>
                  <p className="text-xs text-[#6E5A4F] mt-0.5">Non-Stop Open</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-[#E6D9CB]">
                  <p className="font-mono text-lg sm:text-xl font-bold text-[#9E6B43]">
                    100%
                  </p>
                  <p className="text-xs text-[#6E5A4F] mt-0.5">Freshly Ground</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-[#E6D9CB]">
                  <p className="font-mono text-lg sm:text-xl font-bold text-[#9E6B43]">
                    &lt; 2m
                  </p>
                  <p className="text-xs text-[#6E5A4F] mt-0.5">Fast POS Order</p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Canva Graphics Showcase */}
          <div id="galeri" className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#9E6B43] font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Designed with Canva
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#23150E] mt-1">
                  Galeri Visual CW Coffee
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCanvaIdx((i) => (i - 1 + CANVA_SHOWCASE.length) % CANVA_SHOWCASE.length)
                  }
                  className="p-2 rounded-full bg-white border border-[#E6D9CB] hover:bg-[#23150E] hover:text-white transition-colors cursor-pointer"
                  aria-label="Slide sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCanvaIdx((i) => (i + 1) % CANVA_SHOWCASE.length)
                  }
                  className="p-2 rounded-full bg-white border border-[#E6D9CB] hover:bg-[#23150E] hover:text-white transition-colors cursor-pointer"
                  aria-label="Slide berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {CANVA_SHOWCASE.map((card, idx) => (
                <motion.div
                  key={card.src}
                  whileHover={{ y: -4 }}
                  onClick={() => setCanvaIdx(idx)}
                  className={`rounded-2xl overflow-hidden bg-white border transition-all cursor-pointer ${
                    canvaIdx === idx
                      ? 'border-[#9E6B43] ring-2 ring-[#9E6B43]/30 shadow-lg'
                      : 'border-[#E6D9CB] shadow-xs'
                  }`}
                >
                  <img
                    src={card.src}
                    alt={card.title}
                    className="w-full aspect-square object-cover"
                  />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT & BOOK A TABLE SECTION */}
      <section
        id="contact"
        className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#9E6B43] font-semibold">
                Contact & Reservasi Meja
              </p>
              <h2 className="font-display text-3xl font-bold text-[#23150E] mt-1">
                Kunjungi CW Coffee Kapan Saja
              </h2>
            </div>

            <div className="space-y-3">
              {[
                { icon: MapPin, label: 'Alamat Outlet', value: settings.address },
                { icon: Phone, label: 'Telepon / WhatsApp', value: settings.phone },
                { icon: Mail, label: 'Email Resmi', value: settings.email },
                {
                  icon: Clock,
                  label: 'Jam Operasional',
                  value: settings.operating_hours_label,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-start gap-3.5 p-4 rounded-2xl bg-white border border-[#E6D9CB]"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#F4ECE2] text-[#9E6B43] flex items-center justify-center shrink-0">
                    <row.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#6E5A4F]">
                      {row.label}
                    </p>
                    <p className="text-sm font-semibold text-[#23150E] mt-0.5">
                      {row.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E6D9CB] p-6 sm:p-8 shadow-sm">
            <h3 className="font-display text-xl font-bold text-[#23150E]">
              Kirim Pesan atau Reservasi Meja
            </h3>
            <p className="text-xs sm:text-sm text-[#6E5A4F] mt-1">
              Ingin booking meja meeting malam atau kirim pertanyaan? Isi formulir di bawah ini.
            </p>
            <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-semibold text-[#6E5A4F] mb-1"
                  >
                    Nama Anda
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Nama lengkap"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold text-[#6E5A4F] mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="email@anda.com"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-xs font-semibold text-[#6E5A4F] mb-1"
                >
                  Pesan / Detail Reservasi
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Contoh: Reservasi 4 orang pukul 22.00 WIB..."
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FBF7F2] border border-[#E6D9CB] text-sm focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
                />
              </div>
              <button
                type="submit"
                disabled={sendingContact}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#23150E] hover:bg-[#3D271C] disabled:opacity-60 text-white text-sm font-semibold transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{sendingContact ? 'Mengirim...' : 'Kirim Pesan'}</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* COFFEE CLUB FOOTER */}
      <footer className="mt-auto bg-[#23150E] text-[#FBF7F2] border-t border-[#9E6B43]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandLogo light />
            <p className="text-xs text-[#D6B99B] max-w-md">
              Join Our Coffee Club untuk info menu musiman dan promo spesial 24 jam CW Coffee.
            </p>
          </div>

          <form
            onSubmit={handleClubSubmit}
            className="flex items-center gap-2 w-full md:w-auto"
          >
            <input
              type="email"
              required
              value={clubEmail}
              onChange={(e) => setClubEmail(e.target.value)}
              placeholder="Masukkan email Anda..."
              className="flex-1 md:w-64 px-4 py-2.5 rounded-full bg-[#3D271C] border border-[#9E6B43]/40 text-sm text-white placeholder-[#D6B99B]/70 focus:outline-none focus:ring-2 focus:ring-[#9E6B43]"
            />
            <button
              type="submit"
              disabled={sendingClub}
              className="px-5 py-2.5 rounded-full bg-[#9E6B43] hover:bg-[#835533] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {sendingClub ? 'Menyimpan...' : 'Subscribe'}
            </button>
          </form>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-[#D6B99B]">
          © {new Date().getFullYear()} {settings.store_name} • Open 24 Hours • Powered by Supabase Singapore & Canva Visuals
        </div>
      </footer>

      {/* Cart Slide-Over & Receipt Confirmation */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart([])}
        onOrderCreated={(order) => setReceiptOrder(order)}
      />

      <ReceiptModal
        order={receiptOrder}
        storeName={settings.store_name}
        storeAddress={settings.address}
        storePhone={settings.phone}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
