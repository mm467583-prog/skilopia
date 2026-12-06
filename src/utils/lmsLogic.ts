import type {
  Lesson,
  LessonQuestion,
  ProgressSummary,
  Quiz,
  QuizAttempt,
  QuizGradeResult,
  QuizQuestion,
  StudentProgress,
  StudentVisualStats,
  Unit,
} from '../types/lms';

export const BLUEPRINT_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  emailMax: 200,
  phoneMax: 30,
  gradeLevelMax: 80,
  joinRequestNoteMax: 400,
  unitTitleMin: 2,
  unitTitleMax: 150,
  unitDescMax: 800,
  lessonTitleMin: 2,
  lessonTitleMax: 180,
  lessonSummaryMax: 500,
  lessonContentMax: 20000,
  quizTitleMin: 2,
  quizTitleMax: 180,
  quizDescMax: 600,
  quizMaxQuestions: 50,
  announcementTitleMin: 2,
  announcementTitleMax: 180,
  announcementBodyMin: 2,
  announcementBodyMax: 4000,
  questionTextMin: 3,
  questionTextMax: 2000,
  answerTextMax: 4000,
  maxVideoBytes: 500 * 1024 * 1024,
  maxPdfBytes: 25 * 1024 * 1024,
  maxAvatarBytes: 2 * 1024 * 1024,
  maxAttachmentsPerLesson: 10,
} as const;

export function gradeQuizAttempt(quiz: Quiz, answers: number[]): QuizGradeResult {
  if (!quiz.questions || quiz.questions.length === 0) {
    throw new Error('الاختبار لا يحتوي على أسئلة.');
  }
  if (answers.length !== quiz.questions.length) {
    throw new Error('يرجى الإجابة على جميع أسئلة الاختبار قبل التسليم.');
  }

  let score = 0;
  const details = quiz.questions.map((question, index) => {
    const selectedIndex = answers[index];
    if (
      typeof selectedIndex !== 'number' ||
      !Number.isInteger(selectedIndex) ||
      selectedIndex < 0 ||
      selectedIndex >= question.options.length
    ) {
      throw new Error(`يرجى اختيار إجابة صحيحة للسؤال رقم ${index + 1}.`);
    }
    const isCorrect = selectedIndex === question.correctIndex;
    if (isCorrect) score += 1;
    return {
      questionId: question.id,
      selectedIndex,
      correctIndex: question.correctIndex,
      isCorrect,
    };
  });

  const totalQuestions = quiz.questions.length;
  const percentage = Math.round((score / totalQuestions) * 100);
  const passed = percentage >= quiz.passingScore;

  return {
    score,
    totalQuestions,
    percentage,
    passed,
    details,
  };
}

export function calculateStudentProgress(
  units: Unit[],
  lessons: Lesson[],
  progress: StudentProgress | null,
  attempts: QuizAttempt[]
): ProgressSummary {
  const sortedUnits = [...units].sort((a, b) => a.order - b.order);
  const unitOrderMap = new Map(sortedUnits.map((u, idx) => [u.id, idx]));
  const publishedLessons = [...lessons]
    .filter((lesson) => unitOrderMap.has(lesson.unitId))
    .sort((a, b) => {
      const unitDiff = (unitOrderMap.get(a.unitId) ?? 0) - (unitOrderMap.get(b.unitId) ?? 0);
      if (unitDiff !== 0) return unitDiff;
      return a.order - b.order;
    });

  const validLessonIds = new Set(publishedLessons.map((l) => l.id));
  const completedIds = (progress?.completedLessonIds ?? []).filter((id) =>
    validLessonIds.has(id)
  );
  const completedSet = new Set(completedIds);

  const totalCount = publishedLessons.length;
  const completedCount = completedSet.size;
  const percentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  let continueLesson: Lesson | null = null;
  if (progress?.lastLessonId) {
    continueLesson = publishedLessons.find((l) => l.id === progress.lastLessonId) ?? null;
  }
  if (!continueLesson) {
    continueLesson =
      publishedLessons.find((l) => !completedSet.has(l.id)) ?? publishedLessons[0] ?? null;
  }

  const continueUnit = continueLesson
    ? sortedUnits.find((u) => u.id === continueLesson.unitId) ?? null
    : sortedUnits[0] ?? null;

  const uniqueQuizzes = new Set(attempts.map((a) => a.quizId));
  const averageQuizPercentage =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / attempts.length)
      : null;

  return {
    completedCount,
    totalCount,
    percentage,
    continueLesson,
    continueUnit,
    averageQuizPercentage,
    completedQuizCount: uniqueQuizzes.size,
  };
}

