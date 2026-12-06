import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let friendly = 'حدث خطأ غير متوقع في الاتصال بقاعدة البيانات أو تحميل الصفحة.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error && parsed.error.includes('permission')) {
        friendly = 'ليست لديك صلاحية الوصول لهذا المورد حالياً. تأكد من تفعيل البريد وموافقة المدرس.';
      } else if (parsed.error && parsed.error.includes('Quota exceeded')) {
        friendly = 'تم تجاوز الحد اليومي المجاني لقاعدة البيانات. سيتم تجديد الحصة غداً.';
      }
    } catch {
      if (error.message) {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-[#D97E00] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#0F172A] mb-2">تعذر إكمال العملية</h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A8A] text-white text-sm font-semibold hover:bg-[#162C6B] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
