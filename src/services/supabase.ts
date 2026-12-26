import type {
  Banner,
  Category,
  ChatMessage,
  Coupon,
  FeatureToggles,
  OrderRecord,
  Product,
  Review,
  StoreSettings,
  UserProfile,
} from '../types/store';

export const SUPABASE_URL = 'https://xayxwilczioscmldqxxj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_piXc0n81QxyGhd-N2VPpvg_47MLQX41';

const SESSION_KEY = 'mmb_web_session_v1';

interface StoredSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user_id: string;
  email: string;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  store_name: 'MM BAZAAR',
  tagline: 'আপনার বিশ্বস্ত অনলাইন শপ',
  phone: '01617659717',
  whatsapp: '01617659717',
  marquee: '',
  del_in: 60,
  del_out: 120,
  tax: 0,
  min_order: 0,
  free_delivery_threshold: 0,
  bkash: '',
  nagad: '',
  bkash_on: false,
  nagad_on: false,
  cod_on: false,
  maintenance: false,
  offer1_icon: '🚚',
  offer1_title: 'নির্বাচিত পণ্য',
  offer1_sub: 'পণ্যের বিবরণ দেখুন',
  offer2_icon: '🎁',
  offer2_title: 'বিশেষ সংগ্রহ',
  offer2_sub: 'নতুন পণ্য দেখুন',
  offer3_icon: '⚡',
  offer3_title: 'জনপ্রিয় সংগ্রহ',
  offer3_sub: 'ক্যাটালগ ঘুরে দেখুন',
};

export const DEFAULT_TOGGLES: FeatureToggles = {
  f_p_brand: true,
  f_p_size: true,
  f_p_color: true,
  f_p_oldprice: true,
  f_s_flash_sale: true,
  f_s_wishlist: true,
  f_s_hide_out_stock: false,
  f_s_banners: true,
  f_s_marquee_notice: true,
  f_s_guest_checkout: true,
  f_s_wa_checkout: true,
};

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    return parsed?.access_token ? parsed : null;
  } catch {
    return null;
  }
}

function writeSession(session: StoredSession | null): void {
  try {
    if (!session) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues
  }
}

export function getStoredAuthUser(): { userId: string | null; email: string | null; token: string | null } {
  const s = readSession();
  return {
    userId: s?.user_id ?? null,
    email: s?.email ?? null,
    token: s?.access_token ?? null,
  };
}

async function getValidToken(): Promise<string> {
  const s = readSession();
  if (!s) return SUPABASE_KEY;
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec < s.expires_at - 90) return s.access_token;
  if (!s.refresh_token) return s.access_token;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!res.ok) return s.access_token;
    const data = await res.json();
    const next: StoredSession = {
      access_token: data.access_token || s.access_token,
      refresh_token: data.refresh_token || s.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
      user_id: data.user?.id || s.user_id,
      email: data.user?.email || s.email,
    };
    writeSession(next);
    return next.access_token;
  } catch {
    return s.access_token;
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; prefer?: string; useAnon?: boolean; range?: string } = {}
): Promise<T> {
  const token = options.useAnon ? SUPABASE_KEY : await getValidToken();
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  if (options.prefer) headers.Prefer = options.prefer;
  if (options.range) headers.Range = options.range;

  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  if (!res.ok) {
    let message = `অনুরোধ সম্পন্ন হয়নি (${res.status})`;
    try {
      const errObj = JSON.parse(text);
      message = errObj.message || errObj.msg || errObj.error_description || message;
    } catch {
      if (text) message = text;
    }
    throw new Error(message);
  }

  if (!text) return null as T;
  return JSON.parse(text) as T;
}

async function fetchAllRows<T>(path: string): Promise<T[]> {
  const pageSize = 500;
  const all: T[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await request<T[]>(path, { range: `${offset}-${offset + pageSize - 1}` });
    all.push(...(page || []));
    if (!page || page.length < pageSize) break;
  }
  return all;
}

