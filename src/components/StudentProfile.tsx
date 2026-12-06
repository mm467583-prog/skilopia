import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  MessageSquare,
  Save,
  Trash2,
} from 'lucide-react';
import type { SkilopiaStore } from '../hooks/useSkilopiaStore';
import {
  buildStudentVisualStats,
  formatArabicDate,
  getInitials,
  validateAvatarFile,
  validateProfileUpdateInput,
} from '../utils/lmsLogic';

interface StudentProfileProps {
  store: SkilopiaStore;
  onGoToQuizzes: () => void;
  onGoToLessons: () => void;
}

export function StudentProfile({
  store,
  onGoToQuizzes,
  onGoToLessons,
}: StudentProfileProps) {
  const profile = store.profile;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [gradeLevel, setGradeLevel] = useState(profile?.gradeLevel ?? '');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSuccess, setAvatarSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setPhone(profile.phone || '');
    setGradeLevel(profile.gradeLevel || '');
  }, [profile]);

  const stats = useMemo(
    () =>
      buildStudentVisualStats(
        store.units,
        store.lessons,
        store.myProgress,
        store.attempts,
        store.questions
      ),
    [store.units, store.lessons, store.myProgress, store.attempts, store.questions]
  );

  if (!profile) return null;

  const initials = getInitials(profile.fullName);

  // SVG circular progress ring dimensions
  const ringSize = 148;
  const strokeWidth = 12;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - stats.overallCompletionPct / 100);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const validationError = validateProfileUpdateInput({ fullName, phone, gradeLevel });
    if (validationError) {
      setProfileError(validationError);
      return;
    }

    setSavingProfile(true);
    try {
      await store.updateMyProfile({ fullName, phone, gradeLevel });
      setProfileSuccess('تم حفظ تحديثات ملفك الشخصي بنجاح.');
    } catch {
      setProfileError('تعذر حفظ التغييرات حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setAvatarError(null);
    setAvatarSuccess(null);

    const fileError = validateAvatarFile(file);
    if (fileError) {
      setAvatarError(fileError);
      return;
    }

    setUploadingAvatar(true);
    setUploadPercent(0);
    try {
      await store.uploadMyAvatar(file, (pct) => setUploadPercent(pct));
      setAvatarSuccess('تم تحديث صورة العرض بنجاح.');
    } catch {
      setAvatarError('تعذر رفع الصورة حالياً. تأكد من الاتصال وحاول مجدداً.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError(null);
    setAvatarSuccess(null);
    setRemovingAvatar(true);
    try {
      await store.removeMyAvatar();
      setAvatarSuccess('تمت إزالة صورة العرض واستعادة الأحرف الأولى.');
    } catch {
      setAvatarError('تعذر إزالة الصورة حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setRemovingAvatar(false);
    }
  };

  const hasAvatar = Boolean(store.avatarPreviewUrl);

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-500 mb-1">
            {store.courseSettings.subjectName} · {store.courseSettings.stageName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
            الملف الشخصي وإحصائيات التعلم
          </h1>
        </div>
        <p className="text-xs font-medium text-slate-500">
          عضو منذ {formatArabicDate(profile.createdAt)} · حساب معتمد
        </p>
      </div>

      {/* Profile Identity Header Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative w-24 h-24 sm:w-26 sm:h-26 shrink-0">
              {hasAvatar ? (
                <img
                  src={store.avatarPreviewUrl!}
                  alt={`صورة العرض الخاصة بالطالب ${profile.fullName}`}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 sm:w-26 sm:h-26 rounded-full object-cover border-2 border-slate-200 bg-slate-100"
                />
              ) : (
                <div
                  aria-label={`الأحرف الأولى للطالب ${profile.fullName}`}
                  className="w-24 h-24 sm:w-26 sm:h-26 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center text-3xl font-extrabold select-none border-2 border-[#1E3A8A]/20"
                >
                  {initials}
                </div>
              )}
            </div>

            <div className="space-y-1.5 min-w-0">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] break-words">
                {profile.fullName}
              </h2>
              <p className="text-sm text-slate-600 break-all text-right" dir="ltr">
                {profile.email}
              </p>
              <p className="text-xs text-slate-500">
                {profile.gradeLevel ? profile.gradeLevel : store.courseSettings.stageName}
                {profile.phone ? (
                  <>
                    {' · '}
                    <span dir="ltr" className="tabular-nums">
                      {profile.phone}
                    </span>
                  </>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarSelected}
              aria-label="تغيير صورة العرض"
              className="sr-only"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={uploadingAvatar || removingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#162C6B] disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                {uploadingAvatar ? `جاري الرفع (${uploadPercent}%)...` : 'تغيير صورة العرض'}
              </button>

              {hasAvatar && (
                <button
                  type="button"
                  disabled={uploadingAvatar || removingAvatar}
                  onClick={() => void handleRemoveAvatar()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 hover:border-red-300 hover:bg-red-50 text-slate-700 hover:text-red-700 disabled:opacity-60 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" />
                  {removingAvatar ? 'جاري الإزالة...' : 'إزالة الصورة'}
                </button>
              )}
            </div>

            <p className="text-xs text-slate-500">
              صيغ JPG أو PNG أو WebP · بحد أقصى 2 ميجابايت
            </p>

            {uploadingAvatar && (
              <div className="w-full sm:w-56 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-[#F59000] rounded-full transition-all duration-150"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            )}

            {avatarError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {avatarError}
              </p>
            )}
            {avatarSuccess && (
              <p className="text-xs font-semibold text-emerald-700">{avatarSuccess}</p>
            )}
          </div>
        </div>
      </section>

      {/* Main Content Grid: Edit Form + Visual Learning Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Edit Profile Form (5 cols) */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-lg font-bold text-[#0F172A]">تحديث البيانات الشخصية</h2>
            <p className="text-xs text-slate-500 mt-1">
              يظهر اسمك الكامل للمدرس في سجل الحضور والدرجات وقسم الأسئلة.
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-full-name"
                className="block text-sm font-bold text-[#0F172A]"
              >
                الاسم الكامل
              </label>
              <input
                id="profile-full-name"
                name="fullName"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setProfileError(null);
                  setProfileSuccess(null);
                }}
                maxLength={100}
                placeholder="اكتب اسمك الثلاثي"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-grade-level"
                className="block text-sm font-bold text-[#0F172A]"
              >
                الصف / المرحلة الدراسية
              </label>
              <input
                id="profile-grade-level"
                name="gradeLevel"
                type="text"
                value={gradeLevel}
                onChange={(e) => {
                  setGradeLevel(e.target.value);
                  setProfileError(null);
                  setProfileSuccess(null);
                }}
                maxLength={80}
                placeholder="مثال: الصف الثالث الثانوي"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-phone"
                className="block text-sm font-bold text-[#0F172A]"
              >
                رقم الهاتف (اختياري)
              </label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setProfileError(null);
                  setProfileSuccess(null);
                }}
                maxLength={30}
                placeholder="01000000000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-right text-[#0F172A] tabular-nums focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-email-readonly"
                className="block text-sm font-bold text-slate-600"
              >
                البريد الإلكتروني (غير قابل للتعديل)
              </label>
              <input
                id="profile-email-readonly"
                type="email"
                dir="ltr"
                value={profile.email}
                readOnly
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-right text-slate-500 cursor-not-allowed"
              />
            </div>

            {profileError && (
              <p
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
              >
                {profileError}
              </p>
            )}

            {profileSuccess && (
              <p
                role="status"
                className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800"
              >
                {profileSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F59000] hover:bg-[#D97E00] disabled:opacity-60 text-[#0F172A] text-sm font-extrabold transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'جاري حفظ التغييرات...' : 'حفظ التغييرات'}
            </button>
          </form>
        </section>

        {/* Visual Learning Statistics (7 cols) */}
        <section className="lg:col-span-7 space-y-6">
          {/* Overall Completion Ring + Core Metrics */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">إحصائيات التعلم المرئية</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ملخص مرئي لإنجازك في الدروس وساعات المذاكرة والاختبارات.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToLessons}
                className="text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer whitespace-nowrap"
              >
                متابعة الدروس
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {/* SVG Circular Progress Ring */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center py-2">
                <div className="relative" style={{ width: ringSize, height: ringSize }}>
                  <svg
                    width={ringSize}
                    height={ringSize}
                    viewBox={`0 0 ${ringSize} ${ringSize}`}
                    role="img"
                    aria-label={`نسبة إنجاز المنهج ${stats.overallCompletionPct} بالمائة`}
                    className="-rotate-90"
                  >
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth={strokeWidth}
                    />
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      stroke={stats.overallCompletionPct === 100 ? '#10B981' : '#1E3A8A'}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-extrabold text-[#1E3A8A] tabular-nums">
                      {stats.overallCompletionPct}%
                    </span>
                    <span className="text-xs font-semibold text-slate-500 mt-0.5">
                      إتمام المنهج
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3 tabular-nums">
                  أكملت {stats.completedLessonsCount} من أصل {stats.totalLessonsCount} درس
                </p>
              </div>

              {/* 4 Compact Stat Cards */}
              <div className="sm:col-span-7 grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                    <span>الدروس المكتملة</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#0F172A] tabular-nums">
                    {stats.completedLessonsCount}{' '}
                    <span className="text-xs font-semibold text-slate-500">
                      / {stats.totalLessonsCount}
                    </span>
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                    <Clock className="w-4 h-4 text-[#D97E00] shrink-0" />
                    <span>دقائق الشرح المنجزة</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#0F172A] tabular-nums">
                    {stats.completedMinutes}{' '}
                    <span className="text-xs font-semibold text-slate-500">
                      / {stats.totalMinutes} د
                    </span>
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                    <Award className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                    <span>متوسط الاختبارات</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#0F172A] tabular-nums">
                    {stats.quizStats.averagePct !== null ? `${stats.quizStats.averagePct}%` : '—'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {stats.quizStats.bestPct !== null
                      ? `أعلى درجة: ${stats.quizStats.bestPct}%`
                      : 'لا توجد محاولات بعد'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                    <MessageSquare className="w-4 h-4 text-[#D97E00] shrink-0" />
                    <span>أسئلتي للمدرس</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#0F172A] tabular-nums">
                    {stats.questionsStats.total}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {stats.questionsStats.answered} تم الرد · {stats.questionsStats.open} قيد الانتظار
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Unit-by-Unit Mastery Horizontal Bars */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0F172A]">تقدمك في الوحدات الدراسية</h3>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {stats.unitBreakdown.length} وحدات
              </span>
            </div>

            {stats.unitBreakdown.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">
                <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                لا توجد وحدات منشورة لعرض تقدمها بعد.
              </div>
            ) : (
              <div className="space-y-4">
                {stats.unitBreakdown.map((unit) => (
                  <div key={unit.unitId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-bold text-[#0F172A] truncate">{unit.unitTitle}</span>
                      <span className="text-xs font-bold text-[#1E3A8A] tabular-nums whitespace-nowrap shrink-0">
                        {unit.completedCount} / {unit.totalCount} دروس · {unit.percentage}%
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          unit.percentage === 100 ? 'bg-emerald-600' : 'bg-[#F59000]'
                        }`}
                        style={{ width: `${unit.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quiz Performance Visual Bar Chart */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">تطور درجات الاختبارات</h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {stats.quizStats.totalAttempts > 0
                    ? `${stats.quizStats.totalAttempts} محاولة مسجلة · نسبة النجاح ${stats.quizStats.passRatePct}%`
                    : 'أدِّ اختبارك الأول ليظهر رسم الأداء هنا.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToQuizzes}
                className="text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer whitespace-nowrap"
              >
                فتح الاختبارات
              </button>
            </div>

            {stats.quizStats.recentAttempts.length === 0 ? (
              <div className="py-8 px-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-600">
                  لم تقم بأي محاولة اختبار بعد.
                </p>
                <button
                  type="button"
                  onClick={onGoToQuizzes}
                  className="px-4 py-2 rounded-lg bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  ابدأ أول اختبار الآن
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end pt-2">
                {stats.quizStats.recentAttempts.map((att) => {
                  const barHeight = Math.max(14, Math.round((att.percentage / 100) * 128));
                  return (
                    <div
                      key={att.id}
                      className="flex flex-col items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <span className="text-xs font-extrabold text-[#0F172A] tabular-nums">
                        {att.percentage}%
                      </span>
                      <div className="w-full h-32 flex items-end justify-center">
                        <div
                          className={`w-10 rounded-t-lg ${
                            att.passed ? 'bg-[#1E3A8A]' : 'bg-[#F59000]'
                          }`}
                          style={{ height: `${barHeight}px` }}
                          aria-label={`${att.quizTitle}: ${att.percentage}%`}
                        />
                      </div>
                      <div className="text-center w-full space-y-0.5">
                        <p
                          className={`text-[11px] font-bold ${
                            att.passed ? 'text-emerald-700' : 'text-[#D97E00]'
                          }`}
                        >
                          {att.passed ? 'ناجح' : 'للمراجعة'}
                        </p>
                        <p
                          className="text-[11px] font-semibold text-slate-700 truncate"
                          title={att.quizTitle}
                        >
                          {att.quizTitle}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {formatArabicDate(att.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
