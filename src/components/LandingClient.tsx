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
  Building2,
  Volume2,
  VolumeX,
  CheckCircle2,
  Timer,
  QrCode,
} from 'lucide-react';
import {
  DEFAULT_LANDING_CONFIG,
  MENU_CATEGORIES,
  MenuCategoryFilter,
  MenuItem,
  OrderRecord,
  StoreSettings,
} from '@/types/database';
import { formatRupiah } from '@/lib/format';
import { resolveMenuVariantSelection } from '@/lib/menu-options';
import { BrandLogo } from '@/components/BrandLogo';
import { CartDrawer, CartEntry } from '@/components/CartDrawer';
import { MenuVariantModal } from '@/components/MenuVariantModal';
import { ReceiptModal } from '@/components/ReceiptModal';
import { useToast } from '@/components/ToastProvider';
import { cwSound, useSoundMuted } from '@/lib/sound';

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
  isStaff: boolean;
  initialTable?: string;
}

const CATEGORY_CANVA_BANNERS: Record<
  MenuCategoryFilter,
  { img: string; caption: string }
> = {
  All: {
    img: '/images/canva/cat-all.webp',
    caption: 'Semua Menu Pilihan — Kopi, Non-Kopi, Minuman Dingin & Pastry 24 Jam',
  },
  Coffee: {
    img: '/images/canva/cat-coffee.webp',
    caption: 'Racikan Espresso Segar — Black Creamy, Americano, Caffè Latte',
  },
  'Non-Coffee': {
    img: '/images/canva/cat-noncoffee.webp',
    caption: 'Segar & Creamy — Fresh Honey Lemon, Milo Creamy, Matcha Latte',
  },
  'Cold Drinks': {
    img: '/images/canva/cat-cold.webp',
    caption: 'Favorit Tunjangan Produktif — Kopi Susu Sahabat, Salted Caramel & Cold Brew',
  },
  'Pastry & Food': {
    img: '/images/canva/cat-pastry.webp',
    caption: 'Pastry Panggang Hangat — Chocolate & French Butter Croissant',
  },
  'Eatery & Food': {
    img: '/images/canva/cat-pastry.webp',
    caption: 'Eatery & Sajian Pengisi Energi 24 Jam CW Coffee',
  },
};

