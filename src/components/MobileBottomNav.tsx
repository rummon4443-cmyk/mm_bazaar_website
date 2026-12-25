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
      className="mmb-bottom-nav fixed left-1/2 bottom-[calc(3px+env(safe-area-inset-bottom))] z-50 grid h-[46px] w-[min(310px,calc(100vw-52px))] -translate-x-1/2 grid-cols-5 items-center rounded-[18px] px-1"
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
            className={`mmb-bottom-nav-item group relative mx-auto flex h-[38px] w-[38px] items-center justify-center rounded-[19px] transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A66B] ${active ? 'is-active' : 'hover:-translate-y-0.5'}`}
          >
            <span className={`mmb-bottom-nav-icon relative flex h-[34px] w-[34px] items-center justify-center rounded-[13px] transition-all duration-300 ${active ? 'is-active' : ''}`}>
              <Icon
                className={`h-[20px] w-[20px] transition-transform duration-300 ${active ? 'scale-105' : 'group-hover:scale-105'}`}
                strokeWidth={active ? 2 : 1.8}
              />
              {item.count > 0 && (
                <span className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full border-2 border-[#FFFEFC] bg-[#C5A46D] px-1 text-[9px] font-bold leading-none text-white shadow-md dark:border-[#E6DCCB]">
                  {item.count > 99 ? '99+' : item.count}
                </span>
              )}
            </span>
            {active && <span className="mmb-bottom-nav-dot absolute -bottom-[2px] h-[3px] w-[3px] rounded-full" />}
          </button>
        );
      })}
    </nav>
  );
}