export function validateRegistrationInput(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  gradeLevel?: string;
}): string | null {
  const name = input.fullName.trim();
  const email = input.email.trim();
  if (name.length < BLUEPRINT_LIMITS.fullNameMin || name.length > BLUEPRINT_LIMITS.fullNameMax) {
    return 'يرجى كتابة الاسم الكامل (من حرفين إلى ١٠٠ حرف).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > BLUEPRINT_LIMITS.emailMax) {
    return 'يرجى إدخال بريد إلكتروني صحيح.';
  }
  if (input.password.length < 6) {
    return 'كلمة المرور يجب أن تكون ٦ أحرف على الأقل.';
  }
  if (input.phone && input.phone.trim().length > BLUEPRINT_LIMITS.phoneMax) {
    return 'رقم الهاتف طويل جداً.';
  }
  if (input.gradeLevel && input.gradeLevel.trim().length > BLUEPRINT_LIMITS.gradeLevelMax) {
    return 'اسم الصف الدراسي طويل جداً.';
  }
  return null;
}

export function validateUnitInput(input: {
  title: string;
  description: string;
  order: number;
}): string | null {
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.unitTitleMin || title.length > BLUEPRINT_LIMITS.unitTitleMax) {
    return 'عنوان الوحدة يجب أن يكون بين حرفين و١٥٠ حرفاً.';
  }
  if (input.description.trim().length > BLUEPRINT_LIMITS.unitDescMax) {
    return 'وصف الوحدة يجب ألا يتجاوز ٨٠٠ حرف.';
  }
  if (!Number.isFinite(input.order) || input.order < 0 || input.order > 1000) {
    return 'ترتيب الوحدة يجب أن يكون رقماً بين ٠ و١٠٠٠.';
  }
  return null;
}

export function validateLessonInput(input: {
  unitId: string;
  title: string;
  summary: string;
  content: string;
  order: number;
  durationMinutes: number;
}): string | null {
  if (!input.unitId || !/^[a-zA-Z0-9_-]+$/.test(input.unitId)) {
    return 'يرجى اختيار الوحدة التابعة للدرس.';
  }
  const title = input.title.trim();
  if (
    title.length < BLUEPRINT_LIMITS.lessonTitleMin ||
    title.length > BLUEPRINT_LIMITS.lessonTitleMax
  ) {
    return 'عنوان الدرس يجب أن يكون بين حرفين و١٨٠ حرفاً.';
  }
  if (input.summary.trim().length > BLUEPRINT_LIMITS.lessonSummaryMax) {
    return 'ملخص الدرس يجب ألا يتجاوز ٥٠٠ حرف.';
  }
  if (input.content.trim().length > BLUEPRINT_LIMITS.lessonContentMax) {
    return 'الشرح النصي يتجاوز الحد الأقصى المسموح به.';
  }
  if (!Number.isFinite(input.order) || input.order < 0 || input.order > 1000) {
    return 'ترتيب الدرس غير صالح.';
  }
  if (
    !Number.isFinite(input.durationMinutes) ||
    input.durationMinutes < 0 ||
    input.durationMinutes > 600
  ) {
    return 'مدة الدرس بالدقائق غير صالحة.';
  }
  return null;
}

export function validateQuizInput(input: {
  unitId: string;
  title: string;
  description: string;
  passingScore: number;
  questions: QuizQuestion[];
}): string | null {
  if (!input.unitId || !/^[a-zA-Z0-9_-]+$/.test(input.unitId)) {
    return 'يرجى اختيار الوحدة المرتبطة بالاختبار.';
  }
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.quizTitleMin || title.length > BLUEPRINT_LIMITS.quizTitleMax) {
    return 'عنوان الاختبار يجب أن يكون بين حرفين و١٨٠ حرفاً.';
  }
  if (input.description.trim().length > BLUEPRINT_LIMITS.quizDescMax) {
    return 'وصف الاختبار يجب ألا يتجاوز ٦٠٠ حرف.';
  }
  if (
    !Number.isFinite(input.passingScore) ||
    input.passingScore < 0 ||
    input.passingScore > 100
  ) {
    return 'نسبة النجاح يجب أن تكون بين ٠ و١٠٠.';
  }
  if (
    !Array.isArray(input.questions) ||
    input.questions.length < 1 ||
    input.questions.length > BLUEPRINT_LIMITS.quizMaxQuestions
  ) {
    return 'يجب إضافة سؤال واحد على الأقل (بحد أقصى ٥٠ سؤالاً).';
  }
  for (let i = 0; i < input.questions.length; i += 1) {
    const q = input.questions[i];
    if (!q.prompt.trim()) {
      return `يرجى كتابة نص السؤال رقم ${i + 1}.`;
    }
    if (q.options.some((opt) => !opt.trim())) {
      return `يرجى ملء جميع الخيارات الأربعة في السؤال رقم ${i + 1}.`;
    }
    if (q.correctIndex < 0 || q.correctIndex > 3) {
      return `يرجى تحديد الإجابة الصحيحة في السؤال رقم ${i + 1}.`;
    }
  }
  return null;
}

