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
  // Baby, kids and toys
  ['শিশু', 'শিশুদের', 'শিশুর', 'বাচ্চা', 'বাচ্চাদের', 'বেবি', 'নবজাতক', 'ছোটদের', 'baby', 'babies', 'child', 'children', 'kid', 'kids', 'toddler', 'infant', 'newborn', 'baccha', 'bachcha', 'shishu', 'sishu'],
  ['খেলনা', 'খেলনাগুলো', 'খেলার জিনিস', 'পুতুল', 'গাড়ির খেলনা', 'ব্লক', 'পাজল', 'toy', 'toys', 'plaything', 'doll', 'dolls', 'puzzle', 'blocks', 'remote control car', 'rc car', 'board game'],
  ['বেবি কেয়ার', 'শিশুর যত্ন', 'ডায়াপার', 'ডাইপার', 'ন্যাপি', 'ফিডার', 'দুধের বোতল', 'বেবি ওয়াইপস', 'বেবি লোশন', 'baby care', 'diaper', 'nappy', 'feeder', 'feeding bottle', 'baby bottle', 'wipes', 'baby lotion', 'stroller', 'প্র্যাম', 'প্রাম', 'car seat', 'baby carrier', 'বেবি ক্যারিয়ার', 'বেবি ব্যাগ'],
  ['বেবি পোশাক', 'শিশুর জামা', 'বাচ্চাদের জামা', 'বেবি ড্রেস', 'বেবি সেট', 'baby clothes', 'baby clothing', 'kids wear', 'kids clothing', 'newborn clothes', 'romper', 'onesie', 'bib', 'বডিস্যুট'],

  // Fashion and clothing
  ['জামা', 'কাপড়', 'কাপড়', 'পোশাক', 'শার্ট', 'টিশার্ট', 'টি শার্ট', 'টি-শার্ট', 'গেঞ্জি', 'প্যান্ট', 'ট্রাউজার', 'পাঞ্জাবি', 'হুডি', 'জ্যাকেট', 'কোট', 'শীতের কাপড়', 'shirt', 't-shirt', 'tshirt', 'polo', 'pant', 'pants', 'trouser', 'clothes', 'clothing', 'apparel', 'fashion wear', 'panjabi', 'jeans', 'hoodie', 'sweatshirt', 'jacket', 'coat', 'men', 'mens', 'gents'],
  ['শাড়ি', 'শাড়ী', 'শাড়ি', 'থ্রি পিস', 'থ্রিপিস', 'টু পিস', 'সালোয়ার কামিজ', 'কামিজ', 'বোরকা', 'বুরকা', 'হিজাব', 'নিকাব', 'কুর্তি', 'গাউন', 'মহিলা', 'মেয়ে', 'মেয়ে', 'নারী', 'women', 'womens', 'woman', 'lady', 'ladies', 'saree', 'sari', 'three piece', 'salwar kameez', 'kameez', 'abaya', 'burqa', 'borka', 'hijab', 'niqab', 'kurti', 'gown', 'dress', 'leggings'],
  ['জুতা', 'জুতো', 'স্যান্ডেল', 'স্লিপার', 'চটি', 'স্নিকার', 'বুট', 'মোজা', 'shoe', 'shoes', 'sandal', 'sandals', 'slipper', 'flip flop', 'sneaker', 'sneakers', 'footwear', 'boot', 'boots', 'loafer', 'socks'],
  ['ব্যাগ', 'স্কুল ব্যাগ', 'কলেজ ব্যাগ', 'হ্যান্ডব্যাগ', 'মানিব্যাগ', 'পার্স', 'ব্যাকপ্যাক', 'ট্রাভেল ব্যাগ', 'bag', 'bags', 'purse', 'backpack', 'wallet', 'handbag', 'school bag', 'laptop bag', 'travel bag', 'duffel'],
  ['বেল্ট', 'টাই', 'ক্যাপ', 'টুপি', 'হ্যাট', 'মাফলার', 'স্কার্ফ', 'গ্লাভস', 'belt', 'tie', 'cap', 'hat', 'scarf', 'muffler', 'gloves', 'accessories'],
  ['ঘড়ি', 'ঘড়ি', 'হাতঘড়ি', 'হাত ঘড়ি', 'স্মার্ট ঘড়ি', 'watch', 'watches', 'smartwatch', 'smart watch', 'clock', 'timepiece'],
  ['চশমা', 'সানগ্লাস', 'রোদচশমা', 'পাওয়ার চশমা', 'glass', 'glasses', 'sunglass', 'sunglasses', 'eyewear', 'spectacles', 'optical'],

  // Beauty, personal care and jewellery
  ['বিউটি', 'রূপচর্চা', 'প্রসাধনী', 'কসমেটিক্স', 'মেকআপ', 'ক্রিম', 'ত্বক', 'স্কিন কেয়ার', 'ফেসওয়াশ', 'ফেস ওয়াশ', 'লিপস্টিক', 'পাউডার', 'সানস্ক্রিন', 'beauty', 'skincare', 'skin care', 'cream', 'moisturizer', 'serum', 'cosmetic', 'cosmetics', 'makeup', 'facewash', 'face wash', 'lipstick', 'powder', 'sunscreen', 'foundation', 'concealer', 'mascara', 'eyeliner', 'nail polish'],
  ['চুলের যত্ন', 'চুল', 'শ্যাম্পু', 'কন্ডিশনার', 'হেয়ার অয়েল', 'চুলের তেল', 'হেয়ার ড্রায়ার', 'hair care', 'haircare', 'hair', 'shampoo', 'conditioner', 'hair oil', 'hair dryer', 'straightener', 'trimmer', 'comb', 'চিরুনি'],
  ['পারফিউম', 'সুগন্ধি', 'আতর', 'বডি স্প্রে', 'ডিওডোরেন্ট', 'পারফিউম স্প্রে', 'perfume', 'perfumes', 'fragrance', 'attar', 'body spray', 'deodorant', 'cologne', 'mist'],
  ['সাবান', 'বডি ওয়াশ', 'টুথপেস্ট', 'টুথব্রাশ', 'ব্রাশ', 'শেভিং', 'রেজর', 'personal care', 'soap', 'body wash', 'toothpaste', 'toothbrush', 'shaving', 'razor', 'grooming', 'sanitary'],
  ['গয়না', 'গয়না', 'গহনা', 'গহনা সামগ্রী', 'আংটি', 'চুড়ি', 'চুড়ি', 'চুরি', 'নেকলেস', 'কানের দুল', 'দুল', 'ব্রেসলেট', 'ব্রেসলেটের', 'ব্রেসলেটস', 'ব্রেসলেটটা', 'ব্রেসলেটটি', 'ব্রেসলেটগুলো', 'হাতের ব্রেসলেট', 'হাতের বালা', 'বালা', 'হাতের চুড়ি', 'কব্জির অলংকার', 'কবজির অলংকার', 'জুয়েলারি', 'জুয়েলারি', 'জুয়েলারী', 'জুয়েলারী', 'জুয়েলরি', 'jewel', 'jewels', 'jewelry', 'jewellery', 'jewlery', 'jwellery', 'ring', 'rings', 'necklace', 'necklaces', 'bangle', 'bangles', 'earring', 'earrings', 'bracelet', 'bracelets', 'braclet', 'braclets', 'bracelate', 'bracelat', 'bracellet', 'braslet', 'breslet', 'wristband', 'wrist band', 'wristlet', 'cuff bracelet', 'chain bracelet', 'charm bracelet', 'beaded bracelet', 'pendant'],

  // Phones, electronics, audio, computer and appliances
  ['মোবাইল', 'মুঠোফোন', 'ফোন', 'স্মার্টফোন', 'হ্যান্ডসেট', 'মোবাইল ফোন', 'mobile', 'mobiles', 'phone', 'phones', 'smartphone', 'smart phone', 'handset', 'cellphone', 'cell phone'],
  ['ইলেকট্রনিক্স', 'ইলেকট্রনিক', 'গ্যাজেট', 'ডিভাইস', 'যন্ত্র', 'electronics', 'electronic', 'gadget', 'gadgets', 'device', 'devices'],
  ['হেডফোন', 'হেডসেট', 'ইয়ারফোন', 'ইয়ারফোন', 'কানের ফোন', 'এয়ারবাড', 'এয়ারপড', 'ব্লুটুথ ইয়ারফোন', 'headphone', 'headphones', 'headset', 'earphone', 'earphones', 'earbuds', 'airbuds', 'airpods', 'bluetooth earphone', 'handsfree'],
  ['চার্জার', 'ফাস্ট চার্জার', 'অ্যাডাপ্টার', 'কেবল', 'ডাটা ক্যাবল', 'ইউএসবি', 'চার্জিং ক্যাবল', 'charger', 'fast charger', 'adapter', 'cable', 'data cable', 'usb cable', 'charging cable', 'type c', 'lightning cable'],
  ['স্পিকার', 'ব্লুটুথ স্পিকার', 'সাউন্ড বক্স', 'সাউন্ডবার', 'মাইক', 'মাইক্রোফোন', 'speaker', 'bluetooth speaker', 'sound box', 'soundbar', 'microphone', 'mic', 'woofer', 'subwoofer'],
  ['টিভি', 'টেলিভিশন', 'স্মার্ট টিভি', 'প্রজেক্টর', 'ক্যামেরা', 'সিসিটিভি', 'television', 'tv', 'smart tv', 'projector', 'camera', 'cctv', 'webcam', 'tripod'],
  ['কম্পিউটার', 'ল্যাপটপ', 'নোটবুক পিসি', 'ডেস্কটপ', 'মনিটর', 'কীবোর্ড', 'কিবোর্ড', 'মাউস', 'প্রিন্টার', 'কম্পিউটার অ্যাক্সেসরিজ', 'computer', 'laptop', 'notebook pc', 'desktop', 'monitor', 'keyboard', 'mouse', 'printer', 'computer accessories', 'ssd', 'hard disk', 'pendrive', 'usb drive', 'router'],
  ['হোম অ্যাপ্লায়েন্স', 'ঘরের যন্ত্রপাতি', 'গৃহস্থালি যন্ত্র', 'ফ্যান', 'ফ্রিজ', 'রেফ্রিজারেটর', 'এসি', 'এয়ার কন্ডিশনার', 'ওয়াশিং মেশিন', 'ভ্যাকুয়াম ক্লিনার', 'home appliance', 'home appliances', 'appliance', 'fan', 'fridge', 'refrigerator', 'ac', 'air conditioner', 'washing machine', 'vacuum cleaner'],
  ['লাইট', 'বাতি', 'বাল্ব', 'এলইডি', 'ল্যাম্প', 'টর্চ', 'ইমার্জেন্সি লাইট', 'lighting', 'light', 'lights', 'bulb', 'led', 'lamp', 'torch', 'emergency light', 'flashlight'],

  // Kitchen, home and lifestyle
  ['রান্না', 'কিচেন', 'রান্নাঘর', 'রান্নার জিনিস', 'হাঁড়ি', 'হাঁড়ি', 'পাতিল', 'কড়াই', 'কড়াই', 'ফ্রাইপ্যান', 'প্রেশার কুকার', 'kitchen', 'cook', 'cookware', 'utensil', 'utensils', 'pot', 'pan', 'frying pan', 'pressure cooker', 'saucepan', 'cooking set'],
  ['বোতল', 'পানির বোতল', 'পানির ফ্লাস্ক', 'থার্মোস', 'ফ্লাস্ক', 'জগ', 'গ্লাস', 'কাপ', 'মগ', 'bottle', 'water bottle', 'flask', 'thermos', 'jug', 'glass', 'cup', 'mug', 'tumbler'],
  ['ব্লেন্ডার', 'মিক্সার', 'মিক্সার গ্রাইন্ডার', 'জুসার', 'রাইস কুকার', 'কেটলি', 'টোস্টার', 'এয়ার ফ্রায়ার', 'blender', 'mixer', 'mixer grinder', 'juicer', 'rice cooker', 'kettle', 'toaster', 'air fryer', 'electric cooker'],
  ['ঘর', 'হোম', 'বাড়ি', 'বাড়ি', 'ঘরের জিনিস', 'গৃহসজ্জা', 'ঘর সাজানো', 'হোম ডেকর', 'home', 'living', 'home decor', 'homedecor', 'decor', 'decoration', 'household', 'interior'],
  ['আসবাব', 'আসবাবপত্র', 'ফার্নিচার', 'চেয়ার', 'চেয়ার', 'টেবিল', 'বিছানা', 'খাট', 'সোফা', 'আলমারি', 'furniture', 'chair', 'table', 'bed', 'sofa', 'wardrobe', 'cabinet', 'shelf', 'rack'],
  ['চাদর', 'বেডশিট', 'বিছানার চাদর', 'বালিশ', 'কম্বল', 'কাঁথা', 'পর্দা', 'কার্পেট', 'ম্যাট', 'bedsheet', 'bed sheet', 'pillow', 'blanket', 'quilt', 'curtain', 'carpet', 'mat', 'towel', 'towels', 'home textiles'],
  ['বাথরুম', 'বাথরুমের জিনিস', 'বাথ ম্যাট', 'শাওয়ার', 'bathroom', 'bath', 'bath mat', 'shower', 'bath accessories', 'soap dispenser'],

  // Food and grocery
  ['খাবার', 'খাদ্য', 'খাবারদাবার', 'ফুড', 'গ্রোসারি', 'মুদি', 'মুদি পণ্য', 'নিত্যপ্রয়োজনীয়', 'food', 'grocery', 'groceries', 'snack', 'snacks', 'food item', 'daily essentials'],
  ['চা', 'কফি', 'মধু', 'বিস্কুট', 'চকলেট', 'মিষ্টি', 'বাদাম', 'মসলা', 'মশলা', 'চাল', 'ডাল', 'tea', 'coffee', 'honey', 'biscuit', 'cookies', 'chocolate', 'sweets', 'nuts', 'spices', 'rice', 'lentil', 'dal'],
  ['পানীয়', 'জুস', 'শরবত', 'পানি', 'ড্রিংকস', 'beverage', 'beverages', 'juice', 'drink', 'drinks', 'water', 'syrup'],

  // Health, fitness and sports
  ['স্বাস্থ্য', 'হেলথ', 'ওয়েলনেস', 'সুস্থতা', 'মেডিকেল', 'প্রাথমিক চিকিৎসা', 'health', 'wellness', 'medical', 'first aid', 'healthcare'],
  ['ব্যায়াম', 'ব্যায়াম', 'ফিটনেস', 'জিম', 'শরীরচর্চা', 'যোগব্যায়াম', 'যোগা', 'fitness', 'gym', 'exercise', 'workout', 'yoga', 'training', 'sports'],
  ['খেলার সরঞ্জাম', 'খেলাধুলা', 'ক্রিকেট', 'ফুটবল', 'ব্যাট', 'বল', 'র‍্যাকেট', 'জার্সি', 'ক্রিকেট ব্যাট', 'football', 'cricket', 'bat', 'ball', 'racket', 'jersey', 'sports equipment', 'badminton', 'tennis'],
  ['জিমের জিনিস', 'ডাম্বেল', 'ওজন', 'রেজিস্ট্যান্স ব্যান্ড', 'যোগা ম্যাট', 'স্কিপিং রোপ', 'dumbbell', 'weights', 'resistance band', 'yoga mat', 'skipping rope', 'gym accessories'],

  // Education, office and creative
  ['খাতা', 'বই', 'কলম', 'পেন্সিল', 'রাবার', 'শার্পনার', 'স্টেশনারি', 'স্কুলের জিনিস', 'stationery', 'book', 'books', 'pen', 'pencil', 'notebook', 'copy', 'eraser', 'sharpener', 'school supplies'],
  ['অফিস', 'অফিসের জিনিস', 'ফাইল', 'ফোল্ডার', 'কাগজ', 'প্রিন্টার পেপার', 'office', 'office supplies', 'file', 'folder', 'paper', 'printer paper', 'organizer'],
  ['আর্ট', 'ড্রয়িং', 'আঁকার জিনিস', 'রং', 'তুলি', 'ক্রাফট', 'art', 'drawing', 'paint', 'brush', 'craft', 'color pencil', 'marker'],

  // Automotive, pets, travel and gifts
  ['গাড়ি', 'গাড়ি', 'মোটরগাড়ি', 'মোটরসাইকেল', 'মোটর সাইকেল', 'বাইক', 'কার', 'গাড়ির জিনিস', 'গাড়ির অ্যাক্সেসরিজ', 'car', 'vehicle', 'automotive', 'motorcycle', 'motorbike', 'bike', 'car accessories', 'helmet', 'হেলমেট'],
  ['পোষা প্রাণী', 'পোষা পশু', 'বিড়াল', 'বিড়াল', 'কুকুর', 'পাখি', 'মাছ', 'পোষা প্রাণীর খাবার', 'pet', 'pets', 'cat', 'cats', 'dog', 'dogs', 'bird', 'fish', 'pet food', 'pet supplies', 'litter'],
  ['ভ্রমণ', 'ট্রাভেল', 'লাগেজ', 'স্যুটকেস', 'ট্রলি ব্যাগ', 'ভ্রমণের ব্যাগ', 'travel', 'luggage', 'suitcase', 'trolley', 'trolley bag', 'travel bag', 'passport holder', 'neck pillow'],
  ['উপহার', 'গিফট', 'উপহার সামগ্রী', 'জন্মদিন', 'বিবাহবার্ষিকী', 'বিশেষ উপলক্ষ', 'gift', 'gifts', 'present', 'birthday', 'anniversary', 'occasion', 'gift set'],
];

