import React, { useState } from 'react';
import { Pencil, Pin, Plus, Send, Trash2, X } from 'lucide-react';
import type { SkilopiaStore } from '../../hooks/useSkilopiaStore';
import type { Announcement } from '../../types/lms';
import { formatArabicDate, validateAnnouncementInput } from '../../utils/lmsLogic';

interface TeacherCommsTabProps {
  store: SkilopiaStore;
}

export function TeacherCommsTab({ store }: TeacherCommsTabProps) {
  const [subTab, setSubTab] = useState<'questions' | 'announcements'>('questions');

  // Announcements state
  const [annFormOpen, setAnnFormOpen] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPinned, setAnnPinned] = useState(false);
  const [annError, setAnnError] = useState<string | null>(null);
  const [savingAnn, setSavingAnn] = useState(false);

  // Q&A state
  const [qaFilter, setQaFilter] = useState<'all' | 'open' | 'answered'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  const openQuestionsCount = store.questions.filter((q) => q.status === 'open').length;

  const filteredQuestions = store.questions.filter((q) => {
    if (qaFilter === 'open') return q.status === 'open';
    if (qaFilter === 'answered') return q.status === 'answered';
    return true;
  });

  const openNewAnn = () => {
    setEditingAnnId(null);
    setAnnTitle('');
    setAnnBody('');
    setAnnPinned(false);
    setAnnError(null);
    setAnnFormOpen(true);
  };

  const openEditAnn = (ann: Announcement) => {
    setEditingAnnId(ann.id);
    setAnnTitle(ann.title);
    setAnnBody(ann.body);
    setAnnPinned(ann.isPinned);
    setAnnError(null);
    setAnnFormOpen(true);
  };

  const handleSaveAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnnError(null);
    const err = validateAnnouncementInput({ title: annTitle, body: annBody });
    if (err) {
      setAnnError(err);
      return;
    }
    setSavingAnn(true);
    try {
      await store.saveAnnouncement(
        { title: annTitle, body: annBody, isPinned: annPinned },
        editingAnnId ?? undefined
      );
      setAnnFormOpen(false);
    } catch (error) {
      setAnnError(error instanceof Error ? error.message : 'تعذر نشر الإعلان.');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleReplySubmit = async (questionId: string) => {
    const text = (replyDrafts[questionId] ?? '').trim();
    if (!text) return;
    setSendingReplyId(questionId);
    try {
      await store.answerLessonQuestion(questionId, text);
      setReplyDrafts((prev) => ({ ...prev, [questionId]: '' }));
    } finally {
      setSendingReplyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">الإعلانات وأسئلة الطلاب</h1>
          <p className="text-sm text-slate-600 mt-1">
            رد على استفسارات الطلاب الخاصة بالدروس، وانشر الإعلانات والتنبيهات الهامة.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSubTab('questions')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'questions'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            أسئلة الطلاب ({openQuestionsCount} بانتظار الرد)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('announcements')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'announcements'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            الإعلانات ({store.announcements.length})
          </button>
        </div>
      </div>

      {/* ==================== QUESTIONS SUB-TAB ==================== */}
      {subTab === 'questions' && (
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'open', label: 'بانتظار الرد' },
                { id: 'answered', label: 'تم الرد' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQaFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  qaFilter === f.id
                    ? 'bg-white text-[#1E3A8A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              لا توجد أسئلة في هذا القسم حالياً.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredQuestions.map((q) => {
                const draft =
                  replyDrafts[q.id] !== undefined ? replyDrafts[q.id] : q.answerText;
                return (
                  <article
                    key={q.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F172A]">{q.studentName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1E3A8A]">{q.lessonTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatArabicDate(q.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-bold ${
                            q.status === 'answered' ? 'text-emerald-700' : 'text-[#D97E00]'
                          }`}
                        >
                          {q.status === 'answered' ? 'تم الرد' : 'بانتظار الرد'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void store.deleteLessonQuestion(q.id)}
                          aria-label={`حذف سؤال ${q.studentName}`}
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm sm:text-base font-bold text-[#0F172A] leading-relaxed">
                      {q.questionText}
                    </p>

                    <div className="space-y-2.5 pt-3 border-t border-slate-100">
                      <label
                        htmlFor={`reply-${q.id}`}
                        className="block text-xs font-bold text-slate-600"
                      >
                        {q.status === 'answered' ? 'ردك على الطالب (يمكنك تعديله)' : 'اكتب ردك على الطالب'}
                      </label>
                      <textarea
                        id={`reply-${q.id}`}
                        rows={2}
                        value={draft}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        maxLength={4000}
                        placeholder="اكتب الإجابة الواضحة للطالب هنا..."
                        className="w-full p-3 rounded-xl border border-slate-300 text-sm"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={sendingReplyId === q.id || !draft.trim()}
                          onClick={() => void handleReplySubmit(q.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-[#162C6B] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {sendingReplyId === q.id
                            ? 'جاري الحفظ...'
                            : q.status === 'answered'
                              ? 'تحديث الرد'
                              : 'إرسال الرد'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== ANNOUNCEMENTS SUB-TAB ==================== */}
      {subTab === 'announcements' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewAnn}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A] text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              نشر إعلان جديد
            </button>
          </div>

          {annFormOpen && (
            <form
              onSubmit={handleSaveAnn}
              className="bg-white border border-slate-300 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#1E3A8A]">
                  {editingAnnId ? 'تعديل الإعلان' : 'نشر إعلان للطلاب'}
                </h2>
                <button
                  type="button"
                  onClick={() => setAnnFormOpen(false)}
                  aria-label="إغلاق نموذج الإعلان"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {annError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                  {annError}
                </div>
              )}

              <div>
                <label htmlFor="ann-title" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  عنوان الإعلان
                </label>
                <input
                  id="ann-title"
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  maxLength={180}
                  required
                  placeholder="مثال: موعد اختبار نهاية الأسبوع"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="ann-body" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  تفاصيل الإعلان
                </label>
                <textarea
                  id="ann-body"
                  rows={4}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  maxLength={4000}
                  required
                  placeholder="اكتب تفاصيل الإعلان للطلاب المعتمدين..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                    className="w-4 h-4 accent-[#1E3A8A]"
                  />
                  تثبيت الإعلان في الأعلى
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAnnFormOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingAnn}
                    className="px-5 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold hover:bg-[#162C6B] cursor-pointer"
                  >
                    {savingAnn ? 'جاري النشر...' : 'نشر الإعلان'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {store.announcements.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              لم تقم بنشر أي إعلانات بعد.
            </div>
          ) : (
            <div className="space-y-3">
              {store.announcements.map((ann) => (
                <article
                  key={ann.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      {ann.isPinned && (
                        <>
                          <span className="inline-flex items-center gap-1 font-bold text-[#D97E00]">
                            <Pin className="w-3.5 h-3.5" />
                            مثبت
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{formatArabicDate(ann.createdAt)}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A]">{ann.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {ann.body}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditAnn(ann)}
                      aria-label={`تعديل إعلان ${ann.title}`}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void store.deleteAnnouncement(ann.id)}
                      aria-label={`حذف إعلان ${ann.title}`}
                      className="p-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
