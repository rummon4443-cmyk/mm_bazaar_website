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
      className="mmb-bottom-nav fixed left-1/2 bottom-[calc(12px+env(safe-area-inset-bottom))] z-50 grid h-[68px] w-[min(430px,calc(100vw-28px))] -translate-x-1/2 grid-cols-5 items-center rounded-[25px] px-2"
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
            className={`mmb-bottom-nav-item group relative mx-auto flex h-[54px] w-[54px] items-center justify-center rounded-[19px] transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A66B] ${active ? 'is-active -translate-y-[7px]' : 'hover:-translate-y-0.5'}`}
          >
            <span className={`mmb-bottom-nav-icon relative flex h-[48px] w-[48px] items-center justify-center rounded-[17px] transition-all duration-300 ${active ? 'is-active' : ''}`}>
              <Icon
                className={`h-[23px] w-[23px] transition-transform duration-300 ${active ? 'scale-105' : 'group-hover:scale-105'}`}
                strokeWidth={active ? 2 : 1.8}
              />
              {item.count > 0 && (
                <span className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full border-2 border-[#FFFEFA] bg-[#B68B45] px-1 text-[9px] font-bold leading-none text-white shadow-md dark:border-[#172033]">
                  {item.count > 99 ? '99+' : item.count}
                </span>
              )}
            </span>
            {active && <span className="mmb-bottom-nav-dot absolute -bottom-[5px] h-[4px] w-[4px] rounded-full" />}
          </button>
        );
      })}
    </nav>
  );
}
