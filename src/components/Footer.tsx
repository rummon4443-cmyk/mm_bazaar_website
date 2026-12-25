import { Phone, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { StoreSettings } from '../types/store';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  settings: StoreSettings;
  onOpenTrack: () => void;
  onOpenAccount: () => void;
}

export function Footer({ settings, onOpenTrack, onOpenAccount }: FooterProps) {
  const [policyModal, setPolicyModal] = useState<{ title: string; body: string } | null>(null);

  const phone = settings.phone || '01617659717';
  const whatsapp = (settings.whatsapp || phone).replace(/\D/g, '');
  const waUrl = `https://wa.me/${whatsapp.startsWith('88') ? whatsapp : `88${whatsapp}`}`;

  const tagline =
    settings.tagline?.trim() || settings.store_tagline?.trim() || 'অনলাইনে পছন্দের পণ্য খুঁজুন';
  const activePayLabels = [
    settings.cod_on !== false ? 'ক্যাশ অন ডেলিভারি' : null,
    settings.bkash_on && settings.bkash?.trim() ? 'বিকাশ' : null,
    settings.nagad_on && settings.nagad?.trim() ? 'নগদ' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <footer className="mmb-premium-footer mt-10 bg-white dark:bg-[#0B1220]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-9 sm:py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 sm:gap-10">
            <div className="mmb-footer-brand md:col-span-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                  alt={settings.store_name || 'MM BAZAAR'}
                  className="mmb-footer-logo w-16 h-16 object-contain shrink-0"
                />
                <div className="flex flex-col">
                  <span className="mmb-footer-title inline-flex w-fit items-center rounded-lg border border-[#D8B96F] bg-gradient-to-r from-[#FFF6DF] to-[#F7E6BB] px-3 py-2 font-display text-2xl sm:text-3xl font-extrabold leading-none tracking-wide text-[#172554] shadow-[0_4px_14px_rgba(180,138,55,0.14)] dark:border-[#80652F] dark:from-[#302817] dark:to-[#493A20] dark:text-[#FFE8B0]">
                    {settings.store_name || 'MM BAZAAR'}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-[#64748B] dark:text-[#CBD5E1] mt-1.5">
                    {tagline}
                  </span>
                </div>
              </div>
              <p className="text-sm leading-7 text-[#475569] dark:text-[#CBD5E1] max-w-md">
                {settings.seo_desc ||
                  'MM BAZAAR-এ বিভিন্ন ক্যাটাগরির পণ্য দেখুন এবং পণ্যের বিবরণ জেনে অনলাইনে অর্ডার করুন।'}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#425A4F] dark:text-[#B4C9BE]">
                <a
                  href={`tel:${phone.replace(/\D/g, '')}`}
                  className="inline-flex items-center gap-1.5 hover:text-[#087F5B] dark:hover:text-[#42C997]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{phone}</span>
                </a>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#087F5B] dark:hover:text-[#42C997]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <PWAInstallButton variant="compact" />
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5B7266] dark:text-[#98B2A5]">
                গ্রাহক সেবা
              </h3>
              <ul className="space-y-2.5 text-sm text-[#142B22] dark:text-[#E2EFE8]">
                <li>
                  <button type="button" onClick={onOpenTrack} className="hover:text-[#087F5B] dark:hover:text-[#42C997]">
                    অর্ডার ট্র্যাক করুন
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenAccount} className="hover:text-[#087F5B] dark:hover:text-[#42C997]">
                    আমার অ্যাকাউন্ট
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicyModal({
                        title: 'রিটার্ন ও রিফান্ড পলিসি',
                        body: settings.policy_return || 'রিটার্নের যোগ্যতা ও প্রক্রিয়া জানতে আমাদের সাথে যোগাযোগ করুন।',
                      })
                    }
                    className="hover:text-[#087F5B] dark:hover:text-[#42C997]"
                  >
                    রিটার্ন পলিসি
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5B7266] dark:text-[#98B2A5]">
                তথ্য ও যোগাযোগ
              </h3>
              <ul className="space-y-2.5 text-sm text-[#142B22] dark:text-[#E2EFE8]">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicyModal({
                        title: 'আমাদের সম্পর্কে',
                        body: settings.policy_about || 'MM BAZAAR-এ বিভিন্ন ক্যাটাগরির পণ্য দেখুন এবং পণ্যের বিবরণ জেনে অনলাইনে অর্ডার করুন।',
                      })
                    }
                    className="hover:text-[#087F5B] dark:hover:text-[#42C997]"
                  >
                    আমাদের সম্পর্কে
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicyModal({
                        title: 'প্রাইভেসি পলিসি',
                        body: settings.policy_privacy || 'আমরা গ্রাহকদের তথ্যের গোপনীয়তাকে সর্বোচ্চ গুরুত্ব দিই।',
                      })
                    }
                    className="hover:text-[#087F5B] dark:hover:text-[#42C997]"
                  >
                    প্রাইভেসি পলিসি
                  </button>
                </li>
                <li className="flex items-center gap-4 pt-1">
                  <a
                    href="https://www.facebook.com/profile.php?id=61596001466743"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#087F5B] dark:hover:text-[#42C997]"
                  >
                    Facebook
                  </a>
                  <a
                    href="https://www.youtube.com/@mm-bazaar"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#087F5B] dark:hover:text-[#42C997]"
                  >
                    YouTube
                  </a>
                  <a
                    href="https://www.tiktok.com/@mmbazaar2026"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#087F5B] dark:hover:text-[#42C997]"
                  >
                    TikTok
                  </a>
                  <a
                    href="https://share.google/5HJY8f60n2tOjSrXX"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#087F5B] dark:hover:text-[#42C997]"
                  >
                    Google Business
                  </a>
                </li>
                <li><a href="/about.html" className="text-xs font-medium underline underline-offset-4 hover:text-[#087F5B] dark:hover:text-[#42C997]">MM BAZAAR সম্পর্কে বিস্তারিত</a></li>
                <li><a href="/policies.html" className="text-xs font-medium underline underline-offset-4 hover:text-[#087F5B] dark:hover:text-[#42C997]">ডেলিভারি, পেমেন্ট ও রিটার্ন পলিসি</a></li>
              </ul>
            </div>
          </div>

          <div className="mmb-footer-legal mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
            <p>© {new Date().getFullYear()} {settings.store_name || 'MM BAZAAR'}. সর্বস্বত্ব সংরক্ষিত।</p>
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#087F5B] dark:text-[#42C997]" />
              <span>পেমেন্ট পদ্ধতি: {activePayLabels || 'চেকআউটে দেখুন'}</span>
            </p>
          </div>
        </div>
      </footer>

      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/55 backdrop-blur-xs" onClick={() => setPolicyModal(null)} />
          <div className="relative w-full max-w-lg max-h-[80vh] bg-white dark:bg-[#0F211B] rounded-2xl border border-[#E2E8E4] dark:border-[#234136] shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8E4] dark:border-[#234136]">
              <h3 className="font-display text-lg font-semibold text-[#062F25] dark:text-[#F0F8F3]">
                {policyModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="w-9 h-9 rounded-lg border border-[#E2E8E4] dark:border-[#234136] flex items-center justify-center"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-sm leading-relaxed text-[#425A4F] dark:text-[#B4C9BE] whitespace-pre-line">
              {policyModal.body}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
