import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gift,
  Mic,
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
  const [bannerImageFailed, setBannerImageFailed] = useState(false);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const activeBanners = bannersEnabled && banners.length > 0 ? banners : [];
  const hasLiveBanners = activeBanners.length > 0;

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % activeBanners.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [activeBanners.length]);

  const safeIdx = hasLiveBanners ? activeBannerIdx % activeBanners.length : 0;
  const currentBanner = hasLiveBanners ? activeBanners[safeIdx] : null;

  // Match the Android app's banner image resolver: admin-uploaded URLs win;
  // seeded mmbazaar-banner:// entries use category-matched catalogue photos.
  const resolveBannerImage = (banner: Banner | null): string => {
    if (!banner) return '';
    const rawImage = banner.image_url?.trim() || '';
    if (!rawImage.startsWith('mmbazaar-banner://')) return rawImage;

    const order = Number(banner.sort_order || safeIdx + 1);
    const preferredCategories: Record<number, string[]> = {
      1: ['man fashion', 'women fashion', 'mobile'],
      2: ['bags', 'women fashion', 'shoes'],
      3: ['mobile', 'electronics', 'watches'],
      4: ['women fashion', 'man fashion'],
      5: ['man fashion', 'shoes'],
      6: ['personal care', 'beauty', 'jewelry'],
      7: ['man fashion', 'shoes', 'watches'],
      8: ['home', 'kitchen', 'women fashion'],
      9: ['mobile', 'electronics'],
      10: ['kitchen', 'home appliances', 'home & living'],
      11: ['sports', 'bags', 'mobile'],
      12: ['jewelry', 'watches', 'beauty'],
      13: ['man fashion', 'shoes'],
      14: ['women fashion', 'bags'],
      15: ['kitchen', 'home appliances', 'electronics'],
      16: ['baby fashion', 'books', 'home'],
      17: ['baby fashion', 'bags', 'women fashion'],
      18: ['watches', 'jewelry', 'man fashion'],
      19: ['mobile', 'women fashion', 'man fashion'],
    };
    const safeProducts = products.filter((product) => {
      const title = product.title?.toLocaleLowerCase() || '';
      return Boolean(product.image_url?.trim().startsWith('http')) &&
        !title.includes('penis') && !title.includes('adult') && !title.includes('sex');
    });
    const preferred = safeProducts.filter((product) => {
      const categoryName = categories.find((category) => category.id === product.category_id)?.name?.toLocaleLowerCase() || '';
      return (preferredCategories[order] || ['bags', 'mobile', 'electronics'])
        .some((category) => categoryName.includes(category));
    });
    const choices = preferred.length ? preferred : safeProducts;
    if (!choices.length) return '';
    return choices[Math.max(0, order - 1) % choices.length].image_url?.trim() || '';
  };

  const displayImage = bannerImageFailed ? '' : resolveBannerImage(currentBanner);
  const bannerKind = currentBanner?.image_url?.trim().split('mmbazaar-banner://')[1] || 'signature';
  const bannerOrder = Number(currentBanner?.sort_order || safeIdx + 1);
  const bannerSubtitle = bannerKind === 'collection'
    ? 'নতুন ট্রেন্ড, নতুন পছন্দ। সব এক জায়গায়।'
    : bannerKind === 'deals'
      ? 'পছন্দের পণ্যে দারুণ সাশ্রয়, প্রতিদিন।'
      : bannerOrder === 20
        ? 'নির্ভরযোগ্য পণ্য, সহজ অনলাইন কেনাকাটা।'
        : 'আপনার প্রতিদিনের পছন্দ, আরও সুন্দর দামে।';

  useEffect(() => {
    setBannerImageFailed(false);
  }, [currentBanner?.id, currentBanner?.image_url, products.length]);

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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5 items-stretch">
        {/* Left Editorial Focal Column */}
        <div className="mmb-hero-copy lg:col-span-5 order-2 lg:order-1 flex flex-col justify-between rounded-2xl border border-[#DCE9E1] dark:border-[#234136] bg-white dark:bg-[#111827] p-4 sm:p-7 lg:p-9">
          <div className="space-y-4 sm:space-y-5">
            <h1 className="mmb-hero-title font-display text-[clamp(1.55rem,3.2vw,2.7rem)] leading-[1.15] font-semibold tracking-tight text-[#062F25] dark:text-[#F4FAF6] [text-wrap:balance]">
              আপনার প্রতিদিনের বিশ্বস্ত ও রুচিশীল অনলাইন বাজার
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-[#5B7266] dark:text-[#B4C9BE] max-w-xl">
              {settings.seo_desc ||
                'ফ্যাশন, ঘড়ি, সুগন্ধি, গৃহসজ্জা ও নিত্যপ্রয়োজনীয় পণ্যের সংগ্রহ থেকে আপনার পছন্দের পণ্য বেছে নিন।'}
            </p>

            {/* Instant Search Bar Above the Fold with Autocomplete Dropdown */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit();
              }}
              className="mmb-hero-search relative flex items-center gap-2 pt-1"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#5B7266] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <DebouncedSearchInput
                  value={searchQuery}
                  onChange={onSearchChange}
                  placeholder={isListening ? 'শুনছি... পণ্যের নাম বলুন' : 'কী খুঁজছেন? যেমন: ঘড়ি, পাঞ্জাবি, ব্যাগ...'}
                  className="w-full min-h-[44px] rounded-xl border border-[#DCE9E1] dark:border-[#4B5563] bg-[#F4FAF6] dark:bg-[#062F25] pl-10 pr-18 py-2 text-sm text-[#111827] dark:text-[#F4FAF6] placeholder:text-[#98B2A5] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                />

                {matchedSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-[#DCE9E1] dark:border-[#234136] bg-white dark:bg-[#111827] shadow-2xl p-2 space-y-1">
                    <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5B7266]">
                      পরামর্শ ও ফলাফল ({matchedSuggestions.length})
                    </p>
                    {matchedSuggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectProduct?.(item);
                          onSearchChange('');
                        }}
                        className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-[#F3F7F5] dark:hover:bg-[#234136] text-left transition-colors"
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#F8FAF8] dark:bg-[#062F25] overflow-hidden shrink-0">
                          <SafeImage src={item.image_url} alt={item.title} className="w-full h-full object-contain" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#111827] dark:text-[#F4FAF6] truncate">
                            {item.title}
                          </p>
                          <p className="text-xs font-bold text-[#087F5B] dark:text-[#B4C9BE] tabular-nums">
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
                      className="p-1.5 rounded-lg text-[#5B7266] hover:text-[#111827] dark:hover:text-white"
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
                        ? 'bg-[#D64545] text-white'
                        : 'text-[#087F5B] dark:text-[#B4C9BE] hover:bg-[#EDF5EF] dark:hover:bg-[#234136]'
                    }`}
                    aria-label={isListening ? 'ভয়েস সার্চ বন্ধ করুন' : 'ভয়েস সার্চ'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-xs sm:text-sm font-semibold hover:bg-[#087F5B] dark:hover:bg-[#5B7266] transition-colors whitespace-nowrap shrink-0"
              >
                খুঁজুন
              </button>
            </form>

            {/* Quick Search Suggestions */}
            <div className="mmb-hero-tags flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 text-xs">
              <span className="text-[#5B7266] dark:text-[#98B2A5] shrink-0 font-medium">দ্রুত খুঁজুন:</span>
              {['পাঞ্জাবি', 'ঘড়ি', 'ব্যাগ', 'জুতা', 'সুগন্ধি', 'ছাড়'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    onSearchChange(tag);
                    onSearchSubmit();
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[#DCE9E1] dark:border-[#4B5563] bg-[#F4FAF6] dark:bg-[#062F25] text-[#111827] dark:text-[#E2EFE8] hover:border-[#087F5B] transition-colors whitespace-nowrap shrink-0"
                >
                  #{tag}
                </button>
              ))}
            </div>

            <div className="mmb-hero-actions flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-sm font-medium hover:bg-[#087F5B] dark:hover:bg-[#5B7266] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
              >
                <span>সংগ্রহ দেখুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTrackOrder}
                className="inline-flex items-center justify-center px-4 py-2.5 min-h-[44px] rounded-xl border border-[#DCE9E1] dark:border-[#4B5563] bg-transparent text-[#111827] dark:text-[#F4FAF6] text-sm font-medium hover:bg-[#F3F7F5] dark:hover:bg-[#234136] transition-colors whitespace-nowrap shrink-0"
              >
                অর্ডার ট্র্যাক করুন
              </button>
            </div>
          </div>

          <div className="mmb-hero-stats mt-6 pt-4 border-t border-[#F1F5F9] dark:border-[#234136] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5B7266] dark:text-[#98B2A5] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#087F5B] dark:text-[#B4C9BE] shrink-0" />
              {totalProducts > 0 ? `${totalProducts}+ নির্বাচিত পণ্য` : 'প্রিমিয়াম কালেকশন'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalCategories > 0 ? `${totalCategories} টি ক্যাটাগরি` : 'বহুমুখী বিভাগ'}</span>
          </div>
        </div>

        {/* Right Full-Visibility Campaign Carousel (Fixed Bounded Frame) */}
        <div className="mmb-hero-campaign lg:col-span-7 order-1 lg:order-2 relative rounded-2xl overflow-hidden border border-[#DCE9E1] dark:border-[#234136] bg-[#0B1E17] h-[230px] sm:h-[340px] lg:h-auto lg:min-h-[440px] group">
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="absolute inset-0 w-full h-full flex items-center justify-center focus-visible:outline-none"
            aria-label={currentBanner?.title || 'সংগ্রহ দেখুন'}
          >
            <SafeImage
              src={displayImage}
              alt={currentBanner?.title || 'MM BAZAAR ক্যাম্পেইন ব্যানার'}
              loading="eager"
              fetchPriority="high"
              onError={() => {
                if (currentBanner?.image_url?.trim()) setBannerImageFailed(true);
              }}
              className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.01]"
            />
          </button>

          <div className="mmb-hero-campaign-overlay absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

          {activeBanners.length > 1 && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-sm text-[11px] font-medium text-white tabular-nums">
              {safeIdx + 1} / {activeBanners.length}
            </div>
          )}

          <div className="mmb-hero-campaign-content absolute inset-x-0 bottom-0 p-4 sm:p-7 flex items-end justify-between gap-4">
            <div className="text-white max-w-md min-w-0">
              <p className="text-[11px] sm:text-xs font-medium tracking-wider uppercase text-[#F4BD59] mb-1">
                {hasLiveBanners ? 'বিশেষ ক্যাম্পেইন' : 'সিগনেচার কালেকশন'}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-semibold leading-snug text-white line-clamp-2">
                {currentBanner?.title?.trim() || settings.store_name || 'MM BAZAAR'}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-white/90 line-clamp-2">
                {bannerSubtitle}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                {currentBanner?.link_url?.startsWith('http') ? (
                  <a
                    href={currentBanner.link_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white/95 hover:text-[#F4BD59] underline underline-offset-4"
                  >
                    <span>বিস্তারিত দেখুন</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onBrowseCatalog}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white/95 hover:text-[#F4BD59] underline underline-offset-4"
                  >
                    <span>এখনই দেখুন</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {activeBanners.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    {activeBanners.map((b, i) => (
                      <button
                        key={b.id || i}
                        type="button"
                        onClick={() => setActiveBannerIdx(i)}
                        aria-label={`ব্যানার ${i + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          i === safeIdx ? 'w-5 bg-[#F4BD59]' : 'w-1.5 bg-white/45 hover:bg-white/75'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {activeBanners.length > 1 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setActiveBannerIdx((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
                  }
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-black/45 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition-colors"
                  aria-label="আগের ব্যানার"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBannerIdx((prev) => (prev + 1) % activeBanners.length)}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-black/45 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition-colors"
                  aria-label="পরের ব্যানার"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4-Column Live Admin Offer & Guarantee Strip */}
      <div className="mmb-hero-benefits mt-3 sm:mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3.5">
        {adminOffers.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              onClick={item.action}
              className="mmb-hero-benefit flex items-start gap-2.5 sm:gap-3 rounded-xl border border-[#DCE9E1] dark:border-[#234136] bg-white dark:bg-[#111827] px-3 py-2.5 sm:px-4 sm:py-3.5 text-left hover:border-[#087F5B] dark:hover:border-[#B4C9BE] transition-colors"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#EDF5EF] dark:bg-[#234136] text-[#087F5B] dark:text-[#B4C9BE] flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#111827] dark:text-[#F4FAF6] truncate">
                  {item.title}
                </p>
                <p className="text-[11px] sm:text-xs text-[#5B7266] dark:text-[#98B2A5] mt-0.5 tabular-nums truncate">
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
