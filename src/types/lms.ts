export type UserRole = 'student' | 'teacher';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  gradeLevel?: string;
  avatarStoragePath?: string;
  joinRequestNote?: string;
  role: UserRole;
  status: ApprovalStatus;
  createdAt: number;
  updatedAt: number;
}

export interface CourseSettings {
  subjectName: string;
  stageName: string;
  teacherName: string;
  welcomeMessage: string;
  updatedAt: number;
}

export interface Unit {
  id: string;
  title: string;
  description: string;
  order: number;
  isPublished: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface LessonAttachment {
  name: string;
  storagePath: string;
  sizeBytes: number;
}

export interface Lesson {
  id: string;
  unitId: string;
  title: string;
  summary: string;
  content: string;
  order: number;
  durationMinutes: number;
  videoStoragePath: string;
  videoFileName: string;
  attachments: LessonAttachment[];
  isPublished: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  unitId: string;
  lessonId: string;
  title: string;
  description: string;
  passingScore: number;
  questions: QuizQuestion[];
  isPublished: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  studentId: string;
  studentName: string;
  answers: number[];
  score: number;
  totalQuestions: number;
  percentage: number;
  passed: boolean;
  createdAt: number;
}

export interface StudentProgress {
  studentId: string;
  completedLessonIds: string[];
  lastLessonId: string;
  lastUnitId: string;
  updatedAt: number;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  authorId: string;
  authorName: string;
  createdAt: number;
  updatedAt: number;
}

export interface LessonQuestion {
  id: string;
  lessonId: string;
  lessonTitle: string;
  unitId: string;
  studentId: string;
  studentName: string;
  questionText: string;
  answerText: string;
  status: 'open' | 'answered';
  answeredBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface GradeDetail {
  questionId: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
}

export interface QuizGradeResult {
  score: number;
  totalQuestions: number;
  percentage: number;
  passed: boolean;
  details: GradeDetail[];
}

export interface ProgressSummary {
  completedCount: number;
  totalCount: number;
  percentage: number;
  continueLesson: Lesson | null;
  continueUnit: Unit | null;
  averageQuizPercentage: number | null;
  completedQuizCount: number;
}

export interface UnitProgressStat {
  unitId: string;
  unitTitle: string;
  completedCount: number;
  totalCount: number;
  percentage: number;
}

export interface StudentVisualStats {
  overallCompletionPct: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  completedMinutes: number;
  totalMinutes: number;
  unitBreakdown: UnitProgressStat[];
  quizStats: {
    totalAttempts: number;
    passedCount: number;
    passRatePct: number | null;
    averagePct: number | null;
    bestPct: number | null;
    recentAttempts: QuizAttempt[];
  };
  questionsStats: {
    total: number;
    answered: number;
    open: number;
  };
}

export type EmailProviderKind = 'smtp' | 'resend' | 'none';

export interface EmailServiceStatus {
  configured: boolean;
  provider: EmailProviderKind;
  teacherEmail?: string;
}

export interface JoinRequestNotifyResult {
  ok: boolean;
  delivered: boolean;
  provider: EmailProviderKind;
  teacherEmailMasked: string;
  message: string;
}

export interface VerifiedJoinActionPayload {
  valid: true;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
  studentGradeLevel?: string;
  joinRequestNote?: string;
  action: 'approve' | 'reject' | 'review';
  expiresAt: number;
}

