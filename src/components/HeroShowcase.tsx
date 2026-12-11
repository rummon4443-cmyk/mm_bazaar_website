import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gift,
  Headphones,
  Mic,
  RotateCcw,
  Search,
  ShieldCheck,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import type { Banner, Product, StoreSettings } from '../types/store';
import { SafeImage } from './SafeImage';
import { formatMoney, getAvailableStock } from '../utils/format';
import { DebouncedSearchInput } from './DebouncedSearchInput';
import heroFlagshipImage from '../assets/images/mm_hero_flagship_1796283502509.webp';

interface HeroShowcaseProps {
  settings: StoreSettings;
  banners: Banner[];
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

const HERO_GENERATED_IMAGE = heroFlagshipImage;

export function HeroShowcase({
  settings,
  banners,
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
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const activeBanners = bannersEnabled && banners.length > 0 ? banners : [];
  const hasLiveBanners = activeBanners.length > 0;

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % activeBanners.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeBanners.length]);

  const safeIdx = hasLiveBanners ? activeBannerIdx % activeBanners.length : 0;
  const currentBanner = hasLiveBanners ? activeBanners[safeIdx] : null;
  const displayImage = currentBanner?.image_url?.trim() || HERO_GENERATED_IMAGE;

  const adminOffers = [
    {
      icon: Truck,
      title: settings.free_delivery_threshold > 0
        ? settings.offer1_title || 'ফ্রি ডেলিভারি'
        : 'ডেলিভারি চার্জ',
      sub:
        settings.free_delivery_threshold > 0
          ? `৳${settings.free_delivery_threshold}+ অর্ডারে ফ্রি`
          : `ঢাকায় ৳${settings.del_in} · বাইরে ৳${settings.del_out}`,
      action: onBrowseCatalog,
    },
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
    <section className="max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 pt-3 sm:pt-6 pb-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5 items-stretch">
        {/* Left Editorial Focal Column */}
        <div className="lg:col-span-6 order-2 lg:order-1 flex flex-col justify-between rounded-2xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-4 sm:p-7 lg:p-9">
          <div className="space-y-4 sm:space-y-5">
            <h1 className="font-display text-[clamp(1.65rem,3.6vw,3.25rem)] leading-[1.15] font-semibold tracking-tight text-[#062F25] dark:text-[#F0F8F3] [text-wrap:balance]">
              আপনার প্রতিদিনের বিশ্বস্ত ও রুচিশীল অনলাইন বাজার
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-[#4C6358] dark:text-[#B4C9BE] max-w-xl">
              {settings.seo_desc ||
                'ফ্যাশন, ঘড়ি, সুগন্ধি, গৃহসজ্জা ও নিত্যপ্রয়োজনীয় নির্বাচিত পণ্যের নির্ভরযোগ্য সংগ্রহ—সরাসরি আপনার দোরগোড়ায়।'}
            </p>

            {/* Instant Search Bar Above the Fold with Autocomplete Dropdown */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit();
              }}
              className="relative flex items-center gap-2 pt-1"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#6D8076] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <DebouncedSearchInput
                  value={searchQuery}
                  onChange={onSearchChange}
                  placeholder={isListening ? 'শুনছি... পণ্যের নাম বলুন' : 'কী খুঁজছেন? যেমন: ঘড়ি, পাঞ্জাবি, ব্যাগ...'}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-10 pr-18 py-2 text-sm text-[#142B22] dark:text-[#F0F8F3] placeholder:text-[#7B8E84] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                />

                {matchedSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] shadow-2xl p-2 space-y-1">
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
                        className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-[#F3F7F5] dark:hover:bg-[#173229] text-left transition-colors"
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#F8FAF8] dark:bg-[#12261F] overflow-hidden shrink-0">
                          <SafeImage src={item.image_url} alt={item.title} className="w-full h-full object-contain" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#142B22] dark:text-[#F0F8F3] truncate">
                            {item.title}
                          </p>
                          <p className="text-xs font-bold text-[#087F5B] dark:text-[#42C997] tabular-nums">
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
                      className="p-1.5 rounded-lg text-[#6D8076] hover:text-[#142B22] dark:hover:text-white"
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
                        : 'text-[#087F5B] dark:text-[#42C997] hover:bg-[#EDF5F0] dark:hover:bg-[#17352B]'
                    }`}
                    aria-label={isListening ? 'ভয়েস সার্চ বন্ধ করুন' : 'ভয়েস সার্চ'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-xs sm:text-sm font-semibold hover:bg-[#084436] dark:hover:bg-[#099268] transition-colors whitespace-nowrap shrink-0"
              >
                খুঁজুন
              </button>
            </form>

            {/* Quick Search Suggestions */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 text-xs">
              <span className="text-[#5B7266] dark:text-[#98B2A5] shrink-0 font-medium">দ্রুত খুঁজুন:</span>
              {['পাঞ্জাবি', 'ঘড়ি', 'ব্যাগ', 'জুতা', 'সুগন্ধি', 'ছাড়'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    onSearchChange(tag);
                    onSearchSubmit();
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#FAFCFB] dark:bg-[#12261F] text-[#142B22] dark:text-[#E2EFE8] hover:border-[#087F5B] transition-colors whitespace-nowrap shrink-0"
                >
                  #{tag}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-sm font-medium hover:bg-[#084436] dark:hover:bg-[#099268] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
              >
                <span>সংগ্রহ দেখুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTrackOrder}
                className="inline-flex items-center justify-center px-4 py-2.5 min-h-[44px] rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-transparent text-[#142B22] dark:text-[#F0F8F3] text-sm font-medium hover:bg-[#F3F7F5] dark:hover:bg-[#173229] transition-colors whitespace-nowrap shrink-0"
              >
                অর্ডার ট্র্যাক করুন
              </button>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E8EEEA] dark:border-[#1E3A2F] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5B7266] dark:text-[#98B2A5] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#087F5B] dark:text-[#42C997] shrink-0" />
              {totalProducts > 0 ? `${totalProducts}+ নির্বাচিত পণ্য` : 'প্রিমিয়াম কালেকশন'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalCategories > 0 ? `${totalCategories} টি ক্যাটাগরি` : 'বহুমুখী বিভাগ'}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#42C997] shrink-0" />
              ঢাকায় ৳{settings.del_in} · বাইরে ৳{settings.del_out}
            </span>
          </div>
        </div>

        {/* Right Full-Visibility Campaign Carousel (Fixed Bounded Frame) */}
        <div className="lg:col-span-6 order-1 lg:order-2 relative rounded-2xl overflow-hidden border border-[#E2E8E4] dark:border-[#234136] bg-[#0B1E17] h-[220px] sm:h-[310px] lg:h-auto lg:min-h-[420px] group">
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="absolute inset-0 w-full h-full flex items-center justify-center focus-visible:outline-none"
            aria-label={currentBanner?.title || 'সংগ্রহ দেখুন'}
          >
            <SafeImage
              src={displayImage}
              alt={currentBanner?.title || 'MM BAZAAR ফ্ল্যাগশিপ কালেকশন'}
              loading="eager"
              fetchPriority="high"
              className="w-full h-full object-contain object-center transition-transform duration-500 group-hover:scale-[1.01]"
            />
          </button>

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

          {activeBanners.length > 1 && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-sm text-[11px] font-medium text-white tabular-nums">
              {safeIdx + 1} / {activeBanners.length}
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-7 flex items-end justify-between gap-4">
            <div className="text-white max-w-md min-w-0">
              <p className="text-[11px] sm:text-xs font-medium tracking-wider uppercase text-[#F4BD59] mb-1">
                {hasLiveBanners ? 'বিশেষ ক্যাম্পেইন' : 'সিগনেচার কালেকশন'}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-semibold leading-snug text-white line-clamp-2">
                {currentBanner?.title?.trim() || 'নির্বাচিত মানসম্মত লাইফস্টাইল ও ফ্যাশন সংগ্রহ'}
              </h2>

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
                    <span>পণ্যগুলো দেখুন</span>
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
      <div className="mt-3 sm:mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3.5">
        {adminOffers.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              onClick={item.action}
              className="flex items-start gap-2.5 sm:gap-3 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] px-3 py-2.5 sm:px-4 sm:py-3.5 text-left hover:border-[#087F5B] dark:hover:border-[#42C997] transition-colors"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#EDF5F0] dark:bg-[#17352B] text-[#087F5B] dark:text-[#42C997] flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#142B22] dark:text-[#F0F8F3] truncate">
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
