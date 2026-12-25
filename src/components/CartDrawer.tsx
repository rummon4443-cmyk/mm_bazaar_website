import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { CartLine, Coupon, FeatureToggles, StoreSettings, UserProfile } from '../types/store';
import type { ReceiptData } from './PrintableReceiptModal';
import { fetchCouponByCode, placeOrder } from '../services/supabase';
import {
  calculateCouponDiscount,
  formatMoney,
  getAvailableStock,
  getOldPrice,
} from '../utils/format';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  pageMode?: boolean;
  initialStep?: 'cart' | 'checkout';
  lines: CartLine[];
  activeCoupons?: Coupon[];
  settings: StoreSettings;
  toggles: FeatureToggles;
  userId: string | null;
  userProfile: UserProfile | null;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveLine: (key: string) => void;
  onClearCart?: () => void;
  onBrowseCatalog?: () => void;
  onOrderSuccess: (orderId: string, accessToken?: string) => void;
  onCheckoutStarted?: (lines: CartLine[]) => void;
  onRequireAuth: () => void;
  onOpenOrders: () => void;
  onPrintReceipt?: (receipt: ReceiptData) => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function CartDrawer({
  open,
  pageMode = false,
  initialStep = 'cart',
  lines,
  activeCoupons = [],
  settings,
  toggles,
  userId,
  userProfile,
  onClose,
  onUpdateQty,
  onRemoveLine,
  onClearCart,
  onBrowseCatalog,
  onOrderSuccess,
  onCheckoutStarted,
  onRequireAuth,
  onOpenOrders,
  onPrintReceipt,
  onNotify,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'receipt'>('cart');
  const [zone, setZone] = useState<'in' | 'out'>('in');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'bkash' | 'nagad'>('cod');
  const [trxId, setTrxId] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const orderSubmissionLock = useRef(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState('');
  const [confirmedTotal, setConfirmedTotal] = useState(0);
  const [lastReceipt, setLastReceipt] = useState<ReceiptData | null>(null);
  const confirmClearBackRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const handleConfirmClearBack = (event: PopStateEvent) => {
      if (!confirmClearBackRef.current) return;
      confirmClearBackRef.current = false;
      setConfirmClear(false);
      event.stopImmediatePropagation();
    };
    window.addEventListener('popstate', handleConfirmClearBack, true);
    return () => window.removeEventListener('popstate', handleConfirmClearBack, true);
  }, [open]);

  const toggleClearConfirmation = (next: boolean) => {
    if (next) {
      window.history.pushState({ ...(window.history.state || {}), mmbCartClearConfirm: true }, '', window.location.href);
      confirmClearBackRef.current = true;
      setConfirmClear(true);
    } else if (confirmClearBackRef.current) window.history.back();
    else setConfirmClear(false);
  };

  useEffect(() => {
    if (open) {
      setStep(initialStep === 'checkout' && lines.length > 0 ? 'checkout' : 'cart');
      setConfirmClear(false);
      confirmClearBackRef.current = false;
    }
  }, [open, initialStep, lines.length]);

  // Android/browser Back returns from checkout to the cart step before
  // the parent drawer/page is dismissed. Capture phase prevents double handling.
  useEffect(() => {
    if (!open || step !== 'checkout') return;
    window.history.pushState(
      { ...(window.history.state || {}), mmbCartStep: 'checkout' },
      '',
      window.location.href
    );
    const handleCheckoutBack = (event: PopStateEvent) => {
      setStep('cart');
      event.stopImmediatePropagation();
    };
    window.addEventListener('popstate', handleCheckoutBack, true);
    return () => {
      window.removeEventListener('popstate', handleCheckoutBack, true);
      if (window.history.state?.mmbCartStep === 'checkout') {
        const nextState = { ...(window.history.state || {}) };
        delete nextState.mmbCartStep;
        window.history.replaceState(nextState, '', window.location.href);
      }
    };
  }, [open, step]);

  const handleClose = () => {
    if (confirmClearBackRef.current) {
      window.history.back();
      onClose();
      return;
    }
    if (step === 'checkout' && window.history.state?.mmbCartStep === 'checkout') {
      window.history.back();
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (userProfile) {
      if (!name && userProfile.name) setName(userProfile.name);
      if (!phone && userProfile.phone) setPhone(userProfile.phone);
      if (!address && userProfile.address) setAddress(userProfile.address);
    }
  }, [userProfile, name, phone, address]);

  const paymentMethods: Array<{ id: 'cod' | 'bkash' | 'nagad'; label: string; number?: string }> = [];
  if (settings.cod_on !== false) paymentMethods.push({ id: 'cod', label: 'ক্যাশ অন ডেলিভারি' });
  if (settings.bkash_on && settings.bkash?.trim()) {
    paymentMethods.push({ id: 'bkash', label: 'বিকাশ (bKash)', number: settings.bkash.trim() });
  }
  if (settings.nagad_on && settings.nagad?.trim()) {
    paymentMethods.push({ id: 'nagad', label: 'নগদ (Nagad)', number: settings.nagad.trim() });
  }

  useEffect(() => {
    if (paymentMethods.length > 0 && !paymentMethods.some((m) => m.id === paymentMethod)) {
      setPaymentMethod(paymentMethods[0].id);
    }
  }, [paymentMethod, settings.cod_on, settings.bkash_on, settings.nagad_on]);

  if (!open) return null;

  const subtotal = lines.reduce((sum, l) => sum + Number(l.product.price ?? 0) * l.qty, 0);
  const productSavings = lines.reduce((sum, l) => {
    const oldP = getOldPrice(l.product);
    const price = Number(l.product.price ?? 0);
    return sum + (oldP > price ? (oldP - price) * l.qty : 0);
  }, 0);
  const activeDiscount = appliedCoupon ? Math.min(discountAmount, subtotal) : 0;
  const totalSavings = productSavings + activeDiscount;
  const afterDiscount = Math.max(0, subtotal - activeDiscount);
  const freeThreshold = Number(settings.free_delivery_threshold ?? 0);
  const isFreeDelivery = freeThreshold > 0 && afterDiscount >= freeThreshold;
  const deliveryCharge =
    lines.length === 0
      ? 0
      : isFreeDelivery
        ? 0
        : Number(zone === 'in' ? settings.del_in ?? 60 : settings.del_out ?? 120);
  const tax = Math.round((afterDiscount * Number(settings.tax ?? 0)) / 100);
  const total = afterDiscount + deliveryCharge + tax;

  const lineKey = (l: CartLine) => `${l.product.id}|${l.size}|${l.color}`;

  const applyCouponCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      onNotify('কুপন কোড লিখুন', 'error');
      return;
    }
    setCouponInput(code);
    setApplyingCoupon(true);
    try {
      const coupon = await fetchCouponByCode(code);
      if (!coupon) throw new Error('অবৈধ বা মেয়াদোত্তীর্ণ কুপন কোড');
      if (coupon.expires_at && Date.parse(coupon.expires_at) < Date.now()) {
        throw new Error('এই কুপনের মেয়াদ শেষ হয়ে গেছে');
      }
      if (coupon.usage_limit && Number(coupon.usage_limit) > 0 && Number(coupon.used_count ?? 0) >= Number(coupon.usage_limit)) {
        throw new Error('কুপনটির ব্যবহার সীমা শেষ');
      }
      if (coupon.min_order && subtotal < Number(coupon.min_order)) {
        throw new Error(`ন্যূনতম অর্ডার ৳${formatMoney(coupon.min_order)} হতে হবে`);
      }
      const disc = calculateCouponDiscount(subtotal, coupon);
      setAppliedCoupon(code);
      setDiscountAmount(disc);
      onNotify(`কুপন "${code}" প্রয়োগ হয়েছে (−৳${formatMoney(disc)})`, 'success');
    } catch (err) {
      setAppliedCoupon('');
      setDiscountAmount(0);
      onNotify(err instanceof Error ? err.message : 'কুপন যাচাই করা যায়নি', 'error');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleApplyCoupon = () => applyCouponCode(couponInput);

  const handleProceedCheckout = () => {
    if (settings.maintenance) {
      onNotify('দোকানটি সাময়িক রক্ষণাবেক্ষণে আছে', 'error');
      return;
    }
    if (!toggles.f_s_guest_checkout && !userId) {
      onRequireAuth();
      return;
    }
    if (settings.min_order > 0 && subtotal < settings.min_order) {
      onNotify(`ন্যূনতম অর্ডার ৳${formatMoney(settings.min_order)}`, 'error');
      return;
    }
    onCheckoutStarted?.(lines);
    setStep('checkout');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethods.length === 0) {
      onNotify('দোকানে বর্তমানে কোনো পেমেন্ট পদ্ধতি চালু নেই। WhatsApp-এ অর্ডার পাঠান অথবা পরে চেষ্টা করুন।', 'error');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (!name.trim()) {
      onNotify('আপনার নাম লিখুন', 'error');
      return;
    }
    if (!/^01[3-9][0-9]{8}$/.test(cleanPhone)) {
      onNotify('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)', 'error');
      return;
    }
    if (!address.trim()) {
      onNotify('সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন', 'error');
      return;
    }
    if ((paymentMethod === 'bkash' || paymentMethod === 'nagad') && !trxId.trim()) {
      onNotify('অনলাইন পেমেন্টের TrxID লিখুন', 'error');
      return;
    }
    if (orderSubmissionLock.current) return;

    orderSubmissionLock.current = true;
    setSubmittingOrder(true);
    try {
      const res = await placeOrder({
        customerName: name.trim(),
        phone: cleanPhone,
        address: address.trim(),
        notes: notes.trim(),
        zone,
        deliveryCharge,
        tax,
        paymentMethod,
        trxId: trxId.trim(),
        couponCode: appliedCoupon,
        items: lines.map((l) => ({
          id: l.product.id,
          qty: l.qty,
          selectedSize: l.size,
          selectedColor: l.color,
        })),
      });
      const savedOrder = res;
      const savedTotal = Number(savedOrder?.total_amount ?? total);
      const receiptItems = savedOrder?.items?.map((item) => ({
        id: item.id,
        title: item.title,
        qty: item.qty,
        price: item.price,
        selectedSize: item.selectedSize,
        selectedColor: item.selectedColor,
        image_url: item.imageUrl || undefined,
      })) ?? lines.map((l) => ({
        id: l.product.id,
        title: l.product.title,
        qty: l.qty,
        price: l.product.price,
        selectedSize: l.size,
        selectedColor: l.color,
        image_url: l.product.image_url || undefined,
      }));
      setConfirmedOrderId(res.order_id || '');
      setConfirmedTotal(savedTotal);
      setLastReceipt({
        orderId: res.order_id || '',
        createdAt: savedOrder?.created_at || new Date().toISOString(),
        status: savedOrder?.status || 'pending',
        customerName: name.trim(),
        phone: cleanPhone,
        address: address.trim(),
        paymentMethod,
        items: receiptItems,
        deliveryCharge: Number(savedOrder?.delivery_charge ?? deliveryCharge),
        discountAmount: Number(savedOrder?.discount ?? activeDiscount),
        totalAmount: savedTotal,
      });
      setAppliedCoupon('');
      setDiscountAmount(0);
      setCouponInput('');
      setTrxId('');
      setStep('receipt');
      onOrderSuccess(res.order_id, res.access_token);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'অর্ডার সম্পন্ন করা যায়নি', 'error');
    } finally {
      orderSubmissionLock.current = false;
      setSubmittingOrder(false);
    }
  };

  const copyOrderId = async () => {
    if (!confirmedOrderId) return;
    try {
      await navigator.clipboard.writeText(confirmedOrderId);
      onNotify('অর্ডার আইডি কপি হয়েছে', 'success');
    } catch {
      onNotify('অর্ডার আইডি কপি করা যায়নি', 'error');
    }
  };

  const buildWhatsAppCheckoutHref = (): string | null => {
    const num = (settings.whatsapp || settings.phone || '').replace(/\D/g, '');
    if (!num) return null;
    const itemLines = lines.map(
      (l, i) =>
        `${i + 1}. ${l.product.title}${l.size ? ` | সাইজ: ${l.size}` : ''}${l.color ? ` | কালার: ${l.color}` : ''} × ${l.qty} = ৳${formatMoney(l.product.price * l.qty)}`
    );
    const payLabel =
      paymentMethod === 'bkash' ? 'বিকাশ' : paymentMethod === 'nagad' ? 'নগদ' : 'ক্যাশ অন ডেলিভারি';
    const msg = [
      `নতুন অর্ডার — ${settings.store_name || 'MM BAZAAR'}`,
      '',
      ...itemLines,
      '',
      `সাবটোটাল: ৳${formatMoney(subtotal)}`,
      activeDiscount > 0 ? `ডিসকাউন্ট: -৳${formatMoney(activeDiscount)}` : '',
      `ডেলিভারি: ${isFreeDelivery ? 'ফ্রি' : `৳${formatMoney(deliveryCharge)}`}`,
      `সর্বমোট: ৳${formatMoney(total)}`,
      '',
      `নাম: ${name.trim() || '—'}`,
      `মোবাইল: ${phone.trim() || '—'}`,
      `ঠিকানা: ${address.trim() || '—'}`,
      notes.trim() ? `নোট: ${notes.trim()}` : '',
      `পেমেন্ট: ${payLabel}`,
    ]
      .filter(Boolean)
      .join('\n');

    const waPhone = num.startsWith('88') ? num : `88${num}`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  const waCheckoutHref = buildWhatsAppCheckoutHref();
  const activePayObj = paymentMethods.find((m) => m.id === paymentMethod);

  return (
    <div className={pageMode ? "w-full flex-1 flex justify-center pb-20" : "fixed inset-0 z-50 flex justify-end"}>
      {!pageMode && <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={handleClose} />}

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={step === 'receipt' ? 'অর্ডার নিশ্চিতকরণ' : step === 'checkout' ? 'অর্ডার চেকআউট' : 'শপিং কার্ট'}
        className={pageMode ? "mmb-cart-page relative w-full max-w-5xl bg-[#F8F5EF] dark:bg-[#44372F] border-x border-[#E6DCCB] dark:border-[#725746] flex flex-col min-h-[calc(100dvh-8rem)]" : "relative w-full max-w-lg bg-[#F8F5EF] dark:bg-[#44372F] border-l border-[#E6DCCB] dark:border-[#725746] shadow-2xl flex flex-col h-full"}>
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="w-9 h-9 rounded-lg border border-[#E6DCCB] dark:border-[#725746] flex items-center justify-center hover:bg-[#F8F5EF] dark:hover:bg-[#725746] shrink-0"
                aria-label="কার্টে ফিরে যান"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#725746] dark:text-[#F8F5EF] truncate">
                {step === 'cart'
                  ? `আপনার ব্যাগ (${lines.reduce((s, l) => s + l.qty, 0)})`
                  : step === 'checkout'
                    ? 'অর্ডার চেকআউট'
                    : 'অর্ডার কনফার্ম হয়েছে'}
              </h2>
              {lines.length > 0 && step !== 'receipt' && (
                <p className="text-[11px] text-[#725746] dark:text-[#A99B88]">
                  {step === 'cart' ? 'ধাপ ১/২ · পণ্য যাচাই' : 'ধাপ ২/২ · ডেলিভারি ও পেমেন্ট'}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {step === 'cart' && lines.length > 1 && onClearCart && (
              confirmClear ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClearCart();
                      toggleClearConfirmation(false);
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
              onClick={handleClose}
              className="w-9 h-9 rounded-lg border border-[#E6DCCB] dark:border-[#725746] flex items-center justify-center text-[#725746] hover:text-[#44372F] dark:text-[#A99B88] dark:hover:text-white"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2-Step Visual Stepper */}
        {lines.length > 0 && step !== 'receipt' && (
          <div className="px-5 py-2.5 bg-white dark:bg-[#44372F] border-b border-[#E6DCCB] dark:border-[#725746] grid grid-cols-2 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setStep('cart')}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                step === 'cart'
                  ? 'bg-[#725746] text-white dark:bg-[#A9874F]'
                  : 'bg-[#F8F5EF] dark:bg-[#44372F] text-[#A9874F] dark:text-[#C5A46D]'
              }`}
            >
              <span>১. ব্যাগ</span>
            </button>
            <button
              type="button"
              onClick={handleProceedCheckout}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                step === 'checkout'
                  ? 'bg-[#725746] text-white dark:bg-[#A9874F]'
                  : 'bg-[#F8F5EF] dark:bg-[#44372F] text-[#725746] dark:text-[#A99B88]'
              }`}
            >
              <span>২. চেকআউট</span>
            </button>
          </div>
        )}

        {/* Drawer Body */}
        <div className={pageMode ? "p-4 sm:p-5 space-y-4" : "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"}>
          {step === 'receipt' ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#EDF5F0] dark:bg-[#725746] text-[#A9874F] dark:text-[#C5A46D] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#725746] dark:text-[#F8F5EF]">
                ধন্যবাদ! অর্ডার গৃহীত হয়েছে
              </h3>
              <p className="text-sm text-[#725746] dark:text-[#D8C6A7]">
                আমরা আপনার অর্ডারটি যাচাই করে দ্রুত ডেলিভারির ব্যবস্থা করছি।
              </p>
              <div className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-4 text-sm space-y-2.5 tabular-nums">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <span className="text-[#725746] dark:text-[#A99B88] shrink-0">অর্ডার আইডি</span>
                  <div className="flex min-w-0 items-start justify-end gap-2">
                    <span className="min-w-0 break-all text-right font-mono text-xs font-bold text-[#725746] dark:text-[#C5A46D]">
                      {confirmedOrderId.toUpperCase()}
                    </span>
                    {confirmedOrderId && (
                      <button
                        type="button"
                        onClick={copyOrderId}
                        className="shrink-0 p-1.5 rounded-lg border border-[#E6DCCB] dark:border-[#725746] text-[#A9874F] dark:text-[#C5A46D]"
                        aria-label="অর্ডার আইডি কপি করুন"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#725746] dark:text-[#A99B88]">মোট পরিমাণ</span>
                  <span className="font-bold text-[#725746] dark:text-[#C5A46D]">
                    ৳ {formatMoney(confirmedTotal)}
                  </span>
                </div>
                <p className="text-[11px] text-[#725746] dark:text-[#A99B88] pt-2 border-t border-[#E6DCCB] dark:border-[#725746] text-left">
                  অর্ডার ট্র্যাক করার জন্য সম্পূর্ণ অর্ডার আইডিটি সংরক্ষণ করুন।
                </p>
              </div>
              <div className="pt-2 space-y-2.5">
                {lastReceipt && onPrintReceipt && (
                  <button
                    type="button"
                    onClick={() => onPrintReceipt(lastReceipt)}
                    className="w-full py-2.5 px-4 rounded-xl border border-[#A9874F] bg-[#EDF5F0] dark:bg-[#725746] text-[#725746] dark:text-[#C5A46D] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#DFEDE5] dark:hover:bg-[#725746] transition-colors"
                  >
                    <Printer className="w-4 h-4" />
                    <span>রিসিট প্রিন্ট / PDF সেভ করুন</span>
                  </button>
                )}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOrders();
                    }}
                    className="flex-1 py-3 px-4 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-sm font-semibold hover:bg-[#725746] transition-colors"
                  >
                    আমার অর্ডার দেখুন
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-3 px-4 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] text-sm font-medium hover:bg-[#F8F5EF] dark:hover:bg-[#725746]"
                  >
                    শপিং চালিয়ে যান
                  </button>
                </div>
              </div>
            </div>
          ) : lines.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[#EDF5F0] dark:bg-[#44372F] text-[#A9874F] dark:text-[#C5A46D] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <p className="text-base font-semibold text-[#44372F] dark:text-[#F8F5EF]">
                আপনার শপিং ব্যাগটি খালি
              </p>
              <p className="text-sm text-[#725746] dark:text-[#A99B88] max-w-xs mx-auto">
                আমাদের ক্যাটালগ থেকে পছন্দের পণ্য ব্যাগে যোগ করে সহজেই অর্ডার করুন।
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseCatalog?.();
                }}
                className="mt-2 px-6 py-2.5 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-sm font-semibold"
              >
                সংগ্রহ দেখুন
              </button>
            </div>
          ) : step === 'cart' ? (
            <>
              {freeThreshold > 0 && (
                <div className="rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#EDF5F0] dark:bg-[#44372F] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#44372F] dark:text-[#F3EBDD]">
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#A9874F] dark:text-[#C5A46D] shrink-0" />
                      {isFreeDelivery
                        ? 'অভিনন্দন! আপনার অর্ডারে ফ্রি ডেলিভারি চালু হয়েছে'
                        : `আর ৳${formatMoney(freeThreshold - afterDiscount)} যোগ করলে ফ্রি ডেলিভারি!`}
                    </span>
                    <span className="tabular-nums text-[#A9874F] dark:text-[#C5A46D] font-semibold shrink-0">
                      {Math.min(100, Math.round((afterDiscount / freeThreshold) * 100))}%
                    </span>
                  </div>
                  <progress
                    value={Math.min(freeThreshold, afterDiscount)}
                    max={freeThreshold}
                    className="block w-full h-1.5 rounded-full overflow-hidden accent-[#A9874F] [&::-webkit-progress-bar]:bg-[#DCE6E0] dark:[&::-webkit-progress-bar]:bg-[#725746] [&::-webkit-progress-value]:bg-[#A9874F] dark:[&::-webkit-progress-value]:bg-[#C5A46D]"
                  />
                </div>
              )}

              <div className="space-y-2.5">
                {lines.map((line) => {
                  const key = lineKey(line);
                  const maxStock = getAvailableStock(line.product, line.size, line.color);
                  const oldP = getOldPrice(line.product);
                  return (
                    <div
                      key={key}
                      className="flex gap-3 rounded-2xl border border-[#E6DCCB] dark:border-[#725746] p-3 bg-white dark:bg-[#44372F]"
                    >
                      <div className="relative w-20 aspect-[4/5] rounded-xl overflow-hidden bg-[#FFFEFC] dark:bg-[#44372F] shrink-0">
                        <div className="absolute inset-1 flex items-center justify-center">
                          <SafeImage
                            src={line.product.image_url}
                            alt={line.product.title}
                            className="w-full h-full object-contain object-center"
                          />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#44372F] dark:text-[#F8F5EF] line-clamp-2 leading-snug">
                              {line.product.title}
                            </p>
                            {(line.size || line.color) && (
                              <p className="text-[11px] text-[#725746] dark:text-[#A99B88] mt-0.5">
                                {[line.size && `সাইজ: ${line.size}`, line.color && `কালার: ${line.color}`]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                            <p className="text-[11px] text-[#725746] dark:text-[#A99B88] tabular-nums mt-0.5">
                              ৳{formatMoney(line.product.price)} × {line.qty}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveLine(key)}
                            className="p-1.5 rounded-lg text-[#7B8E84] hover:text-[#713D45] transition-colors shrink-0"
                            aria-label="পণ্য সরান"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-baseline gap-1.5 tabular-nums">
                            <span className="text-sm font-bold text-[#725746] dark:text-[#C5A46D]">
                              ৳ {formatMoney(line.product.price * line.qty)}
                            </span>
                            {oldP > line.product.price && (
                              <span className="text-[11px] text-[#7B8E84] line-through">
                                ৳ {formatMoney(oldP * line.qty)}
                              </span>
                            )}
                          </div>
                          <div className="inline-flex items-center rounded-lg border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(key, -1)}
                              className="w-8 h-8 flex items-center justify-center hover:bg-[#EBF2EE] dark:hover:bg-[#725746] rounded-l-lg"
                              aria-label="কমান"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold tabular-nums">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              disabled={line.qty >= maxStock}
                              onClick={() => onUpdateQty(key, 1)}
                              className="w-8 h-8 flex items-center justify-center hover:bg-[#EBF2EE] dark:hover:bg-[#725746] rounded-r-lg disabled:opacity-40"
                              aria-label="বাড়ান"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coupon Box */}
              <div className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-3.5 space-y-2">
                <label className="text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#A9874F] dark:text-[#C5A46D]" />
                  <span>কুপন কোড (যদি থাকে)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="যেমন: SAVE10"
                    className="flex-1 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] px-3.5 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon('');
                        setDiscountAmount(0);
                        setCouponInput('');
                      }}
                      className="px-4 py-2 rounded-xl border border-[#713D45] text-[#713D45] text-xs font-semibold whitespace-nowrap"
                    >
                      সরান
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={applyingCoupon}
                      onClick={handleApplyCoupon}
                      className="px-4 py-2 rounded-xl bg-[#44372F] dark:bg-[#725746] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                    >
                      {applyingCoupon ? 'যাচাই...' : 'প্রয়োগ'}
                    </button>
                  )}
                </div>
                {activeCoupons.length > 0 && !appliedCoupon && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-[#725746] dark:text-[#A99B88]">চালু অফার:</span>
                    {activeCoupons.slice(0, 4).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => applyCouponCode(c.code)}
                        className="px-2.5 py-1 rounded-lg border border-dashed border-[#A9874F] bg-[#EDF5F0] dark:bg-[#725746] text-[11px] font-semibold text-[#725746] dark:text-[#C5A46D] hover:bg-[#DFEDE5] dark:hover:bg-[#725746]"
                      >
                        {c.code}{' '}
                        <span className="opacity-80">
                          ({c.type === 'percent' ? `${c.value}%` : `৳${c.value}`})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Delivery Zone Preview */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setZone('in')}
                  aria-pressed={zone === 'in'}
                  className={`p-2.5 rounded-xl border text-left transition-colors ${
                    zone === 'in'
                      ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                      : 'border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] text-[#44372F] dark:text-[#F8F5EF]'
                  }`}
                >
                  <p className="text-xs font-semibold">ঢাকার ভিতরে (৳{settings.del_in})</p>
                  <p className="text-[10px] opacity-80 mt-0.5">১-২ দিনে দ্রুত ডেলিভারি</p>
                </button>
                <button
                  type="button"
                  onClick={() => setZone('out')}
                  aria-pressed={zone === 'out'}
                  className={`p-2.5 rounded-xl border text-left transition-colors ${
                    zone === 'out'
                      ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                      : 'border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] text-[#44372F] dark:text-[#F8F5EF]'
                  }`}
                >
                  <p className="text-xs font-semibold">ঢাকার বাইরে (৳{settings.del_out})</p>
                  <p className="text-[10px] opacity-80 mt-0.5">২-৪ দিনে সারাদেশে</p>
                </button>
              </div>
            </>
          ) : (
            /* Checkout Form */
            <form
              id="mm-checkout-form"
              onSubmit={handleSubmitOrder}
              className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-4 space-y-3.5"
            >
              <div>
                <label htmlFor="mm-checkout-name" className="block text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-1">
                  আপনার নাম *
                </label>
                <input
                  id="mm-checkout-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="সম্পূর্ণ নাম লিখুন"
                  className="w-full rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                />
              </div>

              <div>
                <label htmlFor="mm-checkout-phone" className="block text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-1">
                  মোবাইল নম্বর *
                </label>
                <input
                  id="mm-checkout-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={11}
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                />
              </div>

              <div>
                <label htmlFor="mm-checkout-address" className="block text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-1">
                  ডেলিভারি ঠিকানা *
                </label>
                <textarea
                  id="mm-checkout-address"
                  autoComplete="street-address"
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="বাসা/রোড নং, এলাকা, থানা ও জেলা"
                  className="w-full rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                />
              </div>

              <div>
                <label htmlFor="mm-checkout-notes" className="block text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-1">
                  অর্ডার নোট (ঐচ্ছিক)
                </label>
                <input
                  id="mm-checkout-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ডেলিভারি সংক্রান্ত বিশেষ নির্দেশনা"
                  className="w-full rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-1.5">
                  ডেলিভারি এলাকা
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setZone('in')}
                    className={`p-2.5 rounded-xl border text-left ${
                      zone === 'in'
                        ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                        : 'border-[#E6DCCB] dark:border-[#725746]'
                    }`}
                  >
                    <p className="text-xs font-semibold">ঢাকার ভিতরে (৳{settings.del_in})</p>
                    <p className="text-[10px] opacity-80">১-২ দিনে</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZone('out')}
                    className={`p-2.5 rounded-xl border text-left ${
                      zone === 'out'
                        ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                        : 'border-[#E6DCCB] dark:border-[#725746]'
                    }`}
                  >
                    <p className="text-xs font-semibold">ঢাকার বাইরে (৳{settings.del_out})</p>
                    <p className="text-[10px] opacity-80">২-৪ দিনে</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#725746] dark:text-[#D8C6A7] mb-1.5">
                  পেমেন্ট পদ্ধতি
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {paymentMethods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      aria-pressed={paymentMethod === m.id}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                        paymentMethod === m.id
                          ? 'border-[#725746] bg-[#725746] text-white dark:border-[#C5A46D] dark:bg-[#A9874F]'
                          : 'border-[#E6DCCB] dark:border-[#725746]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {activePayObj?.number && (
                <div className="rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] p-3.5 space-y-2.5 text-xs">
                  <p className="text-[11px] text-[#725746] dark:text-[#A99B88]">
                    নিচের নম্বরে <span className="font-semibold text-[#725746] dark:text-[#F8F5EF]">Send Money</span> করে ট্রানজেকশন আইডি (TrxID) লিখুন:
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      {activePayObj.label} নম্বর:{' '}
                      <strong className="font-mono text-sm">{activePayObj.number}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(activePayObj.number || '');
                          onNotify('নম্বর কপি হয়েছে', 'success');
                        } catch {
                          onNotify('নম্বর কপি করা যায়নি', 'error');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] font-medium"
                    >
                      <Copy className="w-3 h-3" />
                      কপি
                    </button>
                  </div>
                  <label htmlFor="mm-checkout-trxid" className="block text-[11px] font-semibold text-[#725746] dark:text-[#D8C6A7]">
                    পেমেন্ট TrxID *
                  </label>
                  <input
                    id="mm-checkout-trxid"
                    type="text"
                    autoComplete="off"
                    required
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="পেমেন্টের TrxID এখানে লিখুন"
                    className="w-full rounded-lg border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                  />
                </div>
              )}

            </form>
          )}
        </div>

        {/* Sticky Drawer Footer Summary */}
        {lines.length > 0 && step !== 'receipt' && (
          <div className="border-t border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-4 sm:p-5 space-y-3 shrink-0">
            <div className="space-y-1 text-xs sm:text-sm tabular-nums">
              <div className="flex justify-between text-[#725746] dark:text-[#A99B88]">
                <span>সাবটোটাল</span>
                <span>৳ {formatMoney(subtotal)}</span>
              </div>
              {activeDiscount > 0 && (
                <div className="flex justify-between text-[#A9874F] dark:text-[#C5A46D]">
                  <span>কুপন ডিসকাউন্ট ({appliedCoupon})</span>
                  <span>− ৳ {formatMoney(activeDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#725746] dark:text-[#A99B88]">
                <span>ডেলিভারি চার্জ</span>
                <span>{isFreeDelivery ? 'ফ্রি' : `৳ ${formatMoney(deliveryCharge)}`}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between text-[#725746] dark:text-[#A99B88]">
                  <span>ভ্যাট / ট্যাক্স</span>
                  <span>৳ {formatMoney(tax)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline text-base font-bold text-[#725746] dark:text-[#F8F5EF] pt-2 border-t border-[#E6DCCB] dark:border-[#725746]">
                <span>সর্বমোট পরিশোধযোগ্য</span>
                <div className="text-right">
                  <span>৳ {formatMoney(total)}</span>
                  {totalSavings > 0 && (
                    <p className="text-[11px] font-medium text-[#A9874F] dark:text-[#C5A46D]">
                      আপনি ৳{formatMoney(totalSavings)} সাশ্রয় করছেন!
                    </p>
                  )}
                </div>
              </div>
            </div>

            {step === 'cart' ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleProceedCheckout}
                  className="w-full py-3.5 px-5 min-h-[46px] rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white font-semibold text-sm hover:bg-[#725746] dark:hover:bg-[#A9874F] transition-colors flex items-center justify-center gap-2"
                >
                  <span>চেকআউট করুন</span>
                  <Check className="w-4 h-4" />
                </button>
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#725746] dark:text-[#A99B88]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#A9874F] dark:text-[#C5A46D]" />
                  <span>অর্ডার কনফার্ম করার আগে সব তথ্য যাচাই করুন</span>
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="submit"
                  form="mm-checkout-form"
                  disabled={submittingOrder || paymentMethods.length === 0}
                  className="w-full py-3.5 px-5 min-h-[46px] rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white font-semibold text-sm hover:bg-[#725746] dark:hover:bg-[#A9874F] disabled:opacity-50 transition-colors"
                >
                  {submittingOrder ? 'অর্ডার সম্পন্ন হচ্ছে...' : paymentMethods.length === 0 ? 'পেমেন্ট পদ্ধতি বন্ধ আছে' : 'অর্ডার কনফার্ম করুন'}
                </button>
                {toggles.f_s_wa_checkout && waCheckoutHref && (
                  <a
                    href={waCheckoutHref}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 px-4 min-h-[42px] rounded-xl border border-[#A9874F] text-[#A9874F] dark:text-[#C5A46D] dark:border-[#C5A46D] text-xs sm:text-sm font-semibold hover:bg-[#EDF5F0] dark:hover:bg-[#725746] transition-colors flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp-এ অর্ডার পাঠান</span>
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
