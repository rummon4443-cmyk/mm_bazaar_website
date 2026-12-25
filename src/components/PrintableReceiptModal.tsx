import { useEffect } from 'react';
import { Printer, X, FileText, Phone, MapPin, CalendarDays, ReceiptText } from 'lucide-react';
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
  if (!receipt) return null;

  const invoiceId = receipt.orderId ? receipt.orderId.slice(0, 8).toUpperCase() : 'INVOICE';
  const subtotal = receipt.items.reduce((sum, item) =>
    sum + Number(item.price ?? 0) * Number(item.qty ?? 1), 0);
  const paymentLabel = receipt.paymentMethod === 'bkash' ? 'bKash'
    : receipt.paymentMethod === 'nagad' ? 'Nagad'
    : receipt.paymentMethod === 'cod' || !receipt.paymentMethod ? 'Cash on Delivery'
    : receipt.paymentMethod;
  const storeName = settings.store_name || 'MM BAZAAR';
  const handlePrint = async () => {
    const invoice = document.querySelector<HTMLElement>('.mm-invoice-document');
    if (!invoice) return;

    // Keep the print surface in the layout tree. A zero-sized/visibility:hidden
    // iframe is treated as an empty page by several Android and mobile browsers.
    const frame = document.createElement('iframe');
    frame.title = 'MM BAZAAR invoice print';
    Object.assign(frame.style, {
      position: 'fixed', left: '-12000px', top: '0', width: '210mm',
      height: '297mm', border: '0', opacity: '0', pointerEvents: 'none',
    });
    document.body.appendChild(frame);

    const printDocument = frame.contentDocument;
    const printWindow = frame.contentWindow;
    if (!printDocument || !printWindow) { frame.remove(); return; }

    const clonedInvoice = invoice.cloneNode(true) as HTMLElement;
    clonedInvoice.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
      img.src = new URL(img.getAttribute('src') || img.src, document.baseURI).href;
    });
    const stylesheetLinks = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))
      .map((link) => '<link rel="stylesheet" href="' + link.href + '">').join('');
    const inlineStyles = Array.from(document.querySelectorAll('style'))
      .map((style) => style.outerHTML).join('');

    printDocument.open();
    printDocument.write('<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      stylesheetLinks + inlineStyles +
      '<style>@page{size:A4;margin:11mm}html,body{margin:0!important;padding:0!important;background:#fff!important;color:#34443A!important}body{font-family:Arial,"Noto Sans Bengali",sans-serif}.mm-invoice-document{display:block!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:#fff!important}.mm-invoice-document table{width:100%!important;min-width:0!important}.mm-invoice-document tr,.mm-invoice-document section,.mm-invoice-document footer{break-inside:avoid;page-break-inside:avoid}.mm-invoice-document .overflow-x-auto{overflow:visible!important}img,*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' +
      clonedInvoice.outerHTML + '</body></html>');
    printDocument.close();

    let disposed = false;
    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      window.setTimeout(() => frame.remove(), 250);
    };
    const print = async () => {
      try {
        await printDocument.fonts?.ready;
        await Promise.all(Array.from(printDocument.images).map((img) =>
          img.decode().catch(() => undefined)));
      } catch { /* Print with available fonts/images if a browser lacks decode support. */ }
      printWindow.focus();
      printWindow.print();
      printWindow.addEventListener('afterprint', cleanup, { once: true });
      window.setTimeout(cleanup, 60000);
    };
    // Wait for stylesheets and images to finish loading before opening the
    // native print dialog, particularly on slower Android devices.
    window.setTimeout(() => { void print(); }, 700);
  };

  return (
    <div className="mm-print-root fixed inset-0 z-[75] flex items-center justify-center p-0 sm:p-4">
      <div className="no-print fixed inset-0 bg-[#34443A]/35 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="mm-receipt-dialog-title"
        className="mm-print-sheet relative z-10 flex max-h-[100dvh] w-full max-w-4xl flex-col overflow-hidden border border-[#E6DCCB] bg-[#F8F5EF] text-[#34443A] shadow-2xl sm:max-h-[95vh] sm:rounded-2xl">
        <div className="no-print flex items-center justify-between gap-3 border-b border-[#E6DCCB] bg-[#FFFEFC] px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#A9874F]"><ReceiptText className="h-4 w-4" /></span>
            <div className="min-w-0">
              <p id="mm-receipt-dialog-title" className="truncate text-sm font-bold">অর্ডার ইনভয়েস</p>
              <p className="text-[11px] text-[#817970]">ইনভয়েস #{invoiceId}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl bg-[#A9874F] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#927342]">
              <Printer className="h-4 w-4" /><span>প্রিন্ট / PDF</span>
            </button>
            <button type="button" onClick={onClose} aria-label="বন্ধ করুন"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DCCB] bg-white text-[#725746] hover:bg-[#F3EBDD]"><X className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="min-h-0 overflow-y-auto p-3 sm:p-7">
          <article className="mm-invoice-document mx-auto max-w-[820px] border border-[#E6DCCB] bg-white px-5 py-6 text-[#34443A] shadow-sm sm:px-10 sm:py-9">
            <div className="mb-7 flex flex-col justify-between gap-5 border-b-2 border-[#A9874F] pb-6 sm:flex-row sm:items-start">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-2xl bg-[#F8F5EF] p-2">
                  <img src="/assets/aistudio/ic_mm_logo_b78c54ca.webp" alt={storeName} className="h-full w-full object-contain" />
                </div>
                <div className="min-w-0">
                  <h1 className="break-words text-xl font-extrabold tracking-tight text-[#34443A] sm:text-2xl">{storeName}</h1>
                  <p className="mt-1 text-xs text-[#817970]">{settings.tagline || settings.store_tagline || 'আপনার বিশ্বস্ত অনলাইন শপ'}</p>
                  {settings.phone && <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#725746]"><Phone className="h-3.5 w-3.5" />{settings.phone}</p>}
                </div>
              </div>
              <div className="sm:min-w-[190px] sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#817970]">পেমেন্ট ও বিক্রয় রেকর্ড</p>
                <h2 className="mt-1 text-3xl font-black tracking-tight text-[#A9874F]">INVOICE</h2>
                <p className="mt-1 break-all font-mono text-sm font-bold text-[#34443A]">#{invoiceId}</p>
                {receipt.createdAt && <p className="mt-2 flex items-center gap-1.5 text-xs text-[#817970] sm:justify-end"><CalendarDays className="h-3.5 w-3.5" />{formatOrderDate(receipt.createdAt)}</p>}
                {receipt.status && <span className="mt-2 inline-flex rounded-full border border-[#E6DCCB] bg-[#F3EBDD] px-3 py-1 text-[10px] font-bold text-[#A9874F]">অর্ডার: {statusLabelBn(receipt.status)}</span>}
              </div>
            </div>

            <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <section className="min-w-0 border border-[#E6DCCB] bg-[#FFFEFC] p-4">
                <p className="mb-3 text-[10px] font-extrabold tracking-[.12em] text-[#817970]">BILL TO · বিল গ্রহণকারী</p>
                <p className="break-words text-sm font-bold text-[#34443A]">{receipt.customerName || 'সম্মানিত গ্রাহক'}</p>
                {receipt.phone && <p className="mt-2 flex items-start gap-2 text-xs text-[#725746]"><Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="break-all">{receipt.phone}</span></p>}
                {receipt.address && <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-[#725746]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="break-words">{receipt.address}</span></p>}
              </section>
              <section className="min-w-0 border border-[#E6DCCB] bg-[#FFFEFC] p-4">
                <p className="mb-3 text-[10px] font-extrabold tracking-[.12em] text-[#817970]">PAYMENT DETAILS · পেমেন্ট</p>
                <p className="text-[11px] text-[#817970]">পেমেন্ট পদ্ধতি</p>
                <p className="mt-1 break-words text-sm font-bold text-[#34443A]">{paymentLabel}</p>
                <p className="mt-3 text-[11px] leading-relaxed text-[#817970]">পণ্য গ্রহণ ও পেমেন্ট সংক্রান্ত প্রয়োজনে আমাদের কাস্টমার সাপোর্টে যোগাযোগ করুন।</p>
              </section>
            </div>

            <section>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div><p className="text-[10px] font-extrabold tracking-[.12em] text-[#817970]">ORDER SUMMARY</p><h3 className="mt-1 text-base font-extrabold text-[#34443A]">অর্ডারের বিবরণ</h3></div>
                <span className="text-[11px] font-semibold text-[#817970]">{receipt.items.length}টি পণ্য</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] border-collapse text-xs">
                  <thead><tr className="border-y border-[#E6DCCB] bg-[#F3EBDD] text-left text-[#725746]">
                    <th className="px-3 py-3 font-bold">পণ্যের বিবরণ</th>
                    <th className="px-2 py-3 text-center font-bold">পরিমাণ</th>
                    <th className="px-2 py-3 text-right font-bold">একক মূল্য</th>
                    <th className="px-3 py-3 text-right font-bold">মোট</th>
                  </tr></thead>
                  <tbody>
                    {receipt.items.map((item, index) => {
                      const unit = Number(item.price ?? 0);
                      const qty = Number(item.qty ?? 1);
                      return <tr key={`${item.id || item.title || 'item'}-${index}`} className="border-b border-[#F8F5EF]">
                        <td className="px-3 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            {item.image_url && <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#E6DCCB] bg-[#FFFEFC] p-1"><SafeImage src={item.image_url} alt={item.title || 'পণ্য'} className="h-full w-full object-contain" /></div>}
                            <div className="min-w-0"><p className="break-words font-bold leading-relaxed text-[#44372F]">{item.title || 'পণ্য'}</p>
                              {(item.selectedSize || item.selectedColor) && <p className="mt-1 break-words text-[10px] text-[#817970]">{[item.selectedSize && `সাইজ: ${item.selectedSize}`, item.selectedColor && `কালার: ${item.selectedColor}`].filter(Boolean).join(' · ')}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-3 text-center tabular-nums">{qty}</td>
                        <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">{unit > 0 ? `৳ ${formatMoney(unit)}` : '—'}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums">{unit > 0 ? `৳ ${formatMoney(unit * qty)}` : '—'}</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="mt-6 flex justify-end">
              <div className="w-full border border-[#E6DCCB] bg-[#FFFEFC] p-4 sm:w-[330px]">
                <div className="space-y-2.5 text-xs tabular-nums">
                  {subtotal > 0 && <div className="flex justify-between gap-4 text-[#725746]"><span>পণ্যের মোট মূল্য</span><span className="whitespace-nowrap">৳ {formatMoney(subtotal)}</span></div>}
                  {typeof receipt.discountAmount === 'number' && receipt.discountAmount > 0 && <div className="flex justify-between gap-4 text-[#A9874F]"><span>ডিসকাউন্ট</span><span className="whitespace-nowrap">− ৳ {formatMoney(receipt.discountAmount)}</span></div>}
                  {typeof receipt.deliveryCharge === 'number' && <div className="flex justify-between gap-4 text-[#725746]"><span>ডেলিভারি চার্জ</span><span className="whitespace-nowrap">{receipt.deliveryCharge === 0 ? 'ফ্রি' : `৳ ${formatMoney(receipt.deliveryCharge)}`}</span></div>}
                  <div className="mt-3 flex items-center justify-between gap-4 border-t-2 border-[#E6DCCB] pt-3">
                    <span className="text-sm font-extrabold text-[#34443A]">সর্বমোট</span>
                    <span className="whitespace-nowrap text-xl font-black text-[#A9874F]">৳ {formatMoney(receipt.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </section>

            <footer className="mt-8 flex flex-col justify-between gap-6 border-t border-[#E6DCCB] pt-5 sm:flex-row sm:items-end">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#A9874F]">MM BAZAAR থেকে কেনাকাটা করার জন্য ধন্যবাদ।</p>
                <p className="mt-1 text-[10px] text-[#817970]">আপনার আস্থা ও সহযোগিতাই আমাদের অনুপ্রেরণা।</p>
              </div>
              <div className="w-full shrink-0 pt-5 sm:w-48">
                <div className="h-8 border-b border-dashed border-[#D8C6A7] bg-white" aria-label="গ্রাহকের স্বাক্ষরের জন্য খালি জায়গা" />
                <p className="pt-2 text-center text-[10px] font-semibold text-[#817970]">গ্রাহকের স্বাক্ষর</p>
              </div>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}
