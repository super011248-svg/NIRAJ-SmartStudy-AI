import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught error:', error);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  handleResetCacheAndReload = async () => {
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      }
      if ('caches' in window && window.caches.keys) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => false)));
      }
    } catch {
      // ignore
    }
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#040711] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0f172a] border border-slate-800 rounded-3xl p-8 text-center shadow-xl space-y-4">
            <div className="w-16 h-16 mx-auto bg-red-900/30 text-red-400 rounded-2xl flex items-center justify-center">
              <AlertTriangle size={32} />
            </div>
            <h2 className="text-xl font-black">Something went wrong</h2>
            <p className="text-sm text-slate-400">
              We hit a snag loading your study workspace. Please try refreshing the page.
            </p>
            {this.state.message && (
              <p className="text-xs text-slate-500 break-words bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-2">
                {this.state.message}
              </p>
            )}
            <div className="space-y-2.5 pt-1">
              <button
                onClick={this.handleReload}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors"
              >
                <RefreshCw size={18} />
                Reload App
              </button>
              <button
                onClick={() => void this.handleResetCacheAndReload()}
                className="w-full py-2.5 bg-slate-800 text-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-700 transition-colors"
              >
                Reset Cache &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
