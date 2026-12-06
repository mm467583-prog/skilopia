import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAvatarStoragePath,
  buildLessonStoragePath,
  buildStudentVisualStats,
  calculateStudentProgress,
  formatFileSize,
  getInitials,
  gradeQuizAttempt,
  validateAnnouncementInput,
  validateAvatarFile,
  validateLessonInput,
  validateMediaFile,
  validateProfileUpdateInput,
  validateQuestionInput,
  validateQuizInput,
  validateRegistrationInput,
  validateUnitInput,
} from './lmsLogic';
import type { Lesson, LessonQuestion, Quiz, QuizAttempt, StudentProgress, Unit } from '../types/lms';

const sampleQuiz: Quiz = {
  id: 'quiz_1',
  unitId: 'unit_1',
  lessonId: 'lesson_1',
  title: 'اختبار الوحدة الأولى',
  description: 'مراجعة شاملة',
  passingScore: 70,
  isPublished: true,
  createdAt: 1,
  updatedAt: 1,
  questions: [
    {
      id: 'q1',
      prompt: 'ما ناتج 3 × 4؟',
      options: ['7', '12', '14', '9'],
      correctIndex: 1,
      explanation: '3 × 4 = 12',
    },
    {
      id: 'q2',
      prompt: 'ما وحدة قياس القوة؟',
      options: ['نيوتن', 'جول', 'واط', 'أوم'],
      correctIndex: 0,
      explanation: 'القوة تقاس بالنيوتن.',
    },
    {
      id: 'q3',
      prompt: 'كم عدد أضلاع المثلث؟',
      options: ['2', '4', '3', '5'],
      correctIndex: 2,
      explanation: 'المثلث له 3 أضلاع.',
    },
  ],
};

test('gradeQuizAttempt scores perfect and partial attempts accurately', () => {
  const perfect = gradeQuizAttempt(sampleQuiz, [1, 0, 2]);
  assert.equal(perfect.score, 3);
  assert.equal(perfect.totalQuestions, 3);
  assert.equal(perfect.percentage, 100);
  assert.equal(perfect.passed, true);
  assert.equal(perfect.details.filter((d) => d.isCorrect).length, 3);

  const partialFail = gradeQuizAttempt(sampleQuiz, [1, 1, 0]);
  assert.equal(partialFail.score, 1);
  assert.equal(partialFail.percentage, 33);
  assert.equal(partialFail.passed, false);
});

test('gradeQuizAttempt rejects missing or out-of-range answers', () => {
  assert.throws(() => gradeQuizAttempt(sampleQuiz, [1, 0]));
  assert.throws(() => gradeQuizAttempt(sampleQuiz, [1, 0, 5]));
});

test('calculateStudentProgress computes completion percentage, resume point, and quiz average', () => {
  const units: Unit[] = [
    { id: 'u1', title: 'الوحدة 1', description: '', order: 1, isPublished: true, createdAt: 1, updatedAt: 1 },
    { id: 'u2', title: 'الوحدة 2', description: '', order: 2, isPublished: true, createdAt: 1, updatedAt: 1 },
  ];
  const lessons: Lesson[] = [
    {
      id: 'l1',
      unitId: 'u1',
      title: 'درس 1',
      summary: '',
      content: '',
      order: 1,
      durationMinutes: 10,
      videoStoragePath: '',
      videoFileName: '',
      attachments: [],
      isPublished: true,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'l2',
      unitId: 'u1',
      title: 'درس 2',
      summary: '',
      content: '',
      order: 2,
      durationMinutes: 12,
      videoStoragePath: '',
      videoFileName: '',
      attachments: [],
      isPublished: true,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'l3',
      unitId: 'u2',
      title: 'درس 3',
      summary: '',
      content: '',
      order: 1,
      durationMinutes: 15,
      videoStoragePath: '',
      videoFileName: '',
      attachments: [],
      isPublished: true,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'l4',
      unitId: 'u2',
      title: 'درس 4',
      summary: '',
      content: '',
      order: 2,
      durationMinutes: 18,
      videoStoragePath: '',
      videoFileName: '',
      attachments: [],
      isPublished: true,
      createdAt: 1,
      updatedAt: 1,
    },
  ];
  const progress: StudentProgress = {
    studentId: 's1',
    completedLessonIds: ['l1', 'l2', 'deleted_lesson'],
    lastLessonId: 'l3',
    lastUnitId: 'u2',
    updatedAt: 10,
  };
  const attempts: QuizAttempt[] = [
    {
      id: 'a1',
      quizId: 'quiz_1',
      quizTitle: 'اختبار 1',
      studentId: 's1',
      studentName: 'أحمد',
      answers: [1, 0, 2],
      score: 3,
      totalQuestions: 3,
      percentage: 100,
      passed: true,
      createdAt: 1,
    },
    {
      id: 'a2',
      quizId: 'quiz_2',
      quizTitle: 'اختبار 2',
      studentId: 's1',
      studentName: 'أحمد',
      answers: [0],
      score: 1,
      totalQuestions: 2,
      percentage: 50,
      passed: false,
      createdAt: 2,
    },
  ];

  const summary = calculateStudentProgress(units, lessons, progress, attempts);
  assert.equal(summary.completedCount, 2);
  assert.equal(summary.totalCount, 4);
  assert.equal(summary.percentage, 50);
  assert.equal(summary.continueLesson?.id, 'l3');
  assert.equal(summary.continueUnit?.id, 'u2');
  assert.equal(summary.averageQuizPercentage, 75);
  assert.equal(summary.completedQuizCount, 2);
});

