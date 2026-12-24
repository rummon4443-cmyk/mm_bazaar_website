import { useEffect, useState } from 'react';
import {
  Award,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Heart,
  Info,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Moon,
  Package,
  Phone,
  Save,
  Shield,
  Sun,
  Truck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import type { StoreSettings, UserProfile } from '../types/store';
import {
  resetPassword,
  signInWithEmail,
  signOutSession,
  signUpWithEmail,
  updateUserProfile,
} from '../services/supabase';
import { formatMoney } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface AccountModalProps {
  open: boolean;
  pageMode?: boolean;
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
  settings: StoreSettings;
  hasUnreadChat: boolean;
  wishlistCount: number;
  showWishlist: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onClose: () => void;
  onAuthChanged: () => void;
  onOpenOrders: () => void;
  onOpenTrack: () => void;
  onOpenSupport: () => void;
  onOpenWishlist: () => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function AccountModal({
  open,
  pageMode = false,
  userId,
  email,
  profile,
  settings,
  hasUnreadChat,
  wishlistCount,
  showWishlist,
  darkMode,
  onToggleDarkMode,
  onClose,
  onAuthChanged,
  onOpenOrders,
  onOpenTrack,
  onOpenSupport,
  onOpenWishlist,
  onNotify,
}: AccountModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [profileTab, setProfileTab] = useState<'overview' | 'edit'>('overview');
  const [showPassword, setShowPassword] = useState(false);

  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [activePolicy, setActivePolicy] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setEditName(profile.name || '');
      setEditPhone(profile.phone || '');
      setEditAddress(profile.address || '');
    }
  }, [profile]);

  useEffect(() => {
    if (open) {
      setActivePolicy(null);
      setProfileTab('overview');
      setShowPassword(false);
    }
  }, [open]);

  if (!open) return null;

  const phoneNum = (settings.phone || '01617659717').replace(/\D/g, '');
  const waNum = (settings.whatsapp || phoneNum).replace(/\D/g, '');
  const waUrl = `https://wa.me/${waNum.startsWith('88') ? waNum : `88${waNum}`}`;

  const displayName = profile?.name?.trim() || email?.split('@')[0] || 'গ্রাহক';
  const avatarInitial = displayName.charAt(0).toUpperCase();

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = authEmail.trim();
    if (!cleanEmail) {
      onNotify('ইমেইল লিখুন', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'reset') {
        await resetPassword(cleanEmail);
        onNotify('পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে', 'success');
        setMode('signin');
      } else if (mode === 'signup') {
        const cleanPhone = authPhone.replace(/\D/g, '');
        if (!authName.trim()) throw new Error('আপনার নাম লিখুন');
        if (!/^01[3-9][0-9]{8}$/.test(cleanPhone)) {
          throw new Error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)');
        }
        if (authPassword.length < 6) {
          throw new Error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
        }
        const res = await signUpWithEmail({
          email: cleanEmail,
          password: authPassword,
          name: authName.trim(),
          phone: cleanPhone,
        });
        if (res.needsConfirmation) {
          onNotify('ইমেইলে পাঠানো ভেরিফিকেশন লিংক নিশ্চিত করে লগইন করুন', 'info');
          setMode('signin');
        } else {
          onNotify('অ্যাকাউন্ট তৈরি ও লগইন সফল হয়েছে', 'success');
          onAuthChanged();
        }
      } else {
        if (!authPassword) throw new Error('পাসওয়ার্ড লিখুন');
        await signInWithEmail(cleanEmail, authPassword);
        onNotify('সফলভাবে লগইন হয়েছে', 'success');
        onAuthChanged();
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'প্রক্রিয়াটি সম্পন্ন হয়নি', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const cleanPhone = editPhone.replace(/\D/g, '');
    if (!/^01[3-9][0-9]{8}$/.test(cleanPhone)) {
      onNotify('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfile(userId, {
        name: editName.trim(),
        phone: cleanPhone,
        address: editAddress.trim(),
      });
      onNotify('প্রোফাইল সফলভাবে আপডেট হয়েছে', 'success');
      setProfileTab('overview');
      onAuthChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'প্রোফাইল আপডেট হয়নি', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = () => {
    signOutSession();
    onAuthChanged();
    onNotify('লগআউট সম্পন্ন হয়েছে', 'info');
    onClose();
  };

  return (
    <div className={`mmb-account-page ${pageMode ? "mmb-account-page--full " : ""}${pageMode ? "w-full flex-1 flex justify-center pb-20" : "fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4"}`}>
      {!pageMode && <div className="fixed inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />}

      <div className={pageMode ? "relative w-full max-w-5xl min-h-[calc(100dvh-8rem)] bg-[#FAFAF8] dark:bg-[#0B1914] border-x border-[#E2E8E4] dark:border-[#234136] flex flex-col" : "relative w-full max-w-lg h-[100dvh] sm:h-auto sm:max-h-[90vh] bg-[#FAFAF8] dark:bg-[#0B1914] sm:rounded-2xl border border-[#E2E8E4] dark:border-[#234136] shadow-2xl overflow-y-auto flex flex-col"}>
        {/* Sticky Top Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8E4] dark:border-[#234136] bg-white/95 dark:bg-[#0F211B]/95 backdrop-blur-md">
          <h2 className="font-display text-lg font-semibold text-[#062F25] dark:text-[#F0F8F3]">
            {activePolicy ? activePolicy.title : userId ? 'আমার প্রোফাইল' : 'অ্যাকাউন্ট ও সেবা'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="w-9 h-9 rounded-lg border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#132922] flex items-center justify-center text-[#5B7266] hover:text-[#142B22] dark:text-[#98B2A5]"
              aria-label={darkMode ? 'লাইট থিম' : 'ডার্ক থিম'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#F2A93B]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => (activePolicy ? setActivePolicy(null) : onClose())}
              className="w-9 h-9 rounded-lg border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#132922] flex items-center justify-center text-[#5B7266] hover:text-[#142B22] dark:text-[#98B2A5] dark:hover:text-white"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {activePolicy ? (
            <div className="rounded-2xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-5 space-y-4">
              <p className="text-sm leading-relaxed text-[#425A4F] dark:text-[#B4C9BE] whitespace-pre-line">
                {activePolicy.body}
              </p>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-2 rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-xs font-semibold"
              >
                ফিরে যান
              </button>
            </div>
          ) : (
            <>
              {userId ? (
                <div className="space-y-4">
                  {/* Premium Member Identity Card */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#062F25] via-[#084436] to-[#0B5C47] text-white p-5 shadow-lg space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-xl font-display font-bold shrink-0">
                          {avatarInitial}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-display text-lg font-semibold truncate">{displayName}</p>
                            <UserCheck className="w-4 h-4 text-[#6EE7B7] shrink-0" />
                          </div>
                          <p className="text-xs text-white/80 truncate">{email}</p>
                          {profile?.phone && (
                            <p className="text-[11px] text-[#F4BD59] tabular-nums mt-0.5">
                              {profile.phone}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setProfileTab(profileTab === 'overview' ? 'edit' : 'overview')}
                        className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        {profileTab === 'edit' ? 'ড্যাশবোর্ড' : 'তথ্য এডিট'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 pt-3 border-t border-white/15 tabular-nums">
                      <div className="rounded-xl bg-black/20 px-3.5 py-2.5">
                        <div className="flex items-center gap-1.5 text-[11px] text-white/75 mb-0.5">
                          <Award className="w-3.5 h-3.5 text-[#F4BD59]" />
                          <span>লয়্যালটি পয়েন্ট</span>
                        </div>
                        <p className="text-lg font-bold text-[#F4BD59]">
                          {Number(profile?.loyalty_points ?? 0)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Segmented Overview vs Edit Form */}
                  {profileTab === 'edit' ? (
                    <form
                      onSubmit={handleSaveProfile}
                      className="rounded-2xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-4 sm:p-5 space-y-3.5"
                    >
                      <h3 className="text-sm font-semibold text-[#062F25] dark:text-[#F0F8F3]">
                        ব্যক্তিগত ও ডেলিভারি তথ্য হালনাগাদ
                      </h3>
                      <div>
                        <label htmlFor="mm-profile-name" className="block text-xs font-medium text-[#5B7266] dark:text-[#98B2A5] mb-1">
                          সম্পূর্ণ নাম
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="mm-profile-name"
                            type="text"
                            autoComplete="name"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="mm-profile-phone" className="block text-xs font-medium text-[#5B7266] dark:text-[#98B2A5] mb-1">
                          মোবাইল নম্বর
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="mm-profile-phone"
                            type="tel"
                            autoComplete="tel-national"
                            inputMode="numeric"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            className="w-full rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="mm-profile-address" className="block text-xs font-medium text-[#5B7266] dark:text-[#98B2A5] mb-1">
                          স্থায়ী ডেলিভারি ঠিকানা
                        </label>
                        <div className="relative">
                          <MapPin className="w-4 h-4 text-[#6D8076] absolute left-3 top-3" />
                          <textarea
                            id="mm-profile-address"
                            autoComplete="street-address"
                            rows={2}
                            value={editAddress}
                            onChange={(e) => setEditAddress(e.target.value)}
                            placeholder="বাড়ি নং, রোড, এলাকা ও জেলা..."
                            className="w-full rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-sm font-semibold hover:bg-[#084436] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        <span>{savingProfile ? 'সংরক্ষণ হচ্ছে...' : 'প্রোফাইল সংরক্ষণ করুন'}</span>
                      </button>
                    </form>
                  ) : (
                    profile?.address?.trim() && (
                      <div className="rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] px-4 py-3 flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-[#087F5B] dark:text-[#42C997] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#5B7266] dark:text-[#98B2A5]">
                            সংরক্ষিত ডেলিভারি ঠিকানা
                          </p>
                          <p className="text-xs sm:text-sm text-[#142B22] dark:text-[#F0F8F3] mt-0.5">
                            {profile.address}
                          </p>
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                /* Guest Sign In / Sign Up Card */
                <div className="rounded-2xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <img
                      src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                      alt={settings.store_name || 'MM BAZAAR'}
                      className="w-12 h-12 object-contain shrink-0"
                    />
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#062F25] dark:text-[#F0F8F3]">
                        {settings.store_name || 'MM BAZAAR'} অ্যাকাউন্ট
                      </h3>
                      <p className="text-xs text-[#5B7266] dark:text-[#98B2A5]">
                        অর্ডার হিস্ট্রি ও লাইভ চ্যাটের জন্য প্রবেশ করুন
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3F7F5] dark:bg-[#132922]">
                    <button
                      type="button"
                      onClick={() => setMode('signin')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                        mode === 'signin'
                          ? 'bg-white dark:bg-[#0F211B] text-[#062F25] dark:text-[#F0F8F3] shadow-xs'
                          : 'text-[#5B7266] dark:text-[#98B2A5]'
                      }`}
                    >
                      লগইন
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('signup')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                        mode === 'signup'
                          ? 'bg-white dark:bg-[#0F211B] text-[#062F25] dark:text-[#F0F8F3] shadow-xs'
                          : 'text-[#5B7266] dark:text-[#98B2A5]'
                      }`}
                    >
                      নতুন অ্যাকাউন্ট
                    </button>
                  </div>

                  <form onSubmit={handleAuthSubmit} className="space-y-3">
                    {mode === 'signup' && (
                      <>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            aria-label="আপনার সম্পূর্ণ নাম"
                            autoComplete="name"
                            required
                            value={authName}
                            onChange={(e) => setAuthName(e.target.value)}
                            placeholder="আপনার সম্পূর্ণ নাম"
                            className="w-full rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                          />
                        </div>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            aria-label="মোবাইল নম্বর"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            required
                            value={authPhone}
                            onChange={(e) => setAuthPhone(e.target.value)}
                            placeholder="মোবাইল নম্বর (01XXXXXXXXX)"
                            className="w-full rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                          />
                        </div>
                      </>
                    )}

                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        aria-label="ইমেইল ঠিকানা"
                        autoComplete="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="ইমেইল ঠিকানা"
                        className="w-full rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                      />
                    </div>

                    {mode !== 'reset' && (
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#6D8076] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          aria-label="পাসওয়ার্ড"
                          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                          required
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                          className="w-full rounded-xl border border-[#D4DFD8] dark:border-[#2C4F41] bg-[#F8FBF9] dark:bg-[#12261F] pl-9 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6D8076] hover:text-[#142B22] dark:hover:text-white"
                          aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-[#062F25] dark:bg-[#087F5B] text-white text-sm font-semibold hover:bg-[#084436] transition-colors disabled:opacity-50"
                    >
                      {submitting
                        ? 'অপেক্ষা করুন...'
                        : mode === 'signup'
                          ? 'অ্যাকাউন্ট তৈরি করুন'
                          : mode === 'reset'
                            ? 'রিসেট লিংক পাঠান'
                            : 'লগইন করুন'}
                    </button>
                  </form>

                  <div className="text-xs text-[#5B7266] dark:text-[#98B2A5]">
                    {mode !== 'reset' ? (
                      <button
                        type="button"
                        onClick={() => setMode('reset')}
                        className="hover:text-[#087F5B] dark:hover:text-[#42C997] underline underline-offset-4"
                      >
                        পাসওয়ার্ড ভুলে গেছেন?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMode('signin')}
                        className="hover:text-[#087F5B] dark:hover:text-[#42C997] underline underline-offset-4"
                      >
                        লগইন পেজে ফিরুন
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Quick Action Grid */}
              <div className={`grid gap-2.5 ${showWishlist ? 'grid-cols-4' : 'grid-cols-3'}`}>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-3 text-center hover:border-[#087F5B] transition-colors"
                >
                  <Package className="w-5 h-5 text-[#087F5B] dark:text-[#42C997]" />
                  <span className="text-[11px] font-semibold text-[#142B22] dark:text-[#F0F8F3]">
                    অর্ডার
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenTrack();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-3 text-center hover:border-[#087F5B] transition-colors"
                >
                  <Truck className="w-5 h-5 text-[#087F5B] dark:text-[#42C997]" />
                  <span className="text-[11px] font-semibold text-[#142B22] dark:text-[#F0F8F3]">
                    ট্র্যাকিং
                  </span>
                </button>

                {showWishlist && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenWishlist();
                    }}
                    className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-3 text-center hover:border-[#087F5B] transition-colors"
                  >
                    <Heart className="w-5 h-5 text-[#D64545]" />
                    <span className="text-[11px] font-semibold text-[#142B22] dark:text-[#F0F8F3] tabular-nums">
                      পছন্দ ({wishlistCount})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSupport();
                  }}
                  className="relative flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] p-3 text-center hover:border-[#087F5B] transition-colors"
                >
                  <MessageSquare className="w-5 h-5 text-[#087F5B] dark:text-[#42C997]" />
                  <span className="text-[11px] font-semibold text-[#142B22] dark:text-[#F0F8F3]">
                    {hasUnreadChat ? 'নতুন মেসেজ' : 'চ্যাট'}
                  </span>
                </button>
              </div>

              <PWAInstallButton variant="card" />

              {/* Organized Support & Policies Card */}
              <div className="mmb-account-support-list rounded-2xl border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] overflow-hidden divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                <a
                  href={`tel:${phoneNum}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 min-h-[58px] text-xs sm:text-sm font-medium text-[#263449] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#27364B] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 tabular-nums">
                    <Phone className="w-4 h-4 text-[#087F5B] dark:text-[#42C997]" />
                    হটলাইন সহায়তা ({settings.phone || '01617659717'})
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-medium hover:bg-[#F3F7F5] dark:hover:bg-[#173229]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MessageCircle className="w-4 h-4 text-[#087F5B] dark:text-[#42C997]" />
                    WhatsApp সাপোর্ট
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                <button
                  type="button"
                  onClick={() =>
                    setActivePolicy({
                      title: 'রিটার্ন পলিসি',
                      body: settings.policy_return || (settings.phone ? `রিটার্ন ও রিফান্ডের শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন: ${settings.phone}` : 'রিটার্ন ও রিফান্ডের শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন।'),
                    })
                  }
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 min-h-[58px] text-xs sm:text-sm font-medium text-[#263449] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#27364B] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-[#5B7266]" />
                    রিটার্ন ও রিফান্ড পলিসি
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActivePolicy({
                      title: 'প্রাইভেসি পলিসি',
                      body: settings.policy_privacy || 'গ্রাহকদের তথ্যের গোপনীয়তা আমাদের কাছে সর্বোচ্চ অগ্রাধিকার।',
                    })
                  }
                  className="w-full flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-medium hover:bg-[#F3F7F5] dark:hover:bg-[#173229]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Shield className="w-4 h-4 text-[#5B7266]" />
                    প্রাইভেসি পলিসি
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActivePolicy({
                      title: 'আমাদের সম্পর্কে',
                      body: settings.policy_about || 'MM BAZAAR আপনার বিশ্বস্ত অনলাইন শপ।',
                    })
                  }
                  className="w-full flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-medium hover:bg-[#F3F7F5] dark:hover:bg-[#173229]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Info className="w-4 h-4 text-[#5B7266]" />
                    আমাদের সম্পর্কে
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-60" />
                </button>
              </div>

              {/* Social Links & Sign Out */}
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href="https://www.facebook.com/profile.php?id=61596001466743"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 px-3.5 py-3 min-h-[48px] rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#263449] dark:text-[#F1F5F9] text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#27364B] transition-colors"
                >
                  <span>ফেসবুক পেজ</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                <a
                  href="https://www.youtube.com/@mm-bazaar"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white dark:bg-[#0F211B] text-xs font-medium hover:bg-[#F3F7F5] dark:hover:bg-[#173229]"
                >
                  <span>ইউটিউব চ্যানেল</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>
              </div>

              {userId && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#D64545]/40 bg-white dark:bg-[#0F211B] text-[#D64545] dark:text-[#FF8585] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#D64545]/10"
                >
                  <LogOut className="w-4 h-4" />
                  <span>লগআউট করুন</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