const PRODUCT_SELECT = 'id,title,price,old_price,brand,description,category_id,category_review_status,stock,image_url,sizes,colors,variant_stock,is_flash_sale,flash_ends_at,avg_rating,review_count,is_active,created_at';
const PRODUCT_LIST_SELECT = 'id,title,price,old_price,brand,description,category_id,stock,image_url,sizes,colors,variant_stock,is_flash_sale,flash_ends_at,avg_rating,review_count';
// Keep the first paint small; fetch later catalogue pages only as needed.
export const INITIAL_PRODUCT_PAGE_SIZE = 12;
export const CATALOG_PAGE_SIZE = 60;

export async function fetchProductsByIds(productIds: string[]): Promise<Product[]> {
  const uniqueIds = [...new Set(productIds.filter(Boolean))];
  if (!uniqueIds.length) return [];

  // Fetch ranked search results in small batches instead of issuing one HTTP
  // request per product. Preserve the database relevance order returned by
  // the search RPC after the batched rows have been received.
  const chunks: string[][] = [];
  for (let offset = 0; offset < uniqueIds.length; offset += 100) {
    chunks.push(uniqueIds.slice(offset, offset + 100));
  }

  const batches = await Promise.all(chunks.map((chunk) => {
    const encodedIds = chunk
      .map((id) => `"${id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`)
      .join(',');
    return request<Product[]>(
      `/rest/v1/products?select=${PRODUCT_SELECT}&id=in.(${encodedIds})&is_active=eq.true`
    );
  }));

  const productsById = new Map<string, Product>();
  batches.flat().forEach((product) => productsById.set(product.id, product));
  return uniqueIds
    .map((id) => productsById.get(id))
    .filter((product): product is Product => Boolean(product));
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const rows = await request<Product[]>(
    `/rest/v1/products?select=${PRODUCT_SELECT}&id=eq.${encodeURIComponent(productId)}&is_active=eq.true&limit=1`
  );
  return rows?.[0] ?? null;
}

export async function fetchProductsPage(offset: number, limit = CATALOG_PAGE_SIZE, categoryId = 'all'): Promise<Product[]> {
  const safeOffset = Math.max(0, Math.floor(offset));
  const safeLimit = Math.min(CATALOG_PAGE_SIZE, Math.max(1, Math.floor(limit)));
  const categoryQuery = categoryId === 'all' ? '' : `&category_id=eq.${encodeURIComponent(categoryId)}`;
  // Apply category filtering in the database so unrelated catalogue rows are never downloaded.
  return request<Product[]>(
    `/rest/v1/products?select=${PRODUCT_LIST_SELECT}&is_active=eq.true${categoryQuery}&order=created_at.desc`,
    { range: `${safeOffset}-${safeOffset + safeLimit - 1}` }
  );
}

export async function fetchCategoryPreview(categoryId: string, limit = 4): Promise<Product[]> {
  const safeLimit = Math.min(4, Math.max(1, Math.floor(limit)));
  return request<Product[]>(
    `/rest/v1/products?select=${PRODUCT_LIST_SELECT}&is_active=eq.true&category_id=eq.${encodeURIComponent(categoryId)}&order=created_at.desc&limit=${safeLimit}`
  );
}

export async function fetchInitialProducts(): Promise<Product[]> {
  return fetchProductsPage(0, INITIAL_PRODUCT_PAGE_SIZE);
}

