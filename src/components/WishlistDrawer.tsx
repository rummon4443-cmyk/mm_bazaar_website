import { useEffect, useRef, useMemo, useState } from 'react';
import { Heart, Search, ShoppingBag, Star, Trash2, X, Zap } from 'lucide-react';
import type { Product } from '../types/store';
import { formatMoney, getAvailableStock, getDiscountPercent, getOldPrice } from '../utils/format';
import { SafeImage } from './SafeImage';

interface WishlistDrawerProps {
  open: boolean;
  pageMode?: boolean;
  products: Product[];
  onClose: () => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onRemove: (product: Product) => void;
  onClearWishlist?: () => void;
  onBrowseCatalog?: () => void;
}

export function WishlistDrawer({
  open,
  pageMode = false,
  products,
  onClose,
  onOpenProduct,
  onAddToCart,
  onBuyNow,
  onRemove,
  onClearWishlist,
  onBrowseCatalog,
}: WishlistDrawerProps) {
  const [query, setQuery] = useState('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const confirmClearBackRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const handleWishlistConfirmBack = (event: PopStateEvent) => {
      if (!confirmClearBackRef.current) return;
      confirmClearBackRef.current = false;
      toggleClearConfirmation(false);
      event.stopImmediatePropagation();
    };
    window.addEventListener('popstate', handleWishlistConfirmBack, true);
    return () => window.removeEventListener('popstate', handleWishlistConfirmBack, true);
  }, [open]);

  const handleWishlistClose = () => {
    if (confirmClearBackRef.current) window.history.back();
    onClose();
  };

  const toggleClearConfirmation = (next: boolean) => {
    if (next) {
      window.history.pushState({ ...(window.history.state || {}), mmbWishlistClearConfirm: true }, '', window.location.href);
      confirmClearBackRef.current = true;
      setConfirmClear(true);
    } else if (confirmClearBackRef.current) window.history.back();
    else setConfirmClear(false);
  };

  const filteredProducts = useMemo(() => {
    const clean = query.trim().toLowerCase();
    return products.filter((p) => {
      if (onlyInStock && getAvailableStock(p) <= 0) return false;
      if (clean) {
        const hay = `${p.title} ${p.brand || ''}`.toLowerCase();
        if (!hay.includes(clean)) return false;
      }
      return true;
    });
  }, [products, query, onlyInStock]);

  const inStockProducts = useMemo(
    () => products.filter((p) => getAvailableStock(p) > 0),
    [products]
  );

  const totalValue = useMemo(
    () => products.reduce((sum, p) => sum + Number(p.price ?? 0), 0),
    [products]
  );

  const totalSavings = useMemo(
    () =>
      products.reduce((sum, p) => {
        const oldP = getOldPrice(p);
        const price = Number(p.price ?? 0);
        return sum + (oldP > price ? oldP - price : 0);
      }, 0),
    [products]
  );

  if (!open) return null;

  return (
    <div className={pageMode ? "w-full flex-1 flex justify-center pb-20" : "fixed inset-0 z-50 flex justify-end"}>
      {!pageMode && <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={handleWishlistClose} />}

      <aside role="dialog" aria-modal="true" aria-label="পছন্দের তালিকা" className={pageMode ? "mmb-wishlist-page relative w-full max-w-5xl bg-[#F8F5EF] dark:bg-[#44372F] border-x border-[#E6DCCB] dark:border-[#725746] flex flex-col min-h-[calc(100dvh-8rem)]" : "relative w-full max-w-md bg-[#F8F5EF] dark:bg-[#44372F] border-l border-[#E6DCCB] dark:border-[#725746] shadow-2xl flex flex-col h-full"}>
        {/* Top Sticky Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#725746] dark:text-[#F8F5EF]">
              পছন্দের তালিকা ({products.length})
            </h2>
            <p className="text-[11px] text-[#725746] dark:text-[#A99B88]">
              আপনার সংরক্ষিত প্রিয় পণ্যসমূহ
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {products.length > 1 && onClearWishlist && (
              confirmClear ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClearWishlist();
                      setConfirmClear(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#713D45] text-white text-[11px] font-semibold"
                  >
                    নিশ্চিত
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleClearConfirmation(false)}
                    className="px-2 py-1.5 rounded-lg border border-[#E6DCCB] dark:border-[#725746] text-[11px]"
                  >
                    না
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleClearConfirmation(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E6DCCB] dark:border-[#725746] text-[11px] font-medium text-[#713D45] hover:bg-[#713D45]/10"
                >
                  সব মুছুন
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg border border-[#E6DCCB] dark:border-[#725746] flex items-center justify-center text-[#725746] hover:text-[#44372F] dark:text-[#A99B88] dark:hover:text-white"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary & Filter Controls */}
        {products.length > 0 && (
          <div className="px-4 py-3 border-b border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] space-y-2.5 shrink-0">
            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div className="rounded-xl bg-[#FFFEFC] dark:bg-[#44372F] px-3 py-2">
                <p className="text-[10px] text-[#725746] dark:text-[#A99B88]">তালিকার মোট মূল্য</p>
                <p className="text-sm font-bold text-[#725746] dark:text-[#C5A46D]">
                  ৳ {formatMoney(totalValue)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFFEFC] dark:bg-[#44372F] px-3 py-2">
                <p className="text-[10px] text-[#725746] dark:text-[#A99B88]">
                  {totalSavings > 0 ? 'মোট ছাড় সাশ্রয়' : 'স্টকে আছে'}
                </p>
                <p className="text-sm font-bold text-[#927342] dark:text-[#C5A46D]">
                  {totalSavings > 0 ? `৳ ${formatMoney(totalSavings)}` : `${inStockProducts.length} টি পণ্য`}
                </p>
              </div>
            </div>

            {products.length >= 3 && (
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    aria-label="পছন্দের তালিকায় পণ্য খুঁজুন"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="পছন্দের তালিকায় খুঁজুন..."
                    className="w-full rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyInStock((v) => !v)}
                  aria-pressed={onlyInStock}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-medium whitespace-nowrap ${
                    onlyInStock
                      ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                      : 'border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F]'
                  }`}
                >
                  স্টকে আছে
                </button>
              </div>
            )}
          </div>
        )}

        <div className={pageMode ? "p-4 space-y-2.5" : "flex-1 overflow-y-auto p-4 space-y-2.5"}>
          {products.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[#FCEAEA] dark:bg-[#713D45] text-[#713D45] flex items-center justify-center mx-auto">
                <Heart className="w-8 h-8" />
              </div>
              <p className="text-base font-semibold text-[#44372F] dark:text-[#F8F5EF]">
                পছন্দের তালিকায় এখনো কোনো পণ্য নেই
              </p>
              <p className="text-sm text-[#725746] dark:text-[#A99B88] max-w-xs mx-auto">
                পণ্যের হার্ট আইকনে ক্লিক করে পছন্দের তালিকা তৈরি করুন এবং সহজেই অর্ডার করুন।
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseCatalog?.();
                }}
                className="mt-2 px-6 py-2.5 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-sm font-semibold"
              >
                কেনাকাটা শুরু করুন
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#44372F] dark:text-[#F8F5EF]">
                খোঁজার সাথে কোনো পণ্য মেলেনি
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOnlyInStock(false);
                }}
                className="text-xs font-semibold text-[#A9874F] dark:text-[#C5A46D] underline underline-offset-4"
              >
                ফিল্টার রিসেট করুন
              </button>
            </div>
          ) : (
            filteredProducts.map((product) => {
              const stock = getAvailableStock(product);
              const inStock = stock > 0;
              const oldPrice = getOldPrice(product);
              const discount = getDiscountPercent(product);
              const rating = Number(product.avg_rating ?? 0);
              return (
                <div
                  key={product.id}
                  className="flex gap-3 rounded-2xl border border-[#E6DCCB] dark:border-[#725746] p-3 bg-white dark:bg-[#44372F]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProduct(product);
                    }}
                    className="relative w-22 aspect-[4/5] rounded-xl overflow-hidden bg-[#FFFEFC] dark:bg-[#44372F] shrink-0"
                  >
                    <span className="absolute inset-1 flex items-center justify-center">
                      <SafeImage
                        src={product.image_url}
                        alt={product.title}
                        className="w-full h-full object-contain object-center"
                      />
                    </span>
                    {discount > 0 && (
                      <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-[#F3EBDD] text-[#927342] text-[10px] font-semibold">
                        -{discount}%
                      </span>
                    )}
                  </button>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[10px] text-[#725746] dark:text-[#A99B88]">
                          {product.brand?.trim() && <span className="truncate">{product.brand}</span>}
                          {rating > 0 && (
                            <span className="inline-flex items-center gap-0.5 font-medium text-[#44372F] dark:text-[#F3EBDD]">
                              <Star className="w-2.5 h-2.5 fill-[#C5A46D] text-[#C5A46D]" />
                              {rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenProduct(product);
                          }}
                          className="text-left text-sm font-semibold text-[#44372F] dark:text-[#F8F5EF] line-clamp-2 leading-snug hover:text-[#A9874F] mt-0.5"
                        >
                          {product.title}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(product)}
                        className="p-1.5 text-[#7B8E84] hover:text-[#713D45] shrink-0"
                        aria-label="তালিকা থেকে সরান"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-baseline gap-2 tabular-nums mt-1">
                      <span className="text-sm font-bold text-[#725746] dark:text-[#C5A46D]">
                        ৳ {formatMoney(product.price)}
                      </span>
                      {discount > 0 && (
                        <span className="text-xs text-[#7B8E84] line-through">
                          ৳ {formatMoney(oldPrice)}
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-semibold ml-auto ${
                          inStock
                            ? 'text-[#A9874F] dark:text-[#C5A46D]'
                            : 'text-[#713D45] dark:text-[#C99C96]'
                        }`}
                      >
                        {inStock ? 'স্টকে আছে' : 'স্টক শেষ'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                      <button
                        type="button"
                        disabled={!inStock}
                        onClick={() => onAddToCart(product)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-[#E6DCCB] dark:border-[#725746] bg-[#F7FAF8] dark:bg-[#44372F] text-[#44372F] dark:text-[#F8F5EF] text-xs font-medium disabled:opacity-45"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>কার্টে রাখুন</span>
                      </button>
                      <button
                        type="button"
                        disabled={!inStock}
                        onClick={() => {
                          onClose();
                          onBuyNow(product);
                        }}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#725746] dark:bg-[#A9874F] text-white text-xs font-medium disabled:opacity-45"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>এখনই কিনুন</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {inStockProducts.length > 0 && (
          <div className="p-4 border-t border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] shrink-0">
            <button
              type="button"
              onClick={() => inStockProducts.forEach((p) => onAddToCart(p))}
              className="w-full py-3 px-4 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#725746] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>সবগুলো ব্যাগে যোগ করুন ({inStockProducts.length})</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
