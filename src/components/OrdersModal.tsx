import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, Package, Printer, RefreshCw, Search, ShieldCheck, Truck, X } from 'lucide-react';
import type { OrderRecord } from '../types/store';
import type { ReceiptData } from './PrintableReceiptModal';
import {
  cancelOrder,
  fetchGuestOrder,
  fetchUserOrders,
  trackOrderByPhoneAndCode,
} from '../services/supabase';
import { formatMoney, formatOrderDate, statusLabelBn } from '../utils/format';

interface OrdersModalProps {
  open: boolean;
  initialTab?: 'orders' | 'track';
  userId: string | null;
  guestOrderIds: string[];
  guestOrderTokens: Record<string, string>;
  onClose: () => void;
  onPrintReceipt?: (receipt: ReceiptData) => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const ORDER_STEPS = [
  { key: 'pending', label: 'অর্ডার' },
  { key: 'confirmed', label: 'নিশ্চিত' },
  { key: 'shipped', label: 'পথে আছে' },
  { key: 'delivered', label: 'ডেলিভারড' },
];

function getStepIndex(status?: string): number {
  const s = (status || '').toLowerCase();
  if (s === 'delivered' || s === 'completed') return 3;
  if (s === 'shipped' || s === 'shipping' || s === 'in_transit') return 2;
  if (s === 'confirmed' || s === 'processing') return 1;
  if (s === 'cancelled' || s === 'returned' || s === 'failed') return -1;
  return 0;
}

export function OrdersModal({
  open,
  initialTab = 'orders',
  userId,
  guestOrderIds,
  guestOrderTokens,
  onClose,
  onPrintReceipt,
  onNotify,
}: OrdersModalProps) {
  const [tab, setTab] = useState<'orders' | 'track'>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [phoneInput, setPhoneInput] = useState('');
  const [orderIdInput, setOrderIdInput] = useState('');
  const [trackedOrders, setTrackedOrders] = useState<OrderRecord[] | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const ordersBackRef = useRef({ tab: false, confirm: false });
  const confirmCancelRef = useRef<string | null>(null);
  confirmCancelRef.current = confirmCancelId;

  useEffect(() => {
    if (!open) return;
    const handleOrdersBack = (event: PopStateEvent) => {
      if (window.history.state?.mmbOrderCancel || ordersBackRef.current.confirm) {
        ordersBackRef.current.confirm = false;
        setConfirmCancelId(null);
        event.stopImmediatePropagation();
        return;
      }
      if (window.history.state?.mmbOrdersTrack || ordersBackRef.current.tab) {
        ordersBackRef.current.tab = false;
        setTab('orders');
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('popstate', handleOrdersBack, true);
    return () => window.removeEventListener('popstate', handleOrdersBack, true);
  }, [open]);

  const changeOrdersTab = (next: 'orders' | 'track') => {
    if (next === tab) return;
    if (next === 'track') {
      window.history.pushState({ ...(window.history.state || {}), mmbOrdersTrack: true }, '', window.location.href);
      ordersBackRef.current.tab = true;
    } else if (ordersBackRef.current.tab) {
      window.history.back();
      return;
    }
    setTab(next);
  };
  const requestCancelOrder = (id: string | null) => {
    if (id) {
      window.history.pushState({ ...(window.history.state || {}), mmbOrderCancel: true }, '', window.location.href);
      ordersBackRef.current.confirm = true;
    } else if (ordersBackRef.current.confirm) {
      window.history.back();
      return;
    }
    setConfirmCancelId(id);
  };

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setConfirmCancelId(null);
      setTrackedOrders(null);
    }
  }, [open, initialTab]);

  const loadMyOrders = async () => {
    setLoading(true);
    try {
      if (userId) {
        const rows = await fetchUserOrders(userId);
        setOrders(rows || []);
      } else if (guestOrderIds.length > 0) {
        const collected: OrderRecord[] = [];
        for (const id of guestOrderIds) {
          const token = guestOrderTokens[id];
          if (!token) continue;
          try {
            const rows = await fetchGuestOrder(id, token);
            if (Array.isArray(rows)) collected.push(...rows);
          } catch {
            // Skip expired/invalid guest order token
          }
        }
        setOrders(collected);
      } else {
        setOrders([]);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'অর্ডার লোড করা যায়নি', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && tab === 'orders') {
      loadMyOrders();
    }
  }, [open, tab, userId]);