export async function fetchStoreData(): Promise<{
  settings: StoreSettings;
  toggles: FeatureToggles;
  categories: Category[];
  banners: Banner[];
  products: Product[];
}> {
  // Keep the initial store shell independent from the first product shelf.
  const [settingsRows, categories, banners] = await Promise.all([
    request<Array<{ id: string; data: Record<string, unknown> }>>('/rest/v1/settings?select=*'),
    request<Category[]>('/rest/v1/categories?select=*&order=sort_order.asc'),
    request<Banner[]>('/rest/v1/banners?select=*&order=sort_order.asc&limit=100'),
  ]);

  let settings: StoreSettings = { ...DEFAULT_SETTINGS };
  let toggles: FeatureToggles = { ...DEFAULT_TOGGLES };

  for (const row of settingsRows || []) {
    if (row.id === 'global_config' && row.data) {
      settings = { ...settings, ...(row.data as Partial<StoreSettings>) };
    } else if (row.id === 'feature_toggles' && row.data) {
      toggles = { ...toggles, ...(row.data as Partial<FeatureToggles>) };
    }
  }

  return {
    settings,
    toggles,
    categories: (categories || []).filter((c) => c.is_active !== false),
    banners: (banners || []).filter((b) => b.is_active !== false),
    products: [],
  };
}

export async function fetchCouponByCode(code: string): Promise<Coupon | null> {
  const rows = await request<Coupon[]>(
    `/rest/v1/coupons?select=*&code=eq.${encodeURIComponent(code.trim().toUpperCase())}&is_active=eq.true`
  );
  return rows?.[0] ?? null;
}

export async function fetchActiveCoupons(): Promise<Coupon[]> {
  try {
    const rows = await request<Coupon[]>(
      '/rest/v1/coupons?select=*&is_active=eq.true&order=created_at.desc&limit=8'
    );
    const now = Date.now();
    return (rows || []).filter((c) => {
      if (!c.code?.trim()) return false;
      if (c.expires_at && Date.parse(c.expires_at) < now) return false;
      if (c.usage_limit && Number(c.usage_limit) > 0 && Number(c.used_count ?? 0) >= Number(c.usage_limit)) {
        return false;
      }
      return true;
    });
  } catch {
    return [];
  }
}

export async function fetchProductGallery(productId: string): Promise<string[]> {
  const rows = await request<Array<{ image_gallery?: string[] | null }>>(
    `/rest/v1/products?select=image_gallery&id=eq.${encodeURIComponent(productId)}&limit=1`
  );
  return Array.isArray(rows?.[0]?.image_gallery) ? rows[0].image_gallery : [];
}

export async function fetchProductReviews(productId: string): Promise<Review[]> {
  return request<Review[]>(
    `/rest/v1/reviews?select=*&product_id=eq.${encodeURIComponent(productId)}&order=created_at.desc&limit=20`
  );
}

export async function submitProductReview(payload: {
  productId: string;
  userName: string;
  rating: number;
  text: string;
}): Promise<void> {
  await request('/rest/v1/rpc/submit_review_atomic', {
    method: 'POST',
    body: {
      p_product_id: payload.productId,
      p_user_name: payload.userName,
      p_rating: payload.rating,
      p_text: payload.text,
    },
  });
}

export async function placeOrder(payload: {
  customerName: string;
  phone: string;
  address: string;
  notes: string;
  zone: 'in' | 'out';
  deliveryCharge: number;
  tax: number;
  paymentMethod: string;
  trxId: string;
  couponCode: string;
  items: Array<{ id: string; qty: number; selectedSize: string; selectedColor: string }>;
}): Promise<{
  order_id: string;
  access_token?: string;
  total_amount?: number;
  delivery_charge?: number;
  discount?: number;
  items?: Array<{
    id?: string;
    title?: string;
    qty?: number;
    price?: number;
    selectedSize?: string;
    selectedColor?: string;
    imageUrl?: string;
  }>;
  created_at?: string;
  status?: string;
}> {
  return request<{
    order_id: string;
    access_token?: string;
    total_amount?: number;
    delivery_charge?: number;
    discount?: number;
    items?: Array<{
      id?: string;
      title?: string;
      qty?: number;
      price?: number;
      selectedSize?: string;
      selectedColor?: string;
      imageUrl?: string;
    }>;
    created_at?: string;
    status?: string;
  }>(
    '/rest/v1/rpc/place_order_with_guest_token',
    {
      method: 'POST',
      body: {
        p_customer_name: payload.customerName,
        p_phone: payload.phone,
        p_address: payload.address,
        p_notes: payload.notes,
        p_delivery_zone: payload.zone,
        p_delivery_charge: payload.deliveryCharge,
        p_tax: payload.tax,
        p_payment_method: payload.paymentMethod,
        p_trx_id: payload.trxId,
        p_coupon_code: payload.couponCode,
        p_items: payload.items,
      },
    }
  );
}

