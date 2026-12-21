export interface MenuItem {
  id: number;
  name: string;
  slug: string;
  category: 'Coffee' | 'Non-Coffee' | 'Cold Drinks' | 'Pastry & Food';
  description: string;
  price: number;
  image_url: string;
  is_popular: boolean;
  is_available: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id?: number;
  order_id?: number;
  menu_id: number | null;
  menu_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface OrderRecord {
  id: number;
  order_code: string;
  customer_name: string;
  order_type: 'Dine-In' | 'Takeaway';
  table_number: string | null;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  payment_method: 'TUNAI' | 'QRIS' | 'TRANSFER' | 'BELUM_BAYAR';
  cash_received: number;
  change_amount: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED';
  cashier_name: string | null;
  notes: string | null;
  created_at: string;
  paid_at: string | null;
  order_items?: OrderItem[];
  items?: OrderItem[];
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
  updated_at: string;
}

export const MENU_CATEGORIES = [
  'All',
  'Coffee',
  'Non-Coffee',
  'Cold Drinks',
  'Pastry & Food',
] as const;

export type MenuCategoryFilter = (typeof MENU_CATEGORIES)[number];
