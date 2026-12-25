import { useEffect, useRef, useState } from 'react';
import {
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
  const accountBackStateRef = useRef({ policy: false, edit: false });

  useEffect(() => {
    if (!open) return;
    const handleAccountBack = (event: PopStateEvent) => {
      if (window.history.state?.mmbAccountPolicy || accountBackStateRef.current.policy) {
        accountBackStateRef.current.policy = false;
        setActivePolicy(null);
        event.stopImmediatePropagation();
        return;
      }
      if (window.history.state?.mmbAccountEdit || accountBackStateRef.current.edit) {
        accountBackStateRef.current.edit = false;
        setProfileTab('overview');
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('popstate', handleAccountBack, true);
    return () => window.removeEventListener('popstate', handleAccountBack, true);
  }, [open]);

  const openAccountPolicy = (policy: { title: string; body: string }) => {
    window.history.pushState({ ...(window.history.state || {}), mmbAccountPolicy: true }, '', window.location.href);
    accountBackStateRef.current.policy = true;
    setActivePolicy(policy);
  };
  const closeAccountPolicy = () => {
    if (accountBackStateRef.current.policy) window.history.back();
    else setActivePolicy(null);
  };
  const toggleProfileEdit = () => {
    if (profileTab === 'overview') {
      window.history.pushState({ ...(window.history.state || {}), mmbAccountEdit: true }, '', window.location.href);
      accountBackStateRef.current.edit = true;
      setProfileTab('edit');
    } else if (accountBackStateRef.current.edit) window.history.back();
    else setProfileTab('overview');
  };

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

      <div className={pageMode ? "relative w-full max-w-5xl min-h-[calc(100dvh-8rem)] bg-[#F8F5EF]  border-x border-[#E6DCCB]  flex flex-col" : "relative w-full max-w-lg h-[100dvh] sm:h-auto sm:max-h-[90vh] bg-[#F8F5EF]  sm:rounded-2xl border border-[#E6DCCB]  shadow-2xl overflow-y-auto flex flex-col"}>
        {/* Sticky Top Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-[#E6DCCB]  bg-white/95  backdrop-blur-md">
          <h2 className="font-display text-lg font-semibold text-[#725746] ">
            {activePolicy ? activePolicy.title : userId ? 'আমার প্রোফাইল' : 'অ্যাকাউন্ট ও সেবা'}
          </h2>
          <div className="flex items-center gap-2">

            <button
              type="button"
              onClick={() => (activePolicy ? closeAccountPolicy() : onClose())}
              className="w-9 h-9 rounded-lg border border-[#E6DCCB]  bg-white  flex items-center justify-center text-[#725746] hover:text-[#44372F]  "
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {activePolicy ? (
            <div className="rounded-2xl border border-[#E6DCCB]  bg-white  p-5 space-y-4">
              <p className="text-sm leading-relaxed text-[#725746]  whitespace-pre-line">
                {activePolicy.body}
              </p>
              <button
                type="button"
                onClick={closeAccountPolicy}
                className="px-4 py-2 rounded-xl bg-[#725746]  text-[#44372F] text-xs font-semibold"
              >
                ফিরে যান
              </button>
            </div>
          ) : (
            <>
              {userId ? (
                <div className="space-y-4">
                  {/* Premium Member Identity Card */}
                  <div className="mmb-account-member-card rounded-2xl text-[#44372F] p-5 shadow-lg space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-14 h-14 rounded-2xl bg-[#F3EBDD] border border-[#E6DCCB] flex items-center justify-center text-xl font-display font-bold shrink-0">
                          {avatarInitial}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-display text-lg font-semibold truncate">{displayName}</p>
                            <UserCheck className="w-4 h-4 text-[#85866A] shrink-0" />
                          </div>
                          <p className="text-xs text-[#817970] truncate">{email}</p>
                          {profile?.phone && (
                            <p className="text-[11px] text-[#927342] tabular-nums mt-0.5">
                              {profile.phone}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={toggleProfileEdit}
                        className="px-3 py-1.5 rounded-lg bg-[#F3EBDD] hover:bg-[#E6DCCB] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        {profileTab === 'edit' ? 'ড্যাশবোর্ড' : 'তথ্য এডিট'}
                      </button>
                    </div>

                  </div>

                  {/* Segmented Overview vs Edit Form */}
                  {profileTab === 'edit' ? (
                    <form
                      onSubmit={handleSaveProfile}
                      className="rounded-2xl border border-[#E6DCCB]  bg-white  p-4 sm:p-5 space-y-3.5"
                    >
                      <h3 className="text-sm font-semibold text-[#725746] ">
                        ব্যক্তিগত ও ডেলিভারি তথ্য হালনাগাদ
                      </h3>
                      <div>
                        <label htmlFor="mm-profile-name" className="block text-xs font-medium text-[#725746]  mb-1">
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
                            className="w-full rounded-xl border border-[#E6DCCB]  bg-[#F8FBF9]  pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="mm-profile-phone" className="block text-xs font-medium text-[#725746]  mb-1">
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
                            className="w-full rounded-xl border border-[#E6DCCB]  bg-[#F8FBF9]  pl-9 pr-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="mm-profile-address" className="block text-xs font-medium text-[#725746]  mb-1">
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
                            className="w-full rounded-xl border border-[#E6DCCB]  bg-[#F8FBF9]  pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-[#725746]  text-[#44372F] text-sm font-semibold hover:bg-[#725746] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        <span>{savingProfile ? 'সংরক্ষণ হচ্ছে...' : 'প্রোফাইল সংরক্ষণ করুন'}</span>
                      </button>
                    </form>
                  ) : (
                    profile?.address?.trim() && (
                      <div className="mmb-account-surface rounded-2xl border px-4 py-3 flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-[#A9874F]  shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#725746] ">
                            সংরক্ষিত ডেলিভারি ঠিকানা
                          </p>
                          <p className="text-xs sm:text-sm text-[#44372F]  mt-0.5">
                            {profile.address}
                          </p>
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                /* Guest Sign In / Sign Up Card */
                <div className="mmb-account-surface rounded-2xl border p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <img
                      src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                      alt={settings.store_name || 'MM BAZAAR'}
                      className="w-12 h-12 object-contain shrink-0"
                    />
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#725746] ">
                        {settings.store_name || 'MM BAZAAR'} অ্যাকাউন্ট
                      </h3>
                      <p className="text-xs text-[#725746] ">
                        অর্ডার হিস্ট্রি ও লাইভ চ্যাটের জন্য প্রবেশ করুন
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F8F5EF] ">
                    <button
                      type="button"
                      onClick={() => setMode('signin')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                        mode === 'signin'
                          ? 'bg-white  text-[#725746]  shadow-xs'
                          : 'text-[#725746] '
                      }`}
                    >
                      লগইন
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('signup')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                        mode === 'signup'
                          ? 'bg-white  text-[#725746]  shadow-xs'
                          : 'text-[#725746] '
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
                            className="w-full rounded-xl border border-[#E6DCCB]  bg-[#F8FBF9]  pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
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
                            className="w-full rounded-xl border border-[#E6DCCB]  bg-[#F8FBF9]  pl-9 pr-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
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
                        className="w-full rounded-xl border border-[#E6DCCB]  bg-[#F8FBF9]  pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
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
                          className="w-full rounded-xl border border-[#E6DCCB]  bg-[#F8FBF9]  pl-9 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6D8076] hover:text-[#44372F] "
                          aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-[#725746]  text-[#44372F] text-sm font-semibold hover:bg-[#725746] transition-colors disabled:opacity-50"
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

                  <div className="text-xs text-[#725746] ">
                    {mode !== 'reset' ? (
                      <button
                        type="button"
                        onClick={() => setMode('reset')}
                        className="hover:text-[#A9874F]  underline underline-offset-4"
                      >
                        পাসওয়ার্ড ভুলে গেছেন?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMode('signin')}
                        className="hover:text-[#A9874F]  underline underline-offset-4"
                      >
                        লগইন পেজে ফিরুন
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Quick Action Grid */}
              <div className={`mmb-account-action-grid grid gap-2.5 ${showWishlist ? 'grid-cols-4' : 'grid-cols-3'}`}>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders();
                  }}
                  className="mmb-account-action-card flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition-colors"
                >
                  <Package className="w-5 h-5 text-[#A9874F] " />
                  <span className="text-[11px] font-semibold text-[#44372F] ">
                    অর্ডার
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenTrack();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E6DCCB]  bg-white  p-3 text-center hover:border-[#A9874F] transition-colors"
                >
                  <Truck className="w-5 h-5 text-[#A9874F] " />
                  <span className="text-[11px] font-semibold text-[#44372F] ">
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
                    className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E6DCCB]  bg-white  p-3 text-center hover:border-[#A9874F] transition-colors"
                  >
                    <Heart className="w-5 h-5 text-[#713D45]" />
                    <span className="text-[11px] font-semibold text-[#44372F]  tabular-nums">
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
                  className="mmb-account-action-card relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition-colors"
                >
                  <MessageSquare className="w-5 h-5 text-[#A9874F] " />
                  <span className="text-[11px] font-semibold text-[#44372F] ">
                    {hasUnreadChat ? 'নতুন মেসেজ' : 'চ্যাট'}
                  </span>
                </button>
              </div>

              <PWAInstallButton variant="card" className="mmb-account-install-card" />

              {/* Organized Support & Policies Card */}
              <div className="mmb-account-support-list rounded-2xl border border-[#E6DCCB]  bg-white  overflow-hidden divide-y divide-[#E2E8F0] ">
                <a
                  href={`tel:${phoneNum}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 min-h-[58px] text-xs sm:text-sm font-medium text-[#44372F]  hover:bg-[#F8FAFC]  transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 tabular-nums">
                    <Phone className="w-4 h-4 text-[#A9874F] " />
                    হটলাইন সহায়তা ({settings.phone || '01617659717'})
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mmb-account-whatsapp-link flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-medium hover:bg-[#F8F5EF] "
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MessageCircle className="w-4 h-4 text-[#A9874F] " />
                    WhatsApp সাপোর্ট
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                <button
                  type="button"
                  onClick={() =>
                    openAccountPolicy({
                      title: 'রিটার্ন পলিসি',
                      body: settings.policy_return || (settings.phone ? `রিটার্ন ও রিফান্ডের শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন: ${settings.phone}` : 'রিটার্ন ও রিফান্ডের শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন।'),
                    })
                  }
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 min-h-[58px] text-xs sm:text-sm font-medium text-[#44372F]  hover:bg-[#F8FAFC]  transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-[#725746]" />
                    রিটার্ন ও রিফান্ড পলিসি
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openAccountPolicy({
                      title: 'প্রাইভেসি পলিসি',
                      body: settings.policy_privacy || 'গ্রাহকদের তথ্যের গোপনীয়তা আমাদের কাছে সর্বোচ্চ অগ্রাধিকার।',
                    })
                  }
                  className="w-full flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-medium hover:bg-[#F8F5EF] "
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Shield className="w-4 h-4 text-[#725746]" />
                    প্রাইভেসি পলিসি
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openAccountPolicy({
                      title: 'আমাদের সম্পর্কে',
                      body: settings.policy_about || 'MM BAZAAR আপনার বিশ্বস্ত অনলাইন শপ।',
                    })
                  }
                  className="w-full flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-medium hover:bg-[#F8F5EF] "
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Info className="w-4 h-4 text-[#725746]" />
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
                  className="flex items-center justify-between gap-2 px-3.5 py-3 min-h-[48px] rounded-xl border border-[#E6DCCB]  bg-white  text-[#44372F]  text-xs font-semibold hover:bg-[#F8FAFC]  transition-colors"
                >
                  <span>ফেসবুক পেজ</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                <a
                  href="https://www.youtube.com/@mm-bazaar"
                  target="_blank"
                  rel="noreferrer"
                  className="mmb-account-youtube-link flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#E6DCCB]  bg-white  text-xs font-medium hover:bg-[#F8F5EF] "
                >
                  <span>ইউটিউব চ্যানেল</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>
              </div>

              {userId && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#713D45]/40 bg-white  text-[#713D45]  text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#713D45]/10"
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