export async function fetchUserOrders(_userId: string): Promise<OrderRecord[]> {
  return fetchAllRows<OrderRecord>(
    `/rest/v1/rpc/get_my_orders_safe?select=*`
  );
}

export async function fetchGuestOrder(orderId: string, token: string): Promise<OrderRecord[]> {
  return request<OrderRecord[]>('/rest/v1/rpc/get_guest_orders_with_token', {
    method: 'POST',
    body: { p_order_id: orderId, p_access_token: token },
  });
}

export async function cancelOrder(orderId: string, guestToken?: string | null): Promise<void> {
  await request('/rest/v1/rpc/cancel_guest_order_with_token', {
    method: 'POST',
    body: { p_order_id: orderId, p_access_token: guestToken || null },
  });
}

export async function trackOrderByPhoneAndCode(phone: string, orderCode: string): Promise<OrderRecord[]> {
  return request<OrderRecord[]>('/rest/v1/rpc/track_order_by_phone_and_code', {
    method: 'POST',
    body: { p_phone: phone, p_order_code: orderCode },
  });
}

export async function signInWithEmail(email: string, password: string): Promise<StoredSession> {
  const data = await request<{
    access_token: string;
    refresh_token: string;
    expires_in: number;
    user: { id: string; email: string };
  }>('/auth/v1/token?grant_type=password', {
    method: 'POST',
    useAnon: true,
    body: { email, password },
  });

  const session: StoredSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
    user_id: data.user?.id || '',
    email: data.user?.email || email,
  };
  writeSession(session);
  return session;
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  name: string;
  phone: string;
}): Promise<{ session: StoredSession | null; needsConfirmation: boolean }> {
  const data = await request<{
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: { id: string; email: string };
  }>('/auth/v1/signup', {
    method: 'POST',
    useAnon: true,
    body: {
      email: params.email,
      password: params.password,
      data: { name: params.name, phone: params.phone },
    },
  });

  if (data.access_token && data.user?.id) {
    const session: StoredSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || '',
      expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
      user_id: data.user.id,
      email: data.user.email || params.email,
    };
    writeSession(session);
    return { session, needsConfirmation: false };
  }
  return { session: null, needsConfirmation: true };
}

export async function resetPassword(email: string): Promise<void> {
  await request('/auth/v1/recover', {
    method: 'POST',
    useAnon: true,
    body: { email },
  });
}

export function signOutSession(): void {
  writeSession(null);
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const rows = await request<UserProfile[]>(
    `/rest/v1/users?select=*&id=eq.${encodeURIComponent(userId)}`
  );
  return rows?.[0] ?? null;
}

export async function updateUserProfile(
  userId: string,
  payload: { name: string; phone: string; address: string }
): Promise<void> {
  await request(`/rest/v1/users?id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    prefer: 'return=representation',
    body: payload,
  });
}

export async function fetchChatUnread(userId: string): Promise<boolean> {
  const rows = await request<Array<{ unread_for_user?: boolean }>>(
    `/rest/v1/chats?select=unread_for_user&id=eq.${encodeURIComponent(userId)}&limit=1`
  );
  return Boolean(rows?.[0]?.unread_for_user);
}

export async function markChatRead(userId: string): Promise<void> {
  await request(`/rest/v1/chats?id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    prefer: 'return=representation',
    body: { unread_for_user: false },
  });
  await request(`/rest/v1/chat_messages?chat_id=eq.${encodeURIComponent(userId)}&sender_id=eq.admin&read_at=is.null`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { read_at: new Date().toISOString() },
  });
}