const SEARCH_STOP_WORDS = new Set([
  'পণ্য', 'পন্য', 'জিনিস', 'দেখাও', 'দেখান', 'চাই', 'কিনব', 'কিনতে', 'হবে', 'আছে', 'দাম',
  'product', 'products', 'item', 'items', 'show', 'find', 'search', 'want', 'need', 'buy', 'for', 'the', 'and',
]);

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ড়/g, 'ড়')
    .replace(/ঢ়/g, 'ঢ়')
    .replace(/য়/g, 'য়')
    .replace(/[০-৯]/g, (digit) => String('০১২৩৪৫৬৭৮৯'.indexOf(digit)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesProductSearch(rawQuery: string, searchableFields: Array<string | null | undefined>): boolean {
  const canonicalize = (value: string) => normalizeSearchText(value)
    .replace(/বোরকা/g, 'বোরখা')
    .replace(/বোরখা/g, 'বোরখা')
    .replace(/পাঞ্জাবী/g, 'পাঞ্জাবি')
    .replace(/পাঞ্জাবি/g, 'পাঞ্জাবি')
    .replace(/ঘড়ি/g, 'ঘড়ি')
    .replace(/ঘড়ি/g, 'ঘড়ি');
  const query = canonicalize(rawQuery);
  if (!query) return false;
  const haystack = canonicalize(searchableFields.filter(Boolean).join(' '));
  if (!haystack) return false;
  const terms = query.split(' ').filter((term) => term.length > 1);
  return terms.length > 0 && terms.every((term) => haystack.includes(term));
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
