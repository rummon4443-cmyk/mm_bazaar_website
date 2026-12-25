import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Star,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type { FeatureToggles, Product, Review } from '../types/store';
import { fetchProductGallery, fetchProductReviews, submitProductReview } from '../services/supabase';
import {
  formatMoney,
  formatOrderDate,
  getAvailableStock,
  getDiscountPercent,
  getOldPrice,
  getProductGallery,
  localizeCategoryName,
} from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  categoryName?: string;
  relatedProducts?: Product[];
  whatsappNumber?: string;
  toggles: FeatureToggles;
  isWishlisted: boolean;
  userName?: string | null;
  deliveryIn?: number;
  deliveryOut?: number;
  onClose: () => void;
  onSelectProduct?: (product: Product) => void;
  onAddToCart: (product: Product, size: string, color: string, qty: number) => void;
  onBuyNow: (product: Product, size: string, color: string, qty: number) => void;
  onToggleWishlist: (product: Product) => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function ProductDetailModal({
  product,
  categoryName,
  relatedProducts = [],
  whatsappNumber = '01617659717',
  toggles,
  isWishlisted,
  userName,
  deliveryIn = 60,
  deliveryOut = 120,
  onClose,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onNotify,
}: ProductDetailModalProps) {
  const [extraGallery, setExtraGallery] = useState<string[]>([]);
  const gallery = useMemo(
    () => (product ? getProductGallery({ ...product, image_gallery: extraGallery }) : []),
    [product, extraGallery]
  );
  const sizes = useMemo(
    () => (toggles.f_p_size && Array.isArray(product?.sizes) ? product!.sizes.filter(Boolean) : []),
    [product, toggles.f_p_size]
  );
  const colors = useMemo(
    () => (toggles.f_p_color && Array.isArray(product?.colors) ? product!.colors.filter(Boolean) : []),
    [product, toggles.f_p_color]
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const zoomHistoryOpenRef = useRef(false);

  const openImageZoom = () => {
    if (!zoomHistoryOpenRef.current) {
      window.history.pushState(
        { ...(window.history.state || {}), mmbImageZoom: true },
        '',
        window.location.href
      );
      zoomHistoryOpenRef.current = true;
    }
    setZoomOpen(true);
  };

  const closeImageZoom = () => {
    setZoomOpen(false);
    if (zoomHistoryOpenRef.current) {
      zoomHistoryOpenRef.current = false;
      // Remove only the lightbox history entry. This keeps the product page
      // underneath instead of sending the customer back to the homepage.
      window.history.back();
    }
  };

  useEffect(() => {
    const handleProductBack = (event: PopStateEvent) => {
      if (zoomHistoryOpenRef.current) {
        zoomHistoryOpenRef.current = false;
        setZoomOpen(false);
        // Consume the image-zoom Back before closing the product beneath it.
        event.stopImmediatePropagation();
        return;
      }

      // Capture browser/device Back while the product modal is open. The
      // route has already moved to its previous history entry at this point.
      onClose();
      event.stopImmediatePropagation();
    };
    window.addEventListener('popstate', handleProductBack, true);
    return () => window.removeEventListener('popstate', handleProductBack, true);
  }, [onClose]);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [qty, setQty] = useState(1);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setExtraGallery([]);
    setZoomOpen(false);
    setSelectedSize(sizes[0] ?? '');
    setSelectedColor(colors[0] ?? '');
    setQty(1);
    setReviewText('');
    setReviewRating(5);

    let cancelled = false;
    setLoadingReviews(true);
    fetchProductGallery(product.id)
      .then((urls) => {
        if (!cancelled) setExtraGallery(urls || []);
      })
      .catch(() => {
        if (!cancelled) setExtraGallery([]);
      });
    fetchProductReviews(product.id)
      .then((rows) => {
        if (!cancelled) setReviews(rows || []);
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    return () => {
      cancelled = true;
    };
  }, [product, sizes, colors]);

  useEffect(() => {
    if (!product) return;
    const available = getAvailableStock(product, selectedSize, selectedColor);
    setQty((current) => Math.min(Math.max(1, available), current));
  }, [product, selectedSize, selectedColor]);

  if (!product) return null;

  const stock = getAvailableStock(product, selectedSize, selectedColor);
  const inStock = stock > 0;
  const oldPrice = getOldPrice(product);
  const discount = toggles.f_p_oldprice ? getDiscountPercent(product) : 0;
  const rating = Number(product.avg_rating ?? 0);
  const reviewCount = Number(product.review_count ?? reviews.length);
  const cleanWa = (whatsappNumber || '01617659717').replace(/\D/g, '');
  const waTarget = cleanWa.startsWith('88') ? cleanWa : `88${cleanWa}`;
  const stockInquiryHref = `https://wa.me/${waTarget}?text=${encodeURIComponent(
    `আসসালামু আলাইকুম, "${product.title}" পণ্যটি কবে স্টকে আসবে জানাতে পারবেন?`
  )}`;

  const handleShare = async () => {
    const shareSlug = product.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    const shareUrl = `${window.location.origin}/product/${encodeURIComponent(product.id)}/${shareSlug}/`;
    const shareText = `${product.title} — ৳${formatMoney(product.price)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.title, text: shareText, url: shareUrl });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      onNotify('পণ্যের লিংক কপি হয়েছে', 'success');
    } catch {
      onNotify('লিংক কপি করা যায়নি', 'error');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reviewText.trim();
    if (!trimmed) {
      onNotify('দয়া করে আপনার মতামত লিখুন', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitProductReview({
        productId: product.id,
        userName: userName?.trim() || 'গ্রাহক',
        rating: reviewRating,
        text: trimmed,
      });
      setReviewText('');
      onNotify('আপনার রিভিউ সফলভাবে জমা হয়েছে', 'success');
      const updated = await fetchProductReviews(product.id);
      setReviews(updated || []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'রিভিউ জমা দেওয়া যায়নি', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6">
      <div className="fixed inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />

      <div role="dialog" aria-modal="true" aria-labelledby="mm-product-detail-title" className="mmb-product-detail-page relative w-full max-w-5xl max-h-[100dvh] sm:max-h-[90vh] bg-white dark:bg-[#44372F] sm:rounded-2xl border border-[#E6DCCB] dark:border-[#725746] shadow-2xl overflow-y-auto flex flex-col">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 border-b border-[#E6DCCB] dark:border-[#725746] bg-white/95 dark:bg-[#44372F]/95 backdrop-blur-md">
          <div className="min-w-0 text-xs sm:text-sm text-[#725746] dark:text-[#A99B88] truncate">
            {categoryName ? localizeCategoryName(categoryName) : 'MM BAZAAR'}
            {toggles.f_p_brand && product.brand?.trim() ? ` · ${product.brand.trim()}` : ''}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="mmb-pdp-header-action w-10 h-10 rounded-lg border border-[#D8C9AE] bg-[#725746] text-white flex items-center justify-center hover:bg-[#725746] transition-colors"
              aria-label="পণ্য শেয়ার করুন"
            >
              <Share2 className="w-4 h-4" />
            </button>
            {toggles.f_s_wishlist && (
              <button
                type="button"
                onClick={() => onToggleWishlist(product)}
                className={`mmb-pdp-header-action w-10 h-10 rounded-lg border flex items-center justify-center transition-colors ${
                  isWishlisted
                    ? 'border-[#713D45] bg-[#713D45] text-white'
                    : 'border-[#D8C9AE] bg-[#725746] text-white hover:bg-[#725746]'
                }`}
                aria-label="পছন্দের তালিকা"
                aria-pressed={isWishlisted}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-lg border border-[#E6DCCB] dark:border-[#725746] flex items-center justify-center text-[#44372F] dark:text-[#F8F5EF] hover:bg-[#F8F5EF] dark:hover:bg-[#725746] transition-colors"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main 2-Column PDP Layout */}
        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sticky Left Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 self-start space-y-3">
            <div className="relative w-full h-[min(78vw,420px)] min-h-[280px] sm:h-[420px] rounded-2xl overflow-hidden bg-white border border-[#E6DCCB] dark:border-[#D8C9AE] group">
              <div className="absolute inset-0 flex items-center justify-center bg-white dark:bg-white">
                <SafeImage
                  src={gallery[selectedImageIdx] ?? product.image_url}
                  alt={product.title}
                  loading="eager"
                  fetchPriority="high"
                  className="w-full h-full object-contain object-center rounded-none"
                />
              </div>
              {gallery.length > 0 && (
                <button
                  type="button"
                  onClick={openImageZoom}
                  className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-black/60 hover:bg-black/80 text-white text-xs font-medium backdrop-blur-sm transition-colors"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>বড় করে দেখুন</span>
                </button>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {gallery.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-pressed={idx === selectedImageIdx}
                    aria-label={`${product.title} ছবি ${idx + 1}`}
                    className={`relative w-16 h-16 rounded-xl overflow-hidden border shrink-0 bg-[#FFFEFC] dark:bg-[#44372F] transition-all ${
                      idx === selectedImageIdx
                        ? 'border-[#A9874F] dark:border-[#C5A46D] ring-2 ring-[#A9874F]/25'
                        : 'border-[#E6DCCB] dark:border-[#725746] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className="absolute inset-1 flex items-center justify-center">
                      <SafeImage src={url} alt={`${product.title} ${idx + 1}`} className="w-full h-full object-contain object-center" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <h2 id="mm-product-detail-title" className="font-display text-2xl sm:text-3xl font-semibold text-[#725746] dark:text-[#F8F5EF] leading-snug [text-wrap:balance]">
                {product.title}
              </h2>

              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                <div className="flex items-baseline gap-2.5 tabular-nums">
                  <span className="text-2xl sm:text-3xl font-bold text-[#725746] dark:text-[#C5A46D]">
                    ৳ {formatMoney(product.price)}
                  </span>
                  {discount > 0 && (
                    <>
                      <span className="text-base text-[#7B8E84] line-through">
                        ৳ {formatMoney(oldPrice)}
                      </span>
                      <span className="text-xs font-semibold text-[#927342] dark:text-[#C5A46D]">
                        {discount}% সাশ্রয়
                      </span>
                    </>
                  )}
                </div>

                {rating > 0 && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#725746] dark:text-[#D8C6A7] tabular-nums">
                    <Star className="w-4 h-4 fill-[#C5A46D] text-[#C5A46D]" />
                    <span className="font-semibold text-[#44372F] dark:text-white">{rating.toFixed(1)}</span>
                    <span>({reviewCount} রিভিউ)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Variants: Size & Color */}
            {sizes.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-2">
                  সাইজ নির্বাচন করুন
                </p>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={selectedSize === size}
                      className={`px-3.5 py-2 min-h-[40px] rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9874F] ${
                        selectedSize === size
                          ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                          : 'border-[#E6DCCB] dark:border-[#725746] text-[#44372F] dark:text-[#F8F5EF] hover:bg-[#F8F5EF] dark:hover:bg-[#725746]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {colors.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-2">
                  কালার নির্বাচন করুন
                </p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      aria-pressed={selectedColor === color}
                      className={`px-3.5 py-2 min-h-[40px] rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9874F] ${
                        selectedColor === color
                          ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                          : 'border-[#E6DCCB] dark:border-[#725746] text-[#44372F] dark:text-[#F8F5EF] hover:bg-[#F8F5EF] dark:hover:bg-[#725746]'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Availability & Quantity */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E6DCCB] dark:border-[#725746]">
              <div className="text-sm">
                <span className="text-[#725746] dark:text-[#A99B88]">স্টক অবস্থা: </span>
                <span
                  className={`font-semibold tabular-nums ${
                    inStock ? 'text-[#A9874F] dark:text-[#C5A46D]' : 'text-[#713D45] dark:text-[#C99C96]'
                  }`}
                >
                  {inStock ? `${stock} টি উপলব্ধ` : 'স্টক শেষ'}
                </span>
              </div>

              <div className="inline-flex items-center rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#F7FAF8] dark:bg-[#44372F]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  className="mmb-pdp-qty-button w-10 h-10 flex items-center justify-center bg-[#725746] text-white hover:bg-[#725746] rounded-l-xl"
                  aria-label="পরিমাণ কমান"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span aria-live="polite" aria-atomic="true" className="w-10 text-center text-sm font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                  disabled={qty >= stock}
                  className="mmb-pdp-qty-button w-10 h-10 flex items-center justify-center bg-[#725746] text-white hover:bg-[#725746] rounded-r-xl"
                  aria-label="পরিমাণ বাড়ান"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!inStock}
                onClick={() => onAddToCart(product, selectedSize, selectedColor, qty)}
                className="mmb-pdp-cart-button inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[46px] rounded-xl border border-[#725746] bg-[#725746] text-white font-semibold text-sm hover:bg-[#725746] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>কার্টে যোগ করুন</span>
              </button>
              <button
                type="button"
                disabled={!inStock}
                onClick={() => onBuyNow(product, selectedSize, selectedColor, qty)}
                className="mmb-pdp-buy-button inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[46px] rounded-xl border border-[#B89B63] bg-[#725746] text-white font-semibold text-sm hover:bg-[#725746] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                <Zap className="w-4 h-4" />
                <span>এখনই কিনুন</span>
              </button>
            </div>

            {!inStock && (
              <a
                href={stockInquiryHref}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#A9874F] bg-[#EDF5F0] dark:bg-[#725746] text-[#725746] dark:text-[#C5A46D] text-xs sm:text-sm font-semibold hover:bg-[#DFEDE5] dark:hover:bg-[#725746] transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>স্টক এলে জানাবেন · WhatsApp-এ জিজ্ঞাসা করুন</span>
              </a>
            )}

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] p-3 text-center text-[11px] text-[#725746] dark:text-[#D8C6A7]">
              <div>
                <p className="font-semibold text-[#725746] dark:text-[#C5A46D]">ডেলিভারি চার্জ</p>
                <p className="mt-0.5 tabular-nums">ঢাকা ৳{deliveryIn} · বাইরে ৳{deliveryOut}</p>
              </div>
              <div className="border-x border-[#E6DCCB] dark:border-[#725746] px-1">
                <p className="font-semibold text-[#725746] dark:text-[#C5A46D]">রিটার্ন নীতিমালা</p>
                <p className="mt-0.5">শর্ত জানতে যোগাযোগ করুন</p>
              </div>
              <div>
                <p className="font-semibold text-[#725746] dark:text-[#C5A46D]">নিরাপদ পেমেন্ট</p>
                <p className="mt-0.5">চেকআউটে উপলব্ধ পেমেন্ট পদ্ধতি দেখুন</p>
              </div>
            </div>

            {/* Description */}
            {product.description?.trim() && (
              <div className="pt-5 border-t border-[#E6DCCB] dark:border-[#725746]">
                <h3 className="text-sm font-semibold text-[#725746] dark:text-[#F8F5EF] mb-2.5">
                  পণ্যের বিবরণ
                </h3>
                <p className="text-sm leading-relaxed text-[#725746] dark:text-[#D8C6A7] whitespace-pre-line">
                  {product.description.trim()}
                </p>
              </div>
            )}

            {/* Reviews Section */}
            <div className="pt-5 border-t border-[#E6DCCB] dark:border-[#725746] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#725746] dark:text-[#F8F5EF]">
                  গ্রাহক রিভিউ ({reviews.length})
                </h3>
                {reviews.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D98A16] dark:text-[#C5A46D] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {(
                      reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviews.length
                    ).toFixed(1)}
                    /5
                  </span>
                )}
              </div>

              {reviews.length > 0 && (
                <div className="rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] p-3 space-y-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = reviews.filter((r) => Math.round(r.rating || 5) === star).length;
                    const pct = Math.round((count / reviews.length) * 100);
                    return (
                      <div key={star} className="flex items-center gap-2 text-[11px] tabular-nums">
                        <span className="w-7 text-[#725746] dark:text-[#D8C6A7] font-medium">
                          {star}★
                        </span>
                        <progress
                          value={pct}
                          max={100}
                          className="flex-1 h-1.5 rounded-full overflow-hidden accent-[#C5A46D] [&::-webkit-progress-bar]:bg-[#E6DCCB] dark:[&::-webkit-progress-bar]:bg-[#725746] [&::-webkit-progress-value]:bg-[#C5A46D]"
                        />
                        <span className="w-6 text-right text-[#725746] dark:text-[#A99B88]">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {loadingReviews ? (
                <p className="text-xs text-[#725746] dark:text-[#A99B88]">রিভিউ লোড হচ্ছে...</p>
              ) : reviews.length === 0 ? (
                <p className="text-xs text-[#725746] dark:text-[#A99B88]">
                  এখনো কোনো রিভিউ নেই — প্রথম রিভিউটি আপনিই লিখুন।
                </p>
              ) : (
                <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#44372F] dark:text-[#F8F5EF]">
                          {rev.user_name?.trim() || 'গ্রাহক'}
                        </span>
                        <span className="text-[#D98A16] dark:text-[#C5A46D] tabular-nums">
                          {'★'.repeat(Math.max(1, Math.min(5, Math.round(rev.rating || 5))))}
                        </span>
                      </div>
                      <p className="text-[#725746] dark:text-[#D8C6A7] leading-relaxed">{rev.text}</p>
                      {rev.reply?.trim() && (
                        <p className="text-[#A9874F] dark:text-[#C5A46D] pt-1 border-t border-[#E6DCCB] dark:border-[#725746]">
                          দোকানের উত্তর: {rev.reply}
                        </p>
                      )}
                      {rev.created_at && (
                        <p className="text-[11px] text-[#7B8E84]">{formatOrderDate(rev.created_at)}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmitReview} className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#725746] dark:text-[#D8C6A7]">
                    আপনার রেটিং দিন
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-1 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9874F]"
                        aria-label={`${star} স্টার`}
                        aria-pressed={reviewRating === star}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= reviewRating
                              ? 'fill-[#C5A46D] text-[#C5A46D]'
                              : 'text-[#CBD5CE] dark:text-[#725746]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  rows={2}
                  required
                  aria-label="আপনার পণ্যের রিভিউ"
                  placeholder="পণ্যটি সম্পর্কে আপনার অভিজ্ঞতা লিখুন..."
                  className="w-full rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] px-3.5 py-2.5 text-sm text-[#44372F] dark:text-[#F8F5EF] placeholder:text-[#7B8E84] focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                />
                <button
                  type="submit"
                  disabled={submittingReview || !reviewText.trim()}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-[#44372F] dark:bg-[#725746] text-white text-xs font-medium hover:bg-[#725746] dark:hover:bg-[#725746] disabled:opacity-50 transition-colors"
                >
                  {submittingReview ? 'জমা হচ্ছে...' : 'রিভিউ জমা দিন'}
                </button>
              </form>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <div className="px-5 sm:px-8 pb-6 sm:pb-8 pt-2 border-t border-[#E6DCCB] dark:border-[#725746] space-y-3">
            <h3 className="font-display text-base sm:text-lg font-semibold text-[#725746] dark:text-[#F8F5EF]">
              একই ধরনের আরও পণ্য
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              {relatedProducts.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProduct?.(item)}
                  className="rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] overflow-hidden text-left hover:border-[#A9874F] transition-colors"
                >
                  <div className="relative w-full aspect-[4/5] bg-white dark:bg-[#44372F] overflow-hidden">
                    <span className="absolute inset-1 flex items-center justify-center">
                      <SafeImage
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-full object-contain object-center"
                      />
                    </span>
                  </div>
                  <div className="p-2.5 space-y-0.5 border-t border-[#EFF3F0] dark:border-[#725746]">
                    <p className="text-xs font-semibold text-[#44372F] dark:text-[#F8F5EF] line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-xs font-bold text-[#725746] dark:text-[#C5A46D] tabular-nums">
                      ৳ {formatMoney(item.price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Zoom Overlay */}
      {zoomOpen && gallery.length > 0 && (
        <div role="dialog" aria-modal="true" aria-label="পণ্যের ছবি বড় করে দেখুন" className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4">
          <button
            type="button"
            onClick={closeImageZoom}
            className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
            aria-label="জুম বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
          {gallery.length > 1 && (
            <button
              type="button"
              onClick={() => setSelectedImageIdx((i) => (i - 1 + gallery.length) % gallery.length)}
              className="absolute left-4 sm:left-8 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              aria-label="আগের ছবি"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <img
            src={gallery[selectedImageIdx]}
            alt={product.title}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] object-contain rounded-lg"
          />
          {gallery.length > 1 && (
            <button
              type="button"
              onClick={() => setSelectedImageIdx((i) => (i + 1) % gallery.length)}
              className="absolute right-4 sm:right-8 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              aria-label="পরের ছবি"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