test('validators enforce blueprint limits and reject invalid inputs', () => {
  assert.notEqual(
    validateRegistrationInput({ fullName: 'أ', email: 'bad', password: '123' }),
    null
  );
  assert.equal(
    validateRegistrationInput({ fullName: 'أحمد محمود', email: 'ahmed@example.com', password: 'password123' }),
    null
  );

  assert.notEqual(validateUnitInput({ title: 'أ', description: '', order: 1 }), null);
  assert.equal(validateUnitInput({ title: 'الوحدة الأولى', description: 'شرح', order: 1 }), null);

  assert.notEqual(
    validateLessonInput({ unitId: '', title: 'درس', summary: '', content: '', order: 1, durationMinutes: 10 }),
    null
  );
  assert.equal(
    validateLessonInput({ unitId: 'u1', title: 'الدرس الأول', summary: 'ملخص', content: 'شرح', order: 1, durationMinutes: 15 }),
    null
  );

  assert.notEqual(
    validateQuizInput({ unitId: 'u1', title: 'اختبار', description: '', passingScore: 60, questions: [] }),
    null
  );
  assert.equal(
    validateQuizInput({
      unitId: 'u1',
      title: 'اختبار سريع',
      description: 'مراجعة',
      passingScore: 60,
      questions: sampleQuiz.questions,
    }),
    null
  );

  assert.notEqual(validateAnnouncementInput({ title: 'أ', body: '' }), null);
  assert.equal(validateAnnouncementInput({ title: 'تنبيه هام', body: 'موعد الاختبار غداً' }), null);

  assert.notEqual(validateQuestionInput('لا'), null);
  assert.equal(validateQuestionInput('كيف نحسب التسارع المنتظم؟'), null);
});

test('media validation and storage paths enforce locked private bucket layout', () => {
  assert.equal(
    validateMediaFile({ name: 'lesson1.mp4', type: 'video/mp4', size: 10 * 1024 * 1024 }, 'video'),
    null
  );
  assert.notEqual(
    validateMediaFile({ name: 'script.exe', type: 'application/octet-stream', size: 1024 }, 'video'),
    null
  );
  assert.equal(
    validateMediaFile({ name: 'notes.pdf', type: 'application/pdf', size: 2 * 1024 * 1024 }, 'pdf'),
    null
  );
  assert.notEqual(
    validateMediaFile({ name: 'huge.pdf', type: 'application/pdf', size: 30 * 1024 * 1024 }, 'pdf'),
    null
  );

  const videoPath = buildLessonStoragePath('video', 'unit_1', 'lesson_2', 'شرح الدرس 1.mp4', 1700000000);
  assert.equal(videoPath, 'courses/videos/unit_1/lesson_2/1700000000_1.mp4');
  assert.equal(formatFileSize(1536), '2 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 MB');
});

