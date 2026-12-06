import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import type { SkilopiaStore } from '../../hooks/useSkilopiaStore';
import type { Quiz, QuizQuestion } from '../../types/lms';
import { formatArabicDate, validateQuizInput } from '../../utils/lmsLogic';

interface TeacherQuizzesTabProps {
  store: SkilopiaStore;
}

function createEmptyQuestion(idx: number): QuizQuestion {
  return {
    id: `q_${Date.now()}_${idx}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
  };
}

export function TeacherQuizzesTab({ store }: TeacherQuizzesTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [unitId, setUnitId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [passingScore, setPassingScore] = useState(60);
  const [isPublished, setIsPublished] = useState(true);
  const [questions, setQuestions] = useState<QuizQuestion[]>([createEmptyQuestion(1)]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditingId(null);
    setUnitId(store.units[0]?.id ?? '');
    setLessonId('');
    setTitle('');
    setDescription('');
    setPassingScore(60);
    setIsPublished(true);
    setQuestions([createEmptyQuestion(1)]);
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (quiz: Quiz) => {
    setEditingId(quiz.id);
    setUnitId(quiz.unitId);
    setLessonId(quiz.lessonId);
    setTitle(quiz.title);
    setDescription(quiz.description);
    setPassingScore(quiz.passingScore);
    setIsPublished(quiz.isPublished);
    setQuestions(
      quiz.questions.map((q) => ({
        ...q,
        options: [...q.options] as [string, string, string, string],
      }))
    );
    setError(null);
    setFormOpen(true);
  };

  const updateQuestion = (index: number, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIndex: number, optIndex: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        const nextOptions = [...q.options] as [string, string, string, string];
        nextOptions[optIndex] = value;
        return { ...q, options: nextOptions };
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const err = validateQuizInput({
      unitId,
      title,
      description,
      passingScore: Number(passingScore),
      questions,
    });
    if (err) {
      setError(err);
      return;
    }

    setSaving(true);
    try {
      await store.saveQuiz(
        {
          unitId,
          lessonId,
          title,
          description,
          passingScore: Number(passingScore),
          questions,
          isPublished,
        },
        editingId ?? undefined
      );
      setFormOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر حفظ الاختبار.');
    } finally {
      setSaving(false);
    }
  };

  const unitLessons = store.lessons.filter((l) => l.unitId === unitId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">إدارة الاختبارات (MCQ)</h1>
          <p className="text-sm text-slate-600 mt-1">
            أنشئ اختبارات اختيار من متعدد بتصحيح تلقائي فوري وتابع نتائج الطلاب المسجلة.
          </p>
        </div>

        <button
          type="button"
          disabled={store.units.length === 0}
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#F59000] hover:bg-[#D97E00] disabled:opacity-50 text-[#0F172A] text-xs font-extrabold whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          إنشاء اختبار جديد
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-300 rounded-2xl p-6 space-y-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1E3A8A]">
              {editingId ? 'تعديل الاختبار' : 'بناء اختبار جديد'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="إغلاق نموذج الاختبار"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4">
              <label htmlFor="quiz-unit" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                الوحدة
              </label>
              <select
                id="quiz-unit"
                value={unitId}
                onChange={(e) => {
                  setUnitId(e.target.value);
                  setLessonId('');
                }}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">اختر الوحدة...</option>
                {store.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="quiz-lesson" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                الدرس المرتبط (اختياري)
              </label>
              <select
                id="quiz-lesson"
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">اختبار عام للوحدة كلها</option>
                {unitLessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="quiz-passing" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                درجة النجاح (%)
              </label>
              <input
                id="quiz-passing"
                type="number"
                min={0}
                max={100}
                value={passingScore}
                onChange={(e) => setPassingScore(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quiz-title" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                عنوان الاختبار
              </label>
              <input
                id="quiz-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={180}
                required
                placeholder="مثال: اختبار تقييم الدرس الأول"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="quiz-desc" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                وصف قصير
              </label>
              <input
                id="quiz-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={600}
                placeholder="تعليمات سريعة للطلاب قبل بدء الاختبار..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          {/* Questions Builder */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">
                الأسئلة ({questions.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setQuestions((prev) => [...prev, createEmptyQuestion(prev.length + 1)])
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                إضافة سؤال آخر
              </button>
            </div>

            {questions.map((q, qIdx) => (
              <div
                key={q.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E3A8A]">سؤال رقم {qIdx + 1}</span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                      }
                      className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      حذف السؤال
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={q.prompt}
                  onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                  placeholder="اكتب نص السؤال هنا..."
                  aria-label={`نص السؤال رقم ${qIdx + 1}`}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => (
                    <div
                      key={optIdx}
                      className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2"
                    >
                      <input
                        type="radio"
                        name={`correct-${q.id}`}
                        checked={q.correctIndex === optIdx}
                        onChange={() => updateQuestion(qIdx, { correctIndex: optIdx })}
                        aria-label={`تحديد الخيار ${optIdx + 1} كإجابة صحيحة`}
                        className="w-4 h-4 accent-emerald-600 shrink-0"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                        placeholder={`الخيار ${optIdx + 1}`}
                        aria-label={`نص الخيار ${optIdx + 1} للسؤال ${qIdx + 1}`}
                        className="w-full text-sm focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <input
                  type="text"
                  value={q.explanation}
                  onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                  placeholder="توضيح الإجابة الصحيحة (يظهر للطالب بعد التسليم - اختياري)"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="w-4 h-4 accent-[#1E3A8A]"
              />
              نشر الاختبار للطلاب
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold hover:bg-[#162C6B] cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ الاختبار'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Quizzes List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {store.quizzes.length === 0 ? (
          <div className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
            لا توجد اختبارات مضافة حتى الآن.
          </div>
        ) : (
          store.quizzes.map((quiz) => {
            const quizAttempts = store.attempts.filter((a) => a.quizId === quiz.id);
            const avg =
              quizAttempts.length > 0
                ? Math.round(
                    quizAttempts.reduce((s, a) => s + a.percentage, 0) / quizAttempts.length
                  )
                : null;
            return (
              <div
                key={quiz.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {quiz.questions.length} أسئلة · النجاح {quiz.passingScore}% ·{' '}
                      {quiz.isPublished ? 'منشور' : 'مسودة'}
                    </p>
                    <h3 className="text-base font-bold text-[#0F172A] mt-1">{quiz.title}</h3>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(quiz)}
                      aria-label={`تعديل اختبار ${quiz.title}`}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void store.deleteQuiz(quiz.id)}
                      aria-label={`حذف اختبار ${quiz.title}`}
                      className="p-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span>عدد المحاولات: {quizAttempts.length}</span>
                  <span>متوسط الدرجات: {avg !== null ? `${avg}%` : '—'}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Recent Student Attempts */}
      {store.attempts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#0F172A]">آخر محاولات الطلاب</h2>
          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                <tr>
                  <th className="py-3.5 px-5">الطالب</th>
                  <th className="py-3.5 px-5">الاختبار</th>
                  <th className="py-3.5 px-5">الدرجة</th>
                  <th className="py-3.5 px-5">النسبة</th>
                  <th className="py-3.5 px-5">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {store.attempts.slice(0, 15).map((att) => (
                  <tr key={att.id}>
                    <td className="py-3.5 px-5 font-semibold text-[#0F172A]">
                      {att.studentName}
                    </td>
                    <td className="py-3.5 px-5 text-slate-700">{att.quizTitle}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">
                      {att.score} / {att.totalQuestions}
                    </td>
                    <td className="py-3.5 px-5 font-bold text-[#1E3A8A] tabular-nums">
                      {att.percentage}%
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-500">
                      {formatArabicDate(att.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
