import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع أثناء عرض الواجهة.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('AlaMizan ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-dvh bg-[#0B0B0D] text-[#F7F3E8] flex items-center justify-center p-6"
        >
          <div className="gold-surface-card max-w-lg w-full rounded-2xl p-8 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#D4AF37]/12 border border-[#D4AF37]/40 flex items-center justify-center text-[#F0CB68]">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="font-display text-3xl gold-text-foil">تعذّر إكمال العرض مؤقتاً</h1>
            <p className="text-sm text-[#B8B1A1] leading-relaxed">
              بيانات قضاياك محفوظة محلياً داخل الجهاز ولم تتأثر. يمكنك إعادة تحميل الصفحة للاستمرار.
            </p>
            <p className="text-xs text-[#9E9788] bg-black/40 border border-[#D4AF37]/15 rounded-lg p-3 break-words font-mono">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="gold-btn-metallic inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة تحميل آل ميزان</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