  if (!open) return null;

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phoneInput.replace(/\D/g, '');
    if (!/^01[3-9][0-9]{8}$/.test(cleanPhone)) {
      onNotify('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)', 'error');
      return;
    }
    const cleanOrderCode = orderIdInput.replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (!/^[a-z0-9]{12,32}$/.test(cleanOrderCode)) {
      onNotify('সঠিক ১২–৩২ অক্ষরের অর্ডার আইডি দিন (যেমন: A1B2C3D4E5F6)', 'error');
      return;
    }
    setTrackingLoading(true);
    try {
      const rows = await trackOrderByPhoneAndCode(cleanPhone, cleanOrderCode);
      setTrackedOrders(rows || []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'অর্ডার খোঁজা যায়নি', 'error');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelOrder(orderId, guestOrderTokens[orderId] ?? null);
      setConfirmCancelId(null);
      onNotify('অর্ডার বাতিল করা হয়েছে', 'success');
      await loadMyOrders();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'অর্ডার বাতিল করা যায়নি', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const copyTrackingId = async (trackingId: string) => {
    try {
      await navigator.clipboard.writeText(trackingId);
      onNotify('ট্র্যাকিং আইডি কপি হয়েছে', 'success');
    } catch {
      onNotify('কপি করা যায়নি', 'error');
    }
  };

  const renderOrderCard = (order: OrderRecord, allowCancel: boolean) => {
    const isPending = order.status?.toLowerCase() === 'pending';
    const stepIdx = getStepIndex(order.status);
    const items = Array.isArray(order.items) ? order.items : [];
    const summary = items
      .map((item) => `${item.title || 'পণ্য'} × ${item.qty || 1}`)
      .join(', ');

    return (
      <div
        key={order.id}
        className="rounded-2xl border border-[#E6DCCB]  bg-[#FFFEFC]  p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs sm:text-sm font-bold text-[#44372F] ">
              #{order.id.slice(0, 8).toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => copyTrackingId(order.id)}
              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#E6DCCB]  text-[#85866A]  hover:bg-[#F3EBDD] "
              aria-label="সম্পূর্ণ অর্ডার আইডি কপি করুন"
              title="সম্পূর্ণ অর্ডার আইডি কপি করুন"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            {order.payment_method && (
              <span className="px-2 py-0.5 rounded-md bg-[#FFFEFC]  border border-[#E6DCCB]  text-[10px] font-medium uppercase text-[#817970] ">
                {order.payment_method}
              </span>
            )}
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
              stepIdx === -1
                ? 'bg-[#FCEAEA]  text-[#713D45] '
                : 'bg-[#F3EBDD]  text-[#85866A] '
            }`}
          >
            {statusLabelBn(order.status)}
          </span>
        </div>

        {/* 4-Step Visual Order Progress Tracker */}
        {stepIdx >= 0 && (
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {ORDER_STEPS.map((st, idx) => {
              const reached = idx <= stepIdx;
              return (
                <div key={st.key} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      reached ? 'bg-[#A9874F] ' : 'bg-[#DCE7D8] '
                    }`}
                  />
                  <p
                    className={`text-[10px] font-medium flex items-center gap-0.5 ${
                      reached
                        ? 'text-[#44372F] '
                        : 'text-[#817970] '
                    }`}
                  >
                    {reached && <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />}
                    <span className="truncate">{st.label}</span>
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#817970]  tabular-nums">
          <span>{formatOrderDate(order.created_at)}</span>
          <span className="text-sm font-bold text-[#44372F] ">
            মোট: ৳ {formatMoney(order.total_amount)}
          </span>
        </div>

        {summary && (
          <p className="text-xs text-[#817970]  leading-relaxed bg-[#FFFEFC]  rounded-lg px-3 py-2 border border-[#F3EBDD] ">
            {summary}
          </p>
        )}

        {order.courier_info?.trackingId && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F3EBDD]  px-3 py-2 text-xs font-medium text-[#85866A] ">
            <div className="flex items-center gap-2 min-w-0">
              <Truck className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {order.courier_info.service || 'কুরিয়ার'}:{' '}
                <span className="font-mono font-bold">{order.courier_info.trackingId}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyTrackingId(order.courier_info?.trackingId || '')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FFFEFC]  text-[11px] font-semibold shrink-0"
            >
              <Copy className="w-3 h-3" />
              <span>কপি</span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F3EBDD] ">
          {onPrintReceipt ? (
            <button
              type="button"
              onClick={() =>
                onPrintReceipt({
                  orderId: order.id,
                  createdAt: order.created_at,
                  status: order.status,
                  customerName: order.customer_name,
                  phone: order.phone,
                  address: order.address,
                  paymentMethod: order.payment_method,
                  items,
                  deliveryCharge: order.delivery_charge,
                  totalAmount: order.total_amount,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6DCCB]  bg-[#FFFEFC]  text-xs font-semibold text-[#44372F]  hover:bg-[#F3EBDD]  transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>রিসিট / PDF</span>
            </button>
          ) : (
            <span />
          )}

          {allowCancel && isPending && (
            <div>
              {confirmCancelId === order.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#713D45] ">বাতিল করবেন?</span>
                  <button
                    type="button"
                    disabled={cancellingId === order.id}
                    onClick={() => handleCancelOrder(order.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#713D45] text-white text-xs font-medium disabled:opacity-50"
                  >
                    {cancellingId === order.id ? 'বাতিল হচ্ছে...' : 'হ্যাঁ, বাতিল'}
                  </button>
                  <button
                    type="button"
                    onClick={() => requestCancelOrder(null)}
                    className="px-3 py-1.5 rounded-lg border border-[#E6DCCB]  text-xs"
                  >
                    না
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => requestCancelOrder(order.id)}
                  className="text-xs font-medium text-[#713D45]  hover:underline"
                >
                  অর্ডার বাতিল করুন
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4">
      <div className="fixed inset-0 bg-[#5D6A5F]/35 backdrop-blur-xs" onClick={onClose} />

      <div role="dialog" aria-modal="true" aria-labelledby="mm-orders-modal-title" className="mmb-orders-light relative w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[88vh] bg-[#FFFEFC]  sm:rounded-2xl border border-[#E6DCCB]  shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E6DCCB] ">
          <h2 className="font-display text-lg font-semibold text-[#44372F] ">
            অর্ডার ও লাইভ ট্র্যাকিং
          </h2>
          <div className="flex items-center gap-2">
            {tab === 'orders' && (
              <button
                type="button"
                onClick={loadMyOrders}
                className="w-9 h-9 rounded-lg border border-[#E6DCCB]  flex items-center justify-center text-[#817970] hover:text-[#44372F] "
                aria-label="রিফ্রেশ করুন"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg border border-[#E6DCCB]  flex items-center justify-center text-[#817970] hover:text-[#44372F]  "
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="px-5 sm:px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F8F5EF] ">
            <button
              type="button"
              onClick={() => changeOrdersTab('orders')}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                tab === 'orders'
                  ? 'bg-[#FFFEFC]  text-[#44372F]  shadow-xs'
                  : 'text-[#817970] '
              }`}
            >
              আমার অর্ডারসমূহ
            </button>
            <button
              type="button"
              onClick={() => changeOrdersTab('track')}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                tab === 'track'
                  ? 'bg-[#FFFEFC]  text-[#44372F]  shadow-xs'
                  : 'text-[#817970] '
              }`}
            >
              অর্ডার ট্র্যাক করুন
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {tab === 'orders' ? (
            loading ? (
              <p className="text-sm text-center py-10 text-[#817970] ">
                অর্ডার লোড হচ্ছে...
              </p>
            ) : orders.length === 0 ? (
              <div className="text-center py-12 space-y-2.5">
                <Package className="w-10 h-10 mx-auto text-[#8EA398]" />
                <p className="text-sm font-medium text-[#44372F] ">
                  এখনো কোনো অর্ডার পাওয়া যায়নি
                </p>
                <p className="text-xs text-[#817970] ">
                  লগইন করে অথবা মোবাইল নম্বর ও অর্ডার আইডি দিয়ে আপনার অর্ডার ট্র্যাক করতে পারেন।
                </p>
              </div>
            ) : (
              orders.map((order) => renderOrderCard(order, true))
            )
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E6DCCB]  bg-[#F3F6EE]  p-3 flex items-start gap-2.5 text-xs text-[#817970] ">
                <ShieldCheck className="w-4 h-4 text-[#85866A]  shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  গ্রাহকের গোপনীয়তা রক্ষার্থে শুধু মোবাইল নম্বর দিয়ে অন্য কারো অর্ডার দেখা যাবে না। ট্র্যাক করতে অর্ডারে ব্যবহৃত <span className="font-semibold text-[#44372F] ">মোবাইল নম্বর</span> ও <span className="font-semibold text-[#44372F] ">অর্ডার আইডি</span> (যেমন: A1B2C3D4E5F6) দুটোই দিন।
                </p>
              </div>

              <form onSubmit={handleTrackSubmit} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    required
                    aria-label="অর্ডারে ব্যবহৃত মোবাইল নম্বর"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="মোবাইল নম্বর (01XXXXXXXXX)"
                    className="w-full rounded-xl border border-[#E6DCCB]  bg-[#FAFBF7]  px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                  />
                  <input
                    type="text"
                    required
                    maxLength={36}
                    autoComplete="off"
                    aria-label="অর্ডার আইডি"
                    value={orderIdInput}
                    onChange={(e) => setOrderIdInput(e.target.value.toUpperCase())}
                    placeholder="অর্ডার আইডি (যেমন: A1B2C3D4E5F6)"
                    className="w-full rounded-xl border border-[#E6DCCB]  bg-[#FAFBF7]  px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={trackingLoading}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#789B7C]  text-white text-xs sm:text-sm font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  <Search className="w-4 h-4" />
                  <span>{trackingLoading ? 'যাচাই ও খোঁজা হচ্ছে...' : 'অর্ডার ট্র্যাক করুন'}</span>
                </button>
              </form>

              {trackedOrders !== null && (
                trackedOrders.length === 0 ? (
                  <p className="text-sm text-center py-8 text-[#817970] ">
                    প্রদত্ত মোবাইল নম্বর ও অর্ডার আইডির সাথে কোনো অর্ডার মেলেনি।
                  </p>
                ) : (
                  <div className="space-y-3">
                    {trackedOrders.map((order) => renderOrderCard(order, false))}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
