"use client";
import { useCallback, useEffect, useState } from "react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };
declare global {
  interface Window { __mmDeferredInstallPrompt?: InstallPromptEvent | null }
  interface Navigator { standalone?: boolean }
}
function standalone() {
  return typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);
}
function isIOS() {
  return typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
}
export function PWAInstallButton() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(() => typeof window !== "undefined" ? window.__mmDeferredInstallPrompt ?? null : null);
  const [installed, setInstalled] = useState(standalone);
  const [ios] = useState(isIOS);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const onMode = (event: MediaQueryListEvent) => { if (event.matches) setInstalled(true); };
    const onPrompt = (event: Event) => {
      event.preventDefault();
      const deferred = event as InstallPromptEvent;
      window.__mmDeferredInstallPrompt = deferred;
      setPrompt(deferred);
    };
    const onInstalled = () => { window.__mmDeferredInstallPrompt = null; setPrompt(null); setInstalled(true); setShowGuide(false); };
    media.addEventListener?.("change", onMode);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      media.removeEventListener?.("change", onMode);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (installed) return;
    if (!prompt) { if (ios) setShowGuide(true); return; }
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") { window.__mmDeferredInstallPrompt = null; setPrompt(null); setInstalled(true); }
    } catch {
      // Browser may reject an install prompt when it is no longer available.
    }
  }, [installed, ios, prompt]);

  if (installed || (!prompt && !ios)) return null;
  return <>
    <button className="pwa-install-button" type="button" onClick={install}>অ্যাপ ইনস্টল করুন</button>
    {showGuide ? <div className="pwa-guide-backdrop" role="presentation" onClick={() => setShowGuide(false)}>
      <section className="pwa-guide" role="dialog" aria-modal="true" aria-labelledby="pwa-guide-title" onClick={(event) => event.stopPropagation()}>
        <h2 id="pwa-guide-title">iPhone / iPad-এ ইনস্টল</h2>
        <ol><li>Safari-এর Share বাটনে ট্যাপ করুন।</li><li>Add to Home Screen নির্বাচন করুন।</li><li>Add চাপুন।</li></ol>
        <button type="button" onClick={() => setShowGuide(false)}>বুঝেছি</button>
      </section>
    </div> : null}
  </>;
}
