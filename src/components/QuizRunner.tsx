import { useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { Quiz, QuizAttempt } from '../types/lms';
import { gradeQuizAttempt } from '../utils/lmsLogic';

interface QuizRunnerProps {
  quiz: Quiz;
  onSubmit: (quiz: Quiz, answers: number[]) => Promise<QuizAttempt>;
  onBack: () => void;
}

export function QuizRunner({ quiz, onSubmit, onBack }: QuizRunnerProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Array<number | null>>(
    () => quiz.questions.map(() => null)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedAttempt, setSubmittedAttempt] = useState<QuizAttempt | null>(null);

  const answeredCount = selectedAnswers.filter((a) => a !== null).length;

  const handleSelect = (questionIdx: number, optionIdx: number) => {
    if (submittedAttempt) return;
    setError(null);
    setSelectedAnswers((prev) => {
      const next = [...prev];
      next[questionIdx] = optionIdx;
      return next;
    });
  };

  const handleFinish = async () => {
    setError(null);
    if (selectedAnswers.some((a) => a === null)) {
      setError('يرجى الإجابة على جميع الأسئلة قبل تسليم الاختبار.');
      return;
    }

    const numericAnswers = selectedAnswers.map((a) => Number(a));
    setSubmitting(true);
    try {
      const saved = await onSubmit(quiz, numericAnswers);
      setSubmittedAttempt(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ نتيجة الاختبار.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setSelectedAnswers(quiz.questions.map(() => null));
    setSubmittedAttempt(null);
    setError(null);
  };

  const gradePreview = submittedAttempt
    ? gradeQuizAttempt(quiz, submittedAttempt.answers)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          العودة إلى قائمة الاختبارات
        </button>

        <div className="text-xs font-medium text-slate-500 tabular-nums">
          تمت الإجابة على {answeredCount} من {quiz.questions.length} أسئلة · درجة النجاح {quiz.passingScore}%
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <h2 className="text-2xl font-extrabold text-[#0F172A] mb-2">{quiz.title}</h2>
        {quiz.description && (
          <p className="text-sm text-slate-600 leading-relaxed mb-6">{quiz.description}</p>
        )}

        {/* Instant Graded Result Banner */}
        {submittedAttempt && gradePreview && (
          <div
            className={`mb-8 p-6 rounded-xl border ${
              submittedAttempt.passed
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {submittedAttempt.passed ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-7 h-7 text-[#D97E00] shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F172A]">
                    {submittedAttempt.passed
                      ? 'أحسنت! اجتزت الاختبار بنجاح'
                      : 'تحتاج لمراجعة الدرس والمحاولة مجدداً'}
                  </h3>
                  <p className="text-sm text-slate-700 mt-1 tabular-nums">
                    درجتك: <strong>{submittedAttempt.score}</strong> من{' '}
                    <strong>{submittedAttempt.totalQuestions}</strong> ({submittedAttempt.percentage}%)
                    — تم حفظ المحاولة في سجلك.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A8A] text-white text-sm font-semibold hover:bg-[#162C6B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                محاولة جديدة
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
          >
            {error}
          </div>
        )}

        <div className="space-y-6">
          {quiz.questions.map((question, qIndex) => {
            const chosen = selectedAnswers[qIndex];
            const detail = gradePreview?.details[qIndex];

            return (
              <fieldset
                key={question.id}
                className="pb-6 border-b border-slate-200 last:border-b-0 last:pb-0"
              >
                <legend className="text-base font-bold text-[#0F172A] mb-4">
                  <span className="text-[#1E3A8A] tabular-nums ml-1.5">{qIndex + 1}.</span>
                  {question.prompt}
                </legend>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {question.options.map((option, oIndex) => {
                    const isSelected = chosen === oIndex;
                    const isCorrectOption = detail && oIndex === question.correctIndex;
                    const isWrongSelected = detail && isSelected && !detail.isCorrect;

                    let stateClass =
                      'border-slate-200 bg-white hover:border-[#1E3A8A]/50 text-[#0F172A]';
                    if (isCorrectOption) {
                      stateClass = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold';
                    } else if (isWrongSelected) {
                      stateClass = 'border-red-500 bg-red-50 text-red-950 font-semibold';
                    } else if (isSelected) {
                      stateClass = 'border-[#1E3A8A] bg-[#1E3A8A]/6 text-[#1E3A8A] font-semibold';
                    }

                    return (
                      <label
                        key={oIndex}
                        className={`flex items-center gap-3 p-3.5 rounded-xl border ${
                          submittedAttempt ? 'cursor-default' : 'cursor-pointer transition-colors'
                        } ${stateClass}`}
                      >
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          checked={isSelected}
                          disabled={Boolean(submittedAttempt)}
                          onChange={() => handleSelect(qIndex, oIndex)}
                          className="w-4 h-4 accent-[#1E3A8A]"
                        />
                        <span className="text-sm flex-1">{option}</span>
                        {isCorrectOption && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0 whitespace-nowrap">
                            <CheckCircle2 className="w-4 h-4" />
                            صحيحة
                          </span>
                        )}
                        {isWrongSelected && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 shrink-0 whitespace-nowrap">
                            <XCircle className="w-4 h-4" />
                            خاطئة
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>

                {detail && question.explanation && (
                  <p className="mt-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                    <strong className="text-[#1E3A8A]">توضيح الإجابة: </strong>
                    {question.explanation}
                  </p>
                )}
              </fieldset>
            );
          })}
        </div>

        {!submittedAttempt && (
          <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinish}
              className="px-6 py-3 rounded-lg bg-[#F59000] hover:bg-[#D97E00] disabled:opacity-60 text-[#0F172A] font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'جاري التصحيح وحفظ الدرجة...' : 'تسليم الاختبار وعرض النتيجة'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
