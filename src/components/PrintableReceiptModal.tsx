import { useEffect } from 'react';
import { Printer, X, FileText, Phone, MapPin, CalendarDays } from 'lucide-react';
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

export function PrintableReceiptModal({ receipt, settings, onClose }: PrintableReceiptModalProps) {
  useEffect(() => {
    if (!receipt) return;
    const handleAfterPrint = () => document.body.classList.remove('mm-printing-receipt');
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('mm-printing-receipt');
    };
  }, [receipt]);

  if (!receipt) return null;

  const shortId = receipt.orderId ? receipt.orderId.slice(0, 8).toUpperCase() : 'INVOICE';
  const itemsSubtotal = receipt.items.reduce(
    (sum, item) => sum + Number(item.price ?? 0) * Number(item.qty ?? 1), 0
  );
  const paymentLabel = receipt.paymentMethod === 'bkash'
    ? 'bKash'
    : receipt.paymentMethod === 'nagad'
      ? 'Nagad'
      : receipt.paymentMethod === 'cod' || !receipt.paymentMethod
        ? 'Cash on Delivery'
        : receipt.paymentMethod;

  const handlePrint = () => {
    document.body.classList.add('mm-printing-receipt');
    window.print();
    window.setTimeout(() => document.body.classList.remove('mm-printing-receipt'), 700);
  };

  return (
    <div className="mm-print-root fixed inset-0 z-[75] flex items-center justify-center p-0 sm:p-4">
      <div className="no-print fixed inset-0 bg-[#34443A]/35 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="mm-receipt-dialog-title"
        className="mm-print-sheet relative w-full max-w-3xl max-h-[100dvh] sm:max-h-[94vh] bg-[#F7F7F1] text-[#34443A] sm:rounded-2xl border border-[#E0E6DC] shadow-xl flex flex-col overflow-hidden">
        <div className="no-print relative z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#E1E7DE] bg-[#FFFEFA]">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[#66866A] shrink-0" />
            <span id="mm-receipt-dialog-title" className="text-sm font-semibold truncate">ইনভয়েস · #{shortId}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#557B62] text-white text-xs font-semibold hover:bg-[#41664E] transition-colors">
              <Printer className="w-4 h-4" /><span>প্রিন্ট / PDF</span>
            </button>
            <button type="button" onClick={onClose}
              className="w-9 h-9 rounded-lg border border-[#E0E6DC] bg-white flex items-center justify-center text-[#607064] hover:bg-[#F0F4EC]"
              aria-label="বন্ধ করুন"><X className="w-4 h-4" /></button>
          </div>
        </div>

        <div className="relative z-10 overflow-y-auto p-3 sm:p-7">
          <article className="mm-invoice-document mx-auto max-w-[780px] bg-white border border-[#E6EAE3] rounded-xl shadow-sm px-4 py-5 sm:px-9 sm:py-8 text-[#34443A]">
            <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5 pb-6 border-b-2 border-[#E6ECE3]">
              <div className="flex items-center gap-3 min-w-0">
                <img src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                  alt={settings.store_name || 'MM BAZAAR'} className="w-16 h-16 sm:w-[76px] sm:h-[76px] object-contain shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#34443A] break-words">{settings.store_name || 'MM BAZAAR'}</h2>
                  <p className="text-xs sm:text-sm text-[#718071] mt-1">{settings.tagline || settings.store_tagline || 'আপনার বিশ্বস্ত অনলাইন শপ'}</p>
                  <p className="flex items-center gap-1.5 text-xs text-[#607064] mt-2"><Phone className="w-3.5 h-3.5" />{settings.phone || '01617659717'}</p>
                </div>
              </div>
              <div className="sm:text-right sm:min-w-[180px]">
                <p className="text-[11px] font-bold tracking-[.18em] text-[#81917F] uppercase">বিক্রয় রসিদ</p>
                <h3 className="text-2xl font-bold tracking-tight text-[#557B62] mt-1">INVOICE</h3>
                <p className="font-mono text-sm font-semibold text-[#34443A] mt-1 break-all">#{shortId}</p>
                {receipt.createdAt && <p className="flex sm:justify-end items-center gap-1.5 text-xs text-[#718071] mt-2"><CalendarDays className="w-3.5 h-3.5" />{formatOrderDate(receipt.createdAt)}</p>}
                {receipt.status && <span className="inline-flex mt-2 px-2.5 py-1 rounded-full bg-[#EEF4EA] text-[#557B62] text-[11px] font-semibold">অবস্থা: {statusLabelBn(receipt.status)}</span>}
              </div>
            </header>

            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 py-6">
              <div className="rounded-lg bg-[#F8F9F5] border border-[#E8EDE5] p-4 min-w-0">
                <p className="text-[11px] font-bold tracking-wider text-[#829080] mb-2">বিল গ্রহণকারী</p>
                <p className="font-semibold text-sm text-[#34443A] break-words">{receipt.customerName || 'সম্মানিত গ্রাহক'}</p>
                {receipt.phone && <p className="flex items-start gap-2 text-xs text-[#647365] mt-2"><Phone className="w-3.5 h-3.5 shrink-0 mt-0.5" /><span className="break-all">{receipt.phone}</span></p>}
                {receipt.address && <p className="flex items-start gap-2 text-xs text-[#647365] mt-2"><MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" /><span className="break-words leading-relaxed">{receipt.address}</span></p>}
              </div>
              <div className="rounded-lg bg-[#F8F9F5] border border-[#E8EDE5] p-4 min-w-0">
                <p className="text-[11px] font-bold tracking-wider text-[#829080] mb-2">পেমেন্টের বিবরণ</p>
                <p className="text-xs text-[#829080]">পেমেন্ট পদ্ধতি</p>
                <p className="font-semibold text-sm text-[#34443A] mt-1 break-words leading-relaxed">{paymentLabel}</p>
                <p className="text-xs text-[#647365] mt-3 leading-relaxed break-words">রিটার্ন পলিসি: {settings.policy_return || (settings.phone ? `শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন: ${settings.phone}` : 'শর্ত জানতে কাস্টমার সাপোর্টে যোগাযোগ করুন।')}</p>
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-[#34443A]">অর্ডারের পণ্য</h4>
                <span className="text-[11px] text-[#829080]">{receipt.items.length}টি আইটেম</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[460px]">
                  <thead><tr className="bg-[#F0F4EC] text-[#627363] text-left">
                    <th className="py-3 px-3 font-semibold rounded-l-md">পণ্য</th>
                    <th className="py-3 px-2 font-semibold text-center">পরিমাণ</th>
                    <th className="py-3 px-2 font-semibold text-right">একক মূল্য</th>
                    <th className="py-3 px-3 font-semibold text-right rounded-r-md">মোট</th>
                  </tr></thead>
                  <tbody className="divide-y divide-[#EDF0EA] tabular-nums">
                    {receipt.items.map((item, idx) => {
                      const unit = Number(item.price ?? 0);
                      const qty = Number(item.qty ?? 1);
                      return <tr key={`${item.id || item.title || idx}-${idx}"}>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.image_url && <div className="w-11 h-11 rounded-md bg-[#F7F8F4] border border-[#E8EDE5] overflow-hidden shrink-0 flex items-center justify-center"><SafeImage src={item.image_url} alt={item.title || 'পণ্য'} className="w-full h-full object-contain" /></div>}
                            <div className="min-w-0"><p className="font-semibold text-[#3D4B3F] whitespace-normal break-words leading-relaxed">{item.title || 'পণ্য'}</p>
                              {(item.selectedSize || item.selectedColor) && <p className="text-[10px] text-[#829080] mt-1 break-words">{[item.selectedSize && `সাইজ: ${item.selectedSize}`, item.selectedColor && `কালার: ${item.selectedColor}`].filter(Boolean).join(' · ')}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-center">{qty}</td>
                        <td className="py-3 px-2 text-right whitespace-nowrap">{unit > 0 ? `৳ ${formatMoney(unit)}` : '—'}</td>
                        <td className="py-3 px-3 text-right font-semibold whitespace-nowrap">{unit > 0 ? `৳ ${formatMoney(unit * qty)}` : '—'}</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="flex justify-end mt-5">
              <div className="w-full sm:w-[310px] space-y-2 text-xs tabular-nums">
                {itemsSubtotal > 0 && <div className="flex justify-between gap-4 text-[#718071]"><span>পণ্যের মূল্য</span><span className="whitespace-nowrap">৳ {formatMoney(itemsSubtotal)}</span></div>}
                {typeof receipt.discountAmount === 'number' && receipt.discountAmount > 0 && <div className="flex justify-between gap-4 text-[#557B62]"><span>ছাড়</span><span className="whitespace-nowrap">− ৳ {formatMoney(receipt.discountAmount)}</span></div>}
                {typeof receipt.deliveryCharge === 'number' && <div className="flex justify-between gap-4 text-[#718071]"><span>ডেলিভারি চার্জ</span><span className="whitespace-nowrap">{receipt.deliveryCharge === 0 ? 'ফ্রি' : `৳ ${formatMoney(receipt.deliveryCharge)}`}</span></div>}
                <div className="flex justify-between items-center gap-4 border-t-2 border-[#DDE6D9] pt-3 mt-2">
                  <span className="font-bold text-sm text-[#34443A]">সর্বমোট</span>
                  <span className="font-bold text-xl text-[#557B62] whitespace-nowrap">৳ {formatMoney(receipt.totalAmount)}</span>
                </div>
              </div>
            </section>

            <footer className="mt-8 pt-5 border-t border-[#E8EDE5] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#557B62]">MM BAZAAR থেকে কেনাকাটা করার জন্য ধন্যবাদ।</p>
                <p className="text-[10px] text-[#98A294] mt-1">আপনার আস্থার জন্য আমরা কৃতজ্ঞ।</p>
              </div>
              <div className="w-full sm:w-48 shrink-0 pt-7">
                <div className="h-8 bg-white border-b border-dashed border-[#AEB9AA]" aria-label="গ্রাহকের স্বাক্ষরের জন্য খালি জায়গা" />
                <p className="pt-2 text-center text-[10px] text-[#718071]">গ্রাহকের স্বাক্ষর</p>
              </div>
            </footer>
            <p className="text-center text-[9px] text-[#A0AA9C] mt-7">এটি MM BAZAAR কর্তৃক তৈরি একটি কম্পিউটার জেনারেটেড ইনভয়েস।</p>
          </article>
        </div>
      </div>
    </div>
  );
}
