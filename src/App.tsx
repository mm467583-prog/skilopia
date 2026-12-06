import { useCallback, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PendingView } from './components/PendingView';
import { StudentDashboard } from './components/StudentDashboard';
import { TeacherDashboard } from './components/TeacherDashboard';
import { useSkilopiaStore } from './hooks/useSkilopiaStore';
import { parseJoinActionParams, type ParsedJoinActionQuery } from './utils/lmsLogic';

function SkilopiaAppContent() {
  const store = useSkilopiaStore();
  const [pendingJoinAction, setPendingJoinAction] = useState<ParsedJoinActionQuery | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseJoinActionParams(window.location.search);
  });

  const clearPendingJoinAction = useCallback(() => {
    setPendingJoinAction(null);
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('joinAction');
    url.searchParams.delete('studentId');
    url.searchParams.delete('token');
    window.history.replaceState({}, '', url.pathname + (url.search || ''));
  }, []);

  if (store.loadingAuth) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1E3A8A] mb-3" />
        <p className="text-sm font-semibold text-slate-600">جاري تحميل منصة سكيلوبيا...</p>
      </div>
    );
  }

  if (!store.profile) {
    const pendingNotice = pendingJoinAction
      ? pendingJoinAction.action === 'approve'
        ? 'وصلت من رابط قبول طالب عبر البريد الإلكتروني — سجّل الدخول بحساب المعلم لتأكيد الموافقة.'
        : pendingJoinAction.action === 'reject'
          ? 'وصلت من رابط رفض طالب عبر البريد الإلكتروني — سجّل الدخول بحساب المعلم لتأكيد القرار.'
          : 'وصلت من رابط طلب انضمام طالب عبر البريد الإلكتروني — سجّل الدخول بحساب المعلم لمراجعة الطلب.'
      : null;

    return (
      <AuthView
        courseSettings={store.courseSettings}
        authError={store.authError}
        authLoading={store.authSubmitting}
        pendingJoinNotice={pendingNotice}
        onClearError={store.clearAuthError}
        onLoginEmail={store.loginWithEmail}
        onRegisterStudent={store.registerStudent}
        onLoginGoogle={store.loginWithGoogle}
        onResetPassword={store.resetPassword}
      />
    );
  }

  if (store.profile.role === 'teacher' && store.profile.status === 'approved' && store.emailVerified) {
    return (
      <TeacherDashboard
        store={store}
        pendingJoinAction={pendingJoinAction}
        onClearPendingJoinAction={clearPendingJoinAction}
      />
    );
  }

  if (store.profile.status !== 'approved' || !store.emailVerified) {
    return (
      <PendingView
        profile={store.profile}
        emailVerified={store.emailVerified}
        courseSettings={store.courseSettings}
        lastJoinRequestResult={store.lastJoinRequestResult}
        onSendJoinRequestEmail={store.sendJoinRequestEmail}
        onResendVerification={store.resendVerificationEmail}
        onRefreshVerification={store.refreshVerificationStatus}
        onLogout={store.logout}
      />
    );
  }

  return <StudentDashboard store={store} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <SkilopiaAppContent />
    </ErrorBoundary>
  );
}
