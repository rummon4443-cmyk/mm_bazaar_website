import { Component, type ErrorInfo, type ReactNode } from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error('MM BAZAAR render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#FAFAF8', color: '#142B22', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>পেজটি লোড করা যায়নি</h1>
            <p style={{ fontSize: 14, marginBottom: 18 }}>ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।</p>
            <button type="button" onClick={() => window.location.reload()} style={{ border: 0, borderRadius: 10, padding: '12px 20px', background: '#062F25', color: '#fff', fontWeight: 600 }}>আবার লোড করুন</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

registerSW({immediate: true});

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