test('profile update and avatar helpers validate constraints and generate safe paths', () => {
  assert.notEqual(validateProfileUpdateInput({ fullName: 'أ' }), null);
  assert.equal(
    validateProfileUpdateInput({ fullName: 'يوسف أحمد', phone: '01012345678', gradeLevel: 'الثالث الثانوي' }),
    null
  );

  assert.equal(
    validateAvatarFile({ name: 'photo.png', type: 'image/png', size: 400_000 }),
    null
  );
  assert.notEqual(
    validateAvatarFile({ name: 'doc.pdf', type: 'application/pdf', size: 100_000 }),
    null
  );
  assert.notEqual(
    validateAvatarFile({ name: 'huge.jpg', type: 'image/jpeg', size: 3 * 1024 * 1024 }),
    null
  );

  assert.equal(
    buildAvatarStoragePath('user_12', 'My Photo.png', 1700000000),
    'avatars/user_12/1700000000_My_Photo.png'
  );
  assert.equal(getInitials('يوسف أحمد سالم'), 'يأ');
});

test('buildStudentVisualStats computes unit breakdown, study minutes, quiz stats, and questions', () => {
  const units: Unit[] = [
    { id: 'u1', title: 'الوحدة 1', description: '', order: 1, isPublished: true, createdAt: 1, updatedAt: 1 },
    { id: 'u2', title: 'الوحدة 2', description: '', order: 2, isPublished: true, createdAt: 1, updatedAt: 1 },
  ];
  const lessons: Lesson[] = [
    {
      id: 'l1', unitId: 'u1', title: 'د1', summary: '', content: '', order: 1, durationMinutes: 20,
      videoStoragePath: '', videoFileName: '', attachments: [], isPublished: true, createdAt: 1, updatedAt: 1,
    },
    {
      id: 'l2', unitId: 'u1', title: 'د2', summary: '', content: '', order: 2, durationMinutes: 30,
      videoStoragePath: '', videoFileName: '', attachments: [], isPublished: true, createdAt: 1, updatedAt: 1,
    },
    {
      id: 'l3', unitId: 'u2', title: 'د3', summary: '', content: '', order: 1, durationMinutes: 15,
      videoStoragePath: '', videoFileName: '', attachments: [], isPublished: true, createdAt: 1, updatedAt: 1,
    },
  ];
  const progress: StudentProgress = {
    studentId: 's1',
    completedLessonIds: ['l1', 'l2'],
    lastLessonId: 'l2',
    lastUnitId: 'u1',
    updatedAt: 10,
  };
  const attempts: QuizAttempt[] = [
    {
      id: 'a1', quizId: 'q1', quizTitle: 'اختبار 1', studentId: 's1', studentName: 'يوسف',
      answers: [0], score: 2, totalQuestions: 3, percentage: 67, passed: false, createdAt: 100,
    },
    {
      id: 'a2', quizId: 'q1', quizTitle: 'اختبار 1', studentId: 's1', studentName: 'يوسف',
      answers: [0], score: 3, totalQuestions: 3, percentage: 100, passed: true, createdAt: 200,
    },
  ];
  const questions: LessonQuestion[] = [
    {
      id: 'lq1', lessonId: 'l1', lessonTitle: 'د1', unitId: 'u1', studentId: 's1', studentName: 'يوسف',
      questionText: 'سؤال', answerText: 'رد', status: 'answered', answeredBy: 'مدرس', createdAt: 1, updatedAt: 2,
    },
    {
      id: 'lq2', lessonId: 'l2', lessonTitle: 'د2', unitId: 'u1', studentId: 's1', studentName: 'يوسف',
      questionText: 'سؤال 2', answerText: '', status: 'open', answeredBy: '', createdAt: 3, updatedAt: 3,
    },
  ];

  const stats = buildStudentVisualStats(units, lessons, progress, attempts, questions);
  assert.equal(stats.overallCompletionPct, 67);
  assert.equal(stats.completedLessonsCount, 2);
  assert.equal(stats.totalLessonsCount, 3);
  assert.equal(stats.completedMinutes, 50);
  assert.equal(stats.totalMinutes, 65);
  assert.equal(stats.unitBreakdown.length, 2);
  assert.equal(stats.unitBreakdown[0].percentage, 100);
  assert.equal(stats.unitBreakdown[1].percentage, 0);
  assert.equal(stats.quizStats.totalAttempts, 2);
  assert.equal(stats.quizStats.passedCount, 1);
  assert.equal(stats.quizStats.passRatePct, 50);
  assert.equal(stats.quizStats.averagePct, 84);
  assert.equal(stats.quizStats.bestPct, 100);
  assert.equal(stats.questionsStats.total, 2);
  assert.equal(stats.questionsStats.answered, 1);
  assert.equal(stats.questionsStats.open, 1);
});