export async function fetchChatMessages(userId: string): Promise<ChatMessage[]> {
  return request<ChatMessage[]>(
    `/rest/v1/chat_messages?select=*&chat_id=eq.${encodeURIComponent(userId)}&order=timestamp.asc`
  );
}

export async function sendChatMessage(params: {
  userId: string;
  userName: string;
  phone: string;
  email: string;
  text: string;
  replyToId?: string | null;
}): Promise<void> {
  const now = new Date().toISOString();
  await request('/rest/v1/chats', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: {
      id: params.userId,
      user_id: params.userId,
      user_name: params.userName,
      phone: params.phone,
      email: params.email,
      last_message: params.text,
      unread_for_admin: true,
      unread_for_user: false,
      updated_at: now,
    },
  });
  await request('/rest/v1/chat_messages', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      chat_id: params.userId,
      sender_id: params.userId,
      text: params.text,
      reply_to_id: params.replyToId || null,
      timestamp: now,
    },
  });
}

export async function setChatPresence(params: { chatId: string; userId: string; role: 'customer' | 'staff'; online: boolean; typing?: boolean }): Promise<void> {
  const now = new Date();
  await request('/rest/v1/chat_presence?on_conflict=chat_id,user_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      chat_id: params.chatId,
      user_id: params.userId,
      role: params.role,
      is_online: params.online,
      typing_until: params.online && params.typing ? new Date(now.getTime() + 5000).toISOString() : null,
      last_seen_at: params.online ? null : now.toISOString(),
      updated_at: now.toISOString(),
    },
  });
}

export async function fetchChatPresence(chatId: string): Promise<Array<{ user_id: string; role: string; is_online: boolean; typing_until: string | null; last_seen_at: string | null }>> {
  return request(`/rest/v1/chat_presence?select=user_id,role,is_online,typing_until,last_seen_at&chat_id=eq.${encodeURIComponent(chatId)}`);
}

export async function fetchChatReactions(userId: string): Promise<Array<{ id: string; message_id: string; user_id: string; reaction: string }>> {
  return request(`/rest/v1/chat_message_reactions?select=id,message_id,user_id,reaction&chat_id=eq.${encodeURIComponent(userId)}&order=created_at.asc`);
}

export async function editOwnChatMessage(userId: string, messageId: string, text: string): Promise<void> {
  await request(`/rest/v1/chat_messages?id=eq.${encodeURIComponent(messageId)}&chat_id=eq.${encodeURIComponent(userId)}&sender_id=eq.${encodeURIComponent(userId)}&deleted_at=is.null`, {
    method: 'PATCH', prefer: 'return=minimal', body: { text, edited_at: new Date().toISOString() },
  });
}

export async function softDeleteOwnChatMessage(userId: string, messageId: string): Promise<void> {
  await request(`/rest/v1/chat_messages?id=eq.${encodeURIComponent(messageId)}&chat_id=eq.${encodeURIComponent(userId)}&sender_id=eq.${encodeURIComponent(userId)}&deleted_at=is.null`, {
    method: 'PATCH', prefer: 'return=minimal', body: { text: 'এই মেসেজটি মুছে ফেলা হয়েছে', deleted_at: new Date().toISOString() },
  });
}

export async function toggleChatReaction(params: { userId: string; messageId: string; reaction: string }): Promise<void> {
  const existing = await request<Array<{ id: string }>>(`/rest/v1/chat_message_reactions?select=id&chat_id=eq.${encodeURIComponent(params.userId)}&message_id=eq.${encodeURIComponent(params.messageId)}&user_id=eq.${encodeURIComponent(params.userId)}&reaction=eq.${encodeURIComponent(params.reaction)}&limit=1`);
  if (existing?.[0]?.id) {
    await request(`/rest/v1/chat_message_reactions?id=eq.${encodeURIComponent(existing[0].id)}`, { method: 'DELETE', prefer: 'return=minimal' });
  } else {
    await request('/rest/v1/chat_message_reactions', { method: 'POST', prefer: 'return=minimal', body: { chat_id: params.userId, message_id: params.messageId, user_id: params.userId, reaction: params.reaction } });
  }
}


