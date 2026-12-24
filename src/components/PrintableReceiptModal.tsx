import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import type { OrderItem, StoreSettings } from '../types/store';
import { formatMoney, formatOrderDate, statusLabelBn } from '../utils/format';
import { SafeImage } from './SafeImage';

export interface ReceiptData {
  orderId: string;
  createdAt?: string;
  status?: string;
  customerName?: string;
  phone?: string;
  address?: string;
  paymentMethod?: string;
  items: (OrderItem & { image_url?: string })[];
  deliveryCharge?: number;
  discountAmount?: number;
  totalAmount: number;
}

interface PrintableReceiptModalProps {
  receipt: ReceiptData | null;
  settings: StoreSettings;
  onClose: () => void;
}

export function PrintableReceiptModal({
  receipt,
  settings,
  onClose,
}: PrintableReceiptModalProps) {
  useEffect(() => {
    if (!receipt) return;
    const handleAfterPrint = () => {
      document.body.classList.remove('mm-printing-receipt');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('mm-printing-receipt');
    };
  }, [receipt]);

  if (!receipt) return null;

  const shortId = receipt.orderId ? receipt.orderId.slice(0, 8).toUpperCase() : 'INVOICE';
  const itemsSubtotal = receipt.items.reduce(
    (sum, item) => sum + Number(item.price ?? 0) * Number(item.qty ?? 1),
    0
  );

  const handlePrint = () => {
    document.body.classList.add('mm-printing-receipt');
    window.print();
    window.setTimeout(() => {
      document.body.classList.remove('mm-printing-receipt');
    }, 500);
  };

  return (
    <div className="mm-print-root fixed inset-0 z-[75] flex items-center justify-center p-0 sm:p-4">
      <div className="no-print fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} />

      <div role="dialog" aria-modal="true" aria-labelledby="mm-receipt-dialog-title" className="mm-print-sheet relative w-full max-w-xl max-h-[100dvh] sm:max-h-[90vh] bg-white text-[#142B22] sm:rounded-2xl border border-[#E2E8E4] shadow-2xl flex flex-col overflow-hidden">
        <div className="no-print relative z-10 flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8E4] bg-[#FAFAF8]">
          <span id="mm-receipt-dialog-title" className="text-sm font-semibold text-[#062F25]">
            অর্ডার ইনভয়েস #{shortId}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062F25] text-white text-xs font-semibold hover:bg-[#084436] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট / PDF সেভ</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg border border-[#E2E8E4] flex items-center justify-center text-[#5B7266] hover:text-[#142B22]"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative z-10 p-6 sm:p-8 overflow-y-auto space-y-6 text-sm">
          <div className="flex items-start justify-between gap-4 border-b border-[#E2E8E4] pb-5">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                alt={settings.store_name || 'MM BAZAAR'}
                className="w-14 h-14 object-contain shrink-0"
              />
              <div>
                <h2 className="font-display text-2xl font-bold text-[#062F25]">
                  {settings.store_name || 'MM BAZAAR'}
                </h2>
                <p className="text-xs text-[#4C6358] mt-0.5">
                  {settings.tagline || settings.store_tagline || 'আপনার বিশ্বস্ত অনলাইন শপ'}
                </p>
                <p className="text-xs text-[#5B7266] mt-1 tabular-nums">
                  হটলাইন: {settings.phone || '01617659717'}
                </p>
              </div>
            </div>
            <div className="text-right space-y-1">
              <p className="text-xs uppercase tracking-wider text-[#5B7266] font-semibold">
                অর্ডার রিসিট
              </p>
              <p className="font-mono text-sm font-bold text-[#062F25]">#{shortId}</p>
              {receipt.createdAt && (
                <p className="text-[11px] text-[#5B7266] tabular-nums">
                  {formatOrderDate(receipt.createdAt)}
                </p>
              )}
              {receipt.status && (
                <p className="text-[11px] font-semibold text-[#087F5B]">
                  অবস্থা: {statusLabelBn(receipt.status)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-white rounded-xl p-4 border border-[#E8EEEA]">
            <div className="space-y-1">
              <p className="font-semibold text-[#5B7266]">গ্রাহকের তথ্য</p>
              <p className="font-semibold text-[#142B22]">{receipt.customerName || 'সম্মানিত গ্রাহক'}</p>
              {receipt.phone && <p className="tabular-nums text-[#425A4F]">মোবাইল: {receipt.phone}</p>}
              {receipt.address && <p className="text-[#425A4F]">ঠিকানা: {receipt.address}</p>}
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="font-semibold text-[#5B7266]">পেমেন্ট তথ্য</p>
              <p className="font-semibold text-[#142B22] normal-case whitespace-normal break-words leading-relaxed max-w-full">
                {receipt.paymentMethod === 'bkash'
                  ? 'bKash'
                  : receipt.paymentMethod === 'nagad'
                    ? 'Nagad'
                    : receipt.paymentMethod === 'cod' || !receipt.paymentMethod
                      ? 'Cash on Delivery'
                      : receipt.paymentMethod}
              </p>
              <p className="text-[#425A4F] break-words leading-relaxed">রিটার্ন পলিসি: {settings.policy_return || (settings.phone ? `শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন: ${settings.phone}` : "শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন।")}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#D4DFD8] text-[#5B7266] text-left">
                  <th className="py-2 font-semibold">পণ্য</th>
                  <th className="py-2 font-semibold text-center">পরিমাণ</th>
                  <th className="py-2 font-semibold text-right">দর</th>
                  <th className="py-2 font-semibold text-right">মোট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3F0] tabular-nums">
                {receipt.items.map((item, idx) => {
                  const unit = Number(item.price ?? 0);
                  const qty = Number(item.qty ?? 1);
                  return (
                    <tr key={`${item.id || item.title || idx}-${idx}`}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          {item.image_url ? (
                            <div className="w-10 h-10 rounded-lg bg-[#F8FAF8] border border-[#E2E8E4] overflow-hidden shrink-0 flex items-center justify-center">
                              <SafeImage src={item.image_url} alt={item.title || 'পণ্য'} className="w-full h-full object-contain" />
                            </div>
                          ) : null}
                          <div className="min-w-0">
                            <p className="font-medium text-[#142B22] line-clamp-2">{item.title || 'পণ্য'}</p>
                            {(item.selectedSize || item.selectedColor) && (
                              <p className="text-[11px] text-[#5B7266] mt-0.5">
                                {[item.selectedSize && `সাইজ: ${item.selectedSize}`, item.selectedColor && `কালার: ${item.selectedColor}`]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 text-center">{qty}</td>
                      <td className="py-2.5 text-right">{unit > 0 ? `৳${formatMoney(unit)}` : '—'}</td>
                      <td className="py-2.5 text-right font-semibold">
                        {unit > 0 ? `৳${formatMoney(unit * qty)}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[#D4DFD8] pt-4 space-y-1.5 text-xs sm:text-sm tabular-nums max-w-xs ml-auto">
            {itemsSubtotal > 0 && (
              <div className="flex justify-between text-[#5B7266]">
                <span>পণ্যের মূল্য</span>
                <span>৳ {formatMoney(itemsSubtotal)}</span>
              </div>
            )}
            {typeof receipt.discountAmount === 'number' && receipt.discountAmount > 0 && (
              <div className="flex justify-between text-[#087F5B]">
                <span>কুপন ছাড়</span>
                <span>− ৳ {formatMoney(receipt.discountAmount)}</span>
              </div>
            )}
            {typeof receipt.deliveryCharge === 'number' && (
              <div className="flex justify-between text-[#5B7266]">
                <span>ডেলিভারি চার্জ</span>
                <span>{receipt.deliveryCharge === 0 ? 'ফ্রি' : `৳ ${formatMoney(receipt.deliveryCharge)}`}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base text-[#062F25] pt-2 border-t border-[#E8EEEA]">
              <span>সর্বমোট</span>
              <span>৳ {formatMoney(receipt.totalAmount)}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFF3F0] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5 text-[11px] text-[#5B7266]">
            <div className="space-y-1">
              <p className="font-semibold text-[#142B22]">MM BAZAAR থেকে কেনাকাটা করার জন্য ধন্যবাদ।</p>
              <p className="font-mono">অফিসিয়াল ইনভয়েস</p>
            </div>
            <div className="w-full sm:w-48 shrink-0">
              <div className="h-12 bg-white border-b border-dashed border-[#AEB8B0]" aria-label="গ্রাহকের স্বাক্ষরের জন্য খালি জায়গা" />
              <p className="pt-1 text-center text-[10px] text-[#66736A]">গ্রাহকের স্বাক্ষর</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
