import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Mic,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Truck,
  WifiOff,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type {
  Banner,
  CartLine,
  Category,
  Coupon,
  FeatureToggles,
  Product,
  SortMode,
  StoreSettings,
  ToastMessage,
  UserProfile,
} from './types/store';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TOGGLES,
  fetchActiveCoupons,
  fetchChatUnread,
  fetchStoreData,
  fetchRemainingProducts,
  fetchUserProfile,
  getStoredAuthUser,
  searchProductIds,
  signOutSession,
  subscribeStoreRealtime,
} from './services/supabase';
import {
  formatCountdown,
  formatMoney,
  getAvailableStock,
  getDiscountPercent,
  localizeCategoryName,
} from './utils/format';
import { Header } from './components/Header';
import { HeroShowcase } from './components/HeroShowcase';
import { ProductCard } from './components/ProductCard';
const ProductDetailModal = lazy(() => import('./components/ProductDetailModal').then((m) => ({ default: m.ProductDetailModal })));
const CartDrawer = lazy(() => import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer })));
const OrdersModal = lazy(() => import('./components/OrdersModal').then((m) => ({ default: m.OrdersModal })));
const AccountModal = lazy(() => import('./components/AccountModal').then((m) => ({ default: m.AccountModal })));
const WishlistDrawer = lazy(() => import('./components/WishlistDrawer').then((m) => ({ default: m.WishlistDrawer })));
const SupportChatDrawer = lazy(() => import('./components/SupportChatDrawer').then((m) => ({ default: m.SupportChatDrawer })));
const CategoryExplorerModal = lazy(() => import('./components/CategoryExplorerModal').then((m) => ({ default: m.CategoryExplorerModal })));
import { MobileBottomNav } from './components/MobileBottomNav';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/Toast';
import { SafeImage } from './components/SafeImage';
import { DebouncedSearchInput } from './components/DebouncedSearchInput';
import type { ReceiptData } from './components/PrintableReceiptModal';
const PrintableReceiptModal = lazy(() => import('./components/PrintableReceiptModal').then((m) => ({ default: m.PrintableReceiptModal })));
import { useVoiceSearch } from './hooks/useVoiceSearch';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const STORAGE_CART = 'mmb_web_cart_v1';
const STORAGE_WISHLIST = 'mmb_web_wishlist_v1';
const STORAGE_GUEST_ORDERS = 'mmb_web_guest_orders_v1';
const STORAGE_GUEST_TOKENS = 'mmb_web_guest_tokens_v1';
const STORAGE_RECENT_SEARCH = 'mmb_web_recent_searches_v1';
const STORAGE_RECENT_PRODUCTS = 'mmb_web_recent_products_v1';
const STORAGE_THEME = 'mmb_web_theme_v1';

const PAGE_SIZE = 12;

type MainPage = 'home' | 'catalog' | 'cart' | 'wishlist' | 'profile';

function pageFromPath(pathname: string): MainPage {
  if (/^\/catalog\/?$/.test(pathname)) return 'catalog';
  if (/^\/bag\/?$/.test(pathname)) return 'cart';
  if (/^\/wishlist\/?$/.test(pathname)) return 'wishlist';
  if (/^\/profile\/?$/.test(pathname)) return 'profile';
  return 'home';
}

const PAGE_PATHS: Record<MainPage, string> = {
  home: '/',
  catalog: '/catalog/',
  cart: '/bag/',
  wishlist: '/wishlist/',
  profile: '/profile/',
};

function categorySlug(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function productSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'item';
}

function fitSeoTitle(value: string, max = 60): string {
  const title = value.trim();
  return title.length <= max ? title : `${title.slice(0, max - 1).trimEnd()}…`;
}

function productPath(product: Product): string {
  return `/product/${encodeURIComponent(product.id)}/${productSlug(product.title)}/`;
}

type AnalyticsWindow = Window & {
  gtag?: (command: string, eventName: string, params?: Record<string, unknown>) => void;
};

function trackStoreEvent(eventName: string, params: Record<string, unknown>) {
  const analyticsWindow = window as AnalyticsWindow;
  analyticsWindow.gtag?.('event', eventName, params);
}

