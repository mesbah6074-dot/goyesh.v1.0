import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'خطای غیرمنتظره‌ای در بارگذاری رخ داد.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Guyesh-Nameh ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF8F3] text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-8 text-right space-y-5">
            <h1 className="text-2xl font-bold text-[#1C1917]">اختلالی در نمایش صفحه پیش آمد</h1>
            <p className="text-sm text-[#57534E] leading-7">
              متاسفانه در ارتباط با پایگاه داده یا نمایش بخش فعلی خطایی رخ داده است. می‌توانید صفحه را بازنشانی کنید.
            </p>
            <div className="text-xs text-[#A34832] bg-[#FBF8F3] border border-[#E5DDD0] rounded-lg p-3 overflow-x-auto dir-ltr text-left">
              {this.state.message.slice(0, 260)}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0E6B74] text-white text-sm font-medium hover:bg-[#0A535A] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>بازنشانی صفحه</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
