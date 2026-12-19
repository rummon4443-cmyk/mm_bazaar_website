import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, Grid2X2, Mic, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, FeatureToggles, Product, SortMode } from '../types/store';
import {
  expandSmartSearchTokens,
  getAvailableStock,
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
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [limit, setLimit] = useState(12);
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

  const filtered = useMemo(() => {
    const tokens = expandSmartSearchTokens(query);
    const minVal = minPrice ? Number(minPrice) : 0;
    const maxVal = maxPrice ? Number(maxPrice) : Number.MAX_SAFE_INTEGER;

    const list = products.filter((p) => {
      if (catId !== 'all' && p.category_id !== catId) return false;
      const price = Number(p.price ?? 0);
      if (price < minVal || price > maxVal) return false;
      if (onlyInStock && getAvailableStock(p) <= 0) return false;
      if (tokens.length > 0) {
        const catName = categories.find((c) => c.id === p.category_id)?.name ?? '';
        const haystack = [p.title, p.brand, p.description, catName, localizeCategoryName(catName)]
          .filter(Boolean)
          .join(' ')
          .normalize('NFC')
          .toLowerCase();
        if (!tokens.some((tok) => haystack.includes(tok))) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortMode === 'price_asc') sorted.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sortMode === 'price_desc') sorted.sort((a, b) => Number(b.price) - Number(a.price));
    else if (sortMode === 'rating') sorted.sort((a, b) => Number(b.avg_rating ?? 0) - Number(a.avg_rating ?? 0));
    else sorted.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    return sorted;
  }, [products, categories, catId, query, minPrice, maxPrice, onlyInStock, sortMode]);

  if (!open) return null;

  if (pageMode) {
    const activeCategory = categories.find((category) => category.id === catId) ?? null;
    const catalogCategories = categories
      .map((category) => ({
        category,
        items: products.filter((product) => product.category_id === category.id),
      }))
      .filter(({ items }) => items.length > 0);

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
      <main className="w-full flex-1 bg-[#FAFAF8] dark:bg-[#0A1813] px-3 sm:px-5 lg:px-6 py-4 sm:py-6 pb-24">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex items-center gap-3">
            {activeCategory && (
              <button
                type="button"
                onClick={() => setCatId('all')}
                className="w-10 h-10 shrink-0 rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-white dark:bg-[#12261F] flex items-center justify-center"
                aria-label="সব ক্যাটাগরিতে ফিরুন"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#062F25] dark:text-[#F0F8F3]">
                {activeCategory ? localizeCategoryName(activeCategory.name) : 'ক্যাটালগ'}
              </h1>
              <p className="text-xs sm:text-sm text-[#64786D] dark:text-[#A8BCAF] mt-1">
                {activeCategory
                  ? `${products.filter((product) => product.category_id === activeCategory.id).length} টি পণ্য`
                  : 'ক্যাটাগরি অনুযায়ী পণ্য দেখুন'}
              </p>
            </div>
          </div>

          {activeCategory ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base sm:text-lg font-semibold text-[#142B22] dark:text-[#F0F8F3]">
                  {localizeCategoryName(activeCategory.name)} এর সব পণ্য
                </h2>
                <button
                  type="button"
                  onClick={() => setCatId('all')}
                  className="text-xs sm:text-sm font-semibold text-[#087F5B] dark:text-[#42C997] whitespace-nowrap"
                >
                  সব ক্যাটাগরি
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3.5">
                {products
                  .filter((product) => product.category_id === activeCategory.id)
                  .map(renderProduct)}
              </div>
            </section>
          ) : catalogCategories.length > 0 ? (
            <div className="space-y-7 sm:space-y-9">
              {catalogCategories.map(({ category, items }) => (
                <section key={category.id} className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {category.icon_url?.trim() ? (
                        <SafeImage
                          src={category.icon_url}
                          alt={category.name}
                          className="w-9 h-9 rounded-xl object-contain bg-white dark:bg-[#12261F] p-1 shrink-0"
                        />
                      ) : (
                        <span className="w-9 h-9 rounded-xl bg-[#E8F2EC] dark:bg-[#17352B] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-bold text-[#142B22] dark:text-[#F0F8F3] truncate">
                          {localizeCategoryName(category.name)}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-[#718278] dark:text-[#A8BCAF]">
                          {items.length} টি পণ্য
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCatId(category.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#087F5B] dark:text-[#42C997] whitespace-nowrap"
                    >
                      আরও পণ্য দেখুন
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3.5">
                    {items.slice(0, 4).map(renderProduct)}
                  </div>
                  {items.length > 4 && (
                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setCatId(category.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-xs font-semibold text-[#087F5B] dark:text-[#42C997]"
                      >
                        {localizeCategoryName(category.name)} ক্যাটাগরির সব {items.length} টি পণ্য দেখুন
                      </button>
                    </div>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-10 text-center">
              <p className="text-sm font-semibold text-[#142B22] dark:text-[#F0F8F3]">এখনো কোনো ক্যাটাগরিতে পণ্য নেই</p>
            </div>
          )}
        </div>
      </main>
    );
  }

  const handleReset = () => {
    setCatId('all');
    setQuery('');
    setMinPrice('');
    setMaxPrice('');
    setOnlyInStock(false);
    setSortMode('newest');
    setLimit(12);
  };

  return (
    <div className={pageMode ? "w-full flex-1 flex justify-center pb-20" : "fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4"}>
      {!pageMode && <div className="fixed inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />}

      <div role="dialog" aria-modal="true" aria-labelledby="mm-category-dialog-title" className={pageMode ? "relative w-full max-w-5xl min-h-[calc(100dvh-8rem)] bg-[#FAFAF8] dark:bg-[#0A1813] border-x border-[#E2E8E4] dark:border-[#234136] flex flex-col" : "relative w-full max-w-6xl h-[100dvh] sm:h-[92vh] bg-[#FAFAF8] dark:bg-[#0A1813] sm:rounded-2xl border border-[#E2E8E4] dark:border-[#234136] shadow-2xl flex flex-col overflow-hidden"}>
        {/* Top Sticky Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Grid2X2 className="w-5 h-5 text-[#087F5B] dark:text-[#42C997] shrink-0" />
            <div className="min-w-0">
              <h2 id="mm-category-dialog-title" className="font-display text-base sm:text-lg font-semibold text-[#062F25] dark:text-[#F0F8F3] truncate">
                ক্যাটালগ ও ক্যাটাগরি
              </h2>
              <p className="text-[11px] text-[#5B7266] dark:text-[#98B2A5] tabular-nums">
                {filtered.length} টি পণ্য · {categories.length} টি ক্যাটাগরি
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-[#E2E8E4] dark:border-[#234136] flex items-center justify-center text-[#142B22] dark:text-[#F0F8F3] shrink-0"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Search, Sort & Category Controls */}
        <div className="px-3 sm:px-6 py-3 border-b border-[#E8EEEA] dark:border-[#1E3A2F] bg-white dark:bg-[#0F211B] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isListening ? 'শুনছি... পণ্যের নাম বলুন' : 'ক্যাটালগে পণ্য খুঁজুন...'}
                className="w-full min-h-[38px] rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-16 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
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
                      ? 'bg-[#D64545] text-white'
                      : 'text-[#087F5B] dark:text-[#42C997] hover:bg-[#EDF5F0] dark:hover:bg-[#17352B]'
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
              className="min-h-[38px] rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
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
                  ? 'border-[#062F25] bg-[#062F25] text-white dark:border-[#42C997] dark:bg-[#087F5B]'
                  : 'border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>ফিল্টার</span>
            </button>
          </div>

          {voiceHint && (
            <p className="text-xs font-medium text-[#087F5B] dark:text-[#42C997] px-1">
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
                className="rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] px-3 py-1.5 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="সর্বোচ্চ দাম (৳)"
                aria-label="সর্বোচ্চ দাম"
                className="rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] px-3 py-1.5 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
              />
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm px-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="w-4 h-4 accent-[#087F5B]"
                />
                <span>স্টকে আছে</span>
              </label>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] text-xs font-medium text-[#087F5B] dark:text-[#42C997]"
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
                    ? 'bg-[#062F25] text-white dark:bg-[#087F5B]'
                    : 'bg-[#F3F7F5] dark:bg-[#132922] text-[#425A4F] dark:text-[#B4C9BE]'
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
                      ? 'bg-[#062F25] text-white dark:bg-[#087F5B]'
                      : 'bg-[#F3F7F5] dark:bg-[#132922] text-[#425A4F] dark:text-[#B4C9BE]'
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4DFD8] dark:border-[#2C4F41] text-[11px] font-medium shrink-0 text-[#425A4F] dark:text-[#B4C9BE]"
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
                      ? 'border-[#062F25] bg-[#062F25] text-white dark:border-[#42C997] dark:bg-[#087F5B]'
                      : 'border-[#E2E8E4] dark:border-[#234136] bg-[#FAFCFB] dark:bg-[#12261F]'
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
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-[#142B22] dark:text-[#F0F8F3]">
                কোনো পণ্য পাওয়া যায়নি
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-xs font-semibold"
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
                onClick={() => setLimit((n) => n + 12)}
                className="px-5 py-2.5 rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-white dark:bg-[#0F211B] text-xs font-semibold hover:bg-[#F3F7F5] dark:hover:bg-[#173229] tabular-nums"
              >
                আরও দেখুন ({filtered.length - limit} বাকি)
              </button>
            </div>
          )}
        </div>

        {/* Bottom Sticky Apply Bar */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] text-xs sm:text-sm font-medium"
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
            className="px-5 py-2.5 rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-xs sm:text-sm font-semibold hover:bg-[#084436] transition-colors"
          >
            মূল পেজে দেখুন ({filtered.length})
          </button>
        </div>
      </div>
    </div>
  );
}
