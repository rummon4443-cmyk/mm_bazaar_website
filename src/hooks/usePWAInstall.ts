import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __mmDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
  interface Navigator {
    standalone?: boolean;
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => (typeof window !== 'undefined' ? window.__mmDeferredInstallPrompt ?? null : null)
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandalone);
  const [isIOS] = useState<boolean>(detectIOS);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)');
    const onDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };
    media.addEventListener?.('change', onDisplayModeChange);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const evt = e as BeforeInstallPromptEvent;
      window.__mmDeferredInstallPrompt = evt;
      setDeferredPrompt(evt);
    };

    const onAppInstalled = () => {
      window.__mmDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      setShowIOSGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      media.removeEventListener?.('change', onDisplayModeChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const canInstall = !isInstalled && (Boolean(deferredPrompt) || isIOS);

  const triggerInstall = useCallback(async (): Promise<'prompted' | 'ios' | 'unavailable'> => {
    if (isInstalled) return 'unavailable';
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          window.__mmDeferredInstallPrompt = null;
          setDeferredPrompt(null);
          setIsInstalled(true);
        }
        return 'prompted';
      } catch {
        return 'unavailable';
      }
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return 'ios';
    }
    return 'unavailable';
  }, [deferredPrompt, isIOS, isInstalled]);

  return {
    canInstall,
    isInstalled,
    isIOS,
    showIOSGuide,
    setShowIOSGuide,
    triggerInstall,
  };
}
