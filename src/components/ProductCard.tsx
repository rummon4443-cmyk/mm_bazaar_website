import { Heart, ShoppingBag, Star, Zap } from 'lucide-react';
import type { Product } from '../types/store';
import {
  formatMoney,
  getAvailableStock,
  getDiscountPercent,
  getOldPrice,
  localizeCategoryName,
} from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  categoryName?: string;
  isWishlisted: boolean;
  showWishlist: boolean;
  showBrand: boolean;
  showOldPrice: boolean;
  imageLoading?: 'eager' | 'lazy';
  imageFetchPriority?: 'high' | 'low' | 'auto';
  onOpen: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
}

export function ProductCard({
  product,
  categoryName,
  isWishlisted,
  showWishlist,
  showBrand,
  showOldPrice,
  imageLoading = 'lazy',
  imageFetchPriority = 'auto',
  onOpen,
  onQuickAdd,
  onBuyNow,
  onToggleWishlist,
}: ProductCardProps) {
  const stock = getAvailableStock(product);
  const inStock = stock > 0;
  const oldPrice = getOldPrice(product);
  const discount = showOldPrice ? getDiscountPercent(product) : 0;
  const rating = Number(product.avg_rating ?? 0);

  const metaParts: string[] = [];
  if (showBrand && product.brand?.trim()) metaParts.push(product.brand.trim());
  if (categoryName?.trim()) metaParts.push(localizeCategoryName(categoryName));

  return (
    <article className="mm-product-card mmb-marketplace-card mmb-product-tile group flex flex-col rounded-xl sm:rounded-2xl border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#111827] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      {/* Strictly Locked 4:5 Studio Frame — Fits Any Uploaded Image Ratio Without Cropping or Shifting */}
      <div className="mmb-product-media relative w-full aspect-[4/5] bg-[#F9FAFB] dark:bg-[#1F2937] overflow-hidden shrink-0">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="absolute inset-0 w-full h-full p-1.5 sm:p-2 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#475569]"
          aria-label={`${product.title} বিস্তারিত দেখুন`}
        >
          <SafeImage
            src={product.image_url}
            alt={product.title}
            loading={imageLoading}
            fetchPriority={imageFetchPriority}
            imageWidth={320}
            className="w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {showWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product);
            }}
            aria-label={isWishlisted ? `${product.title}, পছন্দের তালিকা থেকে সরান` : `${product.title}, পছন্দের তালিকায় যোগ করুন`}\n            aria-pressed={isWishlisted}
            className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
              isWishlisted
                ? 'bg-[#D64545] text-white'
                : 'bg-white/90 dark:bg-[#111827]/85 text-[#111827] dark:text-[#F9FAFB] hover:bg-white dark:hover:bg-[#132C23] border border-[#E5E7EB]/70 dark:border-[#374151]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
        )}

        {discount > 0 && (
          <span className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 px-1.5 py-0.5 rounded-md bg-[#FFF4D9] dark:bg-[#302812] text-[#B45309] dark:text-[#F4BD59] text-[10px] sm:text-[11px] font-semibold tabular-nums">
            -{discount}%
          </span>
        )}

        {!inStock && (
          <div className="absolute inset-x-0 bottom-0 bg-black/65 backdrop-blur-xs py-1 px-2 text-center text-[10px] sm:text-xs font-medium text-white">
            স্টক নেই
          </div>
        )}
      </div>

      {/* Slim Compact Footer: Title + Price + 2 Side-by-Side Buttons */}
      <div className="mmb-product-details flex-1 px-2 py-2 sm:px-3 sm:py-2.5 flex flex-col gap-1 sm:gap-1.5 border-t border-[#F1F5F9] dark:border-[#1B352B]">
        <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-[#64748B] dark:text-[#9CA3AF]">
          <span className="truncate">
            {metaParts.length > 0 ? metaParts.join(' · ') : 'MM BAZAAR'}
          </span>
          {rating > 0 ? (
            <span className="inline-flex items-center gap-0.5 shrink-0 tabular-nums font-medium text-[#111827] dark:text-[#E2EFE8]">
              <Star className="w-3 h-3 fill-[#F2A93B] text-[#F2A93B]" />
              {rating.toFixed(1)}
            </span>
          ) : inStock && stock <= 5 ? (
            <span className="shrink-0 tabular-nums font-medium text-[#B45309] dark:text-[#F4BD59]">
              মাত্র {stock}টি
            </span>
          ) : null}
        </div>

        <button type="button" onClick={() => onOpen(product)} className="text-left w-full min-h-[2.5em] flex items-start">
          <h3 className="mmb-product-title text-xs sm:text-sm font-semibold leading-tight text-[#111827] dark:text-[#F9FAFB] line-clamp-2 group-hover:text-[#475569] dark:group-hover:text-[#CBD5E1] transition-colors">
            {product.title}
          </h3>
        </button>

        <div className="mmb-product-price flex items-baseline gap-1.5 tabular-nums">
          <span className="text-sm sm:text-base font-bold text-[#1F2937] dark:text-[#CBD5E1]">
            ৳ {formatMoney(product.price)}
          </span>
          {discount > 0 && (
            <span className="text-[11px] text-[#9CA3AF] dark:text-[#9CA3AF] line-through">
              ৳ {formatMoney(oldPrice)}
            </span>
          )}
        </div>

        <div className="mmb-product-actions grid grid-cols-2 gap-1.5 pt-0.5 mt-auto">
          <button
            type="button"
            disabled={!inStock}
            onClick={() => onQuickAdd(product)}
            aria-label={inStock ? `${product.title}, কার্টে রাখুন` : `${product.title}, স্টক নেই`}
            className="inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1 min-h-[40px] rounded-lg border border-[#E5E7EB] dark:border-[#4B5563] bg-[#F3F4F6] dark:bg-[#1F2937] text-[#111827] dark:text-[#F9FAFB] text-[11px] sm:text-xs font-medium hover:bg-[#E5E7EB] dark:hover:bg-[#1A382E] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3 h-3 shrink-0" />
            <span className="sm:hidden">{inStock ? 'কার্ট' : 'নেই'}</span>
            <span className="hidden sm:inline">{inStock ? 'কার্টে রাখুন' : 'স্টক নেই'}</span>
          </button>
          <button
            type="button"
            disabled={!inStock}
            onClick={() => onBuyNow(product)}
            aria-label={inStock ? `${product.title}, এখনই কিনুন` : `${product.title}, স্টক নেই`}
            className="inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1 min-h-[40px] rounded-lg bg-[#1F2937] dark:bg-[#475569] text-white text-[11px] sm:text-xs font-medium hover:bg-[#334155] dark:hover:bg-[#64748B] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Zap className="w-3 h-3 shrink-0" />
            <span className="sm:hidden">কিনুন</span>
            <span className="hidden sm:inline">এখনই কিনুন</span>
          </button>
        </div>
      </div>
    </article>
  );
}
