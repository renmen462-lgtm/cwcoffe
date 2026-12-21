export type MenuCategory =
  | 'Coffee'
  | 'Non-Coffee'
  | 'Cold Drinks'
  | 'Pastry & Food'
  | 'Eatery & Food';

export interface MenuVariantOption {
  name: string;
  price_delta: number;
}

export interface MenuAddonOption {
  name: string;
  price: number;
}

export interface MenuItem {
  id: number;
  name: string;
  slug: string;
  category: MenuCategory;
  description: string;
  price: number;
  image_url: string;
  is_popular: boolean;
  is_available: boolean;
  sort_order: number;
  variants: MenuVariantOption[];
  addons: MenuAddonOption[];
  stock_qty: number | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id?: number;
  order_id?: number;
  menu_id: number | null;
  menu_name: string;
  variant_label?: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export type FinanceEntryType = 'INCOME' | 'EXPENSE';

export interface FinanceEntry {
  id: number;
  entry_code: string;
  entry_type: FinanceEntryType;
  category: string;
  title: string;
  amount: number;
  payment_method: 'TUNAI' | 'QRIS' | 'TRANSFER';
  entry_date: string;
  receipt_url: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export const FINANCE_INCOME_CATEGORIES = [
  'Modal / Suntikan Dana',
  'Pendapatan Event / Sewa Tempat',
  'Penjualan Grosir / Biji Kopi',
  'Titipan / Lainnya',
] as const;

export const FINANCE_EXPENSE_CATEGORIES = [
  'Bahan Baku Kopi & Susu',
  'Bahan Pastry & Makanan',
  'Gaji & Lembur Staf 24J',
  'Listrik, Air & Internet',
  'Kemasan, Cup & Sedotan',
  'Sewa & Perawatan Mesin',
  'Operasional & Lainnya',
] as const;

export interface SalesAnalyticsData {
  totals: {
    days: number;
    posRevenue: number;
    manualIncome: number;
    totalIncome: number;
    totalExpense: number;
    netCashflow: number;
    totalRevenue: number;
    paidOrders: number;
    avgOrderValue: number;
    pendingOrders: number;
    financeEntriesCount: number;
  };
  dailySeries: {
    date: string;
    label: string;
    posRevenue: number;
    manualIncome: number;
    totalIncome: number;
    totalExpense: number;
    netCashflow: number;
    ordersCount: number;
  }[];
  hourly: {
    hour: number;
    label: string;
    ordersCount: number;
    revenue: number;
  }[];
  topMenus: {
    menuName: string;
    category: string;
    qtySold: number;
    revenue: number;
    sharePct: number;
  }[];
  paymentMethods: {
    method: string;
    ordersCount: number;
    revenue: number;
  }[];
  customerMetrics: {
    serviceSplit: {
      segment: string;
      ordersCount: number;
      revenue: number;
    }[];
    topCustomers: {
      customerName: string;
      ordersCount: number;
      totalSpent: number;
    }[];
  };
  financeBreakdown: {
    expenseCategories: {
      category: string;
      totalAmount: number;
      entryCount: number;
    }[];
    incomeCategories: {
      category: string;
      totalAmount: number;
      entryCount: number;
    }[];
  };
}

export type PrepStatus = 'QUEUED' | 'PREPARING' | 'READY';

export interface OrderRecord {
  id: number;
  order_code: string;
  customer_name: string;
  order_type: 'Dine-In' | 'Takeaway';
  table_number: string | null;
  subtotal: number;
  discount_amount: number;
  promo_code: string | null;
  tax_amount: number;
  total_amount: number;
  payment_method: 'TUNAI' | 'QRIS' | 'TRANSFER' | 'BELUM_BAYAR';
  cash_received: number;
  change_amount: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED';
  prep_status: PrepStatus;
  cashier_name: string | null;
  notes: string | null;
  created_at: string;
  paid_at: string | null;
  order_items?: OrderItem[];
  items?: OrderItem[];
}

export interface LandingPillar {
  title: string;
  desc: string;
}

export interface LandingGalleryItem {
  src: string;
  title: string;
  tag: string;
}

export interface LandingConfig {
  hero_badge: string;
  hero_title: string;
  hero_highlight: string;
  hero_typing_phrases?: string[];
  hero_subtitle: string;
  hero_cta_text: string;
  hero_image_url: string;
  hero_spotlight_url: string;
  story_badge: string;
  story_title: string;
  story_body: string;
  story_image_url: string;
  show_popular: boolean;
  show_story: boolean;
  show_gallery: boolean;
  show_contact: boolean;
  show_tracker: boolean;
  pillars: LandingPillar[];
  gallery: LandingGalleryItem[];
}

export interface StoreSettings {
  id: number;
  store_name: string;
  tagline: string;
  is_open_24h: boolean;
  operating_hours_label: string;
  address: string;
  phone: string;
  email: string;
  qris_image_url: string | null;
  bank_info: string;
  landing_config: LandingConfig;
  updated_at: string;
}

export interface PromoItem {
  id: number;
  code: string;
  description: string;
  discount_type: 'PERCENT' | 'FIXED';
  discount_value: number;
  min_order: number;
  is_active: boolean;
  created_at: string;
}

export interface CashierShift {
  id: number;
  cashier_id: string | null;
  cashier_name: string;
  shift_label: string;
  opening_cash: number;
  closing_cash: number | null;
  expected_cash: number | null;
  cash_variance: number | null;
  total_tunai: number;
  total_qris: number;
  total_transfer: number;
  orders_count: number;
  notes: string | null;
  status: 'OPEN' | 'CLOSED';
  opened_at: string;
  closed_at: string | null;
}

export interface ContactMessageItem {
  id: number;
  name: string;
  email: string;
  message: string;
  kind: 'contact' | 'club';
  created_at: string;
}

export interface StaffUserItem {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'admin' | 'kasir';
  created_at: string;
  last_sign_in_at: string | null;
  is_banned: boolean;
}

export const MENU_CATEGORIES = [
  'All',
  'Coffee',
  'Non-Coffee',
  'Cold Drinks',
  'Pastry & Food',
  'Eatery & Food',
] as const;

export type MenuCategoryFilter = (typeof MENU_CATEGORIES)[number];

export const DEFAULT_LANDING_CONFIG: LandingConfig = {
  hero_badge: '#SemangatTiadaBatas',
  hero_title: 'Good Coffee',
  hero_highlight: 'Better Productivity',
  hero_typing_phrases: [
    'Better Productivity',
    'Open 24 Hours Non-Stop',
    'Scan QR Meja & Pesan Instan',
    'Tunjangan Produktif 12K',
    'Kasir POS & Barista Live',
  ],
  hero_subtitle:
    'Selamat datang di CW Coffee & Eatery. Tempat ngopi nyaman, sajian makan lengkap, dan menu Tunjangan Produktif yang siap menemani fokus Anda 24 jam non-stop.',
  hero_cta_text: 'Explore Our Menu',
  hero_image_url: '/images/canva/hero-navy.webp',
  hero_spotlight_url: '/images/brand/cw-drinks-lineup.jpg',
  story_badge: 'New Menu • Tunjangan Produktif',
  story_title: 'A Space for #SemangatTiadaBatas — 24 Hours Open',
  story_body:
    'CW Coffee & Eatery hadir sebagai rumah kedua bagi pekerja kreatif, mahasiswa, komunitas, dan pejuang lembur malam. Dari Kopi Susu Sahabat 15K hingga Salted Caramel Latte 25K, nikmati suasana modern 24 jam tanpa kompromi rasa.',
  story_image_url: '/images/brand/cw-promo-tunjangan.jpg',
  show_popular: true,
  show_story: true,
  show_gallery: true,
  show_contact: true,
  show_tracker: true,
  pillars: [
    {
      title: 'Open 24 Hours',
      desc: 'Selalu buka 24 jam penuh untuk shift pagi, lembur malam, dan akhir pekan.',
    },
    {
      title: 'Menu Mulai 12K',
      desc: 'Hadir dengan paket Tunjangan Produktif yang ramah di kantong tiap hari.',
    },
    {
      title: 'Cozy Indoor & Courtyard',
      desc: 'Area duduk luas indoor ber-AC maupun outdoor dengan Wi-Fi & colokan.',
    },
    {
      title: 'Fast Cash & Cashless POS',
      desc: 'Mendukung pembayaran Tunai, QRIS, maupun Transfer langsung di kasir.',
    },
  ],
  gallery: [
    {
      src: '/images/brand/cw-outlet-courtyard.jpg',
      title: 'CW Coffee & Eatery Courtyard',
      tag: 'Outlet Resmi',
    },
    {
      src: '/images/brand/cw-outlet-brick.jpg',
      title: 'Fasad Modern & Teras Bata',
      tag: 'Open 24 Hours',
    },
    {
      src: '/images/brand/cw-outlet-sky.jpg',
      title: 'CW Coffee Storefront',
      tag: '#SemangatTiadaBatas',
    },
    {
      src: '/images/brand/cw-drinks-lineup.jpg',
      title: 'Signature Cold Lineup CW',
      tag: 'CWClub Favorites',
    },
  ],
};