export function LandingClient({
  initialMenus,
  initialTotal,
  initialPopular,
  settings,
  isAdmin,
  isStaff,
  initialTable = '',
}: LandingClientProps) {
  const { showToast } = useToast();
  const cms = { ...DEFAULT_LANDING_CONFIG, ...(settings.landing_config ?? {}) };
  const pillars =
    Array.isArray(cms.pillars) && cms.pillars.length > 0
      ? cms.pillars
      : DEFAULT_LANDING_CONFIG.pillars;
  const gallery =
    Array.isArray(cms.gallery) && cms.gallery.length > 0
      ? cms.gallery
      : DEFAULT_LANDING_CONFIG.gallery;

  const [jakartaClock, setJakartaClock] = useState<string>('--:--:--');
  const [soundMuted, toggleSoundMuted] = useSoundMuted();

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

  const toggleSound = () => {
    const next = toggleSoundMuted();
    showToast(next ? 'Efek suara dimatikan.' : 'Efek suara diaktifkan.', 'info');
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [variantPickerMenu, setVariantPickerMenu] = useState<MenuItem | null>(
    null
  );
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);

  // Menu category + search + pagination + client-side cache
  const [activeCategory, setActiveCategory] = useState<MenuCategoryFilter>('All');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [menus, setMenus] = useState<MenuItem[]>(initialMenus);
  const [totalMenus, setTotalMenus] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(initialTotal / 8))
  );
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const appendModeRef = useRef(false);

  const [galleryIdx, setGalleryIdx] = useState(0);

  // Order Tracker state
  const [trackCode, setTrackCode] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  // Contact & CWClub form state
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

  const prefetchMenus = useCallback(
    async (
      targetCategory: MenuCategoryFilter,
      targetSearch: string,
      targetPage: number
    ) => {
      const cacheKey = `${targetCategory}|${targetSearch}|${targetPage}`;
      if (menuCacheRef.current.has(cacheKey)) return;
      try {
        const params = new URLSearchParams({
          category: targetCategory,
          search: targetSearch,
          page: String(targetPage),
          limit: '8',
        });
        const res = await fetch(`/api/menus?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          items?: MenuItem[];
          total?: number;
          totalPages?: number;
        };
        menuCacheRef.current.set(cacheKey, {
          items: data.items ?? [],
          total: data.total ?? 0,
          totalPages: data.totalPages ?? 1,
        });
      } catch {
        // Silent background prefetch
      }
    },
    []
  );

  // Silent idle prefetch for page 2 & popular category tabs (0ms perceived switch)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (initialTotal > 8) {
        void prefetchMenus('All', '', 2);
      }
      void prefetchMenus('Coffee', '', 1);
      void prefetchMenus('Cold Drinks', '', 1);
    }, 650);
    return () => clearTimeout(timer);
  }, [initialTotal, prefetchMenus]);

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
        if (forceRefresh) params.set('fresh', '1');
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
    if (appendModeRef.current) {
      appendModeRef.current = false;
      return;
    }
    void fetchMenus(activeCategory, debouncedSearch, page);
  }, [activeCategory, debouncedSearch, page, fetchMenus]);

  const handleLoadMoreMenus = async () => {
    if (page >= totalPages || loadingMore) return;
    const nextPage = page + 1;
    const cacheKey = `${activeCategory}|${debouncedSearch}|${nextPage}`;
    cwSound.play('click');

    const cached = menuCacheRef.current.get(cacheKey);
    if (cached) {
      appendModeRef.current = true;
      setMenus((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        return [...prev, ...cached.items.filter((m) => !existingIds.has(m.id))];
      });
      setPage(nextPage);
      return;
    }

    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        category: activeCategory,
        search: debouncedSearch,
        page: String(nextPage),
        limit: '8',
      });
      const res = await fetch(`/api/menus?${params.toString()}`);
      const data = (await res.json()) as {
        items?: MenuItem[];
        total?: number;
        totalPages?: number;
      };
      if (res.ok && data.items) {
        menuCacheRef.current.set(cacheKey, {
          items: data.items,
          total: data.total ?? totalMenus,
          totalPages: data.totalPages ?? totalPages,
        });
        appendModeRef.current = true;
        setMenus((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          return [...prev, ...data.items!.filter((m) => !existingIds.has(m.id))];
        });
        setPage(nextPage);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const handleCategoryChange = (cat: MenuCategoryFilter) => {
    cwSound.play('click');
    setActiveCategory(cat);
    setPage(1);
  };

  const handleRefreshMenus = () => {
    cwSound.play('click');
    menuCacheRef.current.clear();
    void fetchMenus(activeCategory, debouncedSearch, page, true);
    showToast('Daftar menu diperbarui dari Supabase.', 'info');
  };

  const commitCartItem = (
    menu: MenuItem,
    variantName: string | null,
    addonNames: string[]
  ) => {
    if (!menu.is_available || (menu.stock_qty !== null && menu.stock_qty <= 0)) {
      cwSound.play('error');
      showToast(`${menu.name} sedang habis.`, 'error');
      return;
    }

    const totalForMenuInCart = cart
      .filter((e) => e.menu.id === menu.id)
      .reduce((s, e) => s + e.quantity, 0);
    if (menu.stock_qty !== null && totalForMenuInCart + 1 > menu.stock_qty) {
      cwSound.play('error');
      showToast(
        `Stok "${menu.name}" tersisa ${menu.stock_qty} porsi.`,
        'error'
      );
      return;
    }

    const resolved = resolveMenuVariantSelection(menu, variantName, addonNames);
    cwSound.play('cart');
    setCart((prev) => {
      const existing = prev.find((e) => e.cartKey === resolved.cartKey);
      if (existing) {
        return prev.map((e) =>
          e.cartKey === resolved.cartKey
            ? { ...e, quantity: e.quantity + 1 }
            : e
        );
      }
      return [
        ...prev,
        {
          cartKey: resolved.cartKey,
          menu,
          quantity: 1,
          variantName: resolved.variantName,
          addonNames: resolved.addonNames,
          unitPrice: resolved.unitPrice,
          variantLabel: resolved.variantLabel,
        },
      ];
    });
    showToast(
      `${menu.name}${
        resolved.variantLabel ? ` (${resolved.variantLabel})` : ''
      } ditambahkan ke keranjang.`,
      'success'
    );
  };

  const addToCart = (menu: MenuItem) => {
    if (!menu.is_available || (menu.stock_qty !== null && menu.stock_qty <= 0)) {
      cwSound.play('error');
      showToast(`${menu.name} sedang habis.`, 'error');
      return;
    }
    const hasChoices =
      (Array.isArray(menu.variants) && menu.variants.length > 0) ||
      (Array.isArray(menu.addons) && menu.addons.length > 0);
    if (hasChoices) {
      cwSound.play('click');
      setVariantPickerMenu(menu);
      return;
    }
    commitCartItem(menu, null, []);
  };

  const updateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) => {
      const target = prev.find((e) => e.cartKey === cartKey);
      if (target && delta > 0 && target.menu.stock_qty !== null) {
        const totalInCart = prev
          .filter((e) => e.menu.id === target.menu.id)
          .reduce((s, e) => s + e.quantity, 0);
        if (totalInCart + delta > target.menu.stock_qty) {
          cwSound.play('error');
          showToast(
            `Stok "${target.menu.name}" tersisa ${target.menu.stock_qty} porsi.`,
            'error'
          );
          return prev;
        }
      }
      return prev
        .map((e) =>
          e.cartKey === cartKey ? { ...e, quantity: e.quantity + delta } : e
        )
        .filter((e) => e.quantity > 0);
    });
  };

  const removeCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((e) => e.cartKey !== cartKey));
  };

  const totalCartItems = cart.reduce((sum, e) => sum + e.quantity, 0);

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    setTrackingLoading(true);
    try {
      const res = await fetch(
        `/api/orders/status?code=${encodeURIComponent(trackCode.trim())}`
      );
      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? 'Order tidak ditemukan.');
      }
      cwSound.play('click');
      setTrackedOrder(data.order);
    } catch (err) {
      cwSound.play('error');
      setTrackedOrder(null);
      showToast(err instanceof Error ? err.message : 'Gagal melacak.', 'error');
    } finally {
      setTrackingLoading(false);
    }
  };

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
      cwSound.play('success');
      showToast('Pesan & reservasi meja terkirim ke tim CW Coffee!', 'success');
      setContactName('');
      setContactEmail('');
      setContactMessage('');
    } catch (err) {
      cwSound.play('error');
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
          name: 'CWClub Subscriber',
          email: clubEmail,
          message: 'Bergabung ke CWClub untuk promo Tunjangan Produktif & info 24 jam.',
          kind: 'club',
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Gagal mendaftar CWClub.');
      cwSound.play('success');
      showToast('Selamat! Anda resmi bergabung di CWClub.', 'success');
      setClubEmail('');
    } catch (err) {
      cwSound.play('error');
      showToast(err instanceof Error ? err.message : 'Gagal mendaftar.', 'error');
    } finally {
      setSendingClub(false);
    }
  };

  const activeBanner =
    CATEGORY_CANVA_BANNERS[activeCategory] ?? CATEGORY_CANVA_BANNERS.All;

  const pillarIcons = [Clock, Coffee, Building2, CreditCard];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA] text-[#0B2154]">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#0B2154]/95 backdrop-blur-md border-b border-[#D99B16]/30 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="shrink-0">
            <BrandLogo light />
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-200">
            <a href="#home" className="hover:text-[#F3C969] transition-colors">
              Home
            </a>
            <a href="#menu" className="hover:text-[#F3C969] transition-colors">
              Menu
            </a>
            {cms.show_tracker && (
              <a href="#tracker" className="hover:text-[#F3C969] transition-colors">
                Lacak Order
              </a>
            )}
            {cms.show_story && (
              <a href="#story" className="hover:text-[#F3C969] transition-colors">
                Promo
              </a>
            )}
            {cms.show_gallery && (
              <a href="#galeri" className="hover:text-[#F3C969] transition-colors">
                Outlet
              </a>
            )}
            {cms.show_contact && (
              <a href="#contact" className="hover:text-[#F3C969] transition-colors">
                Contact
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#07163A] border border-[#D99B16]/40 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-semibold text-white">OPEN 24H</span>
              <span className="font-mono text-[#F3C969]">{jakartaClock} WIB</span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
              title={soundMuted ? 'Aktifkan efek suara' : 'Matikan efek suara'}
              aria-label="Toggle efek suara"
            >
              {soundMuted ? (
                <VolumeX className="w-4 h-4 text-slate-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#F3C969]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                cwSound.play('click');
                setCartOpen(true);
              }}
              className="relative inline-flex items-center justify-center p-2.5 rounded-full bg-[#07163A] hover:bg-[#133275] border border-[#D99B16]/50 transition-colors cursor-pointer"
              aria-label="Buka Keranjang Pesanan"
            >
              <ShoppingCart className="w-4 h-4 text-white" />
              {totalCartItems > 0 && (
                <motion.span
                  key={totalCartItems}
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 450 }}
                  className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#D99B16] text-[#07163A] text-[11px] font-bold flex items-center justify-center shadow-sm"
                >
                  {totalCartItems}
                </motion.span>
              )}
            </button>

            <Link
              href={isStaff ? '/kasir' : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/25 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              {isStaff ? (
                <>
                  <Store className="w-3.5 h-3.5 text-[#F3C969]" />
                  <span>Kasir POS</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#F3C969]" />
                  <span>Login Admin</span>
                </>
              )}
            </Link>

            {isAdmin ? (
              <Link
                href="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold transition-colors shadow-sm"
              >
                Admin
              </Link>
            ) : (
              !isStaff && (
                <button
                  type="button"
                  onClick={() => {
                    cwSound.play('click');
                    setCartOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-xs font-bold transition-colors cursor-pointer shadow-sm"
                >
                  Order Now
                </button>
              )
            )}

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

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden bg-[#07163A] border-t border-white/10"
            >
              <div className="px-4 py-4 space-y-2 text-sm">
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B2154] text-xs mb-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Buka 24 Jam Penuh
                  </span>
                  <span className="font-mono text-[#F3C969]">{jakartaClock} WIB</span>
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
                {cms.show_tracker && (
                  <a
                    href="#tracker"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg hover:bg-white/10"
                  >
                    Lacak Pesanan
                  </a>
                )}
                {cms.show_story && (
                  <a
                    href="#story"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg hover:bg-white/10"
                  >
                    Tunjangan Produktif & Cerita
                  </a>
                )}
                {cms.show_gallery && (
                  <a
                    href="#galeri"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg hover:bg-white/10"
                  >
                    Outlet & Galeri
                  </a>
                )}
                <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                  <Link
                    href={isStaff ? '/kasir' : '/login'}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#D99B16] text-[#07163A] font-bold text-center"
                  >
                    {isStaff ? 'Buka Kasir POS' : 'Login Admin / Kasir'}
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      className="w-full py-2.5 px-4 rounded-xl border border-white/25 text-white font-semibold text-center"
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

      {/* DYNAMIC CMS HERO SECTION */}
      <section
        id="home"
        className="relative overflow-hidden bg-[#07163A] text-white"
      >
        <div className="absolute inset-0">
          <img
            src={cms.hero_image_url}
            alt={settings.store_name}
            decoding="async"
            fetchPriority="high"
            className="w-full h-full object-cover object-center opacity-50 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07163A] via-[#0B2154]/88 to-[#0B2154]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07163A] via-transparent to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {settings.operating_hours_label}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#D99B16]/20 border border-[#D99B16]/50 text-[#F3C969] text-xs font-bold tracking-wide">
                  {cms.hero_badge}
                </span>
                {initialTable && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D99B16] text-[#07163A] text-xs font-bold shadow-sm">
                    <QrCode className="w-3.5 h-3.5" />
                    Memesan dari {initialTable}
                  </span>
                )}
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-white">
                {cms.hero_title}
                <br />
                <span className="text-[#F3C969]">{cms.hero_highlight}</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                {cms.hero_subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#menu"
                  onClick={() => cwSound.play('click')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#D99B16] hover:bg-[#B8820E] text-[#07163A] text-sm font-bold shadow-lg transition-all hover:-translate-y-0.5"
                >
                  <span>{cms.hero_cta_text}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    cwSound.play('click');
                    setCartOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/35 bg-[#0B2154]/60 hover:bg-[#133275] text-white text-sm font-semibold transition-all cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4 text-[#F3C969]" />
                  <span>Pesan Sekarang ({totalCartItems})</span>
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="relative rounded-3xl overflow-hidden border border-[#D99B16]/45 shadow-2xl bg-[#0B2154]">
                <img
                  src={cms.hero_spotlight_url}
                  alt="Signature Drinks CW Coffee"
                  decoding="async"
                  fetchPriority="high"
                  className="w-full aspect-[4/3] object-cover object-center"
                />
                <div className="p-4 flex items-center justify-between bg-[#07163A]/95 border-t border-white/10">
                  <div className="flex items-center gap-3">
                    <img
                      src="/images/brand/cw-logo.png"
                      alt="Logo CW Coffee"
                      className="w-9 h-9 rounded-lg object-cover border border-[#D99B16]/40"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#F3C969]">
                        @cwcoffee.id • CWClub
                      </p>
                      <p className="text-xs text-slate-200">
                        {settings.store_name} • 24 Jam
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-[#0B2154] text-[#F3C969] border border-[#D99B16]/30">
                    {jakartaClock}
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 4 PILLARS STRIP */}
      <section className="bg-white border-b border-[#DCE4EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {pillars.map((item, idx) => {
              const IconComp = pillarIcons[idx % pillarIcons.length];
              return (
                <div
                  key={`${item.title}-${idx}`}
                  className="flex flex-col items-center text-center p-4 rounded-2xl hover:bg-[#F4F7FA] transition-colors"
                >
                  <div className="w-11 h-11 rounded-full bg-[#0B2154]/8 text-[#0B2154] border border-[#DCE4EE] flex items-center justify-center mb-3">
                    <IconComp className="w-5 h-5 text-[#D99B16]" />
                  </div>
                  <h3 className="font-semibold text-sm sm:text-base text-[#0B2154]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#52627A] mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* POPULAR PICKS SECTION */}
      {cms.show_popular && (
        <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-14 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#B8820E] font-bold">
                Our Featured Menu • CWClub
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B2154] mt-1">
                Popular Picks
              </h2>
            </div>
            <a
              href="#menu"
              onClick={() => cwSound.play('click')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B2154] hover:text-[#B8820E] transition-colors"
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
                whileHover={{ y: -5, scale: 1.01 }}
                className="group bg-white rounded-2xl border border-[#DCE4EE] overflow-hidden shadow-xs hover:shadow-xl transition-all flex flex-col"
              >
                <div className="relative aspect-square overflow-hidden bg-slate-100">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#0B2154]/90 text-[#F3C969] text-[10px] font-bold tracking-wide">
                    {item.category}
                  </span>
                  {item.stock_qty !== null && item.stock_qty > 0 && item.stock_qty <= 5 && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-amber-500 text-[#07163A] text-[10px] font-bold">
                      Sisa {item.stock_qty}
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#0B2154]">
                      {item.name}
                    </h3>
                    <p className="text-xs text-[#52627A] mt-1 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#F4F7FA]">
                    <span className="font-mono font-bold text-sm sm:text-base text-[#0B2154]">
                      {formatRupiah(item.price)}
                    </span>
                    <button
                      type="button"
                      disabled={!item.is_available}
                      onClick={() => addToCart(item)}
                      className="w-9 h-9 rounded-xl bg-[#0B2154] hover:bg-[#D99B16] hover:text-[#07163A] disabled:bg-slate-300 text-white flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-xs"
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
      )}

      {/* FULL MENU SECTION WITH KONSEP A: CANVA CATEGORY BANNER + 3D SPRING STAGGER */}
      <section
        id="menu"
        className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12"
      >
        <div className="bg-white rounded-3xl border border-[#DCE4EE] p-5 sm:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-[#DCE4EE]">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#B8820E] font-bold">
                CW Coffee & Eatery Full Menu
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B2154] mt-1">
                Pilih Menu Favorit Anda
              </h2>
            </div>

            <div className="flex items-center gap-2 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-72">
                <Search className="w-4 h-4 text-[#52627A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari kopi susu, oreo, croissant..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                />
              </div>
              <button
                type="button"
                onClick={handleRefreshMenus}
                className="p-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] hover:bg-slate-200 text-[#0B2154] transition-colors cursor-pointer"
                title="Sinkronkan menu terbaru"
                aria-label="Refresh daftar menu"
              >
                <RefreshCw className={`w-4 h-4 ${loadingMenu ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Animated Category Switch Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto py-5 no-scrollbar">
            {MENU_CATEGORIES.map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onMouseEnter={() =>
                    void prefetchMenus(category, debouncedSearch, 1)
                  }
                  onClick={() => handleCategoryChange(category)}
                  className={`relative px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'text-[#52627A] hover:text-[#0B2154] bg-[#F4F7FA]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="cwMenuCategoryPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#0B2154] shadow-md ring-2 ring-[#D99B16]/40"
                    />
                  )}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}
          </div>

          {/* Konsep A: Dynamic Canva Category Header Banner Transition */}
          <div className="mb-6 overflow-hidden rounded-2xl border border-[#DCE4EE] bg-[#0B2154]">
            <AnimatePresence mode="wait">
              <motion.div
                key={`banner-${activeCategory}`}
                initial={{ opacity: 0, x: 24, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -24, scale: 0.98 }}
                transition={{ duration: 0.32, ease: 'easeOut' }}
                className="relative h-28 sm:h-40 lg:h-48 overflow-hidden flex items-end"
              >
                <img
                  src={activeBanner.img}
                  alt={`Kategori ${activeCategory}`}
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07163A]/90 via-[#07163A]/20 to-transparent" />
                <div className="relative z-10 w-full px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm font-semibold text-white">
                    {activeBanner.caption}
                  </p>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D99B16] text-[#07163A] text-[10px] font-bold uppercase tracking-wider shrink-0">
                    <Sparkles className="w-3 h-3" />
                    Canva Design
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Animated Menu Grid (3D Spring Stagger Transition) */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeCategory}-${debouncedSearch}-${page}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              style={{ perspective: 1000 }}
            >
              {menus.length === 0 ? (
                <div className="text-center py-14">
                  <Leaf className="w-10 h-10 mx-auto text-[#D99B16] mb-3 opacity-80" />
                  <p className="font-semibold text-[#0B2154]">
                    Menu tidak ditemukan
                  </p>
                  <p className="text-sm text-[#52627A] mt-1">
                    Coba kata kunci lain atau pilih kategori &ldquo;All&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                  {menus.map((item, idx) => (
                    <motion.article
                      key={item.id}
                      initial={{ opacity: 0, y: 18, scale: 0.94, rotateX: -6 }}
                      animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
                      transition={{
                        type: 'spring',
                        stiffness: 260,
                        damping: 22,
                        delay: idx * 0.04,
                      }}
                      whileHover={{ y: -4, scale: 1.015 }}
                      className={`group rounded-2xl border border-[#DCE4EE] bg-[#F4F7FA] overflow-hidden flex flex-col transition-shadow hover:shadow-lg ${
                        !item.is_available ? 'opacity-70' : ''
                      }`}
                    >
                      <div className="relative aspect-square overflow-hidden bg-slate-200">
                        <img
                          src={item.image_url}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {!item.is_available && (
                          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                            <span className="px-3 py-1 rounded-full bg-red-700 text-white text-xs font-bold uppercase tracking-wider">
                              Habis
                            </span>
                          </div>
                        )}
                        {item.is_available &&
                          item.stock_qty !== null &&
                          item.stock_qty > 0 &&
                          item.stock_qty <= 5 && (
                            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-amber-400 text-[#07163A] text-[10px] font-bold shadow-xs">
                              Sisa {item.stock_qty}
                            </span>
                          )}
                        {item.is_available &&
                          ((item.variants?.length ?? 0) > 0 ||
                            (item.addons?.length ?? 0) > 0) && (
                            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-[#0B2154]/85 text-[#F3C969] text-[10px] font-semibold">
                              + Pilih Varian
                            </span>
                          )}
                      </div>
                      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-bold text-[#B8820E]">
                            {item.category}
                          </span>
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#0B2154] mt-0.5">
                            {item.name}
                          </h3>
                          <p className="text-xs text-[#52627A] mt-1 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#DCE4EE]">
                          <span className="font-mono font-bold text-sm text-[#0B2154]">
                            {formatRupiah(item.price)}
                          </span>
                          <button
                            type="button"
                            disabled={!item.is_available}
                            onClick={() => addToCart(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D99B16] hover:bg-[#B8820E] disabled:bg-slate-300 text-[#07163A] text-xs font-bold transition-all active:scale-90 cursor-pointer"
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

          {totalPages > 1 && (
            <div className="mt-8 pt-5 border-t border-[#DCE4EE] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <span className="text-[#52627A]">
                Menampilkan <strong>{menus.length}</strong> dari{' '}
                <strong>{totalMenus}</strong> menu (Halaman <strong>{page}</strong>/{totalPages})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {page < totalPages && (
                  <button
                    type="button"
                    onMouseEnter={() =>
                      void prefetchMenus(activeCategory, debouncedSearch, page + 1)
                    }
                    disabled={loadingMore}
                    onClick={() => void handleLoadMoreMenus()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B2154] hover:bg-[#133275] disabled:opacity-50 text-white font-semibold cursor-pointer"
                  >
                    <span>
                      {loadingMore ? 'Memuat...' : 'Muat Lebih Banyak (+8)'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={page <= 1}
                  onMouseEnter={() => {
                    if (page > 1) {
                      void prefetchMenus(activeCategory, debouncedSearch, page - 1);
                    }
                  }}
                  onClick={() => {
                    cwSound.play('click');
                    setPage((p) => Math.max(1, p - 1));
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#DCE4EE] bg-[#F4F7FA] hover:bg-slate-200 disabled:opacity-40 font-semibold cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                    (pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onMouseEnter={() =>
                          void prefetchMenus(activeCategory, debouncedSearch, pNum)
                        }
                        onClick={() => {
                          cwSound.play('click');
                          setPage(pNum);
                        }}
                        className={`w-8 h-8 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          page === pNum
                            ? 'bg-[#D99B16] text-[#07163A] shadow-xs'
                            : 'bg-[#F4F7FA] text-[#52627A] hover:bg-slate-200'
                        }`}
                      >
                        {pNum}
                      </button>
                    )
                  )}
                </div>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onMouseEnter={() => {
                    if (page < totalPages) {
                      void prefetchMenus(activeCategory, debouncedSearch, page + 1);
                    }
                  }}
                  onClick={() => {
                    cwSound.play('click');
                    setPage((p) => Math.min(totalPages, p + 1));
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#DCE4EE] bg-[#F4F7FA] hover:bg-slate-200 disabled:opacity-40 font-semibold cursor-pointer"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ORDER STATUS TRACKER SECTION */}
      {cms.show_tracker && (
        <section
          id="tracker"
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-12"
        >
          <div className="bg-white rounded-3xl border border-[#DCE4EE] p-5 sm:p-7 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1 max-w-lg">
              <p className="text-xs uppercase tracking-[0.2em] text-[#B8820E] font-bold flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5" /> Live Order Tracker
              </p>
              <h3 className="font-display text-2xl font-bold text-[#0B2154]">
                Lacak Progres Pesanan Anda
              </h3>
              <p className="text-xs sm:text-sm text-[#52627A]">
                Masukkan kode pesanan Anda (misal <span className="font-mono font-semibold">CW-20261221-001</span>) untuk melihat status pembayaran & racikan barista.
              </p>
            </div>

            <div className="flex-1 max-w-xl space-y-3">
              <form onSubmit={handleTrackOrder} className="flex gap-2">
                <input
                  type="text"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
                  placeholder="Masukkan kode CW-..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                />
                <button
                  type="submit"
                  disabled={trackingLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#0B2154] hover:bg-[#133275] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {trackingLoading ? 'Mencari...' : 'Cek Status'}
                </button>
              </form>

              <AnimatePresence>
                {trackedOrder && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#DCE4EE] space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-[#0B2154]">
                        {trackedOrder.order_code} • {trackedOrder.customer_name}
                      </span>
                      <span className="font-mono font-bold text-[#B8820E]">
                        {formatRupiah(trackedOrder.total_amount)}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {[
                        {
                          step: 'Menunggu Bayar',
                          done: trackedOrder.status === 'PAID',
                        },
                        {
                          step: 'Diracik Barista',
                          done:
                            trackedOrder.prep_status === 'PREPARING' ||
                            trackedOrder.prep_status === 'READY',
                        },
                        {
                          step: 'Siap Disajikan',
                          done: trackedOrder.prep_status === 'READY',
                        },
                      ].map((s) => (
                        <div
                          key={s.step}
                          className={`p-2 rounded-xl border text-center font-semibold flex items-center justify-center gap-1 ${
                            s.done
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-white border-[#DCE4EE] text-[#52627A]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{s.step}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>
      )}

      {/* TUNJANGAN PRODUKTIF & OUTLET GALLERY (CMS-DRIVEN) */}
      {(cms.show_story || cms.show_gallery) && (
        <section
          id="story"
          className="bg-[#0B2154] text-white py-14 border-y border-[#D99B16]/30"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {cms.show_story && (
              <div className="grid lg:grid-cols-12 gap-8 items-center">
                <motion.div
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45 }}
                  className="lg:col-span-5"
                >
                  <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-[#D99B16]/40 bg-white">
                    <img
                      src={cms.story_image_url}
                      alt={cms.story_title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto object-cover"
                    />
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45 }}
                  className="lg:col-span-7 space-y-5"
                >
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D99B16]/20 border border-[#D99B16]/50 text-[#F3C969] text-xs font-bold uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5" /> {cms.story_badge}
                  </span>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                    {cms.story_title}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                    {cms.story_body}
                  </p>

                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="p-4 rounded-2xl bg-[#07163A] border border-white/15">
                      <p className="font-mono text-lg sm:text-xl font-bold text-[#F3C969]">
                        24/7
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">Non-Stop Open</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#07163A] border border-white/15">
                      <p className="font-mono text-lg sm:text-xl font-bold text-[#F3C969]">
                        12K+
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">Tunjangan Produktif</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#07163A] border border-white/15">
                      <p className="font-mono text-lg sm:text-xl font-bold text-[#F3C969]">
                        POS
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">Tunai & QRIS Instan</p>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}

            {cms.show_gallery && (
              <div id="galeri" className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-[#F3C969] font-bold flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      {settings.store_name} • @cwcoffee.id
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                      Suasana Outlet & Signature Lineup
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        cwSound.play('click');
                        setGalleryIdx(
                          (i) => (i - 1 + gallery.length) % gallery.length
                        );
                      }}
                      className="p-2 rounded-full bg-[#07163A] border border-white/20 hover:bg-[#D99B16] hover:text-[#07163A] transition-colors cursor-pointer"
                      aria-label="Foto sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        cwSound.play('click');
                        setGalleryIdx((i) => (i + 1) % gallery.length);
                      }}
                      className="p-2 rounded-full bg-[#07163A] border border-white/20 hover:bg-[#D99B16] hover:text-[#07163A] transition-colors cursor-pointer"
                      aria-label="Foto berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                  {gallery.map((card, idx) => (
                    <motion.div
                      key={`${card.src}-${idx}`}
                      whileHover={{ y: -4 }}
                      onClick={() => {
                        cwSound.play('click');
                        setGalleryIdx(idx);
                      }}
                      className={`rounded-2xl overflow-hidden bg-[#07163A] border transition-all cursor-pointer ${
                        galleryIdx === idx
                          ? 'border-[#D99B16] ring-2 ring-[#D99B16]/40 shadow-xl'
                          : 'border-white/15'
                      }`}
                    >
                      <div className="aspect-[4/5] overflow-hidden">
                        <img
                          src={card.src}
                          alt={card.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F3C969]">
                          {card.tag}
                        </span>
                        <p className="text-xs sm:text-sm font-semibold text-white mt-0.5">
                          {card.title}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* CONTACT & BOOK A TABLE */}
      {cms.show_contact && (
        <section
          id="contact"
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14"
        >
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#B8820E] font-bold">
                  Contact & Reservasi Meja
                </p>
                <h2 className="font-display text-3xl font-bold text-[#0B2154] mt-1">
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
                    className="flex items-start gap-3.5 p-4 rounded-2xl bg-white border border-[#DCE4EE]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#0B2154]/8 text-[#0B2154] flex items-center justify-center shrink-0">
                      <row.icon className="w-4 h-4 text-[#D99B16]" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#52627A]">
                        {row.label}
                      </p>
                      <p className="text-sm font-semibold text-[#0B2154] mt-0.5">
                        {row.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#DCE4EE] p-6 sm:p-8 shadow-sm">
              <h3 className="font-display text-xl font-bold text-[#0B2154]">
                Kirim Pesan atau Reservasi Meja
              </h3>
              <p className="text-xs sm:text-sm text-[#52627A] mt-1">
                Booking tempat kerja, rapat malam, atau pertanyaan menu? Kirim langsung di sini.
              </p>
              <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-semibold text-[#52627A] mb-1"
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
                      className="w-full px-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block text-xs font-semibold text-[#52627A] mb-1"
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
                      className="w-full px-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold text-[#52627A] mb-1"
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
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingContact}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0B2154] hover:bg-[#133275] disabled:opacity-60 text-white text-sm font-semibold transition-all cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#F3C969]" />
                  <span>{sendingContact ? 'Mengirim...' : 'Kirim Pesan'}</span>
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      {/* CWCLUB FOOTER */}
      <footer className="mt-auto bg-[#07163A] text-white border-t border-[#D99B16]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandLogo light />
            <p className="text-xs text-slate-300 max-w-md">
              Join us at CWClub untuk info promo Tunjangan Produktif & update menu 24 jam CW Coffee & Eatery.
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
              placeholder="Masukkan email untuk CWClub..."
              className="flex-1 md:w-64 px-4 py-2.5 rounded-full bg-[#0B2154] border border-white/20 text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
            />
            <button
              type="submit"
              disabled={sendingClub}
              className="px-5 py-2.5 rounded-full bg-[#D99B16] hover:bg-[#B8820E] disabled:opacity-60 text-[#07163A] text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              {sendingClub ? 'Menyimpan...' : 'Join CWClub'}
            </button>
          </form>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-300">
          © {new Date().getFullYear()} {settings.store_name} • {cms.hero_badge} • Open 24 Hours
        </div>
      </footer>

      <CartDrawer
        key={initialTable || 'default'}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        initialTable={initialTable}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart([])}
        onOrderCreated={(order) => {
          setReceiptOrder(order);
          setTrackCode(order.order_code);
          setTrackedOrder(order);
          menuCacheRef.current.clear();
          void fetchMenus(activeCategory, debouncedSearch, page, true);
        }}
      />

      <MenuVariantModal
        menu={variantPickerMenu}
        onClose={() => setVariantPickerMenu(null)}
        onConfirm={commitCartItem}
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
