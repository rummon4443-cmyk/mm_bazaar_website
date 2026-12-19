import { Grid2X2, Heart, Home, ShoppingBag, User } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: 'home' | 'catalog' | 'cart' | 'wishlist' | 'profile';
  cartCount: number;
  wishlistCount: number;
  onHome: () => void;
  onCatalog: () => void;
  onCart: () => void;
  onWishlist: () => void;
  onProfile: () => void;
}

export function MobileBottomNav({
  activeTab,
  cartCount,
  wishlistCount,
  onHome,
  onCatalog,
  onCart,
  onWishlist,
  onProfile,
}: MobileBottomNavProps) {
  const items = [
    { id: 'home' as const, label: 'হোম', icon: Home, onClick: onHome, count: 0 },
    { id: 'catalog' as const, label: 'ক্যাটালগ', icon: Grid2X2, onClick: onCatalog, count: 0 },
    { id: 'cart' as const, label: 'কার্ট', icon: ShoppingBag, onClick: onCart, count: cartCount },
    { id: 'wishlist' as const, label: 'উইশলিস্ট', icon: Heart, onClick: onWishlist, count: wishlistCount },
    { id: 'profile' as const, label: 'অ্যাকাউন্ট', icon: User, onClick: onProfile, count: 0 },
  ];

  return (
    <nav
      aria-label="মোবাইল নেভিগেশন"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t border-[#E2E8E4] dark:border-[#234136] bg-white/95 dark:bg-[#0F211B]/95 backdrop-blur-md grid"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            aria-current={active ? "page" : undefined}
            aria-label={`${item.label}${item.count > 0 ? `, ${item.count}টি` : ""}`}
            className={`relative focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#087F5B] flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-medium transition-colors ${
              active
                ? 'text-[#087F5B] dark:text-[#42C997]'
                : 'text-[#5B7266] dark:text-[#98B2A5]'
            }`}
          >
            {active && <span className="absolute top-0 inset-x-1/3 h-0.5 rounded-full bg-[#087F5B] dark:bg-[#42C997]" />}
            <div className="relative">
              <Icon className="w-[19px] h-[19px]" />
              {item.count > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#062F25] dark:bg-[#087F5B] text-white text-[10px] leading-4 text-center tabular-nums">
                  {item.count}
                </span>
              )}
            </div>
            <span className="truncate max-w-full px-1">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
