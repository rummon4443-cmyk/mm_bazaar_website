import type { Coupon, Product } from '../types/store';

export function formatMoney(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '0';
  return Math.round(num).toLocaleString('en-US');
}

export function getOldPrice(product: Product): number {
  const raw = product.old_price ?? product.oldPrice ?? 0;
  return Number(raw) > 0 ? Number(raw) : 0;
}

export function getDiscountPercent(product: Product): number {
  const oldPrice = getOldPrice(product);
  const price = Number(product.price ?? 0);
  if (oldPrice <= price || oldPrice <= 0) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export function getAvailableStock(product: Product, size = '', color = ''): number {
  const vs = product.variant_stock;
  if (vs && typeof vs === 'object') {
    const entries = Object.entries(vs);
    if (size || color) {
      const exactKey = `${size}|${color}`;
      if (exactKey in vs) return Number(vs[exactKey] ?? 0);
      const matching = entries.filter(([key]) => {
        const [kSize = '', kColor = ''] = key.split('|');
        const sizeMatch = !size || kSize === size;
        const colorMatch = !color || kColor === color;
        return sizeMatch && colorMatch;
      });
      if (matching.length > 0) {
        return matching.reduce((sum, [, qty]) => sum + Math.max(0, Number(qty ?? 0)), 0);
      }
    }
    const totalVariant = entries.reduce((sum, [, qty]) => sum + Math.max(0, Number(qty ?? 0)), 0);
    if (entries.length > 0) return totalVariant;
  }
  return Math.max(0, Number(product.stock ?? 0));
}

export function getProductGallery(product: Product): string[] {
  const urls: string[] = [];
  if (product.image_url?.trim()) urls.push(product.image_url.trim());
  if (Array.isArray(product.image_gallery)) {
    for (const img of product.image_gallery) {
      if (typeof img === 'string' && img.trim() && !urls.includes(img.trim())) {
        urls.push(img.trim());
      }
    }
  }
  return urls;
}

export function calculateCouponDiscount(subtotal: number, coupon: Coupon): number {
  let discount =
    coupon.type === 'percent'
      ? Math.round((subtotal * Number(coupon.value ?? 0)) / 100)
      : Number(coupon.value ?? 0);
  if (coupon.max_discount !== null && coupon.max_discount !== undefined && Number(coupon.max_discount) > 0) {
    discount = Math.min(discount, Number(coupon.max_discount));
  }
  return Math.max(0, Math.min(discount, subtotal));
}

export function formatCountdown(targetIsoList: Array<string | null | undefined>, nowMs: number): string | null {
  const validTargets = targetIsoList
    .map((iso) => (iso ? Date.parse(iso) : NaN))
    .filter((ms) => Number.isFinite(ms) && ms > nowMs);
  if (validTargets.length === 0) return null;
  const nearest = Math.min(...validTargets);
  const diffSec = Math.max(0, Math.floor((nearest - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return days > 0 ? `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

export function formatOrderDate(raw?: string | null): string {
  if (!raw) return '—';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
  return date.toLocaleDateString('bn-BD', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const SMART_SEARCH_SYNONYMS: string[][] = [
  ['শিশু', 'শিশুদের', 'শিশুর', 'বাচ্চা', 'বাচ্চাদের', 'বেবি', 'নবজাতক', 'ছোটদের', 'baby', 'babies', 'child', 'children', 'kid', 'kids', 'toddler', 'infant', 'newborn', 'baccha', 'bachcha', 'shishu', 'sishu'],
  ['খেলনা', 'খেলনাগুলো', 'toy', 'toys', 'plaything', 'doll', 'puzzle', 'খেলার জিনিস'],
  ['বেবি কেয়ার', 'শিশুর যত্ন', 'ডায়াপার', 'ডাইপার', 'ন্যাপি', 'ফিডার', 'দুধের বোতল', 'baby care', 'diaper', 'nappy', 'feeder', 'feeding bottle', 'baby bottle', 'stroller', 'প্র্যাম', 'প্রাম', 'car seat', 'baby carrier'],
  ['ঘড়ি', 'ঘড়ি', 'watch', 'watches', 'smartwatch', 'clock', 'timepiece'],
  ['জুতা', 'স্যান্ডেল', 'স্নিকার', 'shoe', 'shoes', 'sandal', 'sandals', 'sneaker', 'footwear', 'boot', 'loafer'],
  ['চশমা', 'সানগ্লাস', 'glass', 'glasses', 'sunglass', 'sunglasses', 'eyewear'],
  ['পারফিউম', 'সুগন্ধি', 'আতর', 'বডি স্প্রে', 'perfume', 'perfumes', 'fragrance', 'attar', 'spray', 'cologne'],
  ['ব্যাগ', 'মানিব্যাগ', 'পার্স', 'ব্যাকপ্যাক', 'bag', 'bags', 'purse', 'backpack', 'wallet', 'handbag'],
  ['জামা', 'শার্ট', 'টিশার্ট', 'টি-শার্ট', 'গেঞ্জি', 'প্যান্ট', 'পাঞ্জাবি', 'হুডি', 'shirt', 't-shirt', 'tshirt', 'polo', 'pant', 'pants', 'panjabi', 'jeans', 'hoodie', 'shacket', 'men', 'mens'],
  ['শাড়ি', 'শাড়ী', 'শাড়ি', 'থ্রি পিস', 'বোরকা', 'হিজাব', 'কুর্তি', 'মহিলা', 'মেয়ে', 'মেয়ে', 'women', 'womens', 'lady', 'ladies', 'saree', 'kurti', 'borka', 'hijab', 'dress'],
  ['বিউটি', 'ক্রিম', 'ত্বক', 'মেকআপ', 'লিপস্টিক', 'ফেসওয়াশ', 'beauty', 'skin', 'skincare', 'cream', 'serum', 'cosmetic', 'cosmetics', 'makeup', 'facewash'],
  ['গয়না', 'গয়না', 'গহনা', 'আংটি', 'চুড়ি', 'চুরি', 'নেকলেস', 'jewel', 'jewelry', 'jewellery', 'gold', 'ring', 'necklace', 'bangle', 'earring'],
  ['মোবাইল', 'ফোন', 'ইলেকট্রনিক্স', 'হেডফোন', 'এয়ারবাড', 'চার্জার', 'mobile', 'phone', 'electronic', 'electronics', 'gadget', 'gadgets', 'headphone', 'earbuds', 'airpods', 'charger', 'speaker'],
  ['খাতা', 'বই', 'কলম', 'স্টেশনারি', 'stationery', 'book', 'books', 'pen', 'notebook'],
  ['রান্না', 'কিচেন', 'বোতল', 'ফ্লাস্ক', 'kitchen', 'cook', 'cookware', 'utensil', 'bottle', 'flask', 'blender'],
  ['ঘর', 'হোম', 'লাইট', 'ল্যাম্প', 'চাদর', 'home', 'living', 'decor', 'furniture', 'lamp', 'bedsheet', 'textiles'],
  ['খাবার', 'ফুড', 'গ্রোসারি', 'food', 'grocery', 'snack', 'honey', 'tea'],
  ['ব্যায়াম', 'ব্যায়াম', 'স্বাস্থ্য', 'ফিটনেস', 'health', 'fitness', 'gym'],
  ['কম্পিউটার', 'ল্যাপটপ', 'অফিস', 'computer', 'laptop', 'office', 'keyboard', 'mouse', 'printer'],
  ['গাড়ি', 'গাড়ি', 'মোটরসাইকেল', 'বাইক', 'কার', 'car', 'vehicle', 'automotive', 'motorcycle', 'bike'],
  ['পোষা প্রাণী', 'বিড়াল', 'বিড়াল', 'কুকুর', 'pet', 'pets', 'cat', 'dog'],
  ['ভ্রমণ', 'লাগেজ', 'ট্রাভেল', 'travel', 'luggage', 'suitcase', 'trolley'],
  ['উপহার', 'গিফট', 'জন্মদিন', 'gift', 'gifts', 'birthday', 'occasion'],
];

const SEARCH_STOP_WORDS = new Set([
  'পণ্য', 'পন্য', 'জিনিস', 'দেখাও', 'দেখান', 'চাই', 'কিনব', 'কিনতে', 'হবে', 'আছে', 'দাম',
  'product', 'products', 'item', 'items', 'show', 'find', 'search', 'want', 'need', 'buy', 'for', 'the', 'and',
]);

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ড়ঢ়য়]/g, (char) => ({ 'ড়': 'ড়', 'ঢ়': 'ঢ়', 'য়': 'য়' }[char] || char))
    .replace(/[০-৯]/g, (digit) => String('০১২৩৪৫৬৭৮৯'.indexOf(digit)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function expandSmartSearchTokens(rawQuery: string): string[] {
  const normalized = normalizeSearchText(rawQuery);
  if (!normalized) return [];
  const queryWords = normalized.split(' ').filter((word) => word.length > 1 && !SEARCH_STOP_WORDS.has(word));
  const tokens = new Set<string>([normalized, ...queryWords]);
  for (const group of SMART_SEARCH_SYNONYMS) {
    const normalizedGroup = group.map(normalizeSearchText);
    const matched = normalizedGroup.some((term) =>
      normalized.includes(term) ||
      term.split(' ').some((part) => part.length > 2 && queryWords.some((word) =>
        word === part || word.startsWith(part) || part.startsWith(word)
      ))
    );
    if (matched) {
      for (const term of normalizedGroup) {
        for (const word of term.split(' ')) {
          if (word.length > 1) tokens.add(word);
        }
      }
    }
  }
  return Array.from(tokens);
}

export function scoreProductSearch(
  rawQuery: string,
  searchableFields: Array<string | null | undefined>
): number {
  const query = normalizeSearchText(rawQuery);
  if (!query) return 1;
  const haystack = normalizeSearchText(searchableFields.filter(Boolean).join(' '));
  if (!haystack) return 0;

  let score = haystack.includes(query) ? 30 : 0;
  const queryWords = query.split(' ').filter((word) => word.length > 1 && !SEARCH_STOP_WORDS.has(word));
  const expanded = expandSmartSearchTokens(query).filter((word) => !SEARCH_STOP_WORDS.has(word));
  const haystackWords = new Set(haystack.split(' '));

  for (const word of queryWords) {
    if (haystack.includes(word)) score += 8;
    else if ([...haystackWords].some((candidate) => candidate.startsWith(word) || (word.length >= 4 && word.startsWith(candidate)))) score += 4;
  }

  const synonymGroups = SMART_SEARCH_SYNONYMS.filter((group) =>
    group.some((term) => expanded.includes(normalizeSearchText(term)))
  );
  for (const group of synonymGroups) {
    const found = group.some((term) => {
      const normalized = normalizeSearchText(term);
      return normalized.length > 1 && (haystack.includes(normalized) || normalized.split(' ').some((part) => haystackWords.has(part)));
    });
    if (found) score += 12;
  }

  if (score === 0) {
    const compactQuery = query.replace(/\s/g, '');
    const compactHaystack = haystack.replace(/\s/g, '');
    if (compactQuery.length >= 4 && compactHaystack.includes(compactQuery.slice(0, Math.max(3, compactQuery.length - 1)))) {
      score = 2;
    }
  }
  return score;
}

const CATEGORY_BN_MAP: Record<string, string> = {
  'shoes & sandals': 'জুতা ও স্যান্ডেল',
  'home & living': 'হোম ও লিভিং',
  sunglasses: 'সানগ্লাস',
  perfumes: 'পারফিউম ও সুগন্ধি',
  stationery: 'স্টেশনারি',
  'beauty & cosmetics': 'বিউটি ও কসমেটিক্স',
  'kitchen items': 'কিচেন সামগ্রী',
  watches: 'হাতঘড়ি',
  'man fashion': 'পুরুষদের ফ্যাশন',
  'home textiles': 'হোম টেক্সটাইল',
  'women fashion': 'নারীদের ফ্যাশন',
  jewelry: 'গহনা',
  electronics: 'ইলেকট্রনিক্স',
  'bags & wallets': 'ব্যাগ ও মানিব্যাগ',
  'mobile & accessories': 'মোবাইল অ্যাক্সেসরিজ',
  'skin care': 'স্কিন কেয়ার',
  'baby fashion': 'বেবি ফ্যাশন',
  'sports & fitness': 'খেলাধুলা ও ফিটনেস',
  'gym accessories': 'খেলাধুলা ও ফিটনেস',
  'baby gear & accessories': 'বেবি গিয়ার ও অ্যাক্সেসরিজ',
  'personal care appliances': 'ব্যক্তিগত যত্নের যন্ত্রপাতি',
  'health & wellness': 'স্বাস্থ্য ও সুস্থতা',
  'home appliances': 'গৃহস্থালি যন্ত্রপাতি',
  'lighting & outdoor': 'লাইটিং ও আউটডোর',
  'audio & video': 'অডিও ও ভিডিও',
  'computer & office': 'কম্পিউটার ও অফিস',
  'toys & games': 'খেলনা ও গেমস',
  'travel & luggage': 'ভ্রমণ ও লাগেজ',
  'automotive accessories': 'গাড়ির অ্যাক্সেসরিজ',
  'pet supplies': 'পোষা প্রাণীর সামগ্রী',
  'gifts & occasions': 'উপহার ও বিশেষ উপলক্ষ',
  'hair care': 'চুলের যত্ন',
  'books & learning': 'বই ও শিক্ষা',
};

export function localizeCategoryName(name: string): string {
  const trimmed = name.trim();
  return CATEGORY_BN_MAP[trimmed.toLowerCase()] ?? trimmed;
}

export function statusLabelBn(status: string): string {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'অর্ডার গৃহীত';
    case 'confirmed':
      return 'কনফার্মড';
    case 'processing':
      return 'প্রস্তুত হচ্ছে';
    case 'shipped':
      return 'কুরিয়ারে পাঠানো হয়েছে';
    case 'delivered':
      return 'ডেলিভারি সম্পন্ন';
    case 'cancelled':
      return 'বাতিল';
    default:
      return status;
  }
}
