import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LogOut,
  MailCheck,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react';
import { SKILOPIA_LOGO_URL } from '../lib/firebase';
import type {
  CourseSettings,
  JoinRequestNotifyResult,
  UserProfile,
} from '../types/lms';
import { validateJoinRequestNote } from '../utils/lmsLogic';

interface PendingViewProps {
  profile: UserProfile;
  emailVerified: boolean;
  courseSettings: CourseSettings;
  lastJoinRequestResult: JoinRequestNotifyResult | null;
  onSendJoinRequestEmail: (note?: string) => Promise<JoinRequestNotifyResult>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<boolean>;
  onLogout: () => Promise<void>;
}

export function PendingView({
  profile,
  emailVerified,
  courseSettings,
  lastJoinRequestResult,
  onSendJoinRequestEmail,
  onResendVerification,
  onRefreshVerification,
  onLogout,
}: PendingViewProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [joinNote, setJoinNote] = useState(profile.joinRequestNote ?? '');
  const [sendingJoinEmail, setSendingJoinEmail] = useState(false);
  const [joinResult, setJoinResult] = useState<JoinRequestNotifyResult | null>(
    lastJoinRequestResult
  );
  const [joinError, setJoinError] = useState<string | null>(null);

  const isRejected = profile.status === 'rejected';

  const handleResend = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await onResendVerification();
      setNotice(
        'تم إرسال رابط التفعيل إلى بريدك الإلكتروني. يرجى مراجعة البريد الوارد أو الرسائل غير المرغوب فيها.'
      );
    } catch {
      setNotice('يرجى الانتظار دقيقة قبل إعادة إرسال رابط التفعيل.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const ok = await onRefreshVerification();
      setNotice(
        ok
          ? 'تم التحقق من بريدك الإلكتروني بنجاح! بانتظار موافقة المدرس.'
          : 'لم يتم تأكيد البريد الإلكتروني بعد. يرجى الضغط على الرابط المرسل إلى بريدك.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendJoinRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);

    const validationError = validateJoinRequestNote(joinNote);
    if (validationError) {
      setJoinError(validationError);
      return;
    }

    setSendingJoinEmail(true);
    try {
      const res = await onSendJoinRequestEmail(joinNote);
      setJoinResult(res);
      if (!res.ok) {
        setJoinError(res.message);
      }
    } catch {
      setJoinError('تعذر إرسال طلب الانضمام إلى بريد المعلم حالياً. حاول مجدداً.');
    } finally {
      setSendingJoinEmail(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-7 sm:p-10 text-center">
        <img
          src={SKILOPIA_LOGO_URL}
          alt="شعار سكيلوبيا"
          referrerPolicy="no-referrer"
          className="h-16 w-auto object-contain mx-auto mb-6"
        />

        <div
          className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-5 ${
            isRejected ? 'bg-red-50 text-red-700' : 'bg-[#1E3A8A]/10 text-[#1E3A8A]'
          }`}
        >
          {isRejected ? <XCircle className="w-7 h-7" /> : <Clock className="w-7 h-7" />}
        </div>

        <h1 className="text-2xl font-extrabold text-[#0F172A] mb-2">
          {isRejected ? 'تم رفض طلب الانضمام' : 'حسابك بانتظار موافقة المدرس'}
        </h1>

        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          {isRejected
            ? `عذراً يا ${profile.fullName}، لم يتم قبول طلب انضمامك إلى مادة ${courseSettings.subjectName}. يرجى التواصل مع ${courseSettings.teacherName} لمزيد من التفاصيل.`
            : `أهلاً بك يا ${profile.fullName}. تم تسجيل حسابك بنجاح، ولا يمكن فتح الدروس أو الفيديوهات إلا بعد موافقة ${courseSettings.teacherName}.`}
        </p>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-right text-sm space-y-2 mb-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">البريد الإلكتروني</span>
            <span dir="ltr" className="font-medium text-[#0F172A]">
              {profile.email}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">حالة الطلب</span>
            <span
              className={`font-bold ${
                isRejected ? 'text-red-700' : 'text-[#D97E00]'
              }`}
            >
              {isRejected ? 'مرفوض' : 'قيد المراجعة'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">تأكيد البريد الإلكتروني</span>
            <span
              className={`font-bold ${
                emailVerified ? 'text-emerald-700' : 'text-[#D97E00]'
              }`}
            >
              {emailVerified ? 'مُفعّل' : 'بانتظار التفعيل'}
            </span>
          </div>
        </div>

        {/* Send / Resend Join Request to Teacher's Email */}
        {!isRejected && (
          <form
            onSubmit={handleSendJoinRequest}
            className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 text-right space-y-3 mb-6"
          >
            <div>
              <h2 className="text-sm font-extrabold text-[#1E3A8A]">
                إرسال طلب الانضمام إلى بريد المعلم
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                سيصل طلبك مباشرةً إلى بريد {courseSettings.teacherName} مع أزرار فورية لقبول أو رفض الطلب.
              </p>
            </div>

            <div>
              <label
                htmlFor="pending-join-note"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                رسالة تعريفية قصيرة للمعلم (اختياري)
              </label>
              <textarea
                id="pending-join-note"
                rows={2}
                maxLength={400}
                value={joinNote}
                onChange={(e) => {
                  setJoinNote(e.target.value);
                  setJoinError(null);
                }}
                placeholder="مثال: اسمي ومجموعتي أو رقم ولي الأمر لتسريع القبول..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
              />
            </div>

            {joinError && (
              <p
                role="alert"
                className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
              >
                {joinError}
              </p>
            )}

            {joinResult?.ok && !joinError && (
              <div
                role="status"
                className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{joinResult.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={sendingJoinEmail}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F59000] hover:bg-[#D97E00] disabled:opacity-60 text-[#0F172A] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {sendingJoinEmail
                ? 'جاري إرسال الطلب إلى بريد المعلم...'
                : joinResult?.ok
                  ? 'إعادة إرسال طلب الانضمام لبريد المعلم'
                  : 'إرسال طلب الانضمام لبريد المعلم الآن'}
            </button>
          </form>
        )}

        {!isRejected && !emailVerified && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-right mb-6">
            <div className="flex items-start gap-2.5 text-sm text-[#0F172A]">
              <MailCheck className="w-5 h-5 text-[#D97E00] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold mb-1">خطوة مطلوبة لتأمين حسابك</p>
                <p className="text-xs text-slate-700 leading-relaxed mb-3">
                  يرجى فتح بريدك الإلكتروني والضغط على رابط التفعيل حتى تتمكن من دخول الدروس فور موافقة المدرس.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold hover:bg-[#162C6B] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    تحققت من التفعيل
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResend}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    إعادة إرسال الرابط
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {notice && (
          <p className="text-xs font-medium text-[#1E3A8A] mb-5">{notice}</p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isRejected && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#162C6B] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              تحديث حالة الطلب
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            تسجيل الخروج
          </button>
        </div>
      </div>
    </div>
  );
}