export default function App() {
  const [activePage, setActivePage] = useState<MainPage>(() => pageFromPath(window.location.pathname));
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME) === 'dark';
    } catch {
      return false;
    }
  });

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const lastTrackedPageRef = useRef('');
  const storeLoadSequenceRef = useRef(0);
  const [toggles, setToggles] = useState<FeatureToggles>(DEFAULT_TOGGLES);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeCoupons, setActiveCoupons] = useState<Coupon[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const isOnline = useOnlineStatus();

  // Catalog Filters & Search
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Defer expensive catalog filtering so typing stays responsive on slower phones.
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [rankedSearchIds, setRankedSearchIds] = useState<string[] | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_RECENT_SEARCH) || '[]');
    } catch {
      return [];
    }
  });
  const [recentProductIds, setRecentProductIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_RECENT_PRODUCTS) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [filterBarOpen, setFilterBarOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  // Local Persistent State
  const [cart, setCart] = useState<Record<string, CartLine>>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_CART) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_WISHLIST) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [guestOrderIds, setGuestOrderIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_GUEST_ORDERS) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [guestOrderTokens, setGuestOrderTokens] = useState<Record<string, string>>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_GUEST_TOKENS) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });

  // Auth & Profile State
  const [authUser, setAuthUser] = useState(() => getStoredAuthUser());
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);

  // Overlays & Modals
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(() => pageFromPath(window.location.pathname) === 'cart');
  const [cartInitialStep, setCartInitialStep] = useState<'cart' | 'checkout'>('cart');
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersTab, setOrdersTab] = useState<'orders' | 'track'>('orders');
  const [accountOpen, setAccountOpen] = useState(() => pageFromPath(window.location.pathname) === 'profile');
  const [wishlistOpen, setWishlistOpen] = useState(() => pageFromPath(window.location.pathname) === 'wishlist');
  const [supportOpen, setSupportOpen] = useState(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState(() => pageFromPath(window.location.pathname) === 'catalog');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [chatRefreshSignal, setChatRefreshSignal] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showScrollTop, setShowScrollTop] = useState(false);

  const catalogSectionRef = useRef<HTMLElement | null>(null);
  const categoryRouteSyncReady = useRef(false);
  const productReturnPathRef = useRef('/');

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_THEME, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  // Persist local collections
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WISHLIST, JSON.stringify(wishlistIds));
    } catch {
      // Ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GUEST_ORDERS, JSON.stringify(guestOrderIds));
      localStorage.setItem(STORAGE_GUEST_TOKENS, JSON.stringify(guestOrderTokens));
    } catch {
      // Ignore
    }
  }, [guestOrderIds, guestOrderTokens]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_PRODUCTS, JSON.stringify(recentProductIds));
    } catch {
      // Ignore
    }
  }, [recentProductIds]);

  // Keep the global app from re-rendering every second when no timed flash sale exists.
  const hasTimedFlashSale = toggles.f_s_flash_sale && products.some(
    (product) => product.is_flash_sale && product.flash_ends_at && Date.parse(product.flash_ends_at) > Date.now()
  );

  useEffect(() => {
    if (!hasTimedFlashSale) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasTimedFlashSale]);

  // Scroll-to-top button visibility
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const loadStore = useCallback(async (silent = false) => {
    const loadSequence = ++storeLoadSequenceRef.current;
    if (!silent) setLoadingStore(true);
    setStoreError(null);
    setLoadingMoreProducts(false);
    try {
      const couponsRequest = fetchActiveCoupons();
      const data = await fetchStoreData();
      if (loadSequence !== storeLoadSequenceRef.current) return;
      setSettings(data.settings);
      setToggles(data.toggles);
      setCategories(data.categories);
      setBanners(data.banners);
      void couponsRequest.then(setActiveCoupons);
      const hideOutOfStock = data.toggles.f_s_hide_out_stock;
      const firstProducts = hideOutOfStock
        ? data.products.filter((p) => getAvailableStock(p) > 0)
        : data.products;
      setProducts(firstProducts);
      setLoadingMoreProducts(true);

      // Render the first product batch immediately, then hydrate the rest in small pages.
      void fetchRemainingProducts((page) => {
        if (loadSequence !== storeLoadSequenceRef.current) return;
        const activePage = hideOutOfStock
          ? page.filter((p) => getAvailableStock(p) > 0)
          : page;
        setProducts((current) => {
          const knownIds = new Set(current.map((product) => product.id));
          return [...current, ...activePage.filter((product) => !knownIds.has(product.id))];
        });
      }).catch(() => {
        // Keep the already-rendered catalog usable; a later Realtime refresh can retry missing pages.
      }).finally(() => {
        if (loadSequence === storeLoadSequenceRef.current) setLoadingMoreProducts(false);
      });
    } catch (err) {
      if (loadSequence === storeLoadSequenceRef.current) {
        setStoreError(err instanceof Error ? err.message : 'স্টোরের তথ্য লোড করা যায়নি');
      }
    } finally {
      if (loadSequence === storeLoadSequenceRef.current && !silent) setLoadingStore(false);
    }
  }, []);

  const refreshUnreadChat = useCallback(async (uid: string | null) => {
    if (!uid) {
      setHasUnreadChat(false);
      return;
    }
    try {
      const unread = await fetchChatUnread(uid);
      setHasUnreadChat(unread);
    } catch {
      // Ignore transient chat badge fetch error
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const stored = getStoredAuthUser();
    setAuthUser(stored);
    if (!stored.userId) {
      setUserProfile(null);
      setHasUnreadChat(false);
      return;
    }
    try {
      const profile = await fetchUserProfile(stored.userId);
      if (profile?.is_blocked) {
        signOutSession();
        setAuthUser({ userId: null, email: null, token: null });
        setUserProfile(null);
        setHasUnreadChat(false);
        notify('আপনার অ্যাকাউন্টটি ব্লক করা হয়েছে', 'error');
        return;
      }
      setUserProfile(profile);
      refreshUnreadChat(stored.userId);
    } catch {
      // Retain existing profile state on transient error
    }
  }, [notify, refreshUnreadChat]);

  useEffect(() => {
    loadStore();
    refreshProfile();
  }, [loadStore, refreshProfile]);

  // Track each distinct SPA page location once, including product and category navigation.
  useEffect(() => {
    const pageLocation = window.location.pathname + window.location.search;
    if (lastTrackedPageRef.current === pageLocation) return;
    lastTrackedPageRef.current = pageLocation;
    trackStoreEvent('page_view', {
      page_location: window.location.href,
      page_path: pageLocation,
      page_title: document.title,
    });
  }, [activeProduct?.id, categoryFilter]);

  const navigatePage = useCallback((page: MainPage, replace = false) => {
    const nextPath = PAGE_PATHS[page];
    if (window.location.pathname !== nextPath) {
      const method = replace ? 'replaceState' : 'pushState';
      window.history[method]({ ...(window.history.state || {}), mmbPage: page }, '', nextPath);
    }
    setActivePage(page);
    setCatalogModalOpen(page === 'catalog');
    setCartOpen(page === 'cart');
    setWishlistOpen(page === 'wishlist');
    setAccountOpen(page === 'profile');
    if (page === 'cart') setCartInitialStep('cart');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAccount = useCallback(() => navigatePage('profile'), [navigatePage]);
  const closeAccount = useCallback(() => navigatePage('home', true), [navigatePage]);

  // Keep all five section routes in sync with browser Back/Forward.
  useEffect(() => {
    const handlePagePopState = () => {
      const page = pageFromPath(window.location.pathname);
      setActivePage(page);
      setCatalogModalOpen(page === 'catalog');
      setCartOpen(page === 'cart');
      setWishlistOpen(page === 'wishlist');
      setAccountOpen(page === 'profile');
    };
    window.addEventListener('popstate', handlePagePopState);
    return () => window.removeEventListener('popstate', handlePagePopState);
  }, []);

  // Open product with a shareable, crawlable product URL.
  const openProduct = useCallback((product: Product) => {
    const currentPath = window.location.pathname;
    const isProductPath = currentPath.startsWith('/product/');
    if (!isProductPath) productReturnPathRef.current = currentPath + window.location.search;
    const nextPath = productPath(product);
    if (currentPath !== nextPath) {
      if (isProductPath) window.history.replaceState(null, '', nextPath);
      else window.history.pushState(null, '', nextPath);
    }
    setActiveProduct(product);
    trackStoreEvent('view_item', {
      currency: 'BDT',
      value: Number(product.price) || 0,
      items: [{
        item_id: product.id,
        item_name: product.title,
        item_brand: product.brand || undefined,
        price: Number(product.price) || 0,
        quantity: 1,
      }],
    });
    setRecentProductIds((prev) =>
      [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6)
    );
  }, []);

  // Resolve direct product URLs and retain legacy ?p= links.
  useEffect(() => {
    if (products.length === 0) return;
    const match = window.location.pathname.match(/^\/product\/([^/]+)(?:\/[^/]+)?\/?$/);
    const params = new URLSearchParams(window.location.search);
    let pid: string | null = null;
    if (match) {
      try { pid = decodeURIComponent(match[1]); } catch { pid = match[1]; }
    } else {
      pid = params.get('p');
    }
    if (pid) {
      const found = products.find((p) => p.id === pid);
      if (found) openProduct(found);
    }
  }, [products, openProduct]);

  // Keep the product modal in sync with browser Back/Forward navigation.
  useEffect(() => {
    const onPopState = () => {
      const match = window.location.pathname.match(/^\/product\/([^/]+)(?:\/[^/]+)?\/?$/);
      if (!match) {
        setActiveProduct(null);
        return;
      }
      let pid = match[1];
      try { pid = decodeURIComponent(pid); } catch { /* keep raw id */ }
      const found = products.find((p) => p.id === pid);
      setActiveProduct(found ?? null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [products]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  // Keep category landing pages distinct in search metadata and canonical URLs.
  useEffect(() => {
    const category = categoryFilter === 'all' ? null : categoryMap.get(categoryFilter) ?? null;
    const storeTitle = settings.seo_title?.trim() || settings.store_name?.trim() || 'MM BAZAAR';
    const title = fitSeoTitle(category
      ? `MM BAZAAR | ${localizeCategoryName(category.name)} | বাংলাদেশের অনলাইন শপ`
      : `${storeTitle} — ${settings.tagline?.trim() || settings.store_tagline?.trim() || 'আপনার বিশ্বস্ত অনলাইন শপ'}`);
    const description = category
      ? `${localizeCategoryName(category.name)} ক্যাটাগরির পণ্য MM BAZAAR-এ দেখুন। বাংলাদেশে অনলাইন শপিং, পণ্যের বিস্তারিত, দাম ও অর্ডারের সুবিধা এক জায়গায়।`
      : settings.seo_desc?.trim() || 'MM BAZAAR বাংলাদেশের অনলাইন শপ ও অনলাইন মার্কেটপ্লেস।';

    document.title = title;
    let descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionTag) {
      descriptionTag = document.createElement('meta');
      descriptionTag.name = 'description';
      document.head.appendChild(descriptionTag);
    }
    descriptionTag.content = description;

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = category
      ? `https://mm-bazaar.web.app/category/${categorySlug(category.name)}/`
      : 'https://mm-bazaar.web.app/';

    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = canonical.href;
    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = title;
    const ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogDescription) ogDescription.content = description;
  }, [categoryFilter, categoryMap, activeProduct, settings.seo_title, settings.seo_desc, settings.store_name, settings.tagline, settings.store_tagline]);

  // Product-specific SEO metadata and Product structured data.
  useEffect(() => {
    const product = activeProduct;
    const schemaId = 'mmb-product-jsonld';
    let schema = document.getElementById(schemaId) as HTMLScriptElement | null;

    if (!product) {
      schema?.remove();
      return;
    }

    const categoryName = product.category_id ? categoryMap.get(product.category_id)?.name : '';
    const sameTitleProducts = products.filter((item) =>
      item.id !== product.id && item.title.trim().toLowerCase() === product.title.trim().toLowerCase()
    );
    const titleSuffix = sameTitleProducts.length > 0
      ? ` | ৳${Number(product.price).toLocaleString('en-BD')}${sameTitleProducts.some((item) => Number(item.price) === Number(product.price)) ? ` | ${product.id.slice(0, 4)}` : ''} | MM BAZAAR`
      : ' | MM BAZAAR';
    const title = `${fitSeoTitle(product.title, Math.max(20, 60 - titleSuffix.length))}${titleSuffix}`;
    const cleanDescription = (product.description || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const description = (cleanDescription
      ? `${product.title}। ${cleanDescription}`
      : `${product.title} MM BAZAAR-এ দেখুন। দাম, স্টক ও অর্ডারের তথ্যসহ বাংলাদেশে অনলাইন শপিং।`).slice(0, 160);
    const canonicalUrl = `https://mm-bazaar.web.app${productPath(product)}`;

    document.title = title;
    let descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionTag) {
      descriptionTag = document.createElement('meta');
      descriptionTag.name = 'description';
      document.head.appendChild(descriptionTag);
    }
    descriptionTag.content = description;

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    const setMeta = (selector: string, attribute: string, value: string) => {
      let tag = document.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attribute, selector.includes('property=') ? selector.match(/property="([^"]+)"/)?.[1] || '' : selector.match(/name="([^"]+)"/)?.[1] || '');
        document.head.appendChild(tag);
      }
      tag.content = value;
    };
    setMeta('meta[property="og:title"]', 'property', title);
    setMeta('meta[property="og:description"]', 'property', description);
    setMeta('meta[property="og:url"]', 'property', canonicalUrl);
    if (product.image_url?.trim()) setMeta('meta[property="og:image"]', 'property', product.image_url.trim());

    const structuredData: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description,
      sku: product.id,
      url: canonicalUrl,
      category: categoryName || undefined,
      image: product.image_url?.trim() || undefined,
      brand: product.brand?.trim() ? { '@type': 'Brand', name: product.brand.trim() } : undefined,
      offers: {
        '@type': 'Offer',
        url: canonicalUrl,
        priceCurrency: 'BDT',
        price: Number(product.price).toFixed(2),
        availability: Number(product.stock || 0) > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition'
      }
    };
    if (Number(product.avg_rating) > 0 && Number(product.review_count) > 0) {
      structuredData.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Number(product.avg_rating).toFixed(1),
        reviewCount: Number(product.review_count)
      };
    }
    if (!schema) {
      schema = document.createElement('script');
      schema.id = schemaId;
      schema.type = 'application/ld+json';
      document.head.appendChild(schema);
    }
    schema.textContent = JSON.stringify(structuredData);
  }, [activeProduct, categoryMap, products]);

  // Coalesce bursts of catalog Realtime events into one refresh.
  // Admin edits can update several rows quickly; fetching the entire catalog
  // for every event wastes mobile bandwidth and can cause overlapping loads.
  useEffect(() => {
    let catalogRefreshTimer: number | null = null;
    const unsubscribe = subscribeStoreRealtime(authUser.userId, authUser.token, (table) => {
      if (['products', 'categories', 'banners', 'coupons', 'settings'].includes(table)) {
        if (catalogRefreshTimer !== null) window.clearTimeout(catalogRefreshTimer);
        catalogRefreshTimer = window.setTimeout(() => {
          catalogRefreshTimer = null;
          loadStore(true);
        }, 500);
      } else if (table === 'users') {
        refreshProfile();
      } else if (table === 'chats' || table === 'chat_messages') {
        setChatRefreshSignal((n) => n + 1);
        refreshUnreadChat(authUser.userId);
      }
    });
    return () => {
      if (catalogRefreshTimer !== null) window.clearTimeout(catalogRefreshTimer);
      unsubscribe();
    };
  }, [authUser.userId, authUser.token, loadStore, refreshProfile, refreshUnreadChat]);

  // Save search term debounced
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      setRecentSearches((prev) => {
        const next = [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 6);
        try {
          localStorage.setItem(STORAGE_RECENT_SEARCH, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Resolve crawlable category URLs to the existing catalog filter.
  useEffect(() => {
    if (categories.length === 0) return;

    if (!categoryRouteSyncReady.current) {
      const match = window.location.pathname.match(/^\/category\/([^/]+)\/?$/);
      if (match) {
        const requestedSlug = decodeURIComponent(match[1]);
        const category = categories.find((item) => categorySlug(item.name) === requestedSlug);
        if (category) setCategoryFilter(category.id);
      }
      categoryRouteSyncReady.current = true;
      return;
    }

    if (categoryFilter === 'all') {
      if (window.location.pathname.startsWith('/category/')) {
        window.history.replaceState(null, '', '/');
      }
      return;
    }

    const selected = categoryMap.get(categoryFilter);
    if (selected) {
      const nextPath = `/category/${categorySlug(selected.name)}/`;
      if (window.location.pathname !== nextPath) {
        window.history.replaceState(null, '', nextPath);
      }
    }
  }, [categories, categoryFilter, categoryMap, activePage]);


  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      if (p.category_id) map.set(p.category_id, (map.get(p.category_id) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const categoryThumbMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      if (p.category_id && p.image_url?.trim() && !map.has(p.category_id)) {
        map.set(p.category_id, p.image_url.trim());
      }
    }
    return map;
  }, [products]);

  const dealsCount = useMemo(
    () => products.filter((p) => getDiscountPercent(p) > 0).length,
    [products]
  );

  const recentProducts = useMemo(
    () =>
      recentProductIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentProductIds, products]
  );

  const flashProducts = useMemo(() => {
    if (!toggles.f_s_flash_sale) return [];
    return products.filter((p) => {
      if (!p.is_flash_sale) return false;
      if (!p.flash_ends_at) return true;
      return Date.parse(p.flash_ends_at) > nowMs;
    });
  }, [products, toggles.f_s_flash_sale, nowMs]);

  const flashCountdownText = useMemo(
    () =>
      formatCountdown(
        flashProducts.map((p) => p.flash_ends_at),
        nowMs
      ),
    [flashProducts, nowMs]
  );

  const filteredProducts = useMemo(() => {
    const query = deferredSearchQuery.trim();

    // Never run a second client-side search across the whole catalog while the
    // server's indexed, relevance-ranked search request is pending.
    if (query && rankedSearchIds === null) return [];

    const minVal = minPrice ? Number(minPrice) : 0;
    const maxVal = maxPrice ? Number(maxPrice) : Number.MAX_SAFE_INTEGER;

    // Apply structured filters only after server-ranked IDs are available.
    const candidates = products.filter((product) => {
      if (categoryFilter !== 'all' && product.category_id !== categoryFilter) return false;
      const price = Number(product.price ?? 0);
      if (price < minVal || price > maxVal) return false;
      if (onlyInStock && getAvailableStock(product) <= 0) return false;
      if (onlyDeals && getDiscountPercent(product) <= 0) return false;
      return true;
    });

    // Keep the database's relevance order. Do not rescore or resort the
    // catalog on the browser's main thread for every search term.
    if (query) {
      const rank = new Map((rankedSearchIds ?? []).map((id, index) => [id, index]));
      return candidates
        .filter((product) => rank.has(product.id))
        .sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
    }

    if (sortMode === 'price_asc') {
      candidates.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortMode === 'price_desc') {
      candidates.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortMode === 'rating') {
      candidates.sort((a, b) => Number(b.avg_rating ?? 0) - Number(a.avg_rating ?? 0));
    } else {
      candidates.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    }

    return candidates;
  }, [products, categoryFilter, deferredSearchQuery, minPrice, maxPrice, onlyInStock, onlyDeals, sortMode, categoryMap, rankedSearchIds]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [categoryFilter, searchQuery, minPrice, maxPrice, onlyInStock, onlyDeals, sortMode]);

  useEffect(() => {
    const query = searchQuery.trim();
    // Clear the previous query's ordering immediately so stale results are
    // never shown while the next debounced request is waiting.
    setRankedSearchIds(null);
    if (query.length < 2) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchProductIds(query, categoryFilter, minPrice ? Number(minPrice) : 0, maxPrice ? Number(maxPrice) : Number.MAX_SAFE_INTEGER)
        .then((ids) => { if (!cancelled) setRankedSearchIds(ids); })
        .catch(() => { if (!cancelled) setRankedSearchIds(null); });
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, categoryFilter, minPrice, maxPrice]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleLimit),
    [filteredProducts, visibleLimit]
  );

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const cartLines = useMemo(() => Object.values(cart), [cart]);
  const totalCartItems = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.qty, 0),
    [cartLines]
  );

  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    const sameCategory = products.filter(
      (p) => p.id !== activeProduct.id && activeProduct.category_id && p.category_id === activeProduct.category_id
    );
    if (sameCategory.length >= 4) return sameCategory.slice(0, 4);
    const seen = new Set([activeProduct.id, ...sameCategory.map((p) => p.id)]);
    const fallback = products.filter((p) => !seen.has(p.id)).slice(0, 4 - sameCategory.length);
    return [...sameCategory, ...fallback];
  }, [activeProduct, products]);

  const addToCart = (product: Product, size = '', color = '', qty = 1) => {
    if (settings.maintenance) {
      notify('দোকানটি সাময়িক রক্ষণাবেক্ষণে আছে', 'error');
      return false;
    }
    const resolvedSize = size || (toggles.f_p_size && product.sizes?.[0]) || '';
    const resolvedColor = color || (toggles.f_p_color && product.colors?.[0]) || '';
    const available = getAvailableStock(product, resolvedSize, resolvedColor);
    if (available <= 0) {
      notify('দুঃখিত, এই পণ্যটি বর্তমানে স্টকে নেই', 'error');
      return false;
    }
    const key = `${product.id}|${resolvedSize}|${resolvedColor}`;
    setCart((prev) => {
      const existing = prev[key];
      const nextQty = Math.min(available, (existing?.qty || 0) + qty);
      return {
        ...prev,
        [key]: { product, qty: nextQty, size: resolvedSize, color: resolvedColor },
      };
    });
    trackStoreEvent('add_to_cart', {
      currency: 'BDT',
      value: (Number(product.price) || 0) * qty,
      items: [{
        item_id: product.id,
        item_name: product.title,
        item_brand: product.brand || undefined,
        price: Number(product.price) || 0,
        quantity: qty,
      }],
    });
    notify(`${product.title} ব্যাগে যোগ হয়েছে`, 'success');
    return true;
  };

  const handleBuyNow = (product: Product, size = '', color = '', qty = 1) => {
    if (addToCart(product, size, color, qty)) {
      trackStoreEvent('begin_checkout', {
        currency: 'BDT',
        value: (Number(product.price) || 0) * qty,
        items: [{
          item_id: product.id,
          item_name: product.title,
          item_brand: product.brand || undefined,
          price: Number(product.price) || 0,
          quantity: qty,
        }],
      });
      setActiveProduct(null);
      setCartInitialStep('checkout');
      setCartOpen(true);
    }
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) => {
      const line = prev[key];
      if (!line) return prev;
      const nextQty = line.qty + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      const stock = getAvailableStock(line.product, line.size, line.color);
      return {
        ...prev,
        [key]: { ...line, qty: Math.min(Math.max(1, stock), nextQty) },
      };
    });
  };

  const removeCartLine = (key: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const toggleWishlist = (product: Product) => {
    if (!toggles.f_s_wishlist) {
      notify('পছন্দের তালিকা Admin থেকে বন্ধ রাখা হয়েছে', 'info');
      return;
    }
    setWishlistIds((prev) => {
      const exists = prev.includes(product.id);
      const next = exists ? prev.filter((id) => id !== product.id) : [product.id, ...prev];
      notify(
        exists ? 'পছন্দের তালিকা থেকে সরানো হয়েছে' : 'পছন্দের তালিকায় সংরক্ষিত হয়েছে',
        'info'
      );
      return next;
    });
  };

  const handleOrderSuccess = (orderId: string, accessToken?: string) => {
    const purchasedLines = Object.values(cart);
    trackStoreEvent('purchase', {
      transaction_id: orderId,
      currency: 'BDT',
      value: purchasedLines.reduce((sum, line) => sum + (Number(line.product.price) || 0) * line.qty, 0),
      items: purchasedLines.map((line) => ({
        item_id: line.product.id,
        item_name: line.product.title,
        item_brand: line.product.brand || undefined,
        price: Number(line.product.price) || 0,
        quantity: line.qty,
      })),
    });
    if (!authUser.userId && orderId) {
      setGuestOrderIds((prev) => [orderId, ...prev.filter((id) => id !== orderId)].slice(0, 15));
      if (accessToken) {
        setGuestOrderTokens((prev) => ({ ...prev, [orderId]: accessToken }));
      }
    }
    setCart({});
    if (authUser.userId) refreshProfile();
  };

  const scrollToCatalog = () => {
    const searchTerm = searchQuery.trim();
    if (searchTerm) trackStoreEvent('view_search_results', { search_term: searchTerm });
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const {
    isListening: isVoiceListening,
    interimText: voiceInterimText,
    startVoiceSearch,
    stopListening: stopVoiceSearch,
  } = useVoiceSearch(notify);

  const handleVoiceSearch = () => {
    startVoiceSearch({
      onTranscript: (spoken, isFinal) => {
        setSearchQuery(spoken);
        if (isFinal) scrollToCatalog();
      },
    });
  };

  const resetAllFilters = () => {
    setCategoryFilter('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setOnlyInStock(false);
    setOnlyDeals(false);
    setSortMode('newest');
  };

  const noticeText = settings.maintenance
    ? 'দোকানটি সাময়িক রক্ষণাবেক্ষণে আছে — নতুন অর্ডার সাময়িকভাবে স্থগিত'
    : toggles.f_s_marquee_notice
      ? settings.marquee?.trim() || ''
      : '';

  const mobileActiveTab: MainPage = activePage;

  const phoneNum = (settings.phone || '01617659717').replace(/\D/g, '');
  const waNum = (settings.whatsapp || phoneNum).replace(/\D/g, '');
  const waHref = `https://wa.me/${waNum.startsWith('88') ? waNum : `88${waNum}`}`;

  // Maintenance Blocking View when enabled in Admin
  if (settings.maintenance) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAFAF8] dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB]">
        <div className="max-w-md w-full rounded-2xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] p-8 text-center space-y-5 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF4D9] dark:bg-[#302812] text-[#B45309] dark:text-[#F4BD59] flex items-center justify-center mx-auto">
            <Wrench className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#1F2937] dark:text-[#F9FAFB]">
            দোকান সাময়িক বন্ধ
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#CBD5E1] leading-relaxed">
            {settings.store_name || 'MM BAZAAR'} বর্তমানে রক্ষণাবেক্ষণে আছে। কাজ শেষ হওয়ার পরপরই আবার কেনাকাটা চালু হবে।
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <a
              href={`tel:${phoneNum}`}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] text-xs font-semibold"
            >
              <Phone className="w-4 h-4" />
              <span>হটলাইন</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1F2937] dark:bg-[#475569] text-white text-xs font-semibold"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen mm-app-shell flex flex-col bg-[#FAFAF8] dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB] pb-16 md:pb-0">
      {/* Offline Indicator Banner */}
      {!isOnline && (
        <div className="bg-[#FFF4D9] dark:bg-[#302812] text-[#92400E] dark:text-[#F4BD59] text-xs py-2 px-4 flex items-center justify-center gap-2 border-b border-[#F2D58A] dark:border-[#4D3E16]">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span className="font-medium">অফলাইন মোড — সংরক্ষিত পণ্য দেখানো হচ্ছে</span>
        </div>
      )}

      {/* Slim Dismissible Announcement Bar (<= 36px) */}
      {!bannerDismissed && noticeText && (
        <div className="bg-[#1F2937] text-white text-xs py-2 px-4 flex items-center justify-center relative">
          <p className="truncate max-w-3xl text-center font-medium pr-8">{noticeText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="absolute right-3 p-1 text-white/75 hover:text-white"
            aria-label="নোটিশ বন্ধ করুন"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Strict 3-Zone Top Bar */}
      <Header
        storeName={settings.store_name || 'MM BAZAAR'}
        tagline={settings.tagline?.trim() || settings.store_tagline?.trim() || 'আপনার বিশ্বস্ত অনলাইন শপ'}
        cartCount={totalCartItems}
        wishlistCount={wishlistIds.length}
        showWishlist={toggles.f_s_wishlist}
        hasUnreadChat={hasUnreadChat}
        userName={userProfile?.name}
        userEmail={authUser.email}
        darkMode={darkMode}
        phone={settings.phone || '01617659717'}
        whatsapp={settings.whatsapp || settings.phone || '01617659717'}
        categories={categories}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onSelectCategory={(catId) => {
          setCategoryFilter(catId);
          scrollToCatalog();
        }}
        onGoHome={() => {
          setCategoryFilter('all');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onGoCatalog={scrollToCatalog}
        onGoCategories={() => setCatalogModalOpen(true)}
        onOpenWishlist={() => navigatePage('wishlist')}
        onOpenOrders={() => {
          setOrdersTab('orders');
          setOrdersOpen(true);
        }}
        onOpenTrackOrders={() => {
          setOrdersTab('track');
          setOrdersOpen(true);
        }}
        onOpenSupport={() => setSupportOpen(true)}
        onOpenAccount={openAccount}
        onOpenCart={() => {
          setCartInitialStep('cart');
          setCartOpen(true);
        }}
      />

      {activePage === 'home' && <main className="flex-1">
        {/* Section 1: Flagship Editorial Hero + Instant Search + 4-Column Admin Offer Strip */}
        <HeroShowcase
          settings={settings}
          banners={banners}
          categories={categories}
          bannersEnabled={toggles.f_s_banners}
          totalProducts={products.length}
          totalCategories={categories.length}
          searchQuery={searchQuery}
          searchResultIds={rankedSearchIds}
          isListening={isVoiceListening}
          products={products}
          onSearchChange={setSearchQuery}
          onSearchSubmit={scrollToCatalog}
          onVoiceSearch={handleVoiceSearch}
          onBrowseCatalog={() => navigatePage('catalog')}
          onBrowseDeals={() => {
            setOnlyDeals(true);
            scrollToCatalog();
          }}
          onBrowseFlash={() => {
            if (flashProducts.length > 0) {
              document.getElementById('flash-sale')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
              setOnlyDeals(true);
              scrollToCatalog();
            }
          }}
          onOpenSupport={() => setSupportOpen(true)}
          onTrackOrder={() => {
            setOrdersTab('track');
            setOrdersOpen(true);
          }}
          onSelectProduct={openProduct}
        />

        {/* Section 2: Live Category Visual Strip & Conditional Flash Sale */}
        {categoryFilter === 'all' && (categories.length > 0 || flashProducts.length > 0) && (
          <section className="mmb-discovery-section max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 py-2 sm:py-4 space-y-5 sm:space-y-7">
            {categories.length > 0 && (
              <div className="mmb-category-block space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="mmb-section-title font-display text-lg sm:text-xl font-semibold text-[#1F2937] dark:text-[#F9FAFB]">
                      ক্যাটাগরি অনুযায়ী ব্রাউজ করুন
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="hidden sm:flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('mm-cat-strip');
                          el?.scrollBy({ left: -260, behavior: 'smooth' });
                        }}
                        className="w-8 h-8 rounded-lg border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] flex items-center justify-center text-[#64748B] hover:text-[#1F2937] dark:text-[#9CA3AF] dark:hover:text-white transition-colors"
                        aria-label="বামে স্ক্রোল করুন"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('mm-cat-strip');
                          el?.scrollBy({ left: 260, behavior: 'smooth' });
                        }}
                        className="w-8 h-8 rounded-lg border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] flex items-center justify-center text-[#64748B] hover:text-[#1F2937] dark:text-[#9CA3AF] dark:hover:text-white transition-colors"
                        aria-label="ডানে স্ক্রোল করুন"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCatalogModalOpen(true)}
                      className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#475569] dark:text-[#CBD5E1] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>সব ক্যাটাগরি ({categories.length})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  id="mm-cat-strip"
                  className="flex items-stretch gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar pb-1 scroll-smooth"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      scrollToCatalog();
                    }}
                    className={`mmb-category-tile group w-[112px] sm:w-[136px] shrink-0 rounded-xl border p-2 text-left transition-all ${
                      categoryFilter === 'all'
                        ? 'border-[#475569] bg-[#F3F4F6] dark:bg-[#16362B] dark:border-[#CBD5E1]'
                        : 'border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] hover:border-[#475569]'
                    }`}
                  >
                    <div className="relative w-full aspect-square rounded-lg bg-[#1F2937] dark:bg-[#475569] text-white flex items-center justify-center overflow-hidden mb-2">
                      <Sparkles className="w-7 h-7 text-[#F4BD59] transition-transform duration-300 group-hover:scale-110" />
                    </div>
                    <p className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] line-clamp-1">
                      সকল পণ্য
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#9CA3AF] tabular-nums">
                      {products.length} টি পণ্য
                    </p>
                  </button>

                  {categories.map((cat) => {
                    const thumb = cat.icon_url?.trim() || categoryThumbMap.get(cat.id) || '';
                    const count = categoryCounts.get(cat.id) ?? 0;
                    const active = categoryFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoryFilter(cat.id);
                          scrollToCatalog();
                        }}
                        className={`mmb-category-tile group w-[112px] sm:w-[136px] shrink-0 rounded-xl border p-2 text-left transition-all ${
                          active
                            ? 'border-[#475569] bg-[#F3F4F6] dark:bg-[#16362B] dark:border-[#CBD5E1]'
                            : 'border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] hover:border-[#475569]'
                        }`}
                      >
                        <div className="relative w-full aspect-square rounded-lg bg-[#F8FAF8] dark:bg-[#1F2937] overflow-hidden mb-2">
                          {thumb ? (
                            <span className="absolute inset-1 flex items-center justify-center">
                              <SafeImage
                                src={thumb}
                                alt={localizeCategoryName(cat.name)}
                                className="w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
                              />
                            </span>
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center">
                              <Tag className="w-5 h-5 text-[#475569] dark:text-[#CBD5E1]" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] line-clamp-1">
                          {localizeCategoryName(cat.name)}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#9CA3AF] tabular-nums">
                          {count} টি পণ্য
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Conditional Flash Sale Strip */}
            {flashProducts.length > 0 && (
              <div
                id="flash-sale"
                className="mmb-flash-sale rounded-xl sm:rounded-2xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] p-2.5 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FFF4D9] dark:bg-[#302812] text-[#B45309] dark:text-[#F4BD59] flex items-center justify-center shrink-0">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg sm:text-2xl font-semibold text-[#1F2937] dark:text-[#F9FAFB]">
                        ফ্ল্যাশ সেল অফার
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-[#9CA3AF]">
                        সীমিত সময়ের বিশেষ মূল্যছাড়
                      </p>
                    </div>
                  </div>
                  {flashCountdownText && (
                    <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums px-3 py-1.5 rounded-lg bg-[#FFF4D9] dark:bg-[#302812] text-[#B45309] dark:text-[#F4BD59]">
                      সময় বাকি: {flashCountdownText}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
                  {flashProducts.slice(0, 4).map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      categoryName={product.category_id ? categoryMap.get(product.category_id)?.name : undefined}
                      isWishlisted={wishlistIds.includes(product.id)}
                      showWishlist={toggles.f_s_wishlist}
                      showBrand={toggles.f_p_brand}
                      showOldPrice={toggles.f_p_oldprice}
                      onOpen={openProduct}
                      onQuickAdd={(p) => addToCart(p)}
                      onBuyNow={(p) => handleBuyNow(p)}
                      onToggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Live Active Coupon Banner Strip (if active coupons exist in Supabase) */}
        {categoryFilter === 'all' && activeCoupons.length > 0 && (
          <section className="mmb-coupon-strip max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 pt-2 pb-1">
            <div className="mmb-coupon-strip-inner rounded-xl border border-[#E5E7EB] dark:border-[#374151] bg-[#F3F4F6] dark:bg-[#122820] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2937] dark:text-[#CBD5E1]">
                <Tag className="w-4 h-4 shrink-0" />
                <span>সক্রিয় কুপন কোড (ট্যাপ করে কপি করুন):</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeCoupons.slice(0, 4).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(c.code).catch(() => {});
                      notify(`কুপন "${c.code}" কপি হয়েছে — চেকআউটে ব্যবহার করুন`, 'success');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-dashed border-[#475569] bg-white dark:bg-[#111827] text-[11px] font-bold text-[#1F2937] dark:text-[#CBD5E1] hover:bg-[#F9FAFB]"
                  >
                    {c.code} · {c.type === 'percent' ? `${c.value}% ছাড়` : `৳${c.value} ছাড়`}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Section 3: Interactive Marketplace Catalog */}
        <section
          ref={catalogSectionRef}
          id="catalog"
          className="max-w-[1440px] mx-auto px-1.5 sm:px-4 lg:px-6 py-4 sm:py-7 space-y-4"
        >
          {/* Catalog Heading & Workspace Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 px-0.5">
            <div>
              <p className="text-xs font-medium tracking-wider uppercase text-[#475569] dark:text-[#CBD5E1] mb-1">
                সম্পূর্ণ ক্যাটালগ
              </p>
              <div className="flex items-center gap-3">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937] dark:text-[#F9FAFB]">
                  {categoryFilter === 'all'
                    ? onlyDeals
                      ? 'বিশেষ ছাড়ের পণ্য'
                      : 'সকল নির্বাচিত পণ্য'
                    : localizeCategoryName(categoryMap.get(categoryFilter)?.name || 'ক্যাটাগরি')}
                </h2>
                <button
                  type="button"
                  onClick={() => setCatalogModalOpen(true)}
                  className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] underline underline-offset-4 whitespace-nowrap"
                >
                  ক্যাটালগ পেজ
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#9CA3AF] mt-1 tabular-nums">
                {loadingMoreProducts ? 'পণ্য লোড হচ্ছে · এখন পর্যন্ত ' : 'মোট '}{filteredProducts.length} টি পণ্য পাওয়া গেছে
              </p>
            </div>

            {/* Clean Toolbar: Quick Collection Tabs + Search + Sort + Filter + Refresh */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 rounded-xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827]">
                <button
                  type="button"
                  onClick={() => {
                    setOnlyDeals(false);
                    setOnlyInStock(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    !onlyDeals && !onlyInStock
                      ? 'bg-[#1F2937] dark:bg-[#475569] text-white'
                      : 'text-[#64748B] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  সব পণ্য
                </button>
                {dealsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setOnlyDeals((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                      onlyDeals
                        ? 'bg-[#1F2937] dark:bg-[#475569] text-white'
                        : 'text-[#64748B] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    ছাড় চলছে ({dealsCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOnlyInStock((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    onlyInStock
                      ? 'bg-[#1F2937] dark:bg-[#475569] text-white'
                      : 'text-[#64748B] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  স্টকে আছে
                </button>
              </div>

              <div className="relative flex-1 min-w-[200px] sm:min-w-[230px]">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <DebouncedSearchInput
                  value={searchQuery}
                  onChange={setSearchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  placeholder={isVoiceListening ? 'শুনছি... পণ্যের নাম বলুন' : 'পণ্য খুঁজুন...'}
                  className="w-full min-h-[40px] rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] bg-white dark:bg-[#111827] pl-9 pr-16 py-2 text-sm text-[#111827] dark:text-[#F9FAFB] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#475569]"
                />
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] dark:hover:text-white"
                      aria-label="সার্চ মুছুন"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleVoiceSearch}
                    className={`p-1.5 rounded-lg transition-colors ${
                      isVoiceListening
                        ? 'bg-[#D64545] text-white'
                        : 'text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#374151]'
                    }`}
                    aria-label={isVoiceListening ? 'ভয়েস সার্চ বন্ধ করুন' : 'ভয়েস সার্চ'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>

                {searchFocused && !searchQuery && recentSearches.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] shadow-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#9CA3AF]">
                      <span>সাম্প্রতিক খোঁজ</span>
                      <button
                        type="button"
                        onClick={() => {
                          setRecentSearches([]);
                          localStorage.removeItem(STORAGE_RECENT_SEARCH);
                        }}
                        className="text-[#D64545] hover:underline"
                      >
                        সব মুছুন
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setSearchQuery(term)}
                          className="px-2.5 py-1 rounded-lg bg-[#F3F7F5] dark:bg-[#374151] text-xs hover:bg-[#E4EFE9] dark:hover:bg-[#1F4236]"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="সাজানোর ধরন"
                className="min-h-[40px] rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] bg-white dark:bg-[#111827] px-3 py-2 text-xs sm:text-sm font-medium text-[#111827] dark:text-[#F9FAFB] focus:outline-none focus:ring-2 focus:ring-[#475569]"
              >
                <option value="newest">নতুন পণ্য</option>
                <option value="price_asc">দাম: কম থেকে বেশি</option>
                <option value="price_desc">দাম: বেশি থেকে কম</option>
                <option value="rating">সেরা রেটিং</option>
              </select>

              <button
                type="button"
                onClick={() => setFilterBarOpen((o) => !o)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  filterBarOpen || minPrice || maxPrice
                    ? 'border-[#1F2937] bg-[#1F2937] text-white dark:border-[#CBD5E1] dark:bg-[#475569]'
                    : 'border-[#E5E7EB] dark:border-[#4B5563] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>দাম</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  loadStore();
                  notify('স্টোর ডেটা রিফ্রেশ হচ্ছে...', 'info');
                }}
                className="w-[40px] h-[40px] rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] bg-white dark:bg-[#111827] flex items-center justify-center text-[#111827] dark:text-[#F9FAFB] hover:bg-[#F3F7F5] dark:hover:bg-[#374151] transition-colors shrink-0"
                aria-label="স্টোর রিফ্রেশ করুন"
              >
                <RefreshCw className={`w-4 h-4 ${loadingStore ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Expandable Price & Stock Filter Bar */}
          {filterBarOpen && (
            <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] p-4 sm:p-5 flex flex-wrap items-end gap-4">
              <div className="w-36">
                <label className="block text-xs font-medium text-[#64748B] dark:text-[#9CA3AF] mb-1">
                  সর্বনিম্ন দাম (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] bg-[#F9FAFB] dark:bg-[#1F2937] px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#475569]"
                />
              </div>
              <div className="w-36">
                <label className="block text-xs font-medium text-[#64748B] dark:text-[#9CA3AF] mb-1">
                  সর্বোচ্চ দাম (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="10000"
                  className="w-full rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] bg-[#F9FAFB] dark:bg-[#1F2937] px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#475569]"
                />
              </div>
              <button
                type="button"
                onClick={resetAllFilters}
                className="ml-auto px-4 py-2 rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] text-xs font-medium hover:bg-[#F3F7F5] dark:hover:bg-[#374151]"
              >
                ফিল্টার রিসেট
              </button>
            </div>
          )}

          {/* Horizontal Category Filter Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              aria-pressed={categoryFilter === 'all'}
              className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#475569] ${
                categoryFilter === 'all'
                  ? 'bg-[#1F2937] text-white dark:bg-[#475569]'
                  : 'bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#374151] text-[#475569] dark:text-[#CBD5E1] hover:text-[#1F2937] dark:hover:text-white'
              }`}
            >
              সব পণ্য ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                aria-pressed={categoryFilter === cat.id}
                className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#475569] ${
                  categoryFilter === cat.id
                    ? 'bg-[#1F2937] text-white dark:bg-[#475569]'
                    : 'bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#374151] text-[#475569] dark:text-[#CBD5E1] hover:text-[#1F2937] dark:hover:text-white'
                }`}
              >
                {cat.icon_url?.trim() && (
                  <SafeImage
                    src={cat.icon_url}
                    alt={cat.name}
                    className="w-4 h-4 rounded object-contain shrink-0"
                  />
                )}
                <span>{localizeCategoryName(cat.name)}</span>
                <span className="opacity-70 text-[11px]">({categoryCounts.get(cat.id) ?? 0})</span>
              </button>
            ))}
          </div>

          {/* Active Filter Summary Chips */}
          {(categoryFilter !== 'all' || searchQuery.trim() || minPrice || maxPrice || onlyInStock || onlyDeals) && (
            <div className="flex flex-wrap items-center gap-2 text-xs px-0.5">
              <span className="text-[#64748B] dark:text-[#9CA3AF]">সক্রিয় ফিল্টার:</span>
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F3F4F6] dark:bg-[#374151] text-[#1F2937] dark:text-[#CBD5E1] font-medium"
                >
                  <span>{localizeCategoryName(categoryMap.get(categoryFilter)?.name || 'ক্যাটাগরি')}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {onlyDeals && (
                <button
                  type="button"
                  onClick={() => setOnlyDeals(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF4D9] dark:bg-[#302812] text-[#B45309] dark:text-[#F4BD59] font-medium"
                >
                  <span>ছাড়ের পণ্য</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {onlyInStock && (
                <button
                  type="button"
                  onClick={() => setOnlyInStock(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F3F4F6] dark:bg-[#374151] text-[#1F2937] dark:text-[#CBD5E1] font-medium"
                >
                  <span>শুধু স্টকে আছে</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F3F4F6] dark:bg-[#374151] text-[#1F2937] dark:text-[#CBD5E1] font-medium"
                >
                  <span>খোঁজ: "{searchQuery.trim()}"</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {(minPrice || maxPrice) && (
                <button
                  type="button"
                  onClick={() => {
                    setMinPrice('');
                    setMaxPrice('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F3F4F6] dark:bg-[#374151] text-[#1F2937] dark:text-[#CBD5E1] font-medium tabular-nums"
                >
                  <span>দাম: ৳{minPrice || 0} - ৳{maxPrice || '∞'}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[#D64545] hover:underline font-medium ml-1"
              >
                সব মুছুন
              </button>
            </div>
          )}

          {/* Product Grid States: Loading / Error / Empty / Responsive 2-to-4 Column Grid */}
          {loadingStore ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/5] bg-[#F1F5F9] dark:bg-[#374151]" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 w-20 rounded bg-[#F1F5F9] dark:bg-[#374151]" />
                    <div className="h-4 w-3/4 rounded bg-[#F1F5F9] dark:bg-[#374151]" />
                    <div className="h-5 w-24 rounded bg-[#F1F5F9] dark:bg-[#374151]" />
                  </div>
                </div>
              ))}
            </div>
          ) : storeError ? (
            <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#D64545] dark:text-[#FF8585]">
                {storeError}
              </p>
              <button
                type="button"
                onClick={() => loadStore()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F2937] dark:bg-[#475569] text-white text-sm font-medium"
              >
                <RefreshCw className="w-4 h-4" />
                <span>পুনরায় চেষ্টা করুন</span>
              </button>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] p-12 text-center space-y-3">
              <p className="text-base font-semibold text-[#111827] dark:text-[#F9FAFB]">
                কোনো পণ্য পাওয়া যায়নি
              </p>
              <p className="text-sm text-[#64748B] dark:text-[#9CA3AF]">
                অন্য ক্যাটাগরি বেছে নিন অথবা সার্চ ও ফিল্টার পরিবর্তন করুন।
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-5 py-2.5 rounded-xl bg-[#1F2937] dark:bg-[#475569] text-white text-sm font-medium"
              >
                সকল পণ্য দেখুন
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
                {visibleProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    imageLoading={index === 0 ? 'eager' : 'lazy'}
                    imageFetchPriority={index === 0 ? 'high' : 'auto'}
                    categoryName={
                      product.category_id ? categoryMap.get(product.category_id)?.name : undefined
                    }
                    isWishlisted={wishlistIds.includes(product.id)}
                    showWishlist={toggles.f_s_wishlist}
                    showBrand={toggles.f_p_brand}
                    showOldPrice={toggles.f_p_oldprice}
                    onOpen={openProduct}
                    onQuickAdd={(p) => addToCart(p)}
                    onBuyNow={(p) => handleBuyNow(p)}
                    onToggleWishlist={toggleWishlist}
                  />
                ))}
              </div>

              {filteredProducts.length > visibleLimit && (
                <div className="pt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => Math.min(n + 50, filteredProducts.length))}
                    className="group inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[52px] rounded-2xl border-2 border-[#475569] dark:border-[#CBD5E1] bg-[#475569] dark:bg-[#0D3B2E] text-white dark:text-[#E9FFF4] text-sm sm:text-base font-bold shadow-[0_6px_18px_rgba(8,127,91,0.22)] hover:bg-[#066B4D] dark:hover:bg-[#14513F] hover:shadow-[0_8px_22px_rgba(8,127,91,0.3)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#475569]/25 transition-all"
                  >
                    <span>আরো পণ্য দেখুন</span>
                    <span className="inline-flex items-center justify-center min-w-8 h-7 px-2 rounded-full bg-white text-[#475569] text-xs font-extrabold tabular-nums shadow-sm">
                      {filteredProducts.length - visibleLimit} বাকি
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Section 4: Recently Viewed Shelf + Store Service Promises */}
        <section className="max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 pt-2 pb-4 space-y-6">
          {recentProducts.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1F2937] dark:text-[#F9FAFB]">
                  সম্প্রতি দেখা পণ্য
                </h2>
                <button
                  type="button"
                  onClick={() => setRecentProductIds([])}
                  className="text-xs text-[#64748B] dark:text-[#9CA3AF] hover:text-[#D64545]"
                >
                  ইতিহাস মুছুন
                </button>
              </div>
              <div className="flex gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar pb-1">
                {recentProducts.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => openProduct(product)}
                    className="w-36 sm:w-44 shrink-0 rounded-xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] overflow-hidden text-left hover:border-[#475569] transition-colors"
                  >
                    <div className="relative w-full aspect-[4/5] bg-[#F8FAF8] dark:bg-[#1F2937] overflow-hidden">
                      <span className="absolute inset-1 flex items-center justify-center">
                        <SafeImage
                          src={product.image_url}
                          alt={product.title}
                          className="w-full h-full object-contain object-center"
                        />
                      </span>
                    </div>
                    <div className="p-2.5 space-y-0.5 border-t border-[#F1F5F9] dark:border-[#1B352B]">
                      <p className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] line-clamp-1">
                        {product.title}
                      </p>
                      <p className="text-xs font-bold text-[#1F2937] dark:text-[#CBD5E1] tabular-nums">
                        ৳ {formatMoney(product.price)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

        </section>
      </main>

      <Footer
        settings={settings}
        onOpenTrack={() => {
          setOrdersTab('track');
          setOrdersOpen(true);
        }}
        onOpenAccount={() => setAccountOpen(true)}
      />

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-20 md:bottom-6 left-5 z-30 w-11 h-11 rounded-full bg-[#1F2937] dark:bg-[#475569] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
          aria-label="উপরে যান"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Mobile 5-Tab Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={mobileActiveTab}
        cartCount={totalCartItems}
        wishlistCount={wishlistIds.length}
        showWishlist={toggles.f_s_wishlist}
        onHome={() => {
          setCategoryFilter('all');
          setCatalogModalOpen(false);
          setCartOpen(false);
          setWishlistOpen(false);
          setAccountOpen(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onCatalog={() => setCatalogModalOpen(true)}
        onCart={() => {
          setCartInitialStep('cart');
          setCartOpen(true);
        }}
        onWishlist={() => setWishlistOpen(true)}
        onProfile={openAccount}
      />

      {/* Drawers & Modals: load non-critical UI only when opened */}
      <Suspense fallback={null}>
      {activeProduct && <ProductDetailModal
        product={activeProduct}
        categoryName={
          activeProduct?.category_id ? categoryMap.get(activeProduct.category_id)?.name : undefined
        }
        relatedProducts={relatedProducts}
        whatsappNumber={settings.whatsapp || settings.phone || '01617659717'}
        toggles={toggles}
        isWishlisted={activeProduct ? wishlistIds.includes(activeProduct.id) : false}
        userName={userProfile?.name}
        deliveryIn={settings.del_in}
        deliveryOut={settings.del_out}
        onClose={() => {
          window.history.replaceState(null, '', productReturnPathRef.current || '/');
          setActiveProduct(null);
        }}
        onSelectProduct={openProduct}
        onAddToCart={(p, s, c, q) => {
          addToCart(p, s, c, q);
        }}
        onBuyNow={handleBuyNow}
        onToggleWishlist={toggleWishlist}
        onNotify={notify}
      />}

      {catalogModalOpen && <CategoryExplorerModal
        open={catalogModalOpen}
        categories={categories}
        products={products}
        toggles={toggles}
        selectedCategory={categoryFilter}
        wishlistIds={wishlistIds}
        onClose={() => activePage === 'catalog' ? navigatePage('home', true) : setCatalogModalOpen(false)}
        onOpenProduct={openProduct}
        onQuickAdd={(p) => addToCart(p)}
        onBuyNow={(p) => handleBuyNow(p)}
        onToggleWishlist={toggleWishlist}
        onApplyToStore={({ categoryId, minPrice: min, maxPrice: max, onlyInStock: stock, sortMode: sort }) => {
          setCategoryFilter(categoryId);
          setMinPrice(min);
          setMaxPrice(max);
          setOnlyInStock(stock);
          setSortMode(sort);
          scrollToCatalog();
        }}
      />}

      {cartOpen && <CartDrawer
        open={cartOpen}
        initialStep={cartInitialStep}
        lines={cartLines}
        activeCoupons={activeCoupons}
        settings={settings}
        toggles={toggles}
        userId={authUser.userId}
        userProfile={userProfile}
        onClose={() => activePage === 'cart' ? navigatePage('home', true) : setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveLine={removeCartLine}
        onClearCart={() => {
          setCart({});
          notify('শপিং ব্যাগ খালি করা হয়েছে', 'info');
        }}
        onBrowseCatalog={() => navigatePage('catalog')}
        onOrderSuccess={handleOrderSuccess}
        onCheckoutStarted={(lines) => trackStoreEvent('begin_checkout', {
          currency: 'BDT',
          value: lines.reduce((sum, line) => sum + (Number(line.product.price) || 0) * line.qty, 0),
          items: lines.map((line) => ({
            item_id: line.product.id,
            item_name: line.product.title,
            item_brand: line.product.brand || undefined,
            price: Number(line.product.price) || 0,
            quantity: line.qty,
          })),
        })}
        onRequireAuth={() => {
          setCartOpen(false);
          setAccountOpen(true);
        }}
        onOpenOrders={() => {
          setOrdersTab('orders');
          setOrdersOpen(true);
        }}
        onPrintReceipt={(receipt) => setActiveReceipt(receipt)}
        onNotify={notify}
      />}

      {ordersOpen && <OrdersModal
        open={ordersOpen}
        initialTab={ordersTab}
        userId={authUser.userId}
        guestOrderIds={guestOrderIds}
        guestOrderTokens={guestOrderTokens}
        onClose={() => setOrdersOpen(false)}
        onPrintReceipt={(receipt) => setActiveReceipt(receipt)}
        onNotify={notify}
      />}

      {accountOpen && <AccountModal
        open={accountOpen}
        userId={authUser.userId}
        email={authUser.email}
        profile={userProfile}
        settings={settings}
        hasUnreadChat={hasUnreadChat}
        wishlistCount={wishlistIds.length}
        showWishlist={toggles.f_s_wishlist}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onClose={closeAccount}
        onAuthChanged={refreshProfile}
        onOpenOrders={() => {
          setOrdersTab('orders');
          setOrdersOpen(true);
        }}
        onOpenTrack={() => {
          setOrdersTab('track');
          setOrdersOpen(true);
        }}
        onOpenSupport={() => setSupportOpen(true)}
        onOpenWishlist={() => setWishlistOpen(true)}
        onNotify={notify}
      />}

      {wishlistOpen && <WishlistDrawer
        open={wishlistOpen}
        products={wishlistProducts}
        onClose={() => activePage === 'wishlist' ? navigatePage('home', true) : setWishlistOpen(false)}
        onOpenProduct={openProduct}
        onAddToCart={(p) => addToCart(p)}
        onBuyNow={(p) => handleBuyNow(p)}
        onRemove={toggleWishlist}
        onClearWishlist={() => {
          setWishlistIds([]);
          notify('পছন্দের তালিকা খালি করা হয়েছে', 'info');
        }}
        onBrowseCatalog={scrollToCatalog}
      />}

      {supportOpen && <SupportChatDrawer
        open={supportOpen}
        userId={authUser.userId}
        email={authUser.email}
        profile={userProfile}
        settings={settings}
        refreshSignal={chatRefreshSignal}
        onClose={() => {
          setSupportOpen(false);
          refreshUnreadChat(authUser.userId);
        }}
        onRequireAuth={openAccount}
        onNotify={notify}
      />}
      </Suspense>

      {isVoiceListening && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[92vw] max-w-md rounded-2xl border border-[#475569] bg-[#1F2937] text-white shadow-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D64545] text-white flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F4BD59]">শুনছি... পণ্যের নাম বলুন</p>
              <p className="text-sm font-medium truncate text-white">
                {voiceInterimText || 'যেমন: ঘড়ি, জুতা, পাঞ্জাবি, ব্যাগ...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={stopVoiceSearch}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold shrink-0"
          >
            বন্ধ করুন
          </button>
        </div>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <Suspense fallback={null}>
      {activeReceipt && <PrintableReceiptModal
        receipt={activeReceipt}
        settings={settings}
        onClose={() => setActiveReceipt(null)}
      />}
      </Suspense>
    </div>
  );
}
