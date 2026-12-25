import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'card' | 'compact';
  className?: string;
}

export function PWAInstallButton({ variant = 'compact', className = '' }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, showIOSGuide, setShowIOSGuide, triggerInstall } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <>
      {variant === 'card' ? (
        <button
          type="button"
          onClick={triggerInstall}
          className={`w-full flex items-center justify-between gap-3 rounded-xl border border-[#A9874F]/35 bg-[#F8F5EF] dark:bg-[#725746] px-3.5 py-2.5 text-left hover:border-[#A9874F] transition-colors ${className}`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#725746] dark:bg-[#A9874F] text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-[#725746] dark:text-[#F8F5EF]">
                অ্যাপ ইনস্টল করুন
              </span>
              <span className="block text-[11px] text-[#725746] dark:text-[#A99B88] truncate">
                ফোনে সহজে কেনাকাটা করুন — সম্পূর্ণ ফ্রি
              </span>
            </span>
          </span>
          <Download className="w-4 h-4 text-[#A9874F] dark:text-[#C5A46D] shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={triggerInstall}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#A9874F]/40 bg-[#F8F5EF] dark:bg-[#725746] text-[#725746] dark:text-[#C5A46D] text-xs font-semibold hover:bg-[#F3EBDD] dark:hover:bg-[#725746] transition-colors whitespace-nowrap ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>অ্যাপ ইনস্টল করুন</span>
        </button>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#725746] dark:text-[#F8F5EF]">
                iPhone / iPad-এ অ্যাপ ইনস্টল
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-8 h-8 rounded-lg border border-[#E6DCCB] dark:border-[#725746] flex items-center justify-center"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs sm:text-sm text-[#725746] dark:text-[#D8C6A7]">
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#A9874F] dark:text-[#C5A46D]">১.</span>
                <span>
                  Safari ব্রাউজারের নিচে বা উপরে{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#725746] dark:text-white">
                    <Share className="w-3.5 h-3.5" /> Share
                  </span>{' '}
                  বাটনে ট্যাপ করুন।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#A9874F] dark:text-[#C5A46D]">২.</span>
                <span>
                  তালিকা থেকে <strong className="text-[#725746] dark:text-white">Add to Home Screen</strong> নির্বাচন করুন।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#A9874F] dark:text-[#C5A46D]">৩.</span>
                <span>উপরের ডানদিকে <strong className="text-[#725746] dark:text-white">Add</strong> চাপলেই অ্যাপটি হোমস্ক্রিনে যুক্ত হবে।</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-xs font-semibold"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
}
