export interface Product {
  id: string;
  title: string;
  price: number;
  old_price?: number | null;
  oldPrice?: number | null;
  brand?: string | null;
  description?: string | null;
  category_id?: string | null;
  category_review_status?: string | null;
  stock?: number | null;
  image_url?: string | null;
  image_gallery?: string[] | null;
  sizes?: string[] | null;
  colors?: string[] | null;
  variant_stock?: Record<string, number> | null;
  is_flash_sale?: boolean | null;
  flash_ends_at?: string | null;
  avg_rating?: number | null;
  review_count?: number | null;
  is_active?: boolean | null;
  created_at?: string | null;
}

export interface Category {
  id: string;
  name: string;
  icon_url?: string | null;
  sort_order?: number | null;
  is_active?: boolean | null;
}

export interface Banner {
  id: string;
  title?: string | null;
  image_url?: string | null;
  link_url?: string | null;
  sort_order?: number | null;
  is_active?: boolean | null;
}

export interface Coupon {
  id?: string;
  code: string;
  type: 'percent' | 'fixed' | string;
  value: number;
  max_discount?: number | null;
  min_order?: number | null;
  usage_limit?: number | null;
  used_count?: number | null;
  expires_at?: string | null;
  is_active?: boolean | null;
}

export interface Review {
  id: string;
  product_id: string;
  user_name?: string | null;
  rating: number;
  text: string;
  reply?: string | null;
  created_at?: string | null;
}

export interface CartLine {
  product: Product;
  qty: number;
  size: string;
  color: string;
}

export interface OrderItem {
  id?: string;
  title?: string;
  qty?: number;
  price?: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface OrderRecord {
  id: string;
  status: string;
  total_amount: number;
  delivery_charge?: number;
  payment_method?: string;
  customer_name?: string;
  phone?: string;
  address?: string;
  items?: OrderItem[] | null;
  courier_info?: {
    service?: string;
    trackingId?: string;
  } | null;
  created_at?: string;
}

export interface UserProfile {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  loyalty_points?: number | null;
  is_blocked?: boolean | null;
}

export interface ChatMessage {
  id?: string;
  chat_id: string;
  sender_id: string;
  text: string;
  timestamp: string;
  message_type?: 'text' | 'image' | 'video' | 'audio' | 'voice' | 'document';
  attachment_path?: string | null;
  attachment_name?: string | null;
  attachment_mime?: string | null;
  attachment_size?: number | null;
  reply_to_id?: string | null;
  forwarded_from_id?: string | null;
  edited_at?: string | null;
  deleted_at?: string | null;
  delivered_at?: string | null;
  read_at?: string | null;
  is_starred?: boolean;
}

export interface StoreSettings {
  store_name: string;
  tagline?: string;
  store_tagline?: string;
  seo_title?: string;
  seo_desc?: string;
  phone: string;
  whatsapp: string;
  marquee: string;
  del_in: number;
  del_out: number;
  tax: number;
  min_order: number;
  free_delivery_threshold: number;
  bkash: string;
  nagad: string;
  bkash_on: boolean;
  nagad_on: boolean;
  cod_on: boolean;
  maintenance: boolean;
  offer1_icon?: string;
  offer1_title?: string;
  offer1_sub?: string;
  offer2_icon?: string;
  offer2_title?: string;
  offer2_sub?: string;
  offer3_icon?: string;
  offer3_title?: string;
  offer3_sub?: string;
  policy_about?: string;
  policy_return?: string;
  policy_privacy?: string;
}

export interface FeatureToggles {
  f_p_brand: boolean;
  f_p_size: boolean;
  f_p_color: boolean;
  f_p_oldprice: boolean;
  f_s_flash_sale: boolean;
  f_s_wishlist: boolean;
  f_s_hide_out_stock: boolean;
  f_s_banners: boolean;
  f_s_marquee_notice: boolean;
  f_s_guest_checkout: boolean;
  f_s_wa_checkout: boolean;
}

export type SortMode = 'newest' | 'price_asc' | 'price_desc' | 'rating';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}
