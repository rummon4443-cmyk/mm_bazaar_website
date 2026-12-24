import { Compass, Heart, House, ShoppingBag, UserRound } from 'lucide-react';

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
    { id: 'home' as const, label: 'হোম', icon: House, onClick: onHome, count: 0 },
    { id: 'catalog' as const, label: 'ক্যাটালগ', icon: Compass, onClick: onCatalog, count: 0 },
    { id: 'cart' as const, label: 'কার্ট', icon: ShoppingBag, onClick: onCart, count: cartCount },
    { id: 'wishlist' as const, label: 'উইশলিস্ট', icon: Heart, onClick: onWishlist, count: wishlistCount },
    { id: 'profile' as const, label: 'অ্যাকাউন্ট', icon: UserRound, onClick: onProfile, count: 0 },
  ];

  return (
    <nav
      aria-label="মোবাইল নেভিগেশন"
      className="mmb-bottom-nav fixed bottom-0 inset-x-0 z-40 md:hidden grid h-[calc(3.65rem+env(safe-area-inset-bottom))] grid-cols-5 items-center px-2 pb-[env(safe-area-inset-bottom)]"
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
            title={item.label}
            className={`mmb-bottom-nav-item relative flex h-11 w-full items-center justify-center rounded-2xl transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#A78B5A] ${active ? 'is-active' : ''}`}
          >
            {active && <span className="mmb-bottom-nav-active absolute inset-x-3 -top-1 h-[2px] rounded-full" />}
            <span className="relative flex h-10 w-11 items-center justify-center rounded-2xl">
              <Icon className={`h-[22px] w-[22px] transition-transform duration-200 ${active ? 'scale-105' : ''}`} strokeWidth={1.75} />
              {item.count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex min-w-[17px] h-[17px] items-center justify-center rounded-full border-2 border-white bg-[#B68B45] px-1 text-[9px] font-bold leading-none text-white shadow-sm dark:border-[#172033]">
                  {item.count > 99 ? '99+' : item.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