export async function fetchStarredChatMessageIds(chatId: string, userId: string): Promise<string[]> {
  const rows = await request<Array<{ message_id: string }>>(
    `/rest/v1/chat_message_stars?select=message_id&chat_id=eq.${encodeURIComponent(chatId)}&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`
  );
  return (rows || []).map((row) => row.message_id).filter(Boolean);
}

export async function toggleChatMessageStar(params: { chatId: string; userId: string; messageId: string }): Promise<boolean> {
  const query = `chat_id=eq.${encodeURIComponent(params.chatId)}&user_id=eq.${encodeURIComponent(params.userId)}&message_id=eq.${encodeURIComponent(params.messageId)}&limit=1`;
  const existing = await request<Array<{ id: string }>>(`/rest/v1/chat_message_stars?select=id&${query}`);
  if (existing?.[0]?.id) {
    await request(`/rest/v1/chat_message_stars?id=eq.${encodeURIComponent(existing[0].id)}`, { method: 'DELETE', prefer: 'return=minimal' });
    return false;
  }
  await request('/rest/v1/chat_message_stars', {
    method: 'POST',
    prefer: 'return=minimal',
    body: { chat_id: params.chatId, user_id: params.userId, message_id: params.messageId },
  });
  return true;
}

export async function uploadChatAttachment(userId: string, file: File): Promise<string> {
  if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('ফাইল সর্বোচ্চ ২৫ MB হতে পারবে');
  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 100) || 'attachment';
  const path = userId + '/' + crypto.randomUUID() + '-' + safeName;
  const token = await getValidToken();
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/chat-attachments/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' },
    body: file,
  });
  if (!response.ok) throw new Error('ফাইল আপলোড করা যায়নি');
  return path;
}

