import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Force the storefront into light mode before React paints, preventing a dark-theme flash.
document.documentElement.classList.remove('dark');
document.documentElement.style.colorScheme = 'light';
try { localStorage.setItem('mmb_theme', 'light'); } catch { /* Ignore storage errors. */ }

const CHUNK_RECOVERY_KEY = 'mmb_chunk_recovery_at';

function recoverFromStaleChunk(): boolean {
  try {
    const previousAttempt = Number(sessionStorage.getItem(CHUNK_RECOVERY_KEY) || 0);
    if (previousAttempt && Date.now() - previousAttempt < 30_000) return false;
    sessionStorage.setItem(CHUNK_RECOVERY_KEY, String(Date.now()));
  } catch {
    // Continue with a reload even when browser storage is unavailable.
  }
  window.location.reload();
  return true;
}

// Vite emits this event when a lazy-loaded chunk belongs to an older deploy.
// Recover automatically instead of leaving the visitor on a broken screen.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  recoverFromStaleChunk();
});

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  state = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'অজানা অ্যাপ ত্রুটি',
    };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error('MM BAZAAR render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#F8F5EF', color: '#44372F', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
          <div style={{ maxWidth: 440 }}>
            <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>MM BAZAAR চালু হতে সমস্যা হয়েছে</h1>
            <p style={{ fontSize: 14, marginBottom: 12 }}>এটি ইন্টারনেট সংযোগের নিশ্চিত ত্রুটি নয়। অ্যাপের ভেতরে একটি সমস্যা হয়েছে।</p>
            <p style={{ fontSize: 12, marginBottom: 18, padding: 12, borderRadius: 8, background: '#F3EBDD', color: '#713D45', overflowWrap: 'anywhere' }}>
              ত্রুটির বিবরণ: {this.state.errorMessage}
            </p>
            <button type="button" onClick={() => {
              try { sessionStorage.removeItem(CHUNK_RECOVERY_KEY); } catch { /* Ignore storage errors */ }
              window.location.reload();
            }} style={{ border: 0, borderRadius: 10, padding: '12px 20px', background: '#A9874F', color: '#fff', fontWeight: 600 }}>আবার লোড করুন</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

registerSW({ immediate: true });

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
