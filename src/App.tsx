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
  fetchInitialProducts,
  fetchProductsPage,
  fetchProductById,
  fetchUserProfile,
  getStoredAuthUser,
  searchProductIds,
  fetchProductsByIds,
  signOutSession,
  subscribeStoreRealtime,
} from './services/supabase';
import {
  formatCountdown,
  formatMoney,
  getAvailableStock,
  getDiscountPercent,
  localizeCategoryName,
  matchesProductSearch,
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
const Footer = lazy(() => import('./components/Footer').then((m) => ({ default: m.Footer })));
const ToastContainer = lazy(() => import('./components/Toast').then((m) => ({ default: m.ToastContainer })));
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
  const darkMode = false;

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
  const [initialProductsLoaded, setInitialProductsLoaded] = useState(false);
  const [initialProductsError, setInitialProductsError] = useState<string | null>(null);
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
  const [sharedProductLoading, setSharedProductLoading] = useState(false);
  const [sharedProductError, setSharedProductError] = useState<string | null>(null);
  const [routeLocation, setRouteLocation] = useState(() => window.location.pathname + window.location.search);
  const sharedProductLookupRef = useRef('');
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
  const homeProductsSentinelRef = useRef<HTMLDivElement | null>(null);
  const homeCategorySentinelRef = useRef<HTMLDivElement | null>(null);
  const footerSentinelRef = useRef<HTMLDivElement | null>(null);
  const [footerVisible, setFooterVisible] = useState(false);
  const catalogOffsetRef = useRef(12);
  const catalogHasMoreRef = useRef(true);
  const catalogPageLoadingRef = useRef(false);
  const categoryRouteSyncReady = useRef(false);
  const productReturnPathRef = useRef('/');
  const productReturnUiRef = useRef({
    activePage,
    catalogModalOpen,
    cartOpen,
    wishlistOpen,
    accountOpen,
  });
  productReturnUiRef.current = {
    activePage,
    catalogModalOpen,
    cartOpen,
    wishlistOpen,
    accountOpen,
  };
  const previousBackLayerRef = useRef<string | null>(null);
  const suppressBackLayerSyncRef = useRef(false);

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // MM BAZAAR uses a consistent light theme across every page and overlay.
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_THEME, 'light');
    } catch {
      // Ignore storage error
    }
  }, []);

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

  // Load the long-page footer only when the visitor approaches it.
  // This keeps footer navigation and policy markup out of the initial JS payload.
  useEffect(() => {
    if (activePage !== 'home' || footerVisible) return;
    const sentinel = footerSentinelRef.current;
    if (!sentinel) return;

    if (typeof IntersectionObserver === 'undefined') {
      setFooterVisible(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setFooterVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '600px 0px' });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activePage, footerVisible]);

  // Scroll-to-top button visibility
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const loadStore = useCallback(async (silent = false) => {
    const loadSequence = ++storeLoadSequenceRef.current;
    if (!silent) setLoadingStore(true);
    catalogOffsetRef.current = 12;
    catalogHasMoreRef.current = true;
    catalogPageLoadingRef.current = false;
    setInitialProductsLoaded(false);
    setInitialProductsError(null);
    setLoadingMoreProducts(false);
    try {
      // Render the first product shelf as soon as its own request finishes.
      // Do not make customers wait for the slower settings/categories/banner
      // requests before showing real products above the fold.
      let hideOutOfStock = DEFAULT_TOGGLES.f_s_hide_out_stock;
      const couponsRequest = fetchActiveCoupons().then((coupons) => {
        if (loadSequence === storeLoadSequenceRef.current) setActiveCoupons(coupons);
      });

      const storeRequest = fetchStoreData().then((data) => {
        if (loadSequence !== storeLoadSequenceRef.current) return;
        hideOutOfStock = data.toggles.f_s_hide_out_stock;
        setSettings(data.settings);
        setToggles(data.toggles);
        setCategories(data.categories);
        setBanners(data.banners);
        // If store settings arrive after products, apply the stock visibility
        // rule immediately without delaying the first product paint.
        if (hideOutOfStock) {
          setProducts((current) => current.filter((product) => getAvailableStock(product) > 0));
        }
      });

      const firstProductsRequest = fetchInitialProducts().then((firstProducts) => {
        if (loadSequence !== storeLoadSequenceRef.current) return;
        const visibleProducts = hideOutOfStock
          ? firstProducts.filter((product) => getAvailableStock(product) > 0)
          : firstProducts;
        setProducts(visibleProducts);
        catalogOffsetRef.current = firstProducts.length;
        catalogHasMoreRef.current = firstProducts.length === 12;
        setInitialProductsLoaded(true);
      }).catch((error: unknown) => {
        if (loadSequence === storeLoadSequenceRef.current) {
          setInitialProductsError(error instanceof Error
            ? error.message
            : 'পণ্য লোড করা যায়নি। আবার চেষ্টা করুন।');
        }
        throw error;
      });

      // Each request is allowed to finish independently. A slow or failed
      // settings query must not hold back the product shelf.
      await Promise.allSettled([storeRequest, firstProductsRequest, couponsRequest]);
      if (loadSequence !== storeLoadSequenceRef.current) return;
    } finally {
      if (loadSequence === storeLoadSequenceRef.current && !silent) setLoadingStore(false);
    }
  }, []);

  const loadNextCatalogPage = useCallback(async () => {
    if (!initialProductsLoaded || !catalogHasMoreRef.current || catalogPageLoadingRef.current) return;
    const loadSequence = storeLoadSequenceRef.current;
    const offset = catalogOffsetRef.current;
    catalogPageLoadingRef.current = true;
    setLoadingMoreProducts(true);
    try {
      // Fetch one bounded page at a time. The next page is requested only
      // when the visitor approaches the end of the current content.
      const page = await fetchProductsPage(offset);
      if (loadSequence !== storeLoadSequenceRef.current) return;
      catalogOffsetRef.current = offset + page.length;
      catalogHasMoreRef.current = page.length === 60;
      const activePageProducts = toggles.f_s_hide_out_stock
        ? page.filter((product) => getAvailableStock(product) > 0)
        : page;
      setProducts((current) => {
        const knownIds = new Set(current.map((product) => product.id));
        return [...current, ...activePageProducts.filter((product) => !knownIds.has(product.id))];
      });
    } catch (error) {
      console.warn('MM BAZAAR next product page failed:', error);
    } finally {
      // An older request must not unlock or alter a newer refresh's page request.
      if (loadSequence === storeLoadSequenceRef.current) {
        catalogPageLoadingRef.current = false;
        setLoadingMoreProducts(false);
      }
    }
  }, [initialProductsLoaded, toggles.f_s_hide_out_stock]);

  // Home shelves fetch more products only as the visitor scrolls near their end.
  useEffect(() => {
    if (activePage !== 'home' || !initialProductsLoaded ||
        searchQuery.trim() || categoryFilter !== 'all' || !catalogHasMoreRef.current) return;
    const sentinel = homeCategorySentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadNextCatalogPage();
    }, { rootMargin: '900px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activePage, initialProductsLoaded, searchQuery, categoryFilter,
      products.length, loadingMoreProducts, loadNextCatalogPage]);

  // The full catalogue is progressively completed when its dedicated page opens.
  useEffect(() => {
    if (activePage !== 'catalog' || !initialProductsLoaded || !catalogHasMoreRef.current ||
        loadingMoreProducts) return;
    void loadNextCatalogPage();
  }, [activePage, initialProductsLoaded, products.length, loadingMoreProducts, loadNextCatalogPage]);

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

  // Keep the first home render lightweight. The complete catalogue is fetched
  // only when the visitor enters catalogue/search flows, not during homepage load.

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
    setActiveProduct(null);
    if (page === 'cart') setCartInitialStep('cart');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAccount = useCallback(() => navigatePage('profile'), [navigatePage]);
  const closeAccount = useCallback(() => navigatePage('home', true), [navigatePage]);

  const dismissBackLayer = useCallback((fallback: () => void) => {
    if (window.history.state?.mmbOverlay) {
      window.history.back();
      return;
    }
    fallback();
  }, []);

  // Give each transient overlay its own browser-history layer. Back closes
  // the topmost overlay first; only the next Back changes the underlying page.
  const activeBackLayer =
    activeReceipt ? 'receipt' :
    supportOpen ? 'support' :
    ordersOpen ? 'orders' :
    catalogModalOpen && activePage !== 'catalog' ? 'category' :
    cartOpen && activePage !== 'cart' ? 'cart' :
    wishlistOpen && activePage !== 'wishlist' ? 'wishlist' :
    accountOpen && activePage !== 'profile' ? 'account' : null;

  useEffect(() => {
    const previous = previousBackLayerRef.current;
    if (suppressBackLayerSyncRef.current) {
      suppressBackLayerSyncRef.current = false;
      previousBackLayerRef.current = activeBackLayer;
      return;
    }
    if (activeBackLayer && activeBackLayer !== previous) {
      window.history.pushState(
        { ...(window.history.state || {}), mmbOverlay: activeBackLayer },
        '',
        window.location.href
      );
    } else if (!activeBackLayer && previous && window.history.state?.mmbOverlay) {
      const nextState = { ...(window.history.state || {}) };
      delete nextState.mmbOverlay;
      window.history.replaceState(nextState, '', window.location.href);
    } else if (activeBackLayer && previous && activeBackLayer !== previous && window.history.state?.mmbOverlay) {
      window.history.replaceState(
        { ...(window.history.state || {}), mmbOverlay: activeBackLayer },
        '',
        window.location.href
      );
    }
    previousBackLayerRef.current = activeBackLayer;
  }, [activeBackLayer]);

  // Synchronize routes and dismiss only the highest-priority transient layer.
  useEffect(() => {
    const handlePagePopState = () => {
      const currentPath = window.location.pathname;
      const isProductRoute = currentPath.startsWith('/product/');

      // A product detail opened from the catalog is a route layered over the
      // existing page/modal. When Back returns to that non-product URL, close
      // the product first and preserve the underlying catalog/search state.
      if (activeProduct && !isProductRoute) {
        setActiveProduct(null);
        setRouteLocation(currentPath + window.location.search);
        return;
      }

      const layer = activeBackLayer;
      if (layer) {
        suppressBackLayerSyncRef.current = true;
        switch (layer) {
          case 'receipt': setActiveReceipt(null); break;
          case 'support':
            setSupportOpen(false);
            refreshUnreadChat(authUser.userId);
            break;
          case 'orders': setOrdersOpen(false); break;
          case 'category': setCatalogModalOpen(false); break;
          case 'cart': setCartOpen(false); break;
          case 'wishlist': setWishlistOpen(false); break;
          case 'account': setAccountOpen(false); break;
        }
      } else {
        const page = pageFromPath(currentPath);
        if (!isProductRoute) setActiveProduct(null);
        setActivePage(page);
        setCatalogModalOpen(page === 'catalog');
        setCartOpen(page === 'cart');
        setWishlistOpen(page === 'wishlist');
        setAccountOpen(page === 'profile');
      }
      setRouteLocation(currentPath + window.location.search);
    };
    window.addEventListener('popstate', handlePagePopState);
    return () => window.removeEventListener('popstate', handlePagePopState);
  }, [activeBackLayer, activeProduct, authUser.userId, refreshUnreadChat]);

  // Open product with a shareable, crawlable product URL.
  const openProduct = useCallback((product: Product) => {
    const currentPath = window.location.pathname;
    const isProductPath = currentPath.startsWith('/product/');
    if (!isProductPath) productReturnPathRef.current = currentPath + window.location.search;
    const nextPath = productPath(product);
    if (currentPath !== nextPath) {
      if (isProductPath) window.history.replaceState(null, '', nextPath);
      else window.history.pushState({ ...(window.history.state || {}), mmbProduct: true }, '', nextPath);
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

  // Resolve shared product URLs immediately by ID, without waiting for the
  // homepage catalogue or its background pagination to finish loading.
  useEffect(() => {
    const [routePath, routeSearch = ''] = routeLocation.split('?');
    const match = routePath.match(/^\/product\/([^/]+)(?:\/[^/]+)?\/?$/);
    const params = new URLSearchParams(routeSearch);
    let productId: string | null = null;
    if (match) {
      try { productId = decodeURIComponent(match[1]); } catch { productId = match[1]; }
    } else {
      productId = params.get('p');
    }

    if (!productId) {
      sharedProductLookupRef.current = '';
      setSharedProductLoading(false);
      setSharedProductError(null);
      setActiveProduct(null);
      return;
    }

    if (sharedProductLookupRef.current === productId) return;
    sharedProductLookupRef.current = productId;
    let cancelled = false;
    setActiveProduct(null);
    setSharedProductLoading(true);
    setSharedProductError(null);

    void fetchProductById(productId)
      .then((product) => {
        if (cancelled) return;
        if (product) {
          setActiveProduct(product);
          setRecentProductIds((prev) =>
            [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6)
          );
        } else {
          setSharedProductError('এই পণ্যটি পাওয়া যায়নি অথবা বর্তমানে বিক্রির জন্য উপলভ্য নয়।');
        }
      })
      .catch(() => {
        if (!cancelled) setSharedProductError('পণ্যের তথ্য লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
      })
      .finally(() => {
        if (!cancelled) setSharedProductLoading(false);
      });

    return () => { cancelled = true; };
  }, [routeLocation]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const homeCategorySections = useMemo(() => {
    const productsByCategory = new Map<string, Product[]>();
    for (const product of products) {
      if (!product.category_id) continue;
      const bucket = productsByCategory.get(product.category_id) || [];
      if (bucket.length < 4) {
        bucket.push(product);
        productsByCategory.set(product.category_id, bucket);
      }
    }
    return categories.map((category) => ({
      category,
      products: productsByCategory.get(category.id) || [],
    }));
  }, [categories, products]);

  // Keep category landing pages distinct in search metadata and canonical URLs.
  useEffect(() => {
    const category = categoryFilter === 'all' ? null : categoryMap.get(categoryFilter) ?? null;
    const storeTitle = settings.store_name?.trim() || 'MM BAZAAR';
    const title = fitSeoTitle(category
      ? `MM BAZAAR | ${localizeCategoryName(category.name)} | বাংলাদেশের অনলাইন শপ`
      : `${storeTitle} | বাংলাদেশের অনলাইন শপিং`);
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
      const rank = new Map((rankedSearchIds ?? []).map((id, index) => [String(id).toLowerCase(), index]));
      const rankedMatches = candidates
        .filter((product) => rank.has(String(product.id).toLowerCase()))
        .sort((a, b) => rank.get(String(a.id).toLowerCase())! - rank.get(String(b.id).toLowerCase())!);

      // Resilient client-side fallback: the search RPC can return IDs before
      // the corresponding product page is present in the local catalogue (or
      // a transient RPC/RLS issue can return no IDs). Never show a false
      // "zero results" when the loaded products contain a textual match.
      if (rankedMatches.length > 0) return rankedMatches;

      return candidates.filter((product) => matchesProductSearch(query, [
        product.title,
        product.brand,
        product.description,
        product.category_id ? categoryMap.get(product.category_id)?.name : undefined,
      ].filter((value): value is string => typeof value === 'string')));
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
    // Reveal already-fetched search/category matches in small render batches.
    setVisibleLimit(searchQuery.trim() || categoryFilter !== 'all' ? 24 : PAGE_SIZE);
  }, [categoryFilter, searchQuery, minPrice, maxPrice, onlyInStock, onlyDeals, sortMode]);

  useEffect(() => {
    const hasHomeFilter = Boolean(searchQuery.trim()) || categoryFilter !== 'all';
    if (activePage !== 'home' || !hasHomeFilter || visibleLimit >= filteredProducts.length) return;
    const sentinel = homeProductsSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleLimit((current) => Math.min(current + 24, filteredProducts.length));
      }
    }, { rootMargin: '700px 0px' });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activePage, categoryFilter, searchQuery, visibleLimit, filteredProducts.length]);

  useEffect(() => {
    const query = searchQuery.trim();
    // Clear the previous query's ordering immediately so stale results are
    // never shown while the next debounced request is waiting.
    setRankedSearchIds(null);
    if (query.length < 2) return;

    // A text search is global. Do not let a previously selected category
    // silently hide valid matches from the full catalogue.
    if (categoryFilter !== 'all') setCategoryFilter('all');

    // Fetch exact matching product records directly; do not download the
    // entire catalogue just because a visitor starts a search.
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchProductIds(query, 'all', minPrice ? Number(minPrice) : 0, maxPrice ? Number(maxPrice) : Number.MAX_SAFE_INTEGER)
        .then(async (ids) => {
          if (cancelled) return;
          // The indexed RPC returns ranked IDs. Fetch those exact product rows
          // directly so search never depends on the background catalogue pager
          // having reached the matching records yet.
          const matchingProducts = await fetchProductsByIds(ids);
          if (cancelled) return;
          setProducts((current) => {
            const byId = new Map(current.map((product) => [product.id, product]));
            matchingProducts.forEach((product) => byId.set(product.id, product));
            return [...byId.values()];
          });
          setRankedSearchIds(ids);
        })
        .catch(() => { if (!cancelled) setRankedSearchIds([]); });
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
    if (searchTerm) {
      const resultsReady = rankedSearchIds !== null;
      trackStoreEvent('view_search_results', {
        search_term: searchTerm,
        results_ready: resultsReady,
        ...(resultsReady ? {
          results_count: rankedSearchIds.length,
          zero_results: rankedSearchIds.length === 0,
        } : {}),
      });
      if (resultsReady && rankedSearchIds.length === 0) {
        trackStoreEvent('search_no_results', { search_term: searchTerm });
      }
    }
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
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F5EF] dark:bg-[#44372F] text-[#44372F] dark:text-[#FFFEFC]">
        <div className="max-w-md w-full rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-8 text-center space-y-5 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-[#F3EBDD] dark:bg-[#44372F] text-[#927342] dark:text-[#C5A46D] flex items-center justify-center mx-auto">
            <Wrench className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
            দোকান সাময়িক বন্ধ
          </h1>
          <p className="text-sm text-[#817970] dark:text-[#E6DCCB] leading-relaxed">
            {settings.store_name || 'MM BAZAAR'} বর্তমানে রক্ষণাবেক্ষণে আছে। কাজ শেষ হওয়ার পরপরই আবার কেনাকাটা চালু হবে।
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <a
              href={`tel:${phoneNum}`}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E6DCCB] dark:border-[#817970] text-xs font-semibold"
            >
              <Phone className="w-4 h-4" />
              <span>হটলাইন</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#44372F] dark:bg-[#817970] text-white text-xs font-semibold"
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
    <div className="min-h-screen mm-app-shell flex flex-col bg-[#F8F5EF] dark:bg-[#44372F] text-[#44372F] dark:text-[#FFFEFC] pb-28 md:pb-0">
      {sharedProductLoading && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#F8F5EF] dark:bg-[#44372F] px-6" role="status" aria-live="polite">
          <div className="w-full max-w-xs rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-6 text-center shadow-xl">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#E6DCCB] border-t-[#725746] dark:border-[#725746] dark:border-t-[#E6DCCB]" />
            <p className="text-sm font-semibold text-[#44372F] dark:text-[#F8F5EF]">পণ্যের তথ্য লোড হচ্ছে</p>
            <p className="mt-1 text-xs text-[#817970] dark:text-[#D8C6A7]">আপনার শেয়ার করা পণ্যটি খোলা হচ্ছে…</p>
          </div>
        </div>
      )}
      {sharedProductError && !sharedProductLoading && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#F8F5EF] dark:bg-[#44372F] px-6" role="alert">
          <div className="w-full max-w-sm rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-6 text-center shadow-xl">
            <h1 className="text-lg font-semibold text-[#44372F] dark:text-[#F8F5EF]">পণ্যটি খুঁজে পাওয়া যায়নি</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#817970] dark:text-[#D8C6A7]">{sharedProductError}</p>
            <button type="button" onClick={() => { sharedProductLookupRef.current = ''; setRouteLocation('/'); window.history.replaceState(null, '', '/'); setSharedProductError(null); }} className="mt-5 rounded-xl bg-[#725746] px-5 py-2.5 text-sm font-semibold text-white">হোমপেজে যান</button>
          </div>
        </div>
      )}
      {activePage === 'home' && (
        <a href="#main-content" className="fixed left-3 top-3 z-[100] -translate-y-[160%] rounded-lg bg-[#725746] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-[#C6A66B]">
          মূল কনটেন্টে যান
        </a>
      )}
      {/* Offline Indicator Banner */}
      {!isOnline && (
        <div className="bg-[#F3EBDD] dark:bg-[#44372F] text-[#725746] dark:text-[#C5A46D] text-xs py-2 px-4 flex items-center justify-center gap-2 border-b border-[#F2D58A] dark:border-[#725746]">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span className="font-medium">অফলাইন মোড — সংরক্ষিত পণ্য দেখানো হচ্ছে</span>
        </div>
      )}

      {/* Slim Dismissible Announcement Bar (<= 36px) */}
      {!bannerDismissed && noticeText && (
        <div className="bg-[#44372F] text-white text-xs py-2 px-4 flex items-center justify-center relative">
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
        onToggleDarkMode={() => {}}
        onSelectCategory={(catId) => {
          setCategoryFilter(catId);
          scrollToCatalog();
        }}
        onGoHome={() => { setCategoryFilter('all'); navigatePage('home'); }}
        onGoCatalog={scrollToCatalog}
        onGoCategories={() => navigatePage('catalog')}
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
        onOpenCart={() => navigatePage('cart')}
      />

      {activePage === 'home' && <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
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
                    <h2 className="mmb-section-title font-display text-lg sm:text-xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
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
                        className="w-8 h-8 rounded-lg border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] flex items-center justify-center text-[#817970] hover:text-[#44372F] dark:text-[#A99B88] dark:hover:text-white transition-colors"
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
                        className="w-8 h-8 rounded-lg border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] flex items-center justify-center text-[#817970] hover:text-[#44372F] dark:text-[#A99B88] dark:hover:text-white transition-colors"
                        aria-label="ডানে স্ক্রোল করুন"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCatalogModalOpen(true)}
                      className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#817970] dark:text-[#E6DCCB] hover:underline whitespace-nowrap shrink-0"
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
                        ? 'border-[#817970] bg-[#F3EBDD] dark:bg-[#725746] dark:border-[#E6DCCB]'
                        : 'border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] hover:border-[#817970]'
                    }`}
                  >
                    <div className="relative w-full aspect-square rounded-lg bg-[#44372F] dark:bg-[#817970] text-white flex items-center justify-center overflow-hidden mb-2">
                      <Sparkles className="w-7 h-7 text-[#C5A46D] transition-transform duration-300 group-hover:scale-110" />
                    </div>
                    <p className="text-xs font-semibold text-[#44372F] dark:text-[#FFFEFC] line-clamp-1">
                      সকল পণ্য
                    </p>
                    <p className="text-[11px] text-[#817970] dark:text-[#E6DCCB] tabular-nums">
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
                            ? 'border-[#817970] bg-[#F3EBDD] dark:bg-[#725746] dark:border-[#E6DCCB]'
                            : 'border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] hover:border-[#817970]'
                        }`}
                      >
                        <div className="relative w-full aspect-square rounded-lg bg-[#FFFEFC] dark:bg-[#44372F] overflow-hidden mb-2">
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
                              <Tag className="w-5 h-5 text-[#817970] dark:text-[#E6DCCB]" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#44372F] dark:text-[#FFFEFC] line-clamp-1">
                          {localizeCategoryName(cat.name)}
                        </p>
                        <p className="text-[11px] text-[#817970] dark:text-[#E6DCCB] tabular-nums">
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
                className="mmb-flash-sale rounded-xl sm:rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-2.5 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#F3EBDD] dark:bg-[#44372F] text-[#927342] dark:text-[#C5A46D] flex items-center justify-center shrink-0">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg sm:text-2xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
                        ফ্ল্যাশ সেল অফার
                      </h2>
                      <p className="text-xs text-[#817970] dark:text-[#A99B88]">
                        সীমিত সময়ের বিশেষ মূল্যছাড়
                      </p>
                    </div>
                  </div>
                  {flashCountdownText && (
                    <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums px-3 py-1.5 rounded-lg bg-[#F3EBDD] dark:bg-[#44372F] text-[#927342] dark:text-[#C5A46D]">
                      সময় বাকি: {flashCountdownText}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 lg:gap-4">
                  {flashProducts.slice(0, 4).map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      imageLoading={index < 2 ? 'eager' : 'lazy'}
                      imageFetchPriority="auto"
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
            <div className="mmb-coupon-strip-inner rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#F3EBDD] dark:bg-[#44372F] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#44372F] dark:text-[#E6DCCB]">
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
                    className="px-2.5 py-1 rounded-lg border border-dashed border-[#817970] bg-white dark:bg-[#44372F] text-[11px] font-bold text-[#44372F] dark:text-[#E6DCCB] hover:bg-[#FFFEFC]"
                  >
                    {c.code} · {c.type === 'percent' ? `${c.value}% ছাড়` : `৳${c.value} ছাড়`}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Section 3: Curated Home Product Discovery */}
        <section
          ref={catalogSectionRef}
          id="catalog"
          className="mmb-daraz-grid max-w-[1440px] mx-auto px-1.5 sm:px-4 lg:px-6 py-4 sm:py-7 space-y-4"
        >
          <div className="block w-full px-0.5">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#A9874F] dark:text-[#C5A46D] mb-1">
                MM BAZAAR PICKS
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
                {searchQuery.trim()
                  ? `“${searchQuery.trim()}” সার্চের ফলাফল`
                  : categoryFilter !== 'all'
                    ? `${localizeCategoryName(categoryMap.get(categoryFilter)?.name || 'নির্বাচিত পণ্য')} ক্যাটাগরির পণ্য`
                    : onlyDeals
                      ? 'বিশেষ ছাড়ের পণ্য'
                      : 'আপনার পছন্দের পণ্য'}
              </h2>
              <p className="text-xs sm:text-sm text-[#817970] dark:text-[#A99B88] mt-1">
                {searchQuery.trim() || categoryFilter !== 'all'
                  ? `মোট ${filteredProducts.length.toLocaleString('bn-BD')} টি মিল পাওয়া পণ্য`
                  : onlyDeals ? 'দারুণ দামে বেছে নিন আপনার পছন্দের পণ্য' : 'জনপ্রিয় ও নির্বাচিত পণ্য এক জায়গায়'}
              </p>
            </div>
          </div>

          {!initialProductsLoaded && !initialProductsError ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] overflow-hidden animate-pulse">
                  <div className="aspect-square bg-[#F8F5EF] dark:bg-[#725746]" />
                  <div className="p-3 sm:p-4 space-y-2">
                    <div className="h-3 w-20 rounded bg-[#F8F5EF] dark:bg-[#725746]" />
                    <div className="h-4 w-3/4 rounded bg-[#F8F5EF] dark:bg-[#725746]" />
                    <div className="h-5 w-24 rounded bg-[#F8F5EF] dark:bg-[#725746]" />
                  </div>
                </div>
              ))}
            </div>
          ) : initialProductsError ? (
            <div className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#713D45] dark:text-[#C99C96]">{initialProductsError}</p>
              <button type="button" onClick={() => loadStore()} className="px-4 py-2 rounded-xl bg-[#A9874F] text-white text-sm font-semibold">
                পুনরায় চেষ্টা করুন
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#44372F] dark:text-[#FFFEFC]">এই মুহূর্তে দেখানোর মতো পণ্য পাওয়া যায়নি</p>
              <button type="button" onClick={() => navigatePage('catalog')} className="text-sm font-semibold text-[#A9874F] dark:text-[#C5A46D] underline underline-offset-4">
                ক্যাটালগে সব পণ্য দেখুন
              </button>
            </div>
          ) : (
            <>
              {(searchQuery.trim() || categoryFilter !== 'all' || onlyDeals) ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
                  {visibleProducts.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      imageLoading={index < 2 ? 'eager' : 'lazy'}
                      imageFetchPriority="auto"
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
              ) : categories.length > 0 ? (
                <div className="mmb-home-category-showcase space-y-5 sm:space-y-7">
                  {homeCategorySections.map(({ category, products: categoryProducts }, categoryIndex) => { 
                    return (
                      <section key={category.id} className="rounded-xl sm:rounded-2xl overflow-hidden border border-[#E8E4D9] bg-[#FBFAF6]">
                        <div className="flex items-center justify-between gap-3 px-3 sm:px-5 py-3 sm:py-4">
                          <div className="min-w-0">
                            <p className="text-[10px] sm:text-xs uppercase tracking-[0.16em] font-semibold text-[#8A795B]">EXPLORE CATEGORY</p>
                            <h3 className="mt-0.5 text-base sm:text-lg font-semibold text-[#725746] truncate">{localizeCategoryName(category.name)}</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => { setCategoryFilter(category.id); setVisibleLimit(PAGE_SIZE); navigatePage('catalog'); }}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#D8C9A8] bg-white px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#725746] hover:bg-[#F3EFE5] transition-colors"
                          >
                            সব পণ্য <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="mmb-category-products grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 px-2 pb-2 sm:px-4 sm:pb-4">
                          {categoryProducts.map((product, index) => (
                            <ProductCard
                              key={product.id}
                              product={product}
                              imageLoading={categoryIndex === 0 && index < 2 ? 'eager' : 'lazy'}
                              imageFetchPriority="auto"
                              categoryName={category.name}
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
                        {categoryProducts.length === 0 && (
                          <p className="px-3 pb-4 text-xs sm:text-sm text-[#7B8491]" aria-live="polite">
                            {loadingMoreProducts || loadingStore
                              ? 'এই ক্যাটাগরির পণ্য লোড হচ্ছে…'
                              : 'এই ক্যাটাগরিতে এখনো কোনো পণ্য পাওয়া যাচ্ছে না।'}
                          </p>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
                  {visibleProducts.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      imageLoading={index < 2 ? 'eager' : 'lazy'}
                      imageFetchPriority="auto"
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
              )}
              {!searchQuery.trim() && categoryFilter === 'all' && (
                <div ref={homeCategorySentinelRef} className="h-2" aria-hidden="true" />
              )}
              {(searchQuery.trim() || categoryFilter !== 'all') ? (
                <>
                  {visibleLimit < filteredProducts.length && (
                    <div className="pt-4 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((current) => Math.min(current + 24, filteredProducts.length))}
                        className="mmb-home-all-products-cta inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
                      >
                        আরও {Math.min(24, filteredProducts.length - visibleLimit).toLocaleString('bn-BD')} টি পণ্য দেখুন
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  {visibleLimit < filteredProducts.length && <div ref={homeProductsSentinelRef} className="h-1" aria-hidden="true" />}
                </>
              ) : filteredProducts.length > 8 && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => navigatePage('catalog')}
                    className="mmb-home-all-products-cta inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
                  >
                    আরও {Math.min(filteredProducts.length - 8, filteredProducts.length)} টি পণ্যসহ সব দেখুন
                    <ArrowRight className="w-4 h-4" />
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
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
                  সম্প্রতি দেখা পণ্য
                </h2>
                <button
                  type="button"
                  onClick={() => setRecentProductIds([])}
                  className="text-xs text-[#817970] dark:text-[#A99B88] hover:text-[#713D45]"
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
                    className="w-36 sm:w-44 shrink-0 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] overflow-hidden text-left hover:border-[#817970] transition-colors"
                  >
                    <div className="relative w-full aspect-[4/5] bg-[#FFFEFC] dark:bg-[#44372F] overflow-hidden">
                      <span className="absolute inset-1 flex items-center justify-center">
                        <SafeImage
                          src={product.image_url}
                          alt={product.title}
                          className="w-full h-full object-contain object-center"
                        />
                      </span>
                    </div>
                    <div className="p-2.5 space-y-0.5 border-t border-[#F8F5EF] dark:border-[#725746]">
                      <p className="text-xs font-semibold text-[#44372F] dark:text-[#FFFEFC] line-clamp-1">
                        {product.title}
                      </p>
                      <p className="text-xs font-bold text-[#44372F] dark:text-[#E6DCCB] tabular-nums">
                        ৳ {formatMoney(product.price)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

        </section>
      </main>}

      {activePage === 'home' && (
        <>
          <div ref={footerSentinelRef} aria-hidden="true" />
          {footerVisible && (
            <Suspense fallback={null}>
              <Footer
                settings={settings}
                onOpenTrack={() => {
                  setOrdersTab('track');
                  setOrdersOpen(true);
                }}
                onOpenAccount={openAccount}
              />
            </Suspense>
          )}
        </>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-20 md:bottom-6 left-5 z-30 w-11 h-11 rounded-full bg-[#44372F] dark:bg-[#817970] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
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
        onHome={() => { setCategoryFilter('all'); navigatePage('home'); }}
        onCatalog={() => navigatePage('catalog')}
        onCart={() => navigatePage('cart')}
        onWishlist={() => navigatePage('wishlist')}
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
          const returnPath = productReturnPathRef.current || '/';
          // Close the modal deterministically. The underlying catalog/search
          // state remains mounted, so restoring its route must not reset filters.
          window.history.replaceState(
            { ...(window.history.state || {}), mmbProduct: false },
            '',
            returnPath
          );
          const returnUi = productReturnUiRef.current;
          setActivePage(returnUi.activePage);
          setCatalogModalOpen(returnUi.catalogModalOpen);
          setCartOpen(returnUi.cartOpen);
          setWishlistOpen(returnUi.wishlistOpen);
          setAccountOpen(returnUi.accountOpen);
          setRouteLocation(returnPath);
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
        pageMode={activePage === 'catalog'}
        categories={categories}
        products={products}
        toggles={toggles}
        selectedCategory={categoryFilter}
        wishlistIds={wishlistIds}
        onClose={() => activePage === 'catalog' ? navigatePage('home', true) : dismissBackLayer(() => setCatalogModalOpen(false))}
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
        pageMode={activePage === 'cart'}
        initialStep={cartInitialStep}
        lines={cartLines}
        activeCoupons={activeCoupons}
        settings={settings}
        toggles={toggles}
        userId={authUser.userId}
        userProfile={userProfile}
        onClose={() => activePage === 'cart' ? navigatePage('home', true) : dismissBackLayer(() => setCartOpen(false))}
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
        onRequireAuth={() => navigatePage('profile')}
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
        onClose={() => dismissBackLayer(() => setOrdersOpen(false))}
        onPrintReceipt={(receipt) => setActiveReceipt(receipt)}
        onNotify={notify}
      />}

      {accountOpen && <AccountModal
        open={accountOpen}
        pageMode={activePage === 'profile'}
        userId={authUser.userId}
        email={authUser.email}
        profile={userProfile}
        settings={settings}
        hasUnreadChat={hasUnreadChat}
        wishlistCount={wishlistIds.length}
        showWishlist={toggles.f_s_wishlist}
        darkMode={darkMode}
        onToggleDarkMode={() => {}}
        onClose={() => dismissBackLayer(closeAccount)}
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
        onOpenWishlist={() => navigatePage('wishlist')}
        onNotify={notify}
      />}

      {wishlistOpen && <WishlistDrawer
        open={wishlistOpen}
        pageMode={activePage === 'wishlist'}
        products={wishlistProducts}
        onClose={() => activePage === 'wishlist' ? navigatePage('home', true) : dismissBackLayer(() => setWishlistOpen(false))}
        onOpenProduct={openProduct}
        onAddToCart={(p) => addToCart(p)}
        onBuyNow={(p) => handleBuyNow(p)}
        onRemove={toggleWishlist}
        onClearWishlist={() => {
          setWishlistIds([]);
          notify('পছন্দের তালিকা খালি করা হয়েছে', 'info');
        }}
        onBrowseCatalog={() => navigatePage('catalog')}
      />}

      {supportOpen && <SupportChatDrawer
        open={supportOpen}
        userId={authUser.userId}
        email={authUser.email}
        profile={userProfile}
        settings={settings}
        refreshSignal={chatRefreshSignal}
        onClose={() => dismissBackLayer(() => {
          setSupportOpen(false);
          refreshUnreadChat(authUser.userId);
        })}
        onRequireAuth={openAccount}
        onNotify={notify}
      />}
      </Suspense>

      {isVoiceListening && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[92vw] max-w-md rounded-2xl border border-[#817970] bg-[#44372F] text-white shadow-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#713D45] text-white flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#C5A46D]">শুনছি... পণ্যের নাম বলুন</p>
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

      {toasts.length > 0 && (
        <Suspense fallback={null}>
          <ToastContainer
            toasts={toasts}
            onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
      {activeReceipt && <PrintableReceiptModal
        receipt={activeReceipt}
        settings={settings}
        onClose={() => dismissBackLayer(() => setActiveReceipt(null))}
      />}
      </Suspense>
    </div>
  );
}