export async function createChatAttachmentSignedUrl(path: string): Promise<string> {
  const result = await request<{ signedURL: string }>(`/storage/v1/object/sign/chat-attachments/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    body: { expiresIn: 3600 },
  });
  return result.signedURL.startsWith('http') ? result.signedURL : SUPABASE_URL + '/storage/v1' + result.signedURL;
}

export async function sendChatAttachment(params: {
  userId: string; userName: string; phone: string; email: string; file: File; path: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const type = params.file.type.startsWith('image/') ? 'image'
    : params.file.type.startsWith('video/') ? 'video'
    : params.file.type.startsWith('audio/') ? (params.file.name.startsWith('voice-note.') ? 'voice' : 'audio') : 'document';
  await request('/rest/v1/chats', {
    method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
    body: {
      id: params.userId, user_id: params.userId, user_name: params.userName,
      phone: params.phone, email: params.email, last_message: '📎 ' + params.file.name,
      unread_for_admin: true, unread_for_user: false, updated_at: now,
    },
  });
  await request('/rest/v1/chat_messages', {
    method: 'POST', prefer: 'return=representation',
    body: {
      chat_id: params.userId, sender_id: params.userId, text: '',
      message_type: type, attachment_path: params.path, attachment_name: params.file.name,
      attachment_mime: params.file.type || 'application/octet-stream',
      attachment_size: params.file.size, timestamp: now,
    },
  });
  await request(`/rest/v1/chats?id=eq.${encodeURIComponent(params.userId)}`, {
    method: 'PATCH', prefer: 'return=representation',
    body: {
      id: params.userId, user_id: params.userId, user_name: params.userName,
      phone: params.phone, email: params.email,
      last_message: '📎 ' + params.file.name, unread_for_admin: true,
      unread_for_user: false, updated_at: now,
    },
  });
}

export function subscribeStoreRealtime(
  userId: string | null,
  token: string | null,
  onTableChange: (table: string) => void
): () => void {
  let socket: WebSocket | null = null;
  let closed = false;
  let ref = 0;
  let heartbeatTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let attempt = 0;

  const connect = () => {
    if (closed) return;
    const wsUrl = `${SUPABASE_URL.replace('https://', 'wss://')}/realtime/v1/websocket?apikey=${SUPABASE_KEY}&vsn=1.0.0`;
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      return;
    }

    socket.onopen = () => {
      attempt = 0;
      const changes: Array<Record<string, string>> = [
        'products',
        'categories',
        'banners',
        'coupons',
        'settings',
        'reviews',
      ].map((table) => ({ event: '*', schema: 'public', table }));

      if (userId) {
        changes.push({ event: '*', schema: 'public', table: 'users', filter: `id=eq.${userId}` });
        changes.push({ event: '*', schema: 'public', table: 'chats', filter: `id=eq.${userId}` });
        changes.push({ event: '*', schema: 'public', table: 'chat_messages', filter: `chat_id=eq.${userId}` });
      }

      socket?.send(
        JSON.stringify({
          topic: 'realtime:public:mm-bazaar-web',
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { ack: false, self: false },
              presence: { key: '' },
              postgres_changes: changes,
            },
            access_token: token || SUPABASE_KEY,
          },
          ref: String(++ref),
        })
      );

      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      heartbeatTimer = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: String(++ref),
            })
          );
        }
      }, 25000);
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event === 'phx_error' || msg.event === 'phx_close') {
          scheduleReconnect();
          return;
        }
        const table = msg.payload?.data?.table || msg.payload?.data?.record?.table || '';
        if (table) onTableChange(table);
      } catch {
        // Ignore non-JSON heartbeat frames
      }
    };

    socket.onclose = () => {
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      if (!closed) scheduleReconnect();
    };
  };

  const scheduleReconnect = () => {
    if (closed || reconnectTimer) return;
    const delay = Math.min(30000, 1000 * Math.pow(2, Math.min(attempt, 5)));
    attempt += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  };

  connect();

  return () => {
    closed = true;
    if (heartbeatTimer) window.clearInterval(heartbeatTimer);
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    try {
      socket?.close(1000, 'unmounted');
    } catch {
      // Ignore close error
    }
  };
}


export async function searchProductIds(query: string, categoryId: string, minPrice: number, maxPrice: number): Promise<string[]> {
  const term = query.trim();
  if (term.length < 2) return [];

  // Read every ranked page so a growing catalogue never gets silently capped
  // at the first 500 matches.
  const pageSize = 500;
  const allRows: Array<{ product_id: string; relevance: number }> = [];
  for (let offset = 0; ; offset += pageSize) {
    const rows = await request<Array<{ product_id: string; relevance: number }>>(
      '/rest/v1/rpc/mmb_search_products',
      {
        method: 'POST',
        body: {
          p_query: term,
          p_limit: pageSize,
          p_offset: offset,
          p_category_id: categoryId === 'all' ? null : categoryId,
          p_min_price: minPrice > 0 ? minPrice : null,
          p_max_price: maxPrice < Number.MAX_SAFE_INTEGER ? maxPrice : null,
          p_in_stock_only: false,
        },
      }
    );

    const page = rows || [];
    allRows.push(...page);
    if (page.length < pageSize) break;
  }

  const bestRankById = new Map<string, number>();
  for (const row of allRows) {
    if (!row.product_id) continue;
    const score = Number(row.relevance || 0);
    const previous = bestRankById.get(row.product_id);
    if (previous === undefined || score > previous) bestRankById.set(row.product_id, score);
  }

  return [...bestRankById.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([productId]) => productId);
}
