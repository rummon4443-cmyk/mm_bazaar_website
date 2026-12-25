import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gift,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import type { Banner, Category, Product, StoreSettings } from '../types/store';
import { SafeImage } from './SafeImage';
import { formatMoney, getAvailableStock } from '../utils/format';
import { DebouncedSearchInput } from './DebouncedSearchInput';

interface HeroShowcaseProps {
  settings: StoreSettings;
  banners: Banner[];
  categories: Category[];
  bannersEnabled: boolean;
  totalProducts: number;
  totalCategories: number;
  searchQuery: string;
  searchResultIds?: string[] | null;
  isListening?: boolean;
  products?: Product[];
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  onVoiceSearch: () => void;
  onBrowseCatalog: () => void;
  onBrowseDeals: () => void;
  onBrowseFlash: () => void;
  onOpenSupport: () => void;
  onTrackOrder: () => void;
  onSelectProduct?: (product: Product) => void;
}

export function HeroShowcase({
  settings,
  banners,
  categories,
  bannersEnabled,
  totalProducts,
  totalCategories,
  searchQuery,
  searchResultIds = null,
  isListening = false,
  products = [],
  onSearchChange,
  onSearchSubmit,
  onVoiceSearch,
  onBrowseCatalog,
  onBrowseDeals,
  onBrowseFlash,
  onOpenSupport,
  onTrackOrder,
  onSelectProduct,
}: HeroShowcaseProps) {
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const [isCarouselInteractionPaused, setIsCarouselInteractionPaused] = useState(false);
  const [failedCarouselImageIds, setFailedCarouselImageIds] = useState<Set<string>>(() => new Set());
  const deferredSearchQuery = useDeferredValue(searchQuery);

  // The homepage carousel is driven by the live product catalogue, not the
  // manually maintained campaign-banner table. Only active products with a
  // usable image are included; the catalogue arrives in small background pages.
  const carouselProducts = useMemo(
    () => products.filter((product) =>
      product.is_active !== false &&
      Boolean(product.image_url?.trim().startsWith('http')) &&
      !failedCarouselImageIds.has(product.id)
    ),
    [products, failedCarouselImageIds]
  );
  const hasCarouselProducts = carouselProducts.length > 0;
  const safeIdx = hasCarouselProducts ? activeBannerIdx % carouselProducts.length : 0;
  const currentProduct = hasCarouselProducts ? carouselProducts[safeIdx] : null;

  useEffect(() => {
    setActiveBannerIdx((index) => carouselProducts.length ? index % carouselProducts.length : 0);
  }, [carouselProducts.length]);

  useEffect(() => {
    if (carouselProducts.length <= 1 || isCarouselPaused || isCarouselInteractionPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let interval: number | undefined;
    const startTimer = window.setTimeout(() => {
      interval = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          setActiveBannerIdx((prev) => (prev + 1) % carouselProducts.length);
        }
      }, 5000);
    }, 3000);
    return () => {
      window.clearTimeout(startTimer);
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, [carouselProducts.length, isCarouselPaused, isCarouselInteractionPaused]);

  // Delay the next-slide request so the hero and first product content get the
  // network first. Only one upcoming image is ever preloaded.
  useEffect(() => {
    if (carouselProducts.length <= 1) return;
    const nextProduct = carouselProducts[(safeIdx + 1) % carouselProducts.length];
    if (!nextProduct?.image_url) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      const image = new Image();
      image.decoding = 'async';
      image.src = nextProduct.image_url || '';
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [carouselProducts, safeIdx]);

  const bannerSubtitle = currentProduct
    ? `৳ ${formatMoney(currentProduct.price)} · পণ্যটি দেখতে ট্যাপ করুন`
    : 'পণ্যের ছবি লোড হচ্ছে…';

  const adminOffers = [
    {
      icon: Gift,
      title: settings.offer2_title || 'বিশেষ ছাড়',
      sub: settings.offer2_sub || 'নির্বাচিত পণ্যে সাশ্রয়',
      action: onBrowseDeals,
    },
    {
      icon: Zap,
      title: settings.offer3_title || 'ফ্ল্যাশ সেল',
      sub: settings.offer3_sub || 'সীমিত সময়ের অফার',
      action: onBrowseFlash,
    },
    {
      icon: RotateCcw,
      title: 'রিটার্ন নীতিমালা',
      sub: settings.policy_return?.trim()
        ? settings.policy_return.trim().replace(/\s+/g, ' ').slice(0, 58) + (settings.policy_return.trim().length > 58 ? '…' : '')
        : 'প্রযোজ্য নিয়ম জানতে সাপোর্টে যোগাযোগ করুন',
      action: onOpenSupport,
    },
  ];

  const matchedSuggestions = useMemo(() => {
    if (deferredSearchQuery.trim().length < 2 || !searchResultIds?.length) return [];
    const productsById = new Map(products.map((product) => [product.id, product]));
    return searchResultIds
      .map((id) => productsById.get(id))
      .filter((product): product is Product => Boolean(product) && getAvailableStock(product!) > 0)
      .slice(0, 4);
  }, [deferredSearchQuery, products, searchResultIds]);

  return (
    <section className="mmb-marketplace-hero mmb-hero-shell max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 pt-4 sm:pt-6 pb-5 sm:pb-7">
      <div className="flex flex-col gap-2.5 sm:gap-3 items-stretch">
        {/* Left Editorial Focal Column */}
        <div className="mmb-hero-copy !order-1 flex flex-col rounded-xl border border-[#E6DCCB] dark:border-[#817970] bg-white dark:bg-[#44372F] p-3 sm:p-4 lg:p-5">
          <div className="space-y-2 sm:space-y-2.5">
            <h1 className="mmb-hero-title font-display text-[clamp(1.15rem,2vw,1.65rem)] leading-tight font-semibold tracking-tight text-[#44372F] dark:text-[#F3EBDD] [text-wrap:balance]">
              আপনার প্রতিদিনের বিশ্বস্ত ও রুচিশীল অনলাইন বাজার
            </h1>

            <p className="text-xs sm:text-sm leading-snug text-[#817970] dark:text-[#D8C6A7] max-w-3xl">
              {settings.seo_desc ||
                'ফ্যাশন, ঘড়ি, সুগন্ধি, গৃহসজ্জা ও নিত্যপ্রয়োজনীয় পণ্যের সংগ্রহ থেকে আপনার পছন্দের পণ্য বেছে নিন।'}
            </p>

            {/* Instant Search Bar Above the Fold with Autocomplete Dropdown */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit();
              }}
              className="mmb-hero-search relative flex items-center gap-1.5 pt-0"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#817970] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <DebouncedSearchInput
                  value={searchQuery}
                  onChange={onSearchChange}
                  placeholder={isListening ? 'শুনছি... পণ্যের নাম বলুন' : 'কী খুঁজছেন? যেমন: শীতের জামা, মেয়েদের ব্যাগ, ঘড়ি...'}
                  className="w-full min-h-[40px] rounded-lg border border-[#E6DCCB] dark:border-[#817970] bg-[#FFFEFC] dark:bg-[#44372F] pl-10 pr-18 py-2 text-sm text-[#44372F] dark:text-[#F3EBDD] placeholder:text-[#A99B88] focus:outline-none focus:ring-2 focus:ring-[#817970]"
                />

                {matchedSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] shadow-2xl p-2 space-y-1">
                    <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#817970]">
                      স্মার্ট সাজেশন ({matchedSuggestions.length})
                    </p>
                    {matchedSuggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectProduct?.(item);
                          onSearchChange('');
                        }}
                        className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#725746] text-left transition-colors"
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#F8F5EF] dark:bg-[#725746] overflow-hidden shrink-0">
                          <SafeImage src={item.image_url} alt={item.title} className="w-full h-full object-contain" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#44372F] dark:text-[#F3EBDD] truncate">
                            {item.title}
                          </p>
                          <p className="text-xs font-bold text-[#725746] dark:text-[#E6DCCB] tabular-nums">
                            ৳ {formatMoney(item.price)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      className="p-1.5 rounded-lg text-[#817970] hover:text-[#44372F] dark:hover:text-white"
                      aria-label="সার্চ মুছুন"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onVoiceSearch}
                    className={`p-1.5 rounded-lg transition-colors ${
                      isListening
                        ? 'bg-[#713D45] text-white'
                        : 'text-[#817970] dark:text-[#E6DCCB] hover:bg-[#E6DCCB] dark:hover:bg-[#725746]'
                    }`}
                    aria-label={isListening ? 'ভয়েস সার্চ বন্ধ করুন' : 'ভয়েস সার্চ'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-3.5 sm:px-4 rounded-lg bg-[#725746] dark:bg-[#817970] text-white text-xs sm:text-sm font-semibold hover:bg-[#44372F] dark:hover:bg-[#817970] transition-colors whitespace-nowrap shrink-0"
              >
                খুঁজুন
              </button>
            </form>

            {/* Quick Search Suggestions */}
            <div className="mmb-hero-tags flex items-center gap-1 overflow-x-auto no-scrollbar pt-0 text-[11px]">
              <span className="text-[#817970] dark:text-[#A5B4FC] shrink-0 font-medium">দ্রুত খুঁজুন:</span>
              {['পাঞ্জাবি', 'ঘড়ি', 'ব্যাগ', 'জুতা', 'সুগন্ধি', 'ছাড়'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    onSearchChange(tag);
                    onSearchSubmit();
                  }}
                  className="px-2 py-0.5 rounded-md border border-[#E6DCCB] dark:border-[#817970] bg-[#F3EBDD] dark:bg-[#44372F] text-[#44372F] dark:text-[#E0E7FF] hover:border-[#A9874F] transition-colors whitespace-nowrap shrink-0"
                >
                  #{tag}
                </button>
              ))}
            </div>

            <div className="mmb-hero-actions flex flex-wrap items-center gap-2 pt-0">
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg bg-[#44372F] dark:bg-[#A9874F] text-white text-sm font-medium hover:bg-[#A9874F] dark:hover:bg-[#817970] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9874F]"
              >
                <span>সংগ্রহ দেখুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTrackOrder}
                className="inline-flex items-center justify-center px-3.5 py-2 min-h-[36px] rounded-lg border border-[#E6DCCB] dark:border-[#817970] bg-transparent text-[#44372F] dark:text-[#F3EBDD] text-sm font-medium hover:bg-[#F8F5EF] dark:hover:bg-[#725746] transition-colors whitespace-nowrap shrink-0"
              >
                অর্ডার ট্র্যাক করুন
              </button>
            </div>
          </div>

          <div className="mmb-hero-stats mt-2 pt-2 border-t border-[#F8F5EF] dark:border-[#725746] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#817970] dark:text-[#A5B4FC] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#A9874F] dark:text-[#D8C6A7] shrink-0" />
              {totalProducts > 0 ? `${totalProducts}+ নির্বাচিত পণ্য` : 'প্রিমিয়াম কালেকশন'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalCategories > 0 ? `${totalCategories} টি ক্যাটাগরি` : 'বহুমুখী বিভাগ'}</span>
          </div>
        </div>

        {/* Right Full-Visibility Campaign Carousel (Fixed Bounded Frame) */}
        <div
          className="mmb-hero-campaign !order-2 relative rounded-2xl overflow-hidden border border-[#DCE6DD] dark:border-[#725746] bg-gradient-to-br from-[#F5F4EE] via-[#ECEFE8] to-[#E3EAE2] dark:from-[#44372F] dark:via-[#44372F] dark:to-[#44372F] h-[220px] sm:h-[300px] lg:h-[380px] group"
          onMouseEnter={() => setIsCarouselInteractionPaused(true)}
          onMouseLeave={() => setIsCarouselInteractionPaused(false)}
          onFocusCapture={() => setIsCarouselInteractionPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsCarouselInteractionPaused(false);
          }}
          onTouchStart={() => setIsCarouselInteractionPaused(true)}
          onTouchEnd={() => setIsCarouselInteractionPaused(false)}
        >
          <button
            type="button"
            onClick={() => currentProduct && onSelectProduct?.(currentProduct)}
            className="absolute inset-0 z-0 w-full h-full flex items-center justify-center focus-visible:outline-none"
            aria-label={currentProduct?.title || 'পণ্য দেখুন'}
            disabled={!currentProduct}
          >
            <SafeImage
              key={currentProduct?.id || 'empty-carousel'}
              src={currentProduct?.image_url || ''}
              alt={currentProduct?.title || 'MM BAZAAR পণ্য'}
              showFallbackLabel={false}
              loading="eager"
              fetchPriority="high"
              imageWidth={960}
              onError={() => {
                if (currentProduct) {
                  setFailedCarouselImageIds((current) => new Set(current).add(currentProduct.id));
                }
              }}
              className="w-full h-full object-cover object-center p-0 animate-[mmbHeroFade_.35s_ease-out] transition-transform duration-500 group-hover:scale-[1.015]"
            />
          </button>

          {!currentProduct && (
            <div className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-2 px-6 text-center text-[#52635A] dark:text-[#E6DCCB]">
              <span className="text-sm font-semibold">পণ্যের ছবি প্রস্তুত হচ্ছে</span>
              <span className="text-xs opacity-80">কিছুক্ষণ পর আবার চেষ্টা করুন</span>
            </div>
          )}

          <div className="mmb-hero-campaign-overlay absolute inset-0 z-10 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />

          <div className="mmb-hero-campaign-content absolute inset-x-0 bottom-0 z-20 p-3 sm:p-5 flex items-end justify-between gap-3">
            <div className="text-white max-w-md min-w-0">
              <p className="text-[11px] sm:text-xs font-medium tracking-wider uppercase text-[#C5A46D] mb-1">
                {hasCarouselProducts ? `পণ্য ${safeIdx + 1} / ${carouselProducts.length}` : 'MM BAZAAR'}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-semibold leading-snug text-white line-clamp-2">
                {currentProduct?.title || settings.store_name || 'MM BAZAAR'}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-white/90 line-clamp-2">
                {bannerSubtitle}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => currentProduct && onSelectProduct?.(currentProduct)}
                  disabled={!currentProduct}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white/95 hover:text-[#C5A46D] underline underline-offset-4 disabled:opacity-60"
                >
                  <span>পণ্যটি দেখুন</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

              </div>
            </div>

            {carouselProducts.length > 1 && (
              <div className="flex items-center gap-1 shrink-0 rounded-full bg-black/25 p-1 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() =>
                    setActiveBannerIdx((prev) => (prev - 1 + carouselProducts.length) % carouselProducts.length)
                  }
                  className="!w-6 !h-6 min-w-6 min-h-6 rounded-full border border-white/40 bg-[#44372F]/90 hover:bg-[#725746] text-white shadow-sm flex items-center justify-center backdrop-blur-sm transition-colors"
                  aria-label="আগের পণ্য"
                >
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsCarouselPaused((paused) => !paused)}
                  className="!w-6 !h-6 min-w-6 min-h-6 rounded-md bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition-colors"
                  aria-label={isCarouselPaused ? 'স্লাইড চালু করুন' : 'স্লাইড থামান'}
                  aria-pressed={isCarouselPaused}
                >
                  {isCarouselPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBannerIdx((prev) => (prev + 1) % carouselProducts.length)}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-black/45 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition-colors"
                  aria-label="পরের পণ্য"
                >
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4-Column Live Admin Offer & Guarantee Strip */}
      <div className="mmb-hero-benefits mt-2.5 sm:mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3.5">
        {adminOffers.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              onClick={item.action}
              className="mmb-hero-benefit flex items-start gap-2.5 sm:gap-3 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] px-3 py-2.5 sm:px-4 sm:py-3.5 text-left hover:border-[#A9874F] dark:hover:border-[#D8C6A7] transition-colors"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#EDF5EF] dark:bg-[#725746] text-[#A9874F] dark:text-[#D8C6A7] flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#44372F] dark:text-[#F3EBDD] truncate">
                  {item.title}
                </p>
                <p className="text-[11px] sm:text-xs text-[#817970] dark:text-[#A5B4FC] mt-0.5 tabular-nums truncate">
                  {item.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
