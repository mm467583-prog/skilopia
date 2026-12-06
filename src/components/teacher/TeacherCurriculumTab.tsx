import React, { useState } from 'react';
import {
  FileText,
  Film,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SkilopiaStore } from '../../hooks/useSkilopiaStore';
import type { Lesson, LessonAttachment, Unit } from '../../types/lms';
import {
  formatFileSize,
  validateLessonInput,
  validateMediaFile,
  validateUnitInput,
} from '../../utils/lmsLogic';

interface TeacherCurriculumTabProps {
  store: SkilopiaStore;
}

export function TeacherCurriculumTab({ store }: TeacherCurriculumTabProps) {
  // Unit form state
  const [unitFormOpen, setUnitFormOpen] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitTitle, setUnitTitle] = useState('');
  const [unitDesc, setUnitDesc] = useState('');
  const [unitOrder, setUnitOrder] = useState(1);
  const [unitPublished, setUnitPublished] = useState(true);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [savingUnit, setSavingUnit] = useState(false);

  // Lesson form state
  const [lessonFormOpen, setLessonFormOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonUnitId, setLessonUnitId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonOrder, setLessonOrder] = useState(1);
  const [lessonDuration, setLessonDuration] = useState(15);
  const [lessonPublished, setLessonPublished] = useState(true);
  const [videoStoragePath, setVideoStoragePath] = useState('');
  const [videoFileName, setVideoFileName] = useState('');
  const [attachments, setAttachments] = useState<LessonAttachment[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadingLabel, setUploadingLabel] = useState<string | null>(null);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(null);
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<string | null>(null);

  const openNewUnit = () => {
    setEditingUnitId(null);
    setUnitTitle('');
    setUnitDesc('');
    setUnitOrder(store.units.length + 1);
    setUnitPublished(true);
    setUnitError(null);
    setUnitFormOpen(true);
  };

  const openEditUnit = (unit: Unit) => {
    setEditingUnitId(unit.id);
    setUnitTitle(unit.title);
    setUnitDesc(unit.description);
    setUnitOrder(unit.order);
    setUnitPublished(unit.isPublished);
    setUnitError(null);
    setUnitFormOpen(true);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnitError(null);
    const err = validateUnitInput({
      title: unitTitle,
      description: unitDesc,
      order: Number(unitOrder),
    });
    if (err) {
      setUnitError(err);
      return;
    }

    setSavingUnit(true);
    try {
      await store.saveUnit(
        {
          title: unitTitle,
          description: unitDesc,
          order: Number(unitOrder),
          isPublished: unitPublished,
        },
        editingUnitId ?? undefined
      );
      setUnitFormOpen(false);
    } catch (error) {
      setUnitError(error instanceof Error ? error.message : 'تعذر حفظ الوحدة.');
    } finally {
      setSavingUnit(false);
    }
  };

  const openNewLesson = (defaultUnitId?: string) => {
    const targetUnit = defaultUnitId || store.units[0]?.id || '';
    const existingInUnit = store.lessons.filter((l) => l.unitId === targetUnit).length;
    setEditingLessonId(null);
    setLessonUnitId(targetUnit);
    setLessonTitle('');
    setLessonSummary('');
    setLessonContent('');
    setLessonOrder(existingInUnit + 1);
    setLessonDuration(15);
    setLessonPublished(true);
    setVideoStoragePath('');
    setVideoFileName('');
    setAttachments([]);
    setUploadProgress(null);
    setUploadingLabel(null);
    setLessonError(null);
    setLessonFormOpen(true);
  };

  const openEditLesson = (lesson: Lesson) => {
    setEditingLessonId(lesson.id);
    setLessonUnitId(lesson.unitId);
    setLessonTitle(lesson.title);
    setLessonSummary(lesson.summary);
    setLessonContent(lesson.content);
    setLessonOrder(lesson.order);
    setLessonDuration(lesson.durationMinutes);
    setLessonPublished(lesson.isPublished);
    setVideoStoragePath(lesson.videoStoragePath);
    setVideoFileName(lesson.videoFileName);
    setAttachments(lesson.attachments);
    setUploadProgress(null);
    setUploadingLabel(null);
    setLessonError(null);
    setLessonFormOpen(true);
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLessonError(null);

    if (!lessonUnitId) {
      setLessonError('اختر الوحدة أولاً قبل رفع الفيديو.');
      return;
    }
    const validationErr = validateMediaFile(file, 'video');
    if (validationErr) {
      setLessonError(validationErr);
      return;
    }

    const tempLessonId = editingLessonId || `draft_${Date.now()}`;
    setUploadingLabel(`جاري رفع الفيديو: ${file.name}`);
    setUploadProgress(0);
    try {
      const uploaded = await store.uploadLessonMedia(
        'video',
        lessonUnitId,
        tempLessonId,
        file,
        (pct) => setUploadProgress(pct)
      );
      setVideoStoragePath(uploaded.storagePath);
      setVideoFileName(uploaded.fileName);
    } catch {
      setLessonError('فشل رفع الفيديو إلى Firebase Storage. تأكد من تفعيل Storage وقواعد الأمان.');
    } finally {
      setUploadingLabel(null);
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handlePdfFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLessonError(null);

    if (!lessonUnitId) {
      setLessonError('اختر الوحدة أولاً قبل رفع ملف PDF.');
      return;
    }
    if (attachments.length >= 10) {
      setLessonError('الحد الأقصى ١٠ ملفات PDF للدرس الواحد.');
      return;
    }
    const validationErr = validateMediaFile(file, 'pdf');
    if (validationErr) {
      setLessonError(validationErr);
      return;
    }

    const tempLessonId = editingLessonId || `draft_${Date.now()}`;
    setUploadingLabel(`جاري رفع ملف PDF: ${file.name}`);
    setUploadProgress(0);
    try {
      const uploaded = await store.uploadLessonMedia(
        'pdf',
        lessonUnitId,
        tempLessonId,
        file,
        (pct) => setUploadProgress(pct)
      );
      setAttachments((prev) => [
        ...prev,
        {
          name: uploaded.fileName,
          storagePath: uploaded.storagePath,
          sizeBytes: uploaded.sizeBytes,
        },
      ]);
    } catch {
      setLessonError('فشل رفع ملف PDF إلى Firebase Storage.');
    } finally {
      setUploadingLabel(null);
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setLessonError(null);
    const err = validateLessonInput({
      unitId: lessonUnitId,
      title: lessonTitle,
      summary: lessonSummary,
      content: lessonContent,
      order: Number(lessonOrder),
      durationMinutes: Number(lessonDuration),
    });
    if (err) {
      setLessonError(err);
      return;
    }

    setSavingLesson(true);
    try {
      await store.saveLesson(
        {
          unitId: lessonUnitId,
          title: lessonTitle,
          summary: lessonSummary,
          content: lessonContent,
          order: Number(lessonOrder),
          durationMinutes: Number(lessonDuration),
          videoStoragePath,
          videoFileName,
          attachments,
          isPublished: lessonPublished,
        },
        editingLessonId ?? undefined
      );
      setLessonFormOpen(false);
    } catch (error) {
      setLessonError(error instanceof Error ? error.message : 'تعذر حفظ الدرس.');
    } finally {
      setSavingLesson(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">الوحدات والدروس</h1>
          <p className="text-sm text-slate-600 mt-1">
            نظّم المنهج إلى وحدات، وارفع فيديوهات الدروس المحمية وملفات PDF مباشرة إلى Firebase Storage.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openNewUnit}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#162C6B] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة وحدة
          </button>
          <button
            type="button"
            disabled={store.units.length === 0}
            onClick={() => openNewLesson()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#F59000] hover:bg-[#D97E00] disabled:opacity-50 text-[#0F172A] text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة درس
          </button>
        </div>
      </div>

      {/* Inline Unit Form */}
      {unitFormOpen && (
        <form
          onSubmit={handleSaveUnit}
          className="bg-white border border-slate-300 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1E3A8A]">
              {editingUnitId ? 'تعديل الوحدة' : 'إضافة وحدة دراسية جديدة'}
            </h2>
            <button
              type="button"
              onClick={() => setUnitFormOpen(false)}
              aria-label="إغلاق نموذج الوحدة"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {unitError && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              {unitError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-3">
              <label htmlFor="unit-title" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                عنوان الوحدة
              </label>
              <input
                id="unit-title"
                type="text"
                value={unitTitle}
                onChange={(e) => setUnitTitle(e.target.value)}
                placeholder="مثال: الوحدة الثالثة: الحث الكهرومغناطيسي"
                maxLength={150}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="unit-order" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                الترتيب
              </label>
              <input
                id="unit-order"
                type="number"
                min={0}
                max={1000}
                value={unitOrder}
                onChange={(e) => setUnitOrder(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="unit-desc" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              وصف مختصر للوحدة
            </label>
            <textarea
              id="unit-desc"
              rows={2}
              value={unitDesc}
              onChange={(e) => setUnitDesc(e.target.value)}
              maxLength={800}
              placeholder="نبذة عن الموضوعات التي تغطيها هذه الوحدة..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={unitPublished}
                onChange={(e) => setUnitPublished(e.target.checked)}
                className="w-4 h-4 accent-[#1E3A8A]"
              />
              نشر الوحدة للطلاب المعتمدين
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setUnitFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingUnit}
                className="px-5 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold hover:bg-[#162C6B] cursor-pointer"
              >
                {savingUnit ? 'جاري الحفظ...' : 'حفظ الوحدة'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Inline Lesson Form */}
      {lessonFormOpen && (
        <form
          onSubmit={handleSaveLesson}
          className="bg-white border border-slate-300 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1E3A8A]">
              {editingLessonId ? 'تعديل الدرس' : 'إضافة درس جديد'}
            </h2>
            <button
              type="button"
              onClick={() => setLessonFormOpen(false)}
              aria-label="إغلاق نموذج الدرس"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {lessonError && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              {lessonError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4">
              <label htmlFor="lesson-unit" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                الوحدة التابعة
              </label>
              <select
                id="lesson-unit"
                value={lessonUnitId}
                onChange={(e) => setLessonUnitId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">اختر وحدة...</option>
                {store.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="lesson-title" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                عنوان الدرس
              </label>
              <input
                id="lesson-title"
                type="text"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                maxLength={180}
                required
                placeholder="مثال: قانون فاراداي للحث"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="lesson-order" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                الترتيب
              </label>
              <input
                id="lesson-order"
                type="number"
                min={0}
                max={1000}
                value={lessonOrder}
                onChange={(e) => setLessonOrder(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="lesson-duration" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                المدة (دقيقة)
              </label>
              <input
                id="lesson-duration"
                type="number"
                min={0}
                max={600}
                value={lessonDuration}
                onChange={(e) => setLessonDuration(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lesson-summary" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              ملخص قصير للدرس
            </label>
            <input
              id="lesson-summary"
              type="text"
              value={lessonSummary}
              onChange={(e) => setLessonSummary(e.target.value)}
              maxLength={500}
              placeholder="جملة توضح أهداف هذا الدرس..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label htmlFor="lesson-content" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              الشرح النصي الكامل
            </label>
            <textarea
              id="lesson-content"
              rows={5}
              value={lessonContent}
              onChange={(e) => setLessonContent(e.target.value)}
              maxLength={20000}
              placeholder="اكتب نقاط الشرح والقوانين والأمثلة المحلولة..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm leading-relaxed"
            />
          </div>

          {/* Protected Video & PDF Upload Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1E3A8A] flex items-center gap-1.5">
                  <Film className="w-4 h-4" />
                  فيديو الدرس المحمي (Firebase Storage)
                </span>
                {videoStoragePath && (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoStoragePath('');
                      setVideoFileName('');
                    }}
                    className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                  >
                    إزالة
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-600">
                يُرفع الفيديو مباشرة إلى مجلد مقفول على Firebase Storage دون أي رابط عام (MP4/WebM بحد أقصى 500MB).
              </p>
              {videoFileName && (
                <p dir="ltr" className="text-xs font-mono text-emerald-700 text-right truncate">
                  ✓ {videoFileName}
                </p>
              )}
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:border-[#1E3A8A] text-xs font-bold text-[#0F172A] cursor-pointer">
                <Upload className="w-4 h-4 text-[#1E3A8A]" />
                {videoFileName ? 'استبدال ملف الفيديو' : 'اختيار فيديو للرفع'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/ogg,video/quicktime"
                  onChange={handleVideoFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-[#1E3A8A] flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                ملفات PDF مرفقة (اختياري)
              </span>
              <p className="text-xs text-slate-600">
                ارفع مذكرات أو ملخصات PDF محمية للطلاب المعتمدين فقط (بحد أقصى 25MB للملف).
              </p>
              {attachments.length > 0 && (
                <ul className="space-y-1.5">
                  {attachments.map((att, idx) => (
                    <li
                      key={`${att.storagePath}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="truncate font-medium text-[#0F172A]">
                        {att.name} ({formatFileSize(att.sizeBytes)})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`حذف ${att.name}`}
                        className="text-red-600 hover:text-red-800 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:border-[#1E3A8A] text-xs font-bold text-[#0F172A] cursor-pointer">
                <Upload className="w-4 h-4 text-[#D97E00]" />
                رفع ملف PDF
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handlePdfFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {uploadingLabel && uploadProgress !== null && (
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#1E3A8A] tabular-nums">
                <span>{uploadingLabel}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-[#1E3A8A] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={lessonPublished}
                onChange={(e) => setLessonPublished(e.target.checked)}
                className="w-4 h-4 accent-[#1E3A8A]"
              />
              نشر الدرس للطلاب المعتمدين
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLessonFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingLesson || uploadProgress !== null}
                className="px-5 py-2 rounded-lg bg-[#F59000] hover:bg-[#D97E00] disabled:opacity-50 text-[#0F172A] text-xs font-extrabold cursor-pointer"
              >
                {savingLesson ? 'جاري الحفظ...' : 'حفظ الدرس'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Units & Lessons List */}
      {store.units.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-600">
            لم تقم بإضافة أي وحدات دراسية بعد.
          </p>
          <button
            type="button"
            onClick={openNewUnit}
            className="px-4 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
          >
            أنشئ أول وحدة الآن
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {store.units.map((unit) => {
            const unitLessons = store.lessons
              .filter((l) => l.unitId === unit.id)
              .sort((a, b) => a.order - b.order);

            return (
              <section
                key={unit.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                      <span className="tabular-nums">ترتيب {unit.order}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-bold ${
                          unit.isPublished ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {unit.isPublished ? 'منشورة' : 'مسودة مخفية'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{unitLessons.length} دروس</span>
                    </div>
                    <h2 className="text-lg font-bold text-[#0F172A]">{unit.title}</h2>
                    {unit.description && (
                      <p className="text-xs text-slate-600 mt-1">{unit.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openNewLesson(unit.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#1E3A8A] text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      درس جديد
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditUnit(unit)}
                      aria-label={`تعديل ${unit.title}`}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteUnitId === unit.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void store.deleteUnit(unit.id);
                            setConfirmDeleteUnitId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUnitId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUnitId(unit.id)}
                        aria-label={`حذف ${unit.title}`}
                        className="p-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {unitLessons.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    لا توجد دروس في هذه الوحدة حتى الآن.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {unitLessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#1E3A8A] tabular-nums">
                              #{lesson.order}
                            </span>
                            <h3 className="text-sm font-bold text-[#0F172A]">{lesson.title}</h3>
                            {!lesson.isPublished && (
                              <span className="text-xs text-slate-500">(مسودة)</span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                            <span>
                              {lesson.videoStoragePath ? 'فيديو محمي مرفوع' : 'بدون فيديو'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{lesson.attachments.length} ملف PDF</span>
                            {lesson.durationMinutes > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{lesson.durationMinutes} دقيقة</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditLesson(lesson)}
                            aria-label={`تعديل درس ${lesson.title}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            تعديل
                          </button>
                          {confirmDeleteLessonId === lesson.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void store.deleteLesson(lesson);
                                  setConfirmDeleteLessonId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                              >
                                تأكيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteLessonId(null)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-bold cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLessonId(lesson.id)}
                              aria-label={`حذف درس ${lesson.title}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