export function validateAnnouncementInput(input: { title: string; body: string }): string | null {
  const title = input.title.trim();
  const body = input.body.trim();
  if (
    title.length < BLUEPRINT_LIMITS.announcementTitleMin ||
    title.length > BLUEPRINT_LIMITS.announcementTitleMax
  ) {
    return 'عنوان الإعلان يجب أن يكون بين حرفين و١٨٠ حرفاً.';
  }
  if (
    body.length < BLUEPRINT_LIMITS.announcementBodyMin ||
    body.length > BLUEPRINT_LIMITS.announcementBodyMax
  ) {
    return 'نص الإعلان يجب أن يكون بين حرفين و٤٠٠٠ حرف.';
  }
  return null;
}

export function validateQuestionInput(text: string): string | null {
  const trimmed = text.trim();
  if (
    trimmed.length < BLUEPRINT_LIMITS.questionTextMin ||
    trimmed.length > BLUEPRINT_LIMITS.questionTextMax
  ) {
    return 'يرجى كتابة سؤالك بوضوح (٣ أحرف على الأقل وبحد أقصى ٢٠٠٠ حرف).';
  }
  return null;
}

export function validateMediaFile(
  file: { name: string; type: string; size: number },
  kind: 'video' | 'pdf'
): string | null {
  if (kind === 'video') {
    const allowed = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
    if (!allowed.includes(file.type)) {
      return 'صيغة الفيديو غير مدعومة. يرجى رفع ملف MP4 أو WebM أو OGG.';
    }
    if (file.size > BLUEPRINT_LIMITS.maxVideoBytes) {
      return 'حجم الفيديو يتجاوز الحد الأقصى المسموح به (500 ميجابايت).';
    }
    return null;
  }

  if (file.type !== 'application/pdf') {
    return 'يرجى رفع ملف بصيغة PDF فقط.';
  }
  if (file.size > BLUEPRINT_LIMITS.maxPdfBytes) {
    return 'حجم ملف PDF يتجاوز الحد الأقصى المسموح به (25 ميجابايت).';
  }
  return null;
}

export function sanitizeStorageFileName(fileName: string): string {
  const cleaned = fileName
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+/, '');
  return cleaned.length > 0 ? cleaned.slice(0, 120) : 'file';
}

export function buildLessonStoragePath(
  kind: 'video' | 'pdf',
  unitId: string,
  lessonId: string,
  fileName: string,
  timestamp = Date.now()
): string {
  const safeName = sanitizeStorageFileName(fileName);
  const folder = kind === 'video' ? 'videos' : 'attachments';
  return `courses/${folder}/${unitId}/${lessonId}/${timestamp}_${safeName}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatArabicDate(timestampMs: number): string {
  if (!timestampMs) return 'الآن';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(timestampMs));
  } catch {
    return new Date(timestampMs).toLocaleDateString();
  }
}

export function validateProfileUpdateInput(input: {
  fullName: string;
  phone?: string;
  gradeLevel?: string;
}): string | null {
  const name = input.fullName.trim();
  if (name.length < BLUEPRINT_LIMITS.fullNameMin || name.length > BLUEPRINT_LIMITS.fullNameMax) {
    return 'الاسم الكامل يجب أن يكون بين حرفين و١٠٠ حرف.';
  }
  if (input.phone && input.phone.trim().length > BLUEPRINT_LIMITS.phoneMax) {
    return 'رقم الهاتف يجب ألا يتجاوز ٣٠ حرفاً.';
  }
  if (input.gradeLevel && input.gradeLevel.trim().length > BLUEPRINT_LIMITS.gradeLevelMax) {
    return 'الصف الدراسي يجب ألا يتجاوز ٨٠ حرفاً.';
  }
  return null;
}

export function validateAvatarFile(file: { name: string; type: string; size: number }): string | null {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return 'صيغة الصورة غير مدعومة. يرجى اختيار صورة JPG أو PNG أو WebP.';
  }
  if (file.size <= 0 || file.size > BLUEPRINT_LIMITS.maxAvatarBytes) {
    return 'حجم صورة العرض يجب ألا يتجاوز 2 ميجابايت.';
  }
  return null;
}

export function buildAvatarStoragePath(
  userId: string,
  fileName: string,
  timestamp = Date.now()
): string {
  const safeName = sanitizeStorageFileName(fileName);
  return `avatars/${userId}/${timestamp}_${safeName}`;
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ط';
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`;
}

