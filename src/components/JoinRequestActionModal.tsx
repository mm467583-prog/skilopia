import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MailCheck,
  ShieldAlert,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type { SkilopiaStore } from '../hooks/useSkilopiaStore';
import type { ApprovalStatus, UserProfile, VerifiedJoinActionPayload } from '../types/lms';
import type { ParsedJoinActionQuery } from '../utils/lmsLogic';

export interface StudentStatusConfirmation {
  student: UserProfile;
  action: 'approved' | 'rejected';
}

type JoinRequestActionModalProps =
  | {
      query: ParsedJoinActionQuery;
      store: SkilopiaStore;
      onClose: () => void;
      confirmation?: never;
    }
  | {
      confirmation: StudentStatusConfirmation;
      store: SkilopiaStore;
      onClose: () => void;
      query?: never;
    };

export function JoinRequestActionModal(props: JoinRequestActionModalProps) {
  if (props.confirmation) {
    return (
      <StudentStatusConfirmModal
        confirmation={props.confirmation}
        store={props.store}
        onClose={props.onClose}
      />
    );
  }
  return <EmailLinkJoinModal query={props.query} store={props.store} onClose={props.onClose} />;
}

function StudentStatusConfirmModal({
  confirmation,
  store,
  onClose,
}: {
  confirmation: StudentStatusConfirmation;
  store: SkilopiaStore;
  onClose: () => void;
}) {
  const { student, action } = confirmation;
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isApprove = action === 'approved';
  const wasApproved = student.status === 'approved';

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await store.updateStudentStatus(student.uid, action);
      onClose();
    } catch {
      setActionError('تعذر تنفيذ القرار حالياً. تأكد من اتصالك ثم حاول مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isApprove ? `تأكيد الموافقة على ${student.fullName}` : `تأكيد رفض ${student.fullName}`}
      className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-7 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isApprove ? 'bg-[#1E3A8A]/10 text-[#1E3A8A]' : 'bg-red-50 text-red-700'
              }`}
            >
              {isApprove ? <UserCheck className="w-5 h-5" /> : <UserX className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                {isApprove ? 'تأكيد الموافقة على الطالب' : 'تأكيد رفض الطالب'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isApprove ? 'منح صلاحية الوصول إلى محتوى المنصة' : 'منع الوصول إلى محتوى المنصة'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="إغلاق نافذة التأكيد"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">اسم الطالب</span>
            <span className="font-bold text-[#0F172A]">{student.fullName}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">البريد الإلكتروني</span>
            <span dir="ltr" className="font-medium text-[#0F172A]">
              {student.email}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">الإجراء المطلوب</span>
            <span className={`font-bold ${isApprove ? 'text-[#1E3A8A]' : 'text-red-700'}`}>
              {isApprove ? 'موافقة (اعتماد الحساب)' : 'رفض الحساب'}
            </span>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          {isApprove
            ? `هل أنت متأكد من الموافقة على الطالب «${student.fullName}»؟ سيتمكن بعد التأكيد من الدخول إلى جميع الدروس والاختبارات المنشورة.`
            : wasApproved
              ? `الطالب «${student.fullName}» معتمد حالياً. هل أنت متأكد من رفضه وإيقاف صلاحية دخوله إلى الدروس والاختبارات؟`
              : `هل أنت متأكد من رفض طلب الطالب «${student.fullName}»؟ لن يتمكن من الدخول إلى محتوى المنصة.`}
        </p>

        {actionError && (
          <p
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
          >
            {actionError}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            aria-label={isApprove ? `تأكيد الموافقة على ${student.fullName}` : `تأكيد رفض ${student.fullName}`}
            className={`px-5 py-2.5 rounded-xl text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
              isApprove
                ? 'bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A]'
                : 'bg-red-700 hover:bg-red-800 text-white'
            }`}
          >
            {submitting ? 'جاري التنفيذ...' : 'تأكيد'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EmailLinkJoinModal({
  query,
  store,
  onClose,
}: {
  query: ParsedJoinActionQuery;
  store: SkilopiaStore;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [verifiedData, setVerifiedData] = useState<VerifiedJoinActionPayload | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<ApprovalStatus | null>(null);
  const [completedDecision, setCompletedDecision] = useState<ApprovalStatus | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setVerifyError(null);

    void (async () => {
      const result = await store.verifyJoinActionLink(query.studentId, query.token);
      if (!active) return;
      if (result.valid) {
        setVerifiedData({
          ...result,
          action: query.action,
        });
      } else {
        setVerifyError(result.error);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [query.action, query.studentId, query.token, store.verifyJoinActionLink]);

  const liveStudent = store.students.find((s) => s.uid === query.studentId) ?? null;

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    setSubmitting(decision);
    setActionError(null);
    try {
      await store.updateStudentStatus(query.studentId, decision);
      setCompletedDecision(decision);
    } catch {
      setActionError('تعذر تنفيذ القرار حالياً. تأكد من اتصالك ثم حاول مجدداً.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مراجعة طلب انضمام طالب من البريد الإلكتروني"
      className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center shrink-0">
              <MailCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                قرار طلب انضمام طالب
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                تم فتح الطلب من رسالة البريد الإلكتروني الخاصة بالمعلم
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة طلب الانضمام"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#1E3A8A]" />
            <p className="text-sm font-semibold text-slate-600">
              جاري التحقق من أمان رابط طلب الانضمام...
            </p>
          </div>
        ) : verifyError || !verifiedData ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
            >
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <p>{verifyError || 'الرابط غير صالح أو منتهي الصلاحية.'}</p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
              >
                متابعة إلى قائمة الطلاب
              </button>
            </div>
          </div>
        ) : completedDecision ? (
          <div className="space-y-5 text-center py-4">
            <div
              className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
                completedDecision === 'approved'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {completedDecision === 'approved' ? (
                <CheckCircle2 className="w-7 h-7" />
              ) : (
                <UserX className="w-7 h-7" />
              )}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-[#0F172A]">
                {completedDecision === 'approved'
                  ? `تم قبول الطالب ${verifiedData.studentName} بنجاح`
                  : `تم رفض طلب الطالب ${verifiedData.studentName}`}
              </h3>
              <p className="text-sm text-slate-600">
                {completedDecision === 'approved'
                  ? 'يمكن للطالب الآن الدخول إلى جميع الدروس والاختبارات المنشورة.'
                  : 'تم تحديث حالة الطلب إلى مرفوض ومنع الوصول للمحتوى.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#162C6B] text-white text-sm font-bold cursor-pointer"
            >
              العودة إلى لوحة التحكم
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">اسم الطالب</span>
                <span className="font-bold text-[#0F172A]">
                  {liveStudent?.fullName || verifiedData.studentName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">البريد الإلكتروني</span>
                <span dir="ltr" className="font-medium text-[#0F172A]">
                  {liveStudent?.email || verifiedData.studentEmail}
                </span>
              </div>
              {(liveStudent?.gradeLevel || verifiedData.studentGradeLevel) && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">الصف / المرحلة</span>
                  <span className="font-medium text-[#0F172A]">
                    {liveStudent?.gradeLevel || verifiedData.studentGradeLevel}
                  </span>
                </div>
              )}
              {(liveStudent?.phone || verifiedData.studentPhone) && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">رقم الهاتف</span>
                  <span dir="ltr" className="font-medium text-[#0F172A] tabular-nums">
                    {liveStudent?.phone || verifiedData.studentPhone}
                  </span>
                </div>
              )}
              {liveStudent && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">الحالة الحالية</span>
                  <span
                    className={`font-bold ${
                      liveStudent.status === 'approved'
                        ? 'text-emerald-700'
                        : liveStudent.status === 'rejected'
                          ? 'text-red-700'
                          : 'text-[#D97E00]'
                    }`}
                  >
                    {liveStudent.status === 'approved'
                      ? 'معتمد بالفعل'
                      : liveStudent.status === 'rejected'
                        ? 'مرفوض حالياً'
                        : 'بانتظار الموافقة'}
                  </span>
                </div>
              )}
              {(liveStudent?.joinRequestNote || verifiedData.joinRequestNote) && (
                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-bold text-slate-500 mb-1">رسالة الطالب:</p>
                  <p className="text-sm text-[#0F172A] leading-relaxed">
                    {liveStudent?.joinRequestNote || verifiedData.joinRequestNote}
                  </p>
                </div>
              )}
            </div>

            {actionError && (
              <p
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
              >
                {actionError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => void handleDecision('approved')}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                  verifiedData.action === 'reject'
                    ? 'border border-[#1E3A8A] bg-white hover:bg-slate-50 text-[#1E3A8A]'
                    : 'bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A]'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                {submitting === 'approved' ? 'جاري القبول...' : 'تأكيد قبول الطالب'}
              </button>

              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => void handleDecision('rejected')}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                  verifiedData.action === 'reject'
                    ? 'bg-red-700 hover:bg-red-800 text-white'
                    : 'border border-red-300 bg-white hover:bg-red-50 text-red-700'
                }`}
              >
                <UserX className="w-4 h-4" />
                {submitting === 'rejected' ? 'جاري الرفض...' : 'تأكيد رفض الطلب'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
