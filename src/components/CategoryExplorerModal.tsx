import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, Grid2X2, Mic, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, FeatureToggles, Product, SortMode } from '../types/store';
import { fetchProductsByIds, searchProductIds } from '../services/supabase';
import {
  getAvailableStock,
  matchesProductSearch,
  localizeCategoryName,
} from '../utils/format';
import { useVoiceSearch } from '../hooks/useVoiceSearch';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface CategoryExplorerModalProps {
  open: boolean;
  pageMode?: boolean;
  categories: Category[];
  products: Product[];
  toggles: FeatureToggles;
  selectedCategory: string;
  wishlistIds: string[];
  onClose: () => void;
  onApplyToStore: (params: {
    categoryId: string;
    minPrice: string;
    maxPrice: string;
    onlyInStock: boolean;
    sortMode: SortMode;
  }) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
}

export function CategoryExplorerModal({
  open,
  pageMode = false,
  categories,
  products,
  toggles,
  selectedCategory,
  wishlistIds,
  onClose,
  onApplyToStore,
  onOpenProduct,
  onQuickAdd,
  onBuyNow,
  onToggleWishlist,
}: CategoryExplorerModalProps) {
  const [catId, setCatId] = useState(selectedCategory || 'all');
  const [query, setQuery] = useState('');
  const [remoteSearchProducts, setRemoteSearchProducts] = useState<Product[]>([]);
  const [remoteSearchReady, setRemoteSearchReady] = useState(false);
  const [remoteSearchLoading, setRemoteSearchLoading] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [limit, setLimit] = useState(24);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const [showAllCats, setShowAllCats] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [voiceHint, setVoiceHint] = useState('');

  const { isListening, startVoiceSearch } = useVoiceSearch((msg) => {
    setVoiceHint(msg);
  });

  useEffect(() => {
    if (!voiceHint) return;
    const t = window.setTimeout(() => setVoiceHint(''), 3200);
    return () => window.clearTimeout(t);
  }, [voiceHint]);

  useEffect(() => {
    if (open) {
      setCatId(selectedCategory || 'all');
    }
  }, [open, selectedCategory]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      if (p.category_id) {
        map.set(p.category_id, (map.get(p.category_id) ?? 0) + 1);
      }
    }
    return map;
  }, [products]);

  useEffect(() => {
    const term = query.trim();
    let cancelled = false;
    if (term.length < 2) {
      setRemoteSearchProducts([]);
      setRemoteSearchReady(false);
      setRemoteSearchLoading(false);
      return;
    }

    setRemoteSearchReady(false);
    setRemoteSearchLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        // Use the same indexed database search as the homepage. The catalog
        // must not be limited to whichever product pages happen to be loaded
        // in the browser at the time the customer types.
        const ids = await searchProductIds(term, 'all', 0, Number.MAX_SAFE_INTEGER);
        const matches = await fetchProductsByIds(ids);
        if (cancelled) return;
        setRemoteSearchProducts(matches);
        setRemoteSearchReady(true);
      } catch {
        if (cancelled) return;
        // Fall back to the currently loaded catalogue if the search service
        // is temporarily unavailable.
        setRemoteSearchProducts([]);
        setRemoteSearchReady(true);
      } finally {
        if (!cancelled) setRemoteSearchLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const filtered = useMemo(() => {
    const minVal = minPrice ? Number(minPrice) : 0;
    const maxVal = maxPrice ? Number(maxPrice) : Number.MAX_SAFE_INTEGER;
    const searching = query.trim().length >= 2;
    const sourceProducts = searching && remoteSearchReady && remoteSearchProducts.length > 0
      ? remoteSearchProducts
      : products;

    const list = sourceProducts.filter((p) => {
      if (catId !== 'all' && p.category_id !== catId) return false;
      const price = Number(p.price ?? 0);
      if (price < minVal || price > maxVal) return false;
      if (onlyInStock && getAvailableStock(p) <= 0) return false;
      // If the database result rows are unavailable, use strict query matching.
      // Never expand a customer's query into dozens of loose synonyms here:
      // that was causing unrelated products to appear as search results.
      if (searching && remoteSearchProducts.length === 0) {
        const catName = categories.find((c) => c.id === p.category_id)?.name ?? '';
        if (!matchesProductSearch(query, [p.title, p.brand, p.description, catName, localizeCategoryName(catName)])) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortMode === 'price_asc') sorted.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sortMode === 'price_desc') sorted.sort((a, b) => Number(b.price) - Number(a.price));
    else if (sortMode === 'rating') sorted.sort((a, b) => Number(b.avg_rating ?? 0) - Number(a.avg_rating ?? 0));
    else if (!searching || remoteSearchProducts.length === 0) sorted.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    return sorted;
  }, [products, remoteSearchProducts, remoteSearchReady, categories, catId, query, minPrice, maxPrice, onlyInStock, sortMode]);

  useEffect(() => {
    setLimit(24);
  }, [catId, query, minPrice, maxPrice, onlyInStock, sortMode, remoteSearchProducts, remoteSearchReady]);

  // In the full catalogue, reveal the next batch as customers scroll instead of
  // making them tap a small "load more" button dozens of times.
  useEffect(() => {
    if (!open || !pageMode || limit >= filtered.length) return;
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setLimit((current) => Math.min(current + 24, filtered.length));
      }
    }, { rootMargin: '700px 0px' });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, pageMode, limit, filtered.length]);

  if (!open) return null;

  const handleReset = () => {
    setCatId('all');
    setQuery('');
    setMinPrice('');
    setMaxPrice('');
    setOnlyInStock(false);
    setSortMode('newest');
    setLimit(24);
  };

  if (pageMode) {
    const activeCategory = categories.find((category) => category.id === catId) ?? null;
    const visibleProducts = filtered.slice(0, limit);
    const activeFilterCount = Number(Boolean(minPrice)) + Number(Boolean(maxPrice)) + Number(onlyInStock);

    const chooseCategory = (id: string) => {
      setCatId(id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const renderProduct = (product: Product) => (
      <ProductCard
        key={product.id}
        product={product}
        categoryName={product.category_id ? categoryMap.get(product.category_id)?.name : undefined}
        isWishlisted={wishlistIds.includes(product.id)}
        showWishlist={toggles.f_s_wishlist}
        showBrand={toggles.f_p_brand}
        showOldPrice={toggles.f_p_oldprice}
        onOpen={(item) => {
          onClose();
          onOpenProduct(item);
        }}
        onQuickAdd={onQuickAdd}
        onBuyNow={(item) => {
          onClose();
          onBuyNow(item);
        }}
        onToggleWishlist={onToggleWishlist}
      />
    );

    return (
      <main className="mmb-catalog-page w-full flex-1 bg-[#F6F8F6] dark:bg-[#091710] px-3 sm:px-5 lg:px-7 py-4 sm:py-6 pb-24">
        <div className="max-w-[1440px] mx-auto">
          <div className="mb-4 sm:mb-6">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#718278] dark:text-[#9CB2A5] mb-2">
              <span>হোম</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-[#A9874F] dark:text-[#C5A46D] font-semibold">ক্যাটালগ</span>
              {activeCategory && (
                <>
                  <ChevronRight className="w-3 h-3" />
                  <span className="font-semibold text-[#A9874F] dark:text-[#C5A46D] truncate">{localizeCategoryName(activeCategory.name)}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#123629] dark:text-[#F8F5EF]">
                  {query.trim() ? `“${query.trim()}” সার্চের ফলাফল` : (activeCategory ? localizeCategoryName(activeCategory.name) : 'সব পণ্য')}
                </h1>
                <p className="text-xs sm:text-sm text-[#718278] dark:text-[#A8BCAF] mt-1">
                  {remoteSearchLoading ? 'পণ্য খোঁজা হচ্ছে…' : `${filtered.length.toLocaleString('bn-BD')} টি পণ্য পাওয়া গেছে`}
                </p>
              </div>
              {catId !== 'all' && (
                <button type="button" onClick={() => chooseCategory('all')} className="text-xs font-semibold text-[#A9874F] dark:text-[#C5A46D] underline underline-offset-4">
                  সব ক্যাটাগরি দেখুন
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 items-start">
            <aside className="hidden lg:block w-[245px] shrink-0 rounded-2xl border border-[#E1E9E3] dark:border-[#244437] bg-white dark:bg-[#10231A] p-4 sticky top-24">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-sm text-[#173A2B] dark:text-[#F8F5EF]">ক্যাটাগরি</h2>
                <span className="text-[10px] text-[#829188]">{categories.length} টি</span>
              </div>
              <div className="space-y-1 max-h-[420px] overflow-y-auto pr-1">
                <button type="button" onClick={() => chooseCategory('all')} className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${catId === 'all' ? 'bg-[#EAF4ED] text-[#075B40] dark:bg-[#174333] dark:text-[#8CE0B7] font-bold' : 'text-[#53675B] dark:text-[#D8C6A7] hover:bg-[#F4F8F5] dark:hover:bg-[#183329]'}`}>
                  <span>সব পণ্য</span><span>{products.length}</span>
                </button>
                {categories.map((category) => (
                  <button key={category.id} type="button" onClick={() => chooseCategory(category.id)} className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${catId === category.id ? 'bg-[#EAF4ED] text-[#075B40] dark:bg-[#174333] dark:text-[#8CE0B7] font-bold' : 'text-[#53675B] dark:text-[#D8C6A7] hover:bg-[#F4F8F5] dark:hover:bg-[#183329]'}`}>
                    <span className="flex items-center gap-2 min-w-0">
                      {category.icon_url?.trim() ? <SafeImage src={category.icon_url} alt={category.name} className="w-5 h-5 rounded object-contain shrink-0" /> : <Grid2X2 className="w-4 h-4 shrink-0 opacity-60" />}
                      <span className="truncate">{localizeCategoryName(category.name)}</span>
                    </span>
                    <span className="text-[10px] opacity-70">{categoryCounts.get(category.id) ?? 0}</span>
                  </button>
                ))}
              </div>
              <div className="border-t border-[#E8EEE9] dark:border-[#29483B] mt-4 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm text-[#173A2B] dark:text-[#F8F5EF]">দাম ও স্টক</h3>
                  {activeFilterCount > 0 && <button type="button" onClick={() => { setMinPrice(''); setMaxPrice(''); setOnlyInStock(false); }} className="text-[10px] text-[#A9874F]">রিসেট</button>}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="সর্বনিম্ন ৳" aria-label="সর্বনিম্ন দাম" className="min-w-0 w-full rounded-lg border border-[#D8E3DA] dark:border-[#315343] bg-[#FAFCFA] dark:bg-[#142B21] px-2 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A9874F]" />
                  <input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="সর্বোচ্চ ৳" aria-label="সর্বোচ্চ দাম" className="min-w-0 w-full rounded-lg border border-[#D8E3DA] dark:border-[#315343] bg-[#FAFCFA] dark:bg-[#142B21] px-2 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A9874F]" />
                </div>
                <label className="flex items-center gap-2 mt-3 text-xs text-[#53675B] dark:text-[#D8C6A7] cursor-pointer">
                  <input type="checkbox" checked={onlyInStock} onChange={(e) => setOnlyInStock(e.target.checked)} className="w-4 h-4 accent-[#A9874F]" />
                  শুধু স্টকে থাকা পণ্য
                </label>
              </div>
            </aside>

            <section className="min-w-0 flex-1 w-full">
              <div className="rounded-2xl border border-[#E1E9E3] dark:border-[#244437] bg-white dark:bg-[#10231A] p-3 sm:p-4 mb-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-[#819087] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={isListening ? 'শুনছি... পণ্যের নাম বলুন' : 'পণ্য, ব্র্যান্ড বা ক্যাটাগরি খুঁজুন'} className="w-full h-11 rounded-xl border border-[#D8E3DA] dark:border-[#315343] bg-[#FAFCFA] dark:bg-[#142B21] pl-9 pr-16 text-sm outline-none focus:ring-2 focus:ring-[#A9874F]" />
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {query && <button type="button" onClick={() => setQuery('')} className="p-1.5 rounded-lg text-[#718278]" aria-label="সার্চ মুছুন"><X className="w-3.5 h-3.5" /></button>}
                      <button type="button" onClick={() => startVoiceSearch({ onTranscript: (text) => setQuery(text) })} className={`p-2 rounded-lg ${isListening ? 'bg-red-600 text-white' : 'text-[#A9874F] hover:bg-[#EAF4ED] dark:hover:bg-[#1B3A2C]'}`} aria-label="ভয়েস সার্চ"><Mic className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <select value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)} aria-label="পণ্য সাজান" className="h-11 min-w-0 flex-1 sm:w-[190px] rounded-xl border border-[#D8E3DA] dark:border-[#315343] bg-white dark:bg-[#142B21] px-3 text-xs sm:text-sm font-medium text-[#294638] dark:text-[#E3F1E8] outline-none focus:ring-2 focus:ring-[#A9874F]">
                      <option value="newest">সাজান: নতুন</option>
                      <option value="price_asc">দাম: কম থেকে বেশি</option>
                      <option value="price_desc">দাম: বেশি থেকে কম</option>
                      <option value="rating">সেরা রেটিং</option>
                    </select>
                    <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className="lg:hidden inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl border border-[#D8E3DA] dark:border-[#315343] text-xs font-semibold text-[#315343] dark:text-[#D7E8DC]">
                      <SlidersHorizontal className="w-4 h-4" /> ফিল্টার {activeFilterCount > 0 && <span className="rounded-full bg-[#A9874F] text-white min-w-5 h-5 flex items-center justify-center">{activeFilterCount}</span>}
                    </button>
                  </div>
                </div>

                <div className="lg:hidden mt-3 flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  <button type="button" onClick={() => chooseCategory('all')} className={`shrink-0 rounded-full px-3.5 py-2 text-[11px] font-semibold ${catId === 'all' ? 'bg-[#075B40] text-white' : 'bg-[#F0F5F1] dark:bg-[#1A3529] text-[#53675B] dark:text-[#C3D5C9]'}`}>সব পণ্য</button>
                  {categories.map((category) => (
                    <button key={category.id} type="button" onClick={() => chooseCategory(category.id)} className={`shrink-0 rounded-full px-3.5 py-2 text-[11px] font-semibold ${catId === category.id ? 'bg-[#075B40] text-white' : 'bg-[#F0F5F1] dark:bg-[#1A3529] text-[#53675B] dark:text-[#C3D5C9]'}`}>{localizeCategoryName(category.name)}</button>
                  ))}
                </div>

                {showFilters && (
                  <div className="lg:hidden mt-3 pt-3 border-t border-[#E8EEE9] dark:border-[#29483B] grid grid-cols-2 gap-2">
                    <input type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="সর্বনিম্ন দাম (৳)" className="min-w-0 rounded-lg border border-[#D8E3DA] dark:border-[#315343] bg-[#FAFCFA] dark:bg-[#142B21] px-3 py-2.5 text-xs" />
                    <input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="সর্বোচ্চ দাম (৳)" className="min-w-0 rounded-lg border border-[#D8E3DA] dark:border-[#315343] bg-[#FAFCFA] dark:bg-[#142B21] px-3 py-2.5 text-xs" />
                    <label className="col-span-2 flex items-center gap-2 text-xs text-[#53675B] dark:text-[#C3D5C9]"><input type="checkbox" checked={onlyInStock} onChange={(e) => setOnlyInStock(e.target.checked)} className="w-4 h-4 accent-[#A9874F]" /> শুধু স্টকে থাকা পণ্য</label>
                  </div>
                )}
              </div>

              {voiceHint && <p className="text-xs text-[#A9874F] mb-2">{voiceHint}</p>}

              <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#173A2B] dark:text-[#F8F5EF]">{query.trim() ? `“${query.trim()}” সার্চের ফলাফল` : (activeCategory ? localizeCategoryName(activeCategory.name) : 'সকল পণ্য')}</h2>
                  <p className="text-[10px] sm:text-xs text-[#829188] mt-0.5">{remoteSearchLoading ? 'পণ্য খোঁজা হচ্ছে…' : `মোট ${filtered.length.toLocaleString('bn-BD')} টি পণ্য`}</p>
                </div>
                {(query || minPrice || maxPrice || onlyInStock) && <button type="button" onClick={() => { setQuery(''); setMinPrice(''); setMaxPrice(''); setOnlyInStock(false); }} className="text-[10px] sm:text-xs font-semibold text-[#A9874F] dark:text-[#C5A46D] whitespace-nowrap">ফিল্টার মুছুন</button>}
              </div>

              {remoteSearchLoading ? (
                <div className="rounded-2xl border border-[#E1E9E3] dark:border-[#244437] bg-white dark:bg-[#10231A] p-12 text-center text-sm text-[#60766A]" role="status">পণ্য খোঁজা হচ্ছে…</div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-[#E1E9E3] dark:border-[#244437] bg-white dark:bg-[#10231A] p-12 text-center">
                  <Search className="w-8 h-8 mx-auto mb-3 text-[#A0B0A5]" />
                  <p className="text-sm font-semibold text-[#173A2B] dark:text-[#F8F5EF]">কোনো পণ্য পাওয়া যায়নি</p>
                  <p className="text-xs text-[#829188] mt-1">সার্চ বা ফিল্টার পরিবর্তন করে দেখুন</p>
                  <button type="button" onClick={handleReset} className="mt-4 px-4 py-2 rounded-lg bg-[#075B40] text-white text-xs font-semibold">সব ফিল্টার রিসেট</button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-2 sm:gap-3 lg:gap-4">
                  {visibleProducts.map(renderProduct)}
                </div>
              )}

              {filtered.length > limit && (
                <div className="flex justify-center pt-6 pb-3">
                  <button type="button" onClick={() => setLimit((current) => Math.min(current + 24, filtered.length))} className="min-h-11 px-7 rounded-xl border border-[#BFD3C5] dark:border-[#315343] bg-white dark:bg-[#10231A] text-xs sm:text-sm font-bold text-[#075B40] dark:text-[#8CE0B7] hover:bg-[#EFF6F0] dark:hover:bg-[#19382B] transition-colors">
                    আরও {Math.min(24, filtered.length - limit).toLocaleString('bn-BD')} টি পণ্য দেখুন ({(filtered.length - limit).toLocaleString('bn-BD')} বাকি)
                  </button>
                </div>
              )}
              {filtered.length > limit && <div ref={loadMoreSentinelRef} className="h-1" aria-hidden="true" />}
            </section>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className={pageMode ? "w-full flex-1 flex justify-center pb-20" : "fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4"}>
      {!pageMode && <div className="fixed inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />}

      <div role="dialog" aria-modal="true" aria-labelledby="mm-category-dialog-title" className={pageMode ? "relative w-full max-w-5xl min-h-[calc(100dvh-8rem)] bg-[#F8F5EF] dark:bg-[#0A1813] border-x border-[#E2E8E4] dark:border-[#725746] flex flex-col" : "relative w-full max-w-6xl h-[100dvh] sm:h-[92vh] bg-[#F8F5EF] dark:bg-[#0A1813] sm:rounded-2xl border border-[#E2E8E4] dark:border-[#725746] shadow-2xl flex flex-col overflow-hidden"}>
        {/* Top Sticky Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E2E8E4] dark:border-[#725746] bg-white dark:bg-[#44372F] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Grid2X2 className="w-5 h-5 text-[#A9874F] dark:text-[#C5A46D] shrink-0" />
            <div className="min-w-0">
              <h2 id="mm-category-dialog-title" className="font-display text-base sm:text-lg font-semibold text-[#725746] dark:text-[#F8F5EF] truncate">
                ক্যাটালগ ও ক্যাটাগরি
              </h2>
              <p className="text-[11px] text-[#725746] dark:text-[#A99B88] tabular-nums">
                {filtered.length} টি পণ্য · {categories.length} টি ক্যাটাগরি
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-[#E2E8E4] dark:border-[#725746] flex items-center justify-center text-[#44372F] dark:text-[#F8F5EF] shrink-0"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Search, Sort & Category Controls */}
        <div className="px-3 sm:px-6 py-3 border-b border-[#E8EEEA] dark:border-[#725746] bg-white dark:bg-[#44372F] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isListening ? 'শুনছি... পণ্যের নাম বলুন' : 'ক্যাটালগে পণ্য খুঁজুন...'}
                className="w-full min-h-[38px] rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#12261F] pl-9 pr-16 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="p-1 rounded text-[#6D8076]"
                    aria-label="মুছুন"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    startVoiceSearch({
                      onTranscript: (text) => setQuery(text),
                    })
                  }
                  className={`p-1.5 rounded-lg transition-colors ${
                    isListening
                      ? 'bg-[#713D45] text-white'
                      : 'text-[#A9874F] dark:text-[#C5A46D] hover:bg-[#EDF5F0] dark:hover:bg-[#725746]'
                  }`}
                  aria-label={isListening ? 'ভয়েস সার্চ বন্ধ করুন' : 'ভয়েস সার্চ'}
                >
                  <Mic className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="সাজানোর ধরন"
              className="min-h-[38px] rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#12261F] px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
            >
              <option value="newest">নতুন পণ্য</option>
              <option value="price_asc">দাম: কম → বেশি</option>
              <option value="price_desc">দাম: বেশি → কম</option>
              <option value="rating">সেরা রেটিং</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-controls="mm-category-filter-controls"
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                showFilters || minPrice || maxPrice || onlyInStock
                  ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                  : 'border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#12261F]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>ফিল্টার</span>
            </button>
          </div>

          {voiceHint && (
            <p className="text-xs font-medium text-[#A9874F] dark:text-[#C5A46D] px-1">
              {voiceHint}
            </p>
          )}

          {showFilters && (
            <div id="mm-category-filter-controls" className="pt-1 grid grid-cols-2 sm:grid-cols-4 gap-2 items-center">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="সর্বনিম্ন দাম (৳)"
                aria-label="সর্বনিম্ন দাম"
                className="rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#12261F] px-3 py-1.5 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="সর্বোচ্চ দাম (৳)"
                aria-label="সর্বোচ্চ দাম"
                className="rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#12261F] px-3 py-1.5 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
              />
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm px-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="w-4 h-4 accent-[#A9874F]"
                />
                <span>স্টকে আছে</span>
              </label>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-xl border border-[#E6DCCB] dark:border-[#725746] text-xs font-medium text-[#A9874F] dark:text-[#C5A46D]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>রিসেট</span>
              </button>
            </div>
          )}

          {/* Horizontal Category Strip + Toggle for Full Category Directory */}
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setCatId('all')}
                aria-pressed={catId === 'all'}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                  catId === 'all'
                    ? 'bg-[#725746] text-white dark:bg-[#A9874F]'
                    : 'bg-[#F8F5EF] dark:bg-[#44372F] text-[#425A4F] dark:text-[#D8C6A7]'
                }`}
              >
                সব ({products.length})
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatId(c.id)}
                  aria-pressed={catId === c.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    catId === c.id
                      ? 'bg-[#725746] text-white dark:bg-[#A9874F]'
                      : 'bg-[#F8F5EF] dark:bg-[#44372F] text-[#425A4F] dark:text-[#D8C6A7]'
                  }`}
                >
                  {c.icon_url?.trim() && (
                    <SafeImage
                      src={c.icon_url}
                      alt={c.name}
                      className="w-4 h-4 rounded object-contain shrink-0"
                    />
                  )}
                  <span>{localizeCategoryName(c.name)}</span>
                  <span className="opacity-70">({categoryCounts.get(c.id) ?? 0})</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAllCats((v) => !v)}
              aria-expanded={showAllCats}
              aria-controls="mm-category-grid"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6DCCB] dark:border-[#725746] text-[11px] font-medium shrink-0 text-[#425A4F] dark:text-[#D8C6A7]"
            >
              <span>গ্রিড</span>
              {showAllCats ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showAllCats && (
            <div id="mm-category-grid" className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 max-h-44 overflow-y-auto">
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCatId(c.id);
                    setShowAllCats(false);
                  }}
                  aria-pressed={catId === c.id}
                  className={`p-2 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                    catId === c.id
                      ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                      : 'border-[#E2E8E4] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#12261F]'
                  }`}
                >
                  {c.icon_url?.trim() && (
                    <SafeImage
                      src={c.icon_url}
                      alt={c.name}
                      className="w-7 h-7 rounded-md object-contain bg-white shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{localizeCategoryName(c.name)}</p>
                    <p className="text-[10px] opacity-75 tabular-nums">{categoryCounts.get(c.id) ?? 0} টি</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Full 2-Column (Mobile) / 3-Column (Desktop) Uncropped Product Grid */}
        <div className={pageMode ? "px-2 sm:px-5 py-3 sm:py-5 space-y-4" : "flex-1 overflow-y-auto px-2 sm:px-5 py-3 sm:py-5 space-y-4"}>
          {remoteSearchLoading ? (
            <div className="rounded-2xl border border-[#E2E8E4] dark:border-[#725746] bg-white dark:bg-[#44372F] p-10 text-center text-sm text-[#60766A]" role="status">পণ্য খোঁজা হচ্ছে…</div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8E4] dark:border-[#725746] bg-white dark:bg-[#44372F] p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-[#44372F] dark:text-[#F8F5EF]">
                কোনো পণ্য পাওয়া যায়নি
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-xs font-semibold"
              >
                ফিল্টার রিসেট করুন
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 sm:gap-3.5">
              {filtered.slice(0, limit).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  categoryName={product.category_id ? categoryMap.get(product.category_id)?.name : undefined}
                  isWishlisted={wishlistIds.includes(product.id)}
                  showWishlist={toggles.f_s_wishlist}
                  showBrand={toggles.f_p_brand}
                  showOldPrice={toggles.f_p_oldprice}
                  onOpen={(p) => {
                    onClose();
                    onOpenProduct(p);
                  }}
                  onQuickAdd={onQuickAdd}
                  onBuyNow={(p) => {
                    onClose();
                    onBuyNow(p);
                  }}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          )}

          {filtered.length > limit && (
            <div className="text-center pt-1 pb-2">
              <button
                type="button"
                onClick={() => setLimit((n) => Math.min(n + 24, filtered.length))}
                className="px-5 py-2.5 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] text-xs font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#725746] tabular-nums"
              >
                আরও {Math.min(24, filtered.length - limit)} টি দেখুন ({filtered.length - limit} বাকি)
              </button>
            </div>
          )}
        </div>

        {/* Bottom Sticky Apply Bar */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#E2E8E4] dark:border-[#725746] bg-white dark:bg-[#44372F] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#E6DCCB] dark:border-[#725746] text-xs sm:text-sm font-medium"
          >
            বন্ধ করুন
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyToStore({
                categoryId: catId,
                minPrice,
                maxPrice,
                onlyInStock,
                sortMode,
              });
              if (!pageMode) onClose();
            }}
            className="px-5 py-2.5 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-xs sm:text-sm font-semibold hover:bg-[#725746] transition-colors"
          >
            মূল পেজে দেখুন ({filtered.length})
          </button>
        </div>
      </div>
    </div>
  );
}
