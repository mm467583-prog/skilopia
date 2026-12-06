import React, { useState } from 'react';
import { CheckCircle2, HardDrive, Mail, Save, Send, ShieldCheck } from 'lucide-react';
import type { SkilopiaStore } from '../../hooks/useSkilopiaStore';
import { BOOTSTRAPPED_ADMIN_EMAIL, firebaseProjectConfig } from '../../lib/firebase';

interface TeacherSettingsTabProps {
  store: SkilopiaStore;
}

export function TeacherSettingsTab({ store }: TeacherSettingsTabProps) {
  const [subjectName, setSubjectName] = useState(store.courseSettings.subjectName);
  const [stageName, setStageName] = useState(store.courseSettings.stageName);
  const [teacherName, setTeacherName] = useState(store.courseSettings.teacherName);
  const [welcomeMessage, setWelcomeMessage] = useState(store.courseSettings.welcomeMessage);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailFeedback, setTestEmailFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    setTestEmailFeedback(null);
    try {
      const res = await store.sendTestTeacherEmail();
      setTestEmailFeedback(res);
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    if (subjectName.trim().length < 2 || stageName.trim().length < 2 || teacherName.trim().length < 2) {
      setError('يرجى كتابة اسم المادة والمرحلة الدراسية واسم المدرس بشكل صحيح.');
      return;
    }
    setSaving(true);
    try {
      await store.saveCourseSettings({
        subjectName,
        stageName,
        teacherName,
        welcomeMessage,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">إعدادات المادة وFirebase</h1>
        <p className="text-sm text-slate-600 mt-1">
          خصّص اسم المادة والمرحلة الدراسية الظاهرة للطلاب، وراجع حدود الخطة المجانية لحفظ الفيديوهات.
        </p>
      </div>

      {/* Course Metadata Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
      >
        <h2 className="text-lg font-bold text-[#1E3A8A]">بيانات المادة والمدرس</h2>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            تم حفظ بيانات المادة بنجاح وتحديثها لجميع الطلاب.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-subject" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              اسم المادة الدراسية
            </label>
            <input
              id="set-subject"
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              maxLength={120}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-stage" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              الصف / المرحلة الدراسية
            </label>
            <input
              id="set-stage"
              type="text"
              value={stageName}
              onChange={(e) => setStageName(e.target.value)}
              maxLength={120}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-teacher" className="block text-xs font-bold text-[#0F172A] mb-1.5">
            اسم المدرس
          </label>
          <input
            id="set-teacher"
            type="text"
            value={teacherName}
            onChange={(e) => setTeacherName(e.target.value)}
            maxLength={100}
            required
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <div>
          <label htmlFor="set-welcome" className="block text-xs font-bold text-[#0F172A] mb-1.5">
            رسالة الترحيب في صفحة الدخول
          </label>
          <textarea
            id="set-welcome"
            rows={3}
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
            maxLength={600}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm leading-relaxed"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A] text-sm font-extrabold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
          </button>
        </div>
      </form>

      {/* Teacher Email Join-Request Notifications */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-[#1E3A8A]" />
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                إشعارات طلبات الانضمام على بريد المعلم
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                عند تسجيل أي طالب جديد، يصلك بريد إلكتروني يحتوي على بياناته وزرّي قبول ورفض مباشرين.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={sendingTestEmail}
            onClick={() => void handleSendTestEmail()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#162C6B] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingTestEmail ? 'جاري الإرسال...' : 'إرسال بريد تجريبي لإيميلي'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">البريد المستلم لطلبات الانضمام</p>
            <p dir="ltr" className="text-sm font-extrabold text-[#1E3A8A] mt-1 text-right break-all">
              {store.emailStatus?.teacherEmail || BOOTSTRAPPED_ADMIN_EMAIL}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">حالة خدمة إرسال البريد</p>
            <p
              className={`text-sm font-extrabold mt-1 ${
                store.emailStatus?.configured ? 'text-emerald-700' : 'text-[#D97E00]'
              }`}
            >
              {store.emailStatus?.configured
                ? store.emailStatus.provider === 'smtp'
                  ? 'مُفعّلة عبر خادم SMTP'
                  : 'مُفعّلة عبر Resend'
                : 'بانتظار إضافة بيانات الإرسال في Secrets'}
            </p>
          </div>
        </div>

        {testEmailFeedback && (
          <div
            role={testEmailFeedback.ok ? 'status' : 'alert'}
            className={`p-3.5 rounded-xl border text-xs font-semibold ${
              testEmailFeedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {testEmailFeedback.message}
          </div>
        )}

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed space-y-1.5">
          <p className="font-bold text-[#1E3A8A]">
            كيفية تفعيل الإرسال الفعلي إلى بريد Gmail الخاص بك (مرة واحدة فقط):
          </p>
          <p>
            ١. من إعدادات المشروع (Secrets) أضف المتغيرات التالية: <span dir="ltr" className="font-mono font-bold">SMTP_USER</span> (بريدك على Gmail) و<span dir="ltr" className="font-mono font-bold">SMTP_PASS</span> (كلمة مرور التطبيقات App Password من حساب Google)، أو أضف <span dir="ltr" className="font-mono font-bold">RESEND_API_KEY</span>.
          </p>
          <p>
            ٢. اختيارياً أضف <span dir="ltr" className="font-mono font-bold">TEACHER_EMAIL</span> إذا أردت استلام الطلبات على بريد آخر غير{' '}
            <span dir="ltr" className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>.
          </p>
        </div>
      </section>

      {/* Firebase Spark Free Tier Storage & Bandwidth Reference */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-5 h-5 text-[#1E3A8A]" />
          <h2 className="text-lg font-bold text-[#0F172A]">
            حدود الخطة المجانية (Firebase Spark) للتخزين وبث الفيديوهات
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">مساحة تخزين Storage</p>
            <p className="text-xl font-extrabold text-[#1E3A8A] tabular-nums mt-1">5 GB</p>
            <p className="text-xs text-slate-600 mt-1">مساحة إجمالية للفيديوهات وملفات PDF.</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">نقل البيانات (Download)</p>
            <p className="text-xl font-extrabold text-[#D97E00] tabular-nums mt-1">1 GB / يوم</p>
            <p className="text-xs text-slate-600 mt-1">حوالي 30 GB شهرياً لمشاهدة الطلاب.</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">الاستضافة Hosting</p>
            <p className="text-xl font-extrabold text-[#0F172A] tabular-nums mt-1">10 GB</p>
            <p className="text-xs text-slate-600 mt-1">تخزين الموقع + 360 MB نقل يومي.</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed space-y-1.5">
          <p className="font-bold text-[#1E3A8A] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            نصيحة مهمة لتوفير الباندويث على الخطة المجانية:
          </p>
          <p>
            اضغط الفيديوهات بصيغة MP4 (H.264 بدقة 720p ومعدل بت 800-1200 kbps) قبل الرفع ليصبح حجم حصة مدتها ٢٠ دقيقة حوالي 120–150 ميجابايت فقط، مما يسمح لعدة طلاب بالمشاهدة يومياً ضمن حصة 1 GB اليومية.
          </p>
          <p dir="ltr" className="font-mono text-[11px] text-slate-500 pt-1 text-right">
            Project ID: {firebaseProjectConfig.projectId} · Bucket: {firebaseProjectConfig.storageBucket}
          </p>
        </div>
      </section>
    </div>
  );
}
