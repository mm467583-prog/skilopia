import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  FileText,
  HelpCircle,
  Loader2,
  MessageSquare,
  Pin,
  PlayCircle,
  Send,
} from 'lucide-react';
import type { SkilopiaStore } from '../hooks/useSkilopiaStore';
import type { Lesson, Quiz } from '../types/lms';
import {
  calculateStudentProgress,
  formatArabicDate,
  formatFileSize,
  getInitials,
  validateQuestionInput,
} from '../utils/lmsLogic';
import { ProtectedVideoPlayer } from './ProtectedVideoPlayer';
import { QuizRunner } from './QuizRunner';
import { StudentProfile } from './StudentProfile';
import { TopHeader, type NavItem } from './TopHeader';

type StudentTab = 'overview' | 'lessons' | 'quizzes' | 'comms' | 'profile';
type StudentCommsSubTab = 'announcements' | 'questions';

interface StudentDashboardProps {
  store: SkilopiaStore;
}

export function StudentDashboard({ store }: StudentDashboardProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>('overview');
  const [commsSubTab, setCommsSubTab] = useState<StudentCommsSubTab>('announcements');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  // Lesson Q&A form state
  const [questionText, setQuestionText] = useState('');
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [questionSuccess, setQuestionSuccess] = useState<string | null>(null);
  const [sendingQuestion, setSendingQuestion] = useState(false);
  const [downloadingPath, setDownloadingPath] = useState<string | null>(null);
  const [downloadErrors, setDownloadErrors] = useState<Record<string, string>>({});

  const summary = useMemo(
    () =>
      calculateStudentProgress(
        store.units,
        store.lessons,
        store.myProgress,
        store.attempts
      ),
    [store.units, store.lessons, store.myProgress, store.attempts]
  );

  const completedSet = useMemo(
    () => new Set(store.myProgress?.completedLessonIds ?? []),
    [store.myProgress]
  );

  const activeLesson: Lesson | null = useMemo(() => {
    if (selectedLessonId) {
      const found = store.lessons.find((l) => l.id === selectedLessonId);
      if (found) return found;
    }
    return summary.continueLesson ?? store.lessons[0] ?? null;
  }, [selectedLessonId, store.lessons, summary.continueLesson]);

  const lessonsByUnit = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    for (const unit of store.units) {
      map.set(unit.id, []);
    }
    for (const lesson of store.lessons) {
      const list = map.get(lesson.unitId);
      if (list) list.push(lesson);
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [store.units, store.lessons]);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'الرئيسية' },
    { id: 'lessons', label: 'الدروس' },
    { id: 'quizzes', label: 'الاختبارات' },
    {
      id: 'comms',
      label: 'الإعلانات والأسئلة',
      count: store.announcements.length + store.questions.length,
    },
    { id: 'profile', label: 'الملف الشخصي' },
  ];

  const openLesson = (lesson: Lesson) => {
    setSelectedLessonId(lesson.id);
    setActiveTab('lessons');
    setActiveQuiz(null);
    setQuestionError(null);
    setQuestionSuccess(null);
    setDownloadErrors({});
    setExpandedUnits((prev) => ({ ...prev, [lesson.unitId]: true }));
    void store.recordLessonVisit(lesson);
  };

  const toggleUnit = (unitId: string) => {
    setExpandedUnits((prev) => ({
      ...prev,
      [unitId]: prev[unitId] === undefined ? false : !prev[unitId],
    }));
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson) return;
    setQuestionError(null);
    setQuestionSuccess(null);

    const err = validateQuestionInput(questionText);
    if (err) {
      setQuestionError(err);
      return;
    }

    setSendingQuestion(true);
    try {
      await store.submitLessonQuestion(activeLesson, questionText);
      setQuestionText('');
      setQuestionSuccess('تم إرسال سؤالك إلى المدرس بنجاح. ستظهر الإجابة هنا فور الرد.');
    } catch {
      setQuestionError('تعذر إرسال السؤال حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setSendingQuestion(false);
    }
  };

  const handleDownloadPdf = async (attachment: {
    name: string;
    storagePath: string;
    sizeBytes: number;
  }) => {
    setDownloadErrors((prev) => {
      if (!prev[attachment.storagePath]) return prev;
      const next = { ...prev };
      delete next[attachment.storagePath];
      return next;
    });
    setDownloadingPath(attachment.storagePath);
    try {
      await store.downloadProtectedAttachment(attachment);
    } catch {
      setDownloadErrors((prev) => ({
        ...prev,
        [attachment.storagePath]: 'الملف غير متاح حالياً، تواصل مع المدرس',
      }));
    } finally {
      setDownloadingPath(null);
    }
  };

  const lessonQuestions = useMemo(() => {
    if (!activeLesson) return [];
    return store.questions.filter((q) => q.lessonId === activeLesson.id);
  }, [activeLesson, store.questions]);

  const linkedLessonQuizzes = useMemo(() => {
    if (!activeLesson) return [];
    return store.quizzes.filter(
      (q) => q.lessonId === activeLesson.id || (!q.lessonId && q.unitId === activeLesson.unitId)
    );
  }, [activeLesson, store.quizzes]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopHeader
        navItems={navItems}
        activeTab={activeTab}
        onSelectTab={(id) => {
          setActiveTab(id as StudentTab);
          setActiveQuiz(null);
        }}
        onLogout={() => void store.logout()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* ==================== OVERVIEW TAB ==================== */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  aria-label="الانتقال إلى الملف الشخصي"
                  className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:ring-offset-2 cursor-pointer"
                >
                  {store.avatarPreviewUrl ? (
                    <img
                      src={store.avatarPreviewUrl}
                      alt={store.profile?.fullName ?? 'صورة الطالب'}
                      referrerPolicy="no-referrer"
                      className="w-13 h-13 rounded-full object-cover border border-slate-200 bg-slate-100"
                    />
                  ) : (
                    <span className="w-13 h-13 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center text-lg font-extrabold">
                      {getInitials(store.profile?.fullName ?? '')}
                    </span>
                  )}
                </button>
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1">
                    {store.courseSettings.subjectName} · {store.courseSettings.stageName}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                    مرحباً يا {store.profile?.fullName}
                  </h1>
                </div>
              </div>
              <p className="text-sm text-slate-600">
                مدرس المادة: <strong className="text-[#1E3A8A]">{store.courseSettings.teacherName}</strong>
              </p>
            </div>

            {/* Single Dominant Focal Anchor: Continue Learning */}
            <section className="bg-[#1E3A8A] text-white rounded-2xl p-6 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <p className="text-xs font-semibold text-[#F59000]">
                    متابعة من آخر درس وصلت إليه
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                    {summary.continueLesson
                      ? summary.continueLesson.title
                      : 'ابدأ رحلتك التعليمية الآن'}
                  </h2>
                  <p className="text-sm text-slate-200 leading-relaxed max-w-2xl">
                    {summary.continueLesson
                      ? `${summary.continueUnit?.title ?? ''} · ${summary.continueLesson.summary || 'اضغط للمتابعة ومشاهدة شرح الفيديو والملفات المرفقة.'}`
                      : 'لم يتم إضافة دروس منشورة بعد. تابع الإعلانات لمعرفة موعد نشر أول وحدة.'}
                  </p>

                  {/* Progress bar */}
                  <div className="pt-2 max-w-lg">
                    <div className="flex items-center justify-between text-xs text-slate-200 mb-2 tabular-nums">
                      <span>نسبة إتمام المنهج</span>
                      <span className="font-bold text-white">
                        {summary.percentage}% ({summary.completedCount} من {summary.totalCount} درس)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-[#F59000] rounded-full transition-all duration-300"
                        style={{ width: `${summary.percentage}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 flex lg:justify-end">
                  {summary.continueLesson ? (
                    <button
                      type="button"
                      onClick={() => openLesson(summary.continueLesson!)}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A] font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <PlayCircle className="w-5 h-5" />
                      متابعة الدرس الآن
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('lessons')}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A] font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      استعراض الوحدات
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Key Metrics Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500 mb-1">الدروس المكتملة</p>
                <p className="text-2xl font-extrabold text-[#1E3A8A] tabular-nums">
                  {summary.completedCount} <span className="text-sm font-semibold text-slate-400">/ {summary.totalCount}</span>
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  إنجاز بنسبة {summary.percentage}%
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500 mb-1">متوسط درجات الاختبارات</p>
                <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                  {summary.averageQuizPercentage !== null ? `${summary.averageQuizPercentage}%` : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  {store.attempts.length} محاولة مسجلة
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500 mb-1">الإعلانات والأسئلة</p>
                <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                  {store.announcements.length}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  إعلان من المدرس · {store.questions.length} سؤال خاص بك
                </p>
              </div>
            </section>

            {/* Curriculum Units Preview & Latest Announcements */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <section className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#0F172A]">الوحدات الدراسية</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('lessons')}
                    className="text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    عرض كل الدروس
                  </button>
                </div>

                {store.units.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    لا توجد وحدات منشورة حالياً.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {store.units.map((unit) => {
                      const unitLessons = lessonsByUnit.get(unit.id) ?? [];
                      const doneInUnit = unitLessons.filter((l) => completedSet.has(l.id)).length;
                      return (
                        <div
                          key={unit.id}
                          className="bg-white border border-slate-200 rounded-xl p-5"
                        >
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <h3 className="text-base font-bold text-[#0F172A]">{unit.title}</h3>
                              {unit.description && (
                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                  {unit.description}
                                </p>
                              )}
                            </div>
                            <span className="text-xs font-bold text-[#1E3A8A] tabular-nums whitespace-nowrap shrink-0">
                              {doneInUnit} / {unitLessons.length} دروس
                            </span>
                          </div>

                          {unitLessons.length > 0 && (
                            <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                              {unitLessons.map((lesson) => {
                                const isDone = completedSet.has(lesson.id);
                                return (
                                  <button
                                    key={lesson.id}
                                    type="button"
                                    onClick={() => openLesson(lesson)}
                                    className="w-full text-right flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                                  >
                                    <span className="flex items-center gap-2.5 text-sm font-medium text-[#0F172A]">
                                      {isDone ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                      ) : (
                                        <PlayCircle className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                                      )}
                                      <span>{lesson.title}</span>
                                    </span>
                                    <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                                      {lesson.durationMinutes > 0
                                        ? `${lesson.durationMinutes} د`
                                        : 'درس'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#0F172A]">آخر الإعلانات</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setCommsSubTab('announcements');
                      setActiveTab('comms');
                    }}
                    className="text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    كل الإعلانات
                  </button>
                </div>

                {store.announcements.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    لا توجد إعلانات حالياً.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {store.announcements.slice(0, 3).map((ann) => (
                      <article
                        key={ann.id}
                        className="bg-white border border-slate-200 rounded-xl p-5"
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                          {ann.isPinned && (
                            <span className="inline-flex items-center gap-1 font-bold text-[#D97E00]">
                              <Pin className="w-3.5 h-3.5" />
                              مثبت
                            </span>
                          )}
                          {ann.isPinned && <span aria-hidden="true">·</span>}
                          <span>{formatArabicDate(ann.createdAt)}</span>
                        </div>
                        <h3 className="text-sm font-bold text-[#0F172A] mb-1.5">{ann.title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                          {ann.body}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ==================== LESSONS & VIEWER TAB ==================== */}
        {activeTab === 'lessons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Units & Lessons Navigation Sidebar */}
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="px-2 pb-2 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F172A]">محتوى المنهج</h2>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {summary.percentage}% مكتمل
                </span>
              </div>

              {store.units.length === 0 ? (
                <p className="text-sm text-slate-500 p-4 text-center">
                  لا توجد وحدات متاحة حالياً.
                </p>
              ) : (
                store.units.map((unit) => {
                  const unitLessons = lessonsByUnit.get(unit.id) ?? [];
                  const isOpen = expandedUnits[unit.id] ?? true;

                  return (
                    <div key={unit.id} className="border-b border-slate-100 last:border-b-0 pb-2">
                      <button
                        type="button"
                        onClick={() => toggleUnit(unit.id)}
                        aria-expanded={isOpen}
                        className="w-full text-right flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <span className="text-sm font-bold text-[#1E3A8A]">{unit.title}</span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="mt-1 space-y-1">
                          {unitLessons.length === 0 ? (
                            <p className="text-xs text-slate-400 px-3 py-2">
                              لا توجد دروس في هذه الوحدة بعد.
                            </p>
                          ) : (
                            unitLessons.map((lesson) => {
                              const isSelected = activeLesson?.id === lesson.id;
                              const isDone = completedSet.has(lesson.id);
                              return (
                                <button
                                  key={lesson.id}
                                  type="button"
                                  onClick={() => openLesson(lesson)}
                                  className={`w-full text-right flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#1E3A8A] text-white font-semibold'
                                      : 'text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    {isDone ? (
                                      <CheckCircle2
                                        className={`w-4 h-4 shrink-0 ${
                                          isSelected ? 'text-[#F59000]' : 'text-emerald-600'
                                        }`}
                                      />
                                    ) : (
                                      <PlayCircle
                                        className={`w-4 h-4 shrink-0 ${
                                          isSelected ? 'text-[#F59000]' : 'text-slate-400'
                                        }`}
                                      />
                                    )}
                                    <span className="truncate">{lesson.title}</span>
                                  </span>
                                  {lesson.durationMinutes > 0 && (
                                    <span
                                      className={`text-xs tabular-nums shrink-0 ${
                                        isSelected ? 'text-slate-200' : 'text-slate-400'
                                      }`}
                                    >
                                      {lesson.durationMinutes} د
                                    </span>
                                  )}
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </aside>

            {/* Active Lesson Content Stage */}
            <section className="lg:col-span-8 space-y-6">
              {!activeLesson ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                  <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <h2 className="text-lg font-bold text-[#0F172A] mb-1">اختر درساً للبدء</h2>
                  <p className="text-sm text-slate-500">
                    اختر أي درس من القائمة الجانبية لعرض الفيديو والشرح النصي والملفات المرفقة.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6">
                    {/* Protected Video Player */}
                    <ProtectedVideoPlayer
                      storagePath={activeLesson.videoStoragePath}
                      fileName={activeLesson.videoFileName}
                      lessonTitle={activeLesson.title}
                      viewerLabel={`${store.profile?.fullName ?? ''} (${store.profile?.email ?? ''})`}
                      isPreview={store.previewMode !== 'none'}
                    />

                    {/* Lesson Title & Completion Action */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1">
                          {store.units.find((u) => u.id === activeLesson.unitId)?.title ?? ''}
                          {activeLesson.durationMinutes > 0 && (
                            <>
                              {' · '}
                              <span className="tabular-nums">{activeLesson.durationMinutes} دقيقة</span>
                            </>
                          )}
                        </p>
                        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                          {activeLesson.title}
                        </h1>
                      </div>

                      <button
                        type="button"
                        onClick={() => void store.toggleLessonComplete(activeLesson)}
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          completedSet.has(activeLesson.id)
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {completedSet.has(activeLesson.id)
                          ? 'تم إكمال الدرس'
                          : 'تحديد الدرس كمكتمل'}
                      </button>
                    </div>

                    {/* Text Explanation */}
                    <div className="space-y-3">
                      <h2 className="text-base font-bold text-[#1E3A8A]">الشرح النصي للدرس</h2>
                      {activeLesson.content ? (
                        <div className="text-sm sm:text-base text-[#0F172A] leading-8 whitespace-pre-line max-w-3xl">
                          {activeLesson.content}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-500">
                          لا يوجد شرح نصي إضافي مضاف لهذا الدرس.
                        </p>
                      )}
                    </div>

                    {/* Optional PDF Attachments */}
                    {activeLesson.attachments.length > 0 && (
                      <div className="pt-5 border-t border-slate-200 space-y-3">
                        <h2 className="text-base font-bold text-[#1E3A8A]">
                          الملفات المرفقة (PDF)
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeLesson.attachments.map((att) => {
                            const isDownloading = downloadingPath === att.storagePath;
                            const downloadError = downloadErrors[att.storagePath];
                            return (
                              <div key={att.storagePath} className="space-y-1.5">
                                <button
                                  type="button"
                                  disabled={isDownloading}
                                  onClick={() => void handleDownloadPdf(att)}
                                  className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-[#1E3A8A] disabled:opacity-60 bg-slate-50 hover:bg-white transition-colors text-right cursor-pointer"
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <FileText className="w-5 h-5 text-[#D97E00] shrink-0" />
                                    <span className="min-w-0">
                                      <span className="block text-sm font-semibold text-[#0F172A] truncate">
                                        {att.name}
                                      </span>
                                      <span className="block text-xs text-slate-500 tabular-nums">
                                        {formatFileSize(att.sizeBytes)}
                                      </span>
                                    </span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A] whitespace-nowrap shrink-0">
                                    {isDownloading && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    {isDownloading ? 'جاري التحميل...' : 'تحميل'}
                                  </span>
                                </button>
                                {downloadError && (
                                  <p
                                    role="alert"
                                    className="flex items-center gap-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                                  >
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{downloadError}</span>
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Linked Quizzes */}
                    {linkedLessonQuizzes.length > 0 && (
                      <div className="pt-5 border-t border-slate-200 space-y-3">
                        <h2 className="text-base font-bold text-[#1E3A8A]">اختبارات مرتبطة</h2>
                        <div className="space-y-2">
                          {linkedLessonQuizzes.map((quiz) => (
                            <div
                              key={quiz.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200"
                            >
                              <div>
                                <p className="text-sm font-bold text-[#0F172A]">{quiz.title}</p>
                                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                                  {quiz.questions.length} أسئلة اختيار من متعدد · درجة النجاح{' '}
                                  {quiz.passingScore}%
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveQuiz(quiz);
                                  setActiveTab('quizzes');
                                }}
                                className="px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-[#162C6B] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                ابدأ الاختبار
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Lesson Q&A Section */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5">
                    <div>
                      <h2 className="text-lg font-bold text-[#0F172A]">
                        أسئلتك واستفساراتك على هذا الدرس
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        أرسل سؤالك مباشرة إلى المدرس وسيصلك الرد هنا بشكل خاص.
                      </p>
                    </div>

                    <form onSubmit={handleAskQuestion} className="space-y-3">
                      <label htmlFor="lesson-question-input" className="sr-only">
                        اكتب سؤالك حول هذا الدرس
                      </label>
                      <textarea
                        id="lesson-question-input"
                        rows={3}
                        value={questionText}
                        onChange={(e) => setQuestionText(e.target.value)}
                        placeholder="اكتب سؤالك حول أي نقطة غير واضحة في هذا الدرس..."
                        maxLength={2000}
                        className="w-full p-3.5 rounded-xl border border-slate-300 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                      />
                      {questionError && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {questionError}
                        </p>
                      )}
                      {questionSuccess && (
                        <p className="text-xs font-medium text-emerald-700">{questionSuccess}</p>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={sendingQuestion}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#162C6B] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-4 h-4" />
                          {sendingQuestion ? 'جاري الإرسال...' : 'إرسال السؤال للمدرس'}
                        </button>
                      </div>
                    </form>

                    {lessonQuestions.length > 0 && (
                      <div className="pt-4 border-t border-slate-200 space-y-4">
                        {lessonQuestions.map((q) => (
                          <div
                            key={q.id}
                            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                              <span>{formatArabicDate(q.createdAt)}</span>
                              <span
                                className={`font-bold ${
                                  q.status === 'answered' ? 'text-emerald-700' : 'text-[#D97E00]'
                                }`}
                              >
                                {q.status === 'answered' ? 'تم الرد' : 'بانتظار رد المدرس'}
                              </span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A]">
                              {q.questionText}
                            </p>
                            {q.answerText && (
                              <div className="p-3.5 rounded-lg bg-white border border-slate-200 text-sm text-slate-700 leading-relaxed">
                                <p className="text-xs font-bold text-[#1E3A8A] mb-1">
                                  رد {q.answeredBy || store.courseSettings.teacherName}:
                                </p>
                                <p className="whitespace-pre-line">{q.answerText}</p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* ==================== QUIZZES & GRADES TAB ==================== */}
        {activeTab === 'quizzes' && (
          <div className="space-y-8">
            {activeQuiz ? (
              <QuizRunner
                quiz={activeQuiz}
                onSubmit={store.submitQuizAttempt}
                onBack={() => setActiveQuiz(null)}
              />
            ) : (
              <>
                <div>
                  <h1 className="text-2xl font-extrabold text-[#0F172A]">الاختبارات ودرجاتي</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    اختر الاختبار لتقييم مستواك والحصول على التصحيح والدرجة فوراً.
                  </p>
                </div>

                {store.quizzes.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                    <ClipboardCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-600">
                      لا توجد اختبارات منشورة حالياً.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {store.quizzes.map((quiz) => {
                      const unitTitle =
                        store.units.find((u) => u.id === quiz.unitId)?.title ?? '';
                      const quizAttempts = store.attempts.filter((a) => a.quizId === quiz.id);
                      const bestScore =
                        quizAttempts.length > 0
                          ? Math.max(...quizAttempts.map((a) => a.percentage))
                          : null;

                      return (
                        <div
                          key={quiz.id}
                          className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <p className="text-xs font-medium text-slate-500 mb-1">
                              {unitTitle} · {quiz.questions.length} أسئلة · النجاح من{' '}
                              {quiz.passingScore}%
                            </p>
                            <h2 className="text-lg font-bold text-[#0F172A] mb-2">{quiz.title}</h2>
                            {quiz.description && (
                              <p className="text-sm text-slate-600 leading-relaxed">
                                {quiz.description}
                              </p>
                            )}
                          </div>

                          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                            <span className="text-xs font-semibold text-slate-600 tabular-nums">
                              {bestScore !== null
                                ? `أعلى درجة لك: ${bestScore}%`
                                : 'لم تقم بالاختبار بعد'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveQuiz(quiz)}
                              className="px-4 py-2 rounded-lg bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A] text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {bestScore !== null ? 'إعادة الاختبار' : 'بدء الاختبار'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Attempts History Table */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-[#0F172A]">سجل محاولاتي ودرجاتي</h2>
                  {store.attempts.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
                      لم تسجل أي محاولات اختبار حتى الآن.
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
                      <table className="w-full text-right text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                          <tr>
                            <th className="py-3.5 px-5">الاختبار</th>
                            <th className="py-3.5 px-5">الدرجة</th>
                            <th className="py-3.5 px-5">النسبة</th>
                            <th className="py-3.5 px-5">النتيجة</th>
                            <th className="py-3.5 px-5">التاريخ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {store.attempts.map((att) => (
                            <tr key={att.id}>
                              <td className="py-3.5 px-5 font-semibold text-[#0F172A]">
                                {att.quizTitle}
                              </td>
                              <td className="py-3.5 px-5 tabular-nums font-mono">
                                {att.score} / {att.totalQuestions}
                              </td>
                              <td className="py-3.5 px-5 tabular-nums font-bold text-[#1E3A8A]">
                                {att.percentage}%
                              </td>
                              <td className="py-3.5 px-5">
                                <span
                                  className={`font-bold ${
                                    att.passed ? 'text-emerald-700' : 'text-[#D97E00]'
                                  }`}
                                >
                                  {att.passed ? 'ناجح' : 'يحتاج مراجعة'}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-xs text-slate-500">
                                {formatArabicDate(att.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {/* ==================== ANNOUNCEMENTS & QUESTIONS TAB ==================== */}
        {activeTab === 'comms' && (
          <div className="space-y-6 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F172A]">الإعلانات والأسئلة</h1>
                <p className="text-sm text-slate-600 mt-1">
                  تابع تنبيهات المدرس وردوده الخاصة على استفساراتك في الدروس.
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setCommsSubTab('announcements')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    commsSubTab === 'announcements'
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  إعلانات المدرس ({store.announcements.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCommsSubTab('questions')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    commsSubTab === 'questions'
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  أسئلتي ({store.questions.length})
                </button>
              </div>
            </div>

            {commsSubTab === 'announcements' && (
              <>
                {store.announcements.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                    <Bell className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm text-slate-500">لا توجد إعلانات منشورة حتى الآن.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {store.announcements.map((ann) => (
                      <article
                        key={ann.id}
                        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {ann.isPinned && (
                            <>
                              <span className="inline-flex items-center gap-1 font-bold text-[#D97E00]">
                                <Pin className="w-3.5 h-3.5" />
                                إعلان مثبت
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{ann.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatArabicDate(ann.createdAt)}</span>
                        </div>
                        <h2 className="text-lg font-bold text-[#0F172A]">{ann.title}</h2>
                        <p className="text-sm text-slate-700 leading-7 whitespace-pre-line">
                          {ann.body}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}

            {commsSubTab === 'questions' && (
              <>
                {store.questions.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                    <HelpCircle className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm text-slate-600 mb-4">لم ترسل أي أسئلة بعد.</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('lessons')}
                      className="px-4 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold hover:bg-[#162C6B] transition-colors cursor-pointer"
                    >
                      الانتقال إلى الدروس
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {store.questions.map((q) => (
                      <article
                        key={q.id}
                        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-[#1E3A8A]">{q.lessonTitle}</span>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {formatArabicDate(q.createdAt)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-bold ${
                                q.status === 'answered' ? 'text-emerald-700' : 'text-[#D97E00]'
                              }`}
                            >
                              {q.status === 'answered' ? 'تم الرد' : 'قيد الانتظار'}
                            </span>
                          </div>
                        </div>

                        <p className="text-sm sm:text-base font-bold text-[#0F172A] leading-relaxed">
                          {q.questionText}
                        </p>

                        {q.answerText ? (
                          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A] mb-1.5">
                              <MessageSquare className="w-3.5 h-3.5" />
                              رد {q.answeredBy || store.courseSettings.teacherName}
                            </div>
                            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                              {q.answerText}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            سيقوم المدرس بالرد على سؤالك قريباً.
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ==================== STUDENT PROFILE TAB ==================== */}
        {activeTab === 'profile' && (
          <StudentProfile
            store={store}
            onGoToQuizzes={() => setActiveTab('quizzes')}
            onGoToLessons={() => setActiveTab('lessons')}
          />
        )}
      </main>
    </div>
  );
}
