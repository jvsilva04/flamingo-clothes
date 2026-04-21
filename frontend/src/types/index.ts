export interface ProductSizeColor {
  id?: number;
  size: string;
  color: string; // empty string = sem cor específica
  quantity: number;
}

/** @deprecated use size_colors instead */
export interface ProductSize {
  id?: number;
  size: string;
  quantity: number;
}

export interface ProductImage {
  id?: number;
  url: string;
  is_primary?: boolean;
}

export interface ProductVideo {
  id?: number;
  url: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  cost?: number;
  category?: string;
  colors?: string[];
  active?: boolean;
  created_at?: string;
  updated_at?: string;
  // Joined
  primary_image?: string;
  images?: ProductImage[];
  videos?: ProductVideo[];
  size_colors?: ProductSizeColor[];
  /** @deprecated computed from size_colors */
  sizes?: ProductSize[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  size: string;
  color?: string;
  colorName?: string;
  image: string;
}

export interface Customer {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  created_at?: string;
}

export interface OrderItem {
  id?: number;
  product_id: number;
  product_name?: string;
  primary_image?: string;
  quantity: number;
  size?: string;
  color?: string;
  sold_price: number;
}

export interface Order {
  id: number;
  customer_id: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  items?: OrderItem[];
  total_value: number;
  payment_method: string;
  installments?: number;
  interest_rate?: number;
  order_date: string;
  payment_status: 'paid' | 'partial' | 'unpaid';
  notes?: string;
  created_at?: string;
}

export interface PaginatedProducts {
  products: Product[];
  total: number;
  page: number;
  pages: number;
}

export interface PaginatedCustomers {
  customers: Customer[];
  total: number;
  page: number;
  pages: number;
}

export interface PaginatedOrders {
  orders: Order[];
  total: number;
  page: number;
  pages: number;
}
