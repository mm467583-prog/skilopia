import React, { useEffect, useState } from 'react';
import { BookOpenCheck, Lock, Mail, Phone, ShieldCheck, User, GraduationCap } from 'lucide-react';
import { SKILOPIA_LOGO_URL } from '../lib/firebase';
import type { CourseSettings } from '../types/lms';
import { validateRegistrationInput } from '../utils/lmsLogic';

interface AuthViewProps {
  courseSettings: CourseSettings;
  authError: string | null;
  authLoading?: boolean;
  pendingJoinNotice?: string | null;
  onClearError: () => void;
  onLoginEmail: (email: string, password: string) => Promise<void>;
  onRegisterStudent: (input: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    gradeLevel?: string;
    joinRequestNote?: string;
  }) => Promise<void>;
  onLoginGoogle: () => Promise<void>;
  onResetPassword: (email: string) => Promise<boolean>;
}

export function AuthView({
  courseSettings,
  authError,
  authLoading = false,
  pendingJoinNotice,
  onClearError,
  onLoginEmail,
  onRegisterStudent,
  onLoginGoogle,
  onResetPassword,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [gradeLevel, setGradeLevel] = useState(courseSettings.stageName || '');
  const [joinRequestNote, setJoinRequestNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  const isSubmitting = submitting || authLoading;
  const isBusy = isSubmitting || resettingPassword;

  useEffect(() => {
    if (authError) {
      setSubmitting(false);
    }
  }, [authError]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setLocalError(null);
    setResetNotice(null);
    onClearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setLocalError(null);
    setResetNotice(null);
    onClearError();

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setLocalError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
        return;
      }
      setSubmitting(true);
      try {
        await onLoginEmail(email, password);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const validationError = validateRegistrationInput({
      fullName,
      email,
      password,
      phone,
      gradeLevel,
    });
    if (validationError) {
      setLocalError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await onRegisterStudent({
        fullName,
        email,
        password,
        phone,
        gradeLevel,
        joinRequestNote,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (isBusy) return;
    setLocalError(null);
    setResetNotice(null);
    onClearError();
    setSubmitting(true);
    try {
      await onLoginGoogle();
    } catch (error) {
      setLocalError(
        error instanceof Error && error.message
          ? error.message
          : 'تعذر إتمام تسجيل الدخول بحساب Google. حاول مرة أخرى.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (isBusy) return;
    setLocalError(null);
    setResetNotice(null);
    onClearError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError('يرجى كتابة بريدك الإلكتروني أولاً حتى نتمكن من إرسال رابط استعادة كلمة المرور.');
      return;
    }

    setResettingPassword(true);
    try {
      const ok = await onResetPassword(trimmedEmail);
      if (ok) {
        setResetNotice(
          'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني، تحقق من صندوق الوارد والبريد غير المرغوب فيه.'
        );
      }
    } catch {
      setLocalError('تعذر إرسال رابط استعادة كلمة المرور حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setResettingPassword(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-14 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Brand & Course Context Column */}
          <section className="lg:col-span-6 bg-[#1E3A8A] text-white rounded-2xl p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-3.5 bg-white rounded-xl px-4 py-3 mb-8">
                <img
                  src={SKILOPIA_LOGO_URL}
                  alt="شعار منصة سكيلوبيا"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 object-contain"
                />
                <div className="text-right">
                  <div className="text-xl font-extrabold text-[#1E3A8A] leading-tight">
                    Skilopia
                  </div>
                  <div className="text-xs font-semibold text-slate-600">
                    منصة سكيلوبيا التعليمية
                  </div>
                </div>
              </div>

              <p className="text-sm font-semibold text-[#F59000] mb-3">
                {courseSettings.subjectName} · {courseSettings.stageName}
              </p>

              <h1 className="text-3xl sm:text-4xl font-extrabold leading-snug mb-4 text-white">
                تعلّم بخطوات منظمة ومتابعة مستمرة مع {courseSettings.teacherName}
              </h1>

              <p className="text-base text-slate-200 leading-relaxed mb-8">
                {courseSettings.welcomeMessage}
              </p>
            </div>

            <div className="pt-6 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#F59000] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">دروس فيديو محمية</div>
                  <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                    محتوى خاص بالطلاب المعتمدين فقط دون روابط عامة.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BookOpenCheck className="w-5 h-5 text-[#F59000] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">اختبارات ومتابعة فورية</div>
                  <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                    تصحيح تلقائي للأسئلة وحفظ الدرجات وسجل التقدم.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Auth Form Column */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 flex flex-col justify-center">
            <div className="flex items-center justify-center mb-6 lg:hidden">
              <img
                src={SKILOPIA_LOGO_URL}
                alt="شعار سكيلوبيا"
                referrerPolicy="no-referrer"
                className="h-16 w-auto object-contain"
              />
            </div>

            <div className="mb-6">
              <h2 className="text-2xl font-bold text-[#0F172A] mb-1">
                {mode === 'login' ? 'تسجيل الدخول إلى حسابك' : 'إنشاء حساب طالب جديد'}
              </h2>
              <p className="text-sm text-slate-600">
                {mode === 'login'
                  ? 'أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى الدروس والاختبارات.'
                  : 'بعد التسجيل سيتم مراجعة طلبك من قِبل المدرس لتفعيل الدخول للمحتوى.'}
              </p>
            </div>

            {/* Mode Segmented Control */}
            <div
              role="tablist"
              aria-label="نوع العملية"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`py-2.5 px-4 text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-[#1E3A8A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`py-2.5 px-4 text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-[#1E3A8A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                حساب طالب جديد
              </button>
            </div>

            {pendingJoinNotice && (
              <div
                role="status"
                className="mb-5 p-3.5 rounded-lg bg-[#1E3A8A]/10 border border-[#1E3A8A]/25 text-[#1E3A8A] text-sm font-semibold leading-relaxed"
              >
                {pendingJoinNotice}
              </div>
            )}

            {displayError && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
              >
                {displayError}
              </div>
            )}

            {resetNotice && (
              <div
                role="status"
                className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium leading-relaxed"
              >
                {resetNotice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                  >
                    الاسم الكامل للطالب
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: يوسف أحمد محمد"
                      maxLength={100}
                      required
                      className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                >
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    maxLength={200}
                    required
                    className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-left text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type="password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    minLength={6}
                    required
                    className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-left text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                {mode === 'login' && (
                  <div className="mt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => void handleForgotPassword()}
                      disabled={isBusy}
                      className="text-xs font-bold text-[#1E3A8A] hover:text-[#F59000] hover:underline disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {resettingPassword ? 'جاري إرسال الرابط...' : 'نسيت كلمة المرور؟'}
                    </button>
                  </div>
                )}
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="auth-phone"
                      className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                    >
                      رقم الهاتف (اختياري)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-phone"
                        type="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="010xxxxxxxx"
                        maxLength={30}
                        className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-left text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="auth-grade"
                      className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                    >
                      الصف / المرحلة
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-grade"
                        type="text"
                        value={gradeLevel}
                        onChange={(e) => setGradeLevel(e.target.value)}
                        placeholder="مثال: الثالث الثانوي"
                        maxLength={80}
                        className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="auth-join-note"
                      className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                    >
                      رسالة قصيرة للمعلم (اختياري)
                    </label>
                    <input
                      id="auth-join-note"
                      type="text"
                      value={joinRequestNote}
                      onChange={(e) => setJoinRequestNote(e.target.value)}
                      placeholder="مثال: مجموعة الثلاثاء الساعة ٥ مساءً"
                      maxLength={400}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-3 px-6 rounded-lg bg-[#F59000] hover:bg-[#D97E00] disabled:opacity-60 text-[#0F172A] font-extrabold text-sm transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? 'جاري المعالجة...'
                  : mode === 'login'
                    ? 'دخول إلى المنصة'
                    : 'إرسال طلب الانضمام'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>أو</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={isBusy}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-[#0F172A] font-semibold text-sm transition-colors cursor-pointer"
            >
              المتابعة باستخدام حساب Google
            </button>
          </section>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-slate-500">
        جميع الحقوق محفوظة © {new Date().getFullYear()} منصة Skilopia (سكيلوبيا) التعليمية
      </footer>
    </div>
  );
}
