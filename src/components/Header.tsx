import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Grid2X2,
  Heart,
  Home,
  Menu,
  MessageCircle,
  MessageSquare,
  Moon,
  Package,
  Phone,
  ShoppingBag,
  Sparkles,
  Sun,
  Truck,
  User,
  X,
} from 'lucide-react';
import type { Category } from '../types/store';
import { localizeCategoryName } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  storeName: string;
  tagline: string;
  cartCount: number;
  wishlistCount: number;
  showWishlist: boolean;
  hasUnreadChat: boolean;
  userName?: string | null;
  userEmail?: string | null;
  darkMode: boolean;
  phone: string;
  whatsapp: string;
  categories: Category[];
  onToggleDarkMode: () => void;
  onSelectCategory: (categoryId: string) => void;
  onGoHome: () => void;
  onGoCatalog: () => void;
  onGoCategories: () => void;
  onOpenWishlist: () => void;
  onOpenOrders: () => void;
  onOpenTrackOrders: () => void;
  onOpenSupport: () => void;
  onOpenAccount: () => void;
  onOpenCart: () => void;
}

export function Header({
  storeName,
  tagline,
  cartCount,
  wishlistCount,
  showWishlist,
  hasUnreadChat,
  userName,
  userEmail,
  darkMode,
  phone,
  whatsapp,
  categories,
  onToggleDarkMode,
  onSelectCategory,
  onGoHome,
  onGoCatalog,
  onGoCategories,
  onOpenWishlist,
  onOpenOrders,
  onOpenTrackOrders,
  onOpenSupport,
  onOpenAccount,
  onOpenCart,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const navItems = [
    { label: 'সংগ্রহ', action: onGoCatalog },
    { label: 'ক্যাটাগরি', action: onGoCategories },
    { label: 'অর্ডার ট্র্যাক', action: onOpenTrackOrders },
    { label: 'সাপোর্ট', action: onOpenSupport },
    { label: 'অ্যাকাউন্ট', action: onOpenAccount },
  ];

  const handleNavClick = (action: () => void) => {
    setMobileMenuOpen(false);
    action();
  };

  const cleanPhone = (phone || '01617659717').replace(/\D/g, '');
  const cleanWa = (whatsapp || cleanPhone).replace(/\D/g, '');
  const waHref = `https://wa.me/${cleanWa.startsWith('88') ? cleanWa : `88${cleanWa}`}`;

  const drawerItems = [
    { label: 'হোম পেজ', icon: Home, action: onGoHome, badge: '' },
    { label: 'সম্পূর্ণ সংগ্রহ', icon: Sparkles, action: onGoCatalog, badge: '' },
    {
      label: 'ক্যাটালগ ও ক্যাটাগরি',
      icon: Grid2X2,
      action: onGoCategories,
      badge: categories.length > 0 ? String(categories.length) : '',
    },
    ...(showWishlist
      ? [
          {
            label: 'পছন্দের তালিকা',
            icon: Heart,
            action: onOpenWishlist,
            badge: wishlistCount > 0 ? String(wishlistCount) : '',
          },
        ]
      : []),
    { label: 'আমার অর্ডারসমূহ', icon: Package, action: onOpenOrders, badge: '' },
    { label: 'অর্ডার ট্র্যাক করুন', icon: Truck, action: onOpenTrackOrders, badge: '' },
    {
      label: 'লাইভ সাপোর্ট চ্যাট',
      icon: MessageSquare,
      action: onOpenSupport,
      badge: hasUnreadChat ? 'নতুন' : '',
    },
  ];

  return (
    <>
      <header className="mmb-marketplace-header relative sticky top-0 z-40 overflow-visible border-b border-slate-200/80 dark:border-slate-700/80 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xl shadow-[0_8px_28px_rgba(15,23,42,0.08)] before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-gradient-to-r before:from-cyan-500 before:via-blue-600 before:to-violet-600">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 min-h-[68px] sm:min-h-[76px] py-2 flex items-center justify-between gap-3 lg:gap-6">
          <div className="mmb-header-brand flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-haspopup="dialog"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 -ml-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 shadow-sm transition-all"
              aria-label="মেনু খুলুন"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-2.5 sm:gap-3.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 rounded-xl group"
            >
              <img
                src="/apple-touch-icon.png"
                alt={storeName || 'MM BAZAAR'}
                className="w-11 h-11 sm:w-14 sm:h-14 object-contain shrink-0 rounded-2xl bg-gradient-to-br from-cyan-50 via-white to-violet-100 dark:from-slate-800 dark:via-slate-800 dark:to-indigo-950 p-1.5 shadow-[0_5px_16px_rgba(37,99,235,0.13)] ring-1 ring-blue-100 dark:ring-slate-700 group-hover:scale-[1.04] transition-transform"
              />
              <span className="flex flex-col">
                <span className="mmb-premium-wordmark font-display inline-flex items-center w-fit max-w-full text-[1.35rem] sm:text-[2rem] font-black leading-none tracking-[-0.06em] whitespace-nowrap rounded-xl border border-[#D6C39A] dark:border-[#9B8354] bg-gradient-to-br from-[#FFFEFA] via-[#F7F1E4] to-[#EDE3CF] dark:from-[#1E293B] dark:via-[#263449] dark:to-[#334155] px-2.5 py-2 sm:px-3.5 sm:py-2.5 text-transparent bg-clip-text bg-gradient-to-r from-[#172554] via-[#334B68] to-[#9A7540] dark:from-[#F8FAFC] dark:via-[#E2E8F0] dark:to-[#D6C39A] shadow-[0_3px_12px_rgba(148,121,69,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-[#D6C39A]/30 dark:ring-[#9B8354]/30 group-hover:border-[#B89A60] group-hover:shadow-[0_5px_18px_rgba(148,121,69,0.22)] transition-all duration-200">
                  {storeName || 'MM BAZAAR'}
                </span>
                <span className="inline-flex w-fit items-center gap-1.5 text-[9px] sm:text-[10px] font-bold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300 mt-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/90 px-2.5 py-1 shadow-sm">
                  {tagline || 'আপনার বিশ্বস্ত অনলাইন শপ'}
                </span>
              </span>
            </button>
          </div>

          <nav className="mmb-header-nav hidden md:flex items-center gap-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/70 p-1.5 text-[13px] font-semibold text-slate-600 dark:text-slate-300 shadow-inner">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="relative px-3 py-2 rounded-xl hover:text-blue-800 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 hover:shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="mmb-header-actions flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenSupport}
              aria-label={hasUnreadChat ? 'লাইভ চ্যাট খুলুন, নতুন মেসেজ আছে' : 'লাইভ কাস্টমার সাপোর্ট চ্যাট খুলুন'}
              className="relative inline-flex items-center justify-center gap-2 px-3.5 sm:px-5 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-blue-700 via-indigo-600 to-violet-600 hover:from-blue-800 hover:via-indigo-700 hover:to-violet-700 dark:from-blue-600 dark:via-indigo-600 dark:to-violet-600 text-white text-sm font-bold shadow-[0_6px_18px_rgba(79,70,229,0.28)] hover:shadow-[0_8px_22px_rgba(79,70,229,0.38)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>লাইভ চ্যাট</span>
              {hasUnreadChat && (
                <span className="absolute -top-1.5 -right-1.5 min-w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#111827] bg-[#F59E0B]" aria-label="নতুন মেসেজ" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Upgraded Mobile Slide-Out Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="fixed inset-0 w-full h-full bg-black/50 backdrop-blur-xs cursor-default"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="মেনু বন্ধ করুন"
          />
          <aside role="dialog" aria-modal="true" aria-label="মোবাইল নেভিগেশন মেনু" className="mmb-mobile-drawer fixed inset-y-0 left-0 w-[86vw] max-w-sm bg-white dark:bg-[#111827] border-r border-[#E5E7EB] dark:border-[#374151] flex flex-col shadow-2xl">
            {/* Drawer Brand Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#374151]">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/apple-touch-icon.png"
                  alt={storeName || 'MM BAZAAR'}
                  className="w-11 h-11 object-contain shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="font-display text-xl font-bold leading-none text-[#1F2937] dark:text-[#F9FAFB] truncate">
                    {storeName || 'MM BAZAAR'}
                  </span>
                  <span className="text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] mt-1 truncate">
                    {tagline || 'আপনার বিশ্বস্ত অনলাইন শপ'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-[#E5E7EB] dark:border-[#374151] text-[#64748B] dark:text-[#A5B9AE] hover:bg-[#F3F7F5] dark:hover:bg-[#374151] shrink-0"
                aria-label="মেনু বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Account Status Card */}
              <button
                type="button"
                onClick={() => handleNavClick(onOpenAccount)}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] dark:border-[#374151] bg-[#F4F9F6] dark:bg-[#1F2937] p-3 text-left hover:border-[#475569] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#1F2937] dark:bg-[#475569] text-white flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1F2937] dark:text-[#F9FAFB] truncate">
                      {userName || userEmail || 'স্বাগতম! অ্যাকাউন্টে প্রবেশ করুন'}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#9CA3AF] truncate">
                      {userEmail || 'লগইন, ওয়ালেট ও প্রোফাইল দেখুন'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
              </button>

              {/* Main Navigation Links */}
              <div className="space-y-1">
                <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#9CA3AF]">
                  দ্রুত মেনু
                </p>
                {drawerItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleNavClick(item.action)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-[#111827] dark:text-[#F9FAFB] hover:bg-[#F3F7F5] dark:hover:bg-[#374151] transition-colors"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[#475569] dark:text-[#CBD5E1] shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#F3F4F6] dark:bg-[#374151] text-[#475569] dark:text-[#CBD5E1] text-[11px] font-semibold tabular-nums">
                          {item.badge}
                        </span>
                      ) : (
                        <ChevronRight className="w-4 h-4 opacity-40" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Popular Categories Shortcut */}
              {categories.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#9CA3AF]">
                      জনপ্রিয় ক্যাটাগরি
                    </p>
                    <button
                      type="button"
                      onClick={() => handleNavClick(onGoCategories)}
                      className="text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] hover:underline"
                    >
                      সব দেখুন
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.slice(0, 8).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleNavClick(() => onSelectCategory(cat.id))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#374151] bg-[#F9FAFB] dark:bg-[#1F2937] text-xs font-medium text-[#111827] dark:text-[#E2EFE8] hover:border-[#475569] transition-colors"
                      >
                        {localizeCategoryName(cat.name)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Appearance & Direct Contact */}
              <div className="pt-2 border-t border-[#F1F5F9] dark:border-[#374151] space-y-2.5">
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#374151] text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] hover:bg-[#F3F7F5] dark:hover:bg-[#374151]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    {darkMode ? (
                      <Sun className="w-4 h-4 text-[#F2A93B]" />
                    ) : (
                      <Moon className="w-4 h-4 text-[#475569]" />
                    )}
                    <span>{darkMode ? 'লাইট থিম চালু করুন' : 'ডার্ক থিম চালু করুন'}</span>
                  </span>
                  <span className="text-[11px] text-[#64748B] dark:text-[#9CA3AF]">
                    {darkMode ? 'ডার্ক' : 'লাইট'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${cleanPhone}`}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] hover:bg-[#F3F7F5] dark:hover:bg-[#374151]"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#475569] dark:text-[#CBD5E1]" />
                    <span>হটলাইন</span>
                  </a>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#E5E7EB] dark:border-[#4B5563] text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#374151]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>

                <PWAInstallButton variant="card" />
              </div>
            </div>

            <div className="p-4 border-t border-[#E5E7EB] dark:border-[#374151] bg-[#F9FAFB] dark:bg-[#111827]">
              <button
                type="button"
                onClick={() => handleNavClick(onOpenCart)}
                className="w-full py-3 px-4 rounded-xl bg-[#1F2937] dark:bg-[#475569] text-white font-semibold text-sm flex items-center justify-center gap-2 tabular-nums"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>আমার ব্যাগ দেখুন ({cartCount})</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