export function buildStudentVisualStats(
  units: Unit[],
  lessons: Lesson[],
  progress: StudentProgress | null,
  attempts: QuizAttempt[],
  questions: LessonQuestion[]
): StudentVisualStats {
  const sortedUnits = [...units].sort((a, b) => a.order - b.order);
  const completedSet = new Set(progress?.completedLessonIds ?? []);

  let totalLessonsCount = 0;
  let completedLessonsCount = 0;
  let totalMinutes = 0;
  let completedMinutes = 0;

  const unitBreakdown = sortedUnits.map((unit) => {
    const unitLessons = lessons.filter((l) => l.unitId === unit.id);
    const unitCompleted = unitLessons.filter((l) => completedSet.has(l.id));
    totalLessonsCount += unitLessons.length;
    completedLessonsCount += unitCompleted.length;
    for (const l of unitLessons) {
      totalMinutes += Math.max(0, l.durationMinutes || 0);
      if (completedSet.has(l.id)) {
        completedMinutes += Math.max(0, l.durationMinutes || 0);
      }
    }
    const percentage =
      unitLessons.length === 0
        ? 0
        : Math.round((unitCompleted.length / unitLessons.length) * 100);
    return {
      unitId: unit.id,
      unitTitle: unit.title,
      completedCount: unitCompleted.length,
      totalCount: unitLessons.length,
      percentage,
    };
  });

  const overallCompletionPct =
    totalLessonsCount === 0
      ? 0
      : Math.round((completedLessonsCount / totalLessonsCount) * 100);

  const sortedAttempts = [...attempts].sort((a, b) => b.createdAt - a.createdAt);
  const totalAttempts = sortedAttempts.length;
  const passedCount = sortedAttempts.filter((a) => a.passed).length;
  const passRatePct =
    totalAttempts === 0 ? null : Math.round((passedCount / totalAttempts) * 100);
  const averagePct =
    totalAttempts === 0
      ? null
      : Math.round(sortedAttempts.reduce((sum, a) => sum + a.percentage, 0) / totalAttempts);
  const bestPct =
    totalAttempts === 0
      ? null
      : Math.max(...sortedAttempts.map((a) => a.percentage));

  const answered = questions.filter((q) => q.status === 'answered').length;
  const open = questions.length - answered;

  return {
    overallCompletionPct,
    completedLessonsCount,
    totalLessonsCount,
    completedMinutes,
    totalMinutes,
    unitBreakdown,
    quizStats: {
      totalAttempts,
      passedCount,
      passRatePct,
      averagePct,
      bestPct,
      recentAttempts: sortedAttempts.slice(0, 6).reverse(),
    },
    questionsStats: {
      total: questions.length,
      answered,
      open,
    },
  };
}

export function validateJoinRequestNote(note: string): string | null {
  if (note.trim().length > BLUEPRINT_LIMITS.joinRequestNoteMax) {
    return 'رسالة طلب الانضمام يجب ألا تتجاوز ٤٠٠ حرف.';
  }
  return null;
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 1) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***${domain}`;
}

export interface ParsedJoinActionQuery {
  action: 'approve' | 'reject' | 'review';
  studentId: string;
  token: string;
}

export function parseJoinActionParams(search: string): ParsedJoinActionQuery | null {
  const params = new URLSearchParams(search);
  const action = params.get('joinAction');
  const studentId = params.get('studentId')?.trim() ?? '';
  const token = params.get('token')?.trim() ?? '';
  if (action !== 'approve' && action !== 'reject' && action !== 'review') {
    return null;
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(studentId) || token.length < 16 || token.length > 2048) {
    return null;
  }
  return { action, studentId, token };
}

