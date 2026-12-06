import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getBlob, ref, uploadBytesResumable } from 'firebase/storage';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  storage,
} from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  DEFAULT_COURSE_SETTINGS,
  PREVIEW_ANNOUNCEMENTS,
  PREVIEW_ATTEMPTS,
  PREVIEW_LESSONS,
  PREVIEW_PENDING_PROFILE,
  PREVIEW_PROGRESS_LIST,
  PREVIEW_QUESTIONS,
  PREVIEW_QUIZZES,
  PREVIEW_STUDENT_PROFILE,
  PREVIEW_STUDENTS,
  PREVIEW_TEACHER_PROFILE,
  PREVIEW_UNITS,
} from '../data/previewSeed';
import type {
  Announcement,
  ApprovalStatus,
  CourseSettings,
  EmailServiceStatus,
  JoinRequestNotifyResult,
  Lesson,
  LessonAttachment,
  LessonQuestion,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  StudentProgress,
  Unit,
  UserProfile,
  VerifiedJoinActionPayload,
} from '../types/lms';
import {
  buildAvatarStoragePath,
  buildLessonStoragePath,
  gradeQuizAttempt,
  maskEmailAddress,
} from '../utils/lmsLogic';

export type PreviewMode = 'none' | 'student' | 'teacher' | 'pending';

function isEmbeddedPreviewIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function detectPreviewMode(): PreviewMode {
  if (typeof window === 'undefined') return 'none';
  const params = new URLSearchParams(window.location.search);
  const preview = params.get('preview');
  const autostart = params.get('autostart');
  const requestedMode: PreviewMode =
    preview === 'student' || preview === 'teacher' || preview === 'pending'
      ? preview
      : autostart === '1'
        ? 'student'
        : 'none';

  if (requestedMode === 'none') {
    return 'none';
  }

  if (!isEmbeddedPreviewIframe()) {
    console.info(
      '[Skilopia] Preview/demo mode parameters (?preview / ?autostart) were ignored because the app is running in a direct top-level visit outside the AI Studio preview iframe.'
    );
    return 'none';
  }

  return requestedMode;
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export interface SkilopiaStore {
  previewMode: PreviewMode;
  loadingAuth: boolean;
  authSubmitting: boolean;
  firebaseUser: User | null;
  emailVerified: boolean;
  profile: UserProfile | null;
  courseSettings: CourseSettings;
  units: Unit[];
  lessons: Lesson[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  announcements: Announcement[];
  questions: LessonQuestion[];
  students: UserProfile[];
  allProgress: Record<string, StudentProgress>;
  myProgress: StudentProgress | null;
  authError: string | null;
  clearAuthError: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerStudent: (input: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    gradeLevel?: string;
    joinRequestNote?: string;
  }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<boolean>;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  avatarPreviewUrl: string | null;
  emailStatus: EmailServiceStatus | null;
  lastJoinRequestResult: JoinRequestNotifyResult | null;
  // Student actions
  sendJoinRequestEmail: (note?: string) => Promise<JoinRequestNotifyResult>;
  recordLessonVisit: (lesson: Lesson) => Promise<void>;
  toggleLessonComplete: (lesson: Lesson) => Promise<void>;
  submitQuizAttempt: (quiz: Quiz, answers: number[]) => Promise<QuizAttempt>;
  submitLessonQuestion: (lesson: Lesson, questionText: string) => Promise<void>;
  downloadProtectedAttachment: (attachment: LessonAttachment) => Promise<void>;
  updateMyProfile: (input: {
    fullName: string;
    phone?: string;
    gradeLevel?: string;
  }) => Promise<void>;
  uploadMyAvatar: (file: File, onProgress?: (percent: number) => void) => Promise<void>;
  removeMyAvatar: () => Promise<void>;
  // Teacher actions
  verifyJoinActionLink: (
    studentId: string,
    token: string
  ) => Promise<VerifiedJoinActionPayload | { valid: false; error: string }>;
  sendTestTeacherEmail: () => Promise<{ ok: boolean; message: string }>;
  updateStudentStatus: (uid: string, status: ApprovalStatus) => Promise<void>;
  saveCourseSettings: (input: Omit<CourseSettings, 'updatedAt'>) => Promise<void>;
  saveUnit: (
    input: { title: string; description: string; order: number; isPublished: boolean },
    existingId?: string
  ) => Promise<string>;
  deleteUnit: (unitId: string) => Promise<void>;
  saveLesson: (
    input: {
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
    },
    existingId?: string
  ) => Promise<string>;
  deleteLesson: (lesson: Lesson) => Promise<void>;
  uploadLessonMedia: (
    kind: 'video' | 'pdf',
    unitId: string,
    lessonId: string,
    file: File,
    onProgress?: (percent: number) => void
  ) => Promise<{ storagePath: string; fileName: string; sizeBytes: number }>;
  saveQuiz: (
    input: {
      unitId: string;
      lessonId: string;
      title: string;
      description: string;
      passingScore: number;
      questions: QuizQuestion[];
      isPublished: boolean;
    },
    existingId?: string
  ) => Promise<string>;
  deleteQuiz: (quizId: string) => Promise<void>;
  saveAnnouncement: (
    input: { title: string; body: string; isPinned: boolean },
    existingId?: string
  ) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;
  answerLessonQuestion: (questionId: string, answerText: string) => Promise<void>;
  deleteLessonQuestion: (questionId: string) => Promise<void>;
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: string }).code)
      : '';

  // Keep original technical details strictly in console logs for teachers/developers
  if (error) {
    console.warn('[Skilopia Auth]', code || 'unknown-error', error);
  }

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة. يرجى التأكد من كتابته بشكل سليم.';
    case 'auth/missing-email':
      return 'يرجى كتابة بريدك الإلكتروني أولاً.';
    case 'auth/missing-password':
      return 'يرجى كتابة كلمة المرور أولاً.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل بالفعل. جرب تسجيل الدخول بدلاً من إنشاء حساب جديد.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة، يجب أن تكون ٦ أحرف على الأقل.';
    case 'auth/operation-not-allowed':
      return 'الدخول بالبريد وكلمة المرور غير متاح حالياً — سجّل بحساب Google';
    case 'auth/user-disabled':
      return 'تم إيقاف هذا الحساب مؤقتاً. يرجى التواصل مع المدرس للمساعدة.';
    case 'auth/account-exists-with-different-credential':
      return 'هذا البريد مسجل بطريقة دخول مختلفة. جرب الدخول بالبريد وكلمة المرور أو بحساب Google.';
    case 'auth/popup-closed-by-user':
    case 'auth/user-cancelled':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
    case 'auth/cancelled-popup-request':
      return 'تم إلغاء طلب تسجيل الدخول السابق. يرجى المحاولة مرة أخرى.';
    case 'auth/popup-blocked':
      return 'تعذر فتح نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مجدداً.';
    case 'auth/unauthorized-domain':
      return 'تعذر تسجيل الدخول من هذا الرابط حالياً. يرجى التواصل مع المدرس.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالإنترنت. يرجى التحقق من الشبكة والمحاولة مرة أخرى.';
    case 'auth/too-many-requests':
      return 'تم تنفيذ محاولات كثيرة خلال وقت قصير. يرجى الانتظار قليلاً ثم المحاولة مجدداً.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'انتهت صلاحية هذا الرابط أو لم يعد صالحاً. يرجى طلب رابط جديد.';
    default:
      return 'حدث خطأ غير متوقع أثناء تسجيل الدخول. يرجى المحاولة مرة أخرى.';
  }
}

async function signInWithGooglePopupSafely(): Promise<void> {
  if (typeof window === 'undefined') {
    await signInWithPopup(auth, googleProvider);
    return;
  }

  let openedPopup: Window | null = null;
  const originalWindowOpen = window.open.bind(window);
  let windowOpenPatched = true;

  let pollIntervalId: number | null = null;
  let closeGraceTimerId: number | null = null;
  let preOpenTimeoutId: number | null = null;
  let settled = false;
  let rejectGuard: ((err: unknown) => void) | null = null;

  const restoreWindowOpen = () => {
    if (windowOpenPatched) {
      window.open = originalWindowOpen;
      windowOpenPatched = false;
    }
  };

  window.open = ((...args: Parameters<typeof window.open>) => {
    try {
      const popup = originalWindowOpen(...args);
      if (!openedPopup && popup) {
        openedPopup = popup;
        if (preOpenTimeoutId !== null) {
          window.clearTimeout(preOpenTimeoutId);
          preOpenTimeoutId = null;
        }
      }
      return popup;
    } finally {
      restoreWindowOpen();
    }
  }) as typeof window.open;

  const cleanup = () => {
    restoreWindowOpen();
    if (pollIntervalId !== null) {
      window.clearInterval(pollIntervalId);
      pollIntervalId = null;
    }
    if (closeGraceTimerId !== null) {
      window.clearTimeout(closeGraceTimerId);
      closeGraceTimerId = null;
    }
    if (preOpenTimeoutId !== null) {
      window.clearTimeout(preOpenTimeoutId);
      preOpenTimeoutId = null;
    }
    window.removeEventListener('focus', checkPopupClosed);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };

  const triggerPopupClosedError = () => {
    if (settled) return;
    settled = true;
    cleanup();
    const err = Object.assign(
      new Error('The popup has been closed by the user before finalizing the operation.'),
      { code: 'auth/popup-closed-by-user' }
    );
    rejectGuard?.(err);
  };

  const scheduleCloseGraceCheck = () => {
    if (settled || closeGraceTimerId !== null) return;
    // Firebase waits ~8s after popup close before rejecting; allow a short grace window
    // so legitimate OAuth handoffs finish, while settling promptly if the user closed it.
    closeGraceTimerId = window.setTimeout(() => {
      closeGraceTimerId = null;
      if (!settled) {
        triggerPopupClosedError();
      }
    }, 1200);
  };

  const checkPopupClosed = () => {
    if (settled || !openedPopup) return;
    if (preOpenTimeoutId !== null) {
      window.clearTimeout(preOpenTimeoutId);
      preOpenTimeoutId = null;
    }
    try {
      if (openedPopup.closed) {
        scheduleCloseGraceCheck();
      }
    } catch {
      // Ignore cross-origin window access errors
    }
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      checkPopupClosed();
    }
  };

  const guardPromise = new Promise<never>((_, reject) => {
    rejectGuard = reject;
  });

  const firebasePromise = signInWithPopup(auth, googleProvider);
  void firebasePromise.catch(() => {
    // Prevent unhandled rejection if guardPromise settles first
  });

  window.addEventListener('focus', checkPopupClosed);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  pollIntervalId = window.setInterval(checkPopupClosed, 250);

  preOpenTimeoutId = window.setTimeout(() => {
    preOpenTimeoutId = null;
    if (!settled && !openedPopup) {
      triggerPopupClosedError();
    }
  }, 12000);

  try {
    await Promise.race([
      firebasePromise.then((cred) => {
        settled = true;
        return cred;
      }),
      guardPromise,
    ]);
  } finally {
    settled = true;
    cleanup();
  }
}

export function useSkilopiaStore(): SkilopiaStore {
  const [previewMode] = useState<PreviewMode>(() => detectPreviewMode());
  const isPreview = previewMode !== 'none';

  const [loadingAuth, setLoadingAuth] = useState<boolean>(!isPreview);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState<boolean>(isPreview);
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    if (previewMode === 'teacher') return PREVIEW_TEACHER_PROFILE;
    if (previewMode === 'student') return PREVIEW_STUDENT_PROFILE;
    if (previewMode === 'pending') return PREVIEW_PENDING_PROFILE;
    return null;
  });

  const [courseSettings, setCourseSettings] = useState<CourseSettings>(DEFAULT_COURSE_SETTINGS);
  const [units, setUnits] = useState<Unit[]>(isPreview ? PREVIEW_UNITS : []);
  const [lessons, setLessons] = useState<Lesson[]>(isPreview ? PREVIEW_LESSONS : []);
  const [quizzes, setQuizzes] = useState<Quiz[]>(isPreview ? PREVIEW_QUIZZES : []);
  const [attempts, setAttempts] = useState<QuizAttempt[]>(
    previewMode === 'student'
      ? PREVIEW_ATTEMPTS.filter((a) => a.studentId === PREVIEW_STUDENT_PROFILE.uid)
      : isPreview
        ? PREVIEW_ATTEMPTS
        : []
  );
  const [announcements, setAnnouncements] = useState<Announcement[]>(
    isPreview ? PREVIEW_ANNOUNCEMENTS : []
  );
  const [questions, setQuestions] = useState<LessonQuestion[]>(
    previewMode === 'student'
      ? PREVIEW_QUESTIONS.filter((q) => q.studentId === PREVIEW_STUDENT_PROFILE.uid)
      : isPreview
        ? PREVIEW_QUESTIONS
        : []
  );
  const [students, setStudents] = useState<UserProfile[]>(
    previewMode === 'teacher' ? PREVIEW_STUDENTS : []
  );
  const [allProgress, setAllProgress] = useState<Record<string, StudentProgress>>(() => {
    if (!isPreview) return {};
    const map: Record<string, StudentProgress> = {};
    for (const item of PREVIEW_PROGRESS_LIST) {
      map[item.studentId] = item;
    }
    return map;
  });
  const [authError, setAuthError] = useState<string | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<EmailServiceStatus | null>(
    isPreview
      ? {
          configured: true,
          provider: 'smtp',
          teacherEmail: BOOTSTRAPPED_ADMIN_EMAIL,
        }
      : null
  );
  const [lastJoinRequestResult, setLastJoinRequestResult] =
    useState<JoinRequestNotifyResult | null>(null);
  const avatarBlobUrlRef = useRef<string | null>(null);
  const loadedAvatarPathRef = useRef<string>('');

  const setManagedAvatarUrl = useCallback((nextUrl: string | null, storagePath = '') => {
    if (avatarBlobUrlRef.current && avatarBlobUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(avatarBlobUrlRef.current);
    }
    avatarBlobUrlRef.current = nextUrl;
    loadedAvatarPathRef.current = storagePath;
    setAvatarPreviewUrl(nextUrl);
  }, []);

  useEffect(() => {
    return () => {
      if (avatarBlobUrlRef.current) {
        URL.revokeObjectURL(avatarBlobUrlRef.current);
        avatarBlobUrlRef.current = null;
      }
    };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Load public course settings
  useEffect(() => {
    if (isPreview) return;
    const settingsRef = doc(db, 'settings', 'course');
    const unsub = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setCourseSettings({
            subjectName: String(d.subjectName || DEFAULT_COURSE_SETTINGS.subjectName),
            stageName: String(d.stageName || DEFAULT_COURSE_SETTINGS.stageName),
            teacherName: String(d.teacherName || DEFAULT_COURSE_SETTINGS.teacherName),
            welcomeMessage: String(d.welcomeMessage || DEFAULT_COURSE_SETTINGS.welcomeMessage),
            updatedAt: toMillis(d.updatedAt),
          });
        }
      },
      (error) => {
        console.warn('Could not read course settings:', error.message);
      }
    );
    return () => unsub();
  }, [isPreview]);

  // Listen to Firebase Auth state and user profile
  useEffect(() => {
    if (isPreview) return;
    let profileUnsub: (() => void) | null = null;

    const authUnsub = onAuthStateChanged(auth, async (user) => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }

      setFirebaseUser(user);
      setEmailVerified(Boolean(user?.emailVerified));

      if (!user) {
        setProfile(null);
        setUnits([]);
        setLessons([]);
        setQuizzes([]);
        setAttempts([]);
        setAnnouncements([]);
        setQuestions([]);
        setStudents([]);
        setAllProgress({});
        setAuthSubmitting(false);
        setLoadingAuth(false);
        return;
      }

      setAuthError(null);
      setAuthSubmitting(false);

      const userDocPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);

      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const isBootstrappedTeacher =
            user.email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified;
          const fallbackName =
            user.displayName && user.displayName.trim().length >= 2
              ? user.displayName.trim().slice(0, 100)
              : (user.email?.split('@')[0] || 'مستخدم جديد').slice(0, 100);
          await setDoc(userRef, {
            uid: user.uid,
            fullName: fallbackName,
            email: user.email || '',
            phone: '',
            gradeLevel: isBootstrappedTeacher ? 'معلم المادة' : '',
            joinRequestNote: '',
            role: isBootstrappedTeacher ? 'teacher' : 'student',
            status: isBootstrappedTeacher ? 'approved' : 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Automatically dispatch join request email to teacher when a new student joins via Google
          if (!isBootstrappedTeacher) {
            try {
              const idToken = await user.getIdToken();
              const resp = await fetch('/api/join-requests/send', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({
                  fullName: fallbackName,
                  phone: '',
                  gradeLevel: '',
                  joinRequestNote: '',
                  subjectName: courseSettings.subjectName,
                  stageName: courseSettings.stageName,
                }),
              });
              if (resp.ok) {
                const resData = (await resp.json()) as JoinRequestNotifyResult;
                setLastJoinRequestResult(resData);
              }
            } catch {
              // Non-blocking: student can resend from PendingView
            }
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userDocPath);
      }

      profileUnsub = onSnapshot(
        userRef,
        (docSnap) => {
          if (docSnap.exists()) {
            const d = docSnap.data();
            const isBootstrappedTeacher =
              user.email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified;
            setProfile({
              uid: String(d.uid || user.uid),
              fullName: String(d.fullName || user.displayName || 'مستخدم'),
              email: String(d.email || user.email || ''),
              phone: d.phone ? String(d.phone) : '',
              gradeLevel: d.gradeLevel ? String(d.gradeLevel) : '',
              avatarStoragePath: d.avatarStoragePath ? String(d.avatarStoragePath) : '',
              joinRequestNote: d.joinRequestNote ? String(d.joinRequestNote) : '',
              role:
                d.role === 'teacher' || isBootstrappedTeacher ? 'teacher' : 'student',
              status:
                d.status === 'approved' || isBootstrappedTeacher
                  ? 'approved'
                  : d.status === 'rejected'
                    ? 'rejected'
                    : 'pending',
              createdAt: toMillis(d.createdAt),
              updatedAt: toMillis(d.updatedAt),
            });
          }
          setLoadingAuth(false);
        },
        (error) => {
          setLoadingAuth(false);
          handleFirestoreError(error, OperationType.GET, userDocPath);
        }
      );
    });

    return () => {
      authUnsub();
      if (profileUnsub) profileUnsub();
    };
  }, [isPreview]);

  // Load private student avatar from Firebase Storage when avatarStoragePath changes
  useEffect(() => {
    const path = profile?.avatarStoragePath || '';
    if (!path) {
      if (avatarBlobUrlRef.current) {
        setManagedAvatarUrl(null, '');
      }
      return;
    }
    if (isPreview || path.startsWith('preview://')) {
      return;
    }
    if (loadedAvatarPathRef.current === path && avatarBlobUrlRef.current) {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const blob = await getBlob(ref(storage, path));
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(blob);
        setManagedAvatarUrl(objectUrl, path);
      } catch {
        if (!cancelled) {
          setManagedAvatarUrl(null, '');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isPreview, profile?.avatarStoragePath, setManagedAvatarUrl]);

  // Fetch server email service configuration status for authenticated users
  useEffect(() => {
    if (isPreview || !firebaseUser) return;
    let cancelled = false;
    void (async () => {
      try {
        const idToken = await firebaseUser.getIdToken();
        const resp = await fetch('/api/email/status', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!resp.ok || cancelled) return;
        const statusData = (await resp.json()) as EmailServiceStatus;
        if (!cancelled) setEmailStatus(statusData);
      } catch {
        // Non-blocking
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isPreview, firebaseUser]);

  // Attach Firestore curriculum/data listeners ONLY when verified & approved (or teacher)
  useEffect(() => {
    if (isPreview) return;
    if (!firebaseUser || !profile) return;

    const isTeacher = profile.role === 'teacher' && profile.status === 'approved' && emailVerified;
    const isApprovedStudent =
      profile.role === 'student' && profile.status === 'approved' && emailVerified;

    if (!isTeacher && !isApprovedStudent) return;

    const unsubs: Array<() => void> = [];

    // 1. Units
    const unitsQuery = isTeacher
      ? collection(db, 'units')
      : query(collection(db, 'units'), where('isPublished', '==', true));
    unsubs.push(
      onSnapshot(
        unitsQuery,
        (snap) => {
          const list: Unit[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: String(data.title || ''),
                description: String(data.description || ''),
                order: Number(data.order ?? 0),
                isPublished: Boolean(data.isPublished),
                createdAt: toMillis(data.createdAt),
                updatedAt: toMillis(data.updatedAt),
              };
            })
            .sort((a, b) => a.order - b.order);
          setUnits(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'units')
      )
    );

    // 2. Lessons
    const lessonsQuery = isTeacher
      ? collection(db, 'lessons')
      : query(collection(db, 'lessons'), where('isPublished', '==', true));
    unsubs.push(
      onSnapshot(
        lessonsQuery,
        (snap) => {
          const list: Lesson[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                unitId: String(data.unitId || ''),
                title: String(data.title || ''),
                summary: String(data.summary || ''),
                content: String(data.content || ''),
                order: Number(data.order ?? 0),
                durationMinutes: Number(data.durationMinutes ?? 0),
                videoStoragePath: String(data.videoStoragePath || ''),
                videoFileName: String(data.videoFileName || ''),
                attachments: Array.isArray(data.attachments)
                  ? data.attachments.map((att) => ({
                      name: String(att.name || ''),
                      storagePath: String(att.storagePath || ''),
                      sizeBytes: Number(att.sizeBytes ?? 0),
                    }))
                  : [],
                isPublished: Boolean(data.isPublished),
                createdAt: toMillis(data.createdAt),
                updatedAt: toMillis(data.updatedAt),
              };
            })
            .sort((a, b) => a.order - b.order);
          setLessons(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'lessons')
      )
    );

    // 3. Quizzes
    const quizzesQuery = isTeacher
      ? collection(db, 'quizzes')
      : query(collection(db, 'quizzes'), where('isPublished', '==', true));
    unsubs.push(
      onSnapshot(
        quizzesQuery,
        (snap) => {
          const list: Quiz[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                unitId: String(data.unitId || ''),
                lessonId: String(data.lessonId || ''),
                title: String(data.title || ''),
                description: String(data.description || ''),
                passingScore: Number(data.passingScore ?? 60),
                questions: Array.isArray(data.questions) ? data.questions : [],
                isPublished: Boolean(data.isPublished),
                createdAt: toMillis(data.createdAt),
                updatedAt: toMillis(data.updatedAt),
              };
            })
            .sort((a, b) => b.createdAt - a.createdAt);
          setQuizzes(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'quizzes')
      )
    );

    // 4. Quiz Attempts
    const attemptsQuery = isTeacher
      ? collection(db, 'quizAttempts')
      : query(collection(db, 'quizAttempts'), where('studentId', '==', firebaseUser.uid));
    unsubs.push(
      onSnapshot(
        attemptsQuery,
        (snap) => {
          const list: QuizAttempt[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                quizId: String(data.quizId || ''),
                quizTitle: String(data.quizTitle || ''),
                studentId: String(data.studentId || ''),
                studentName: String(data.studentName || ''),
                answers: Array.isArray(data.answers) ? data.answers.map(Number) : [],
                score: Number(data.score ?? 0),
                totalQuestions: Number(data.totalQuestions ?? 0),
                percentage: Number(data.percentage ?? 0),
                passed: Boolean(data.passed),
                createdAt: toMillis(data.createdAt),
              };
            })
            .sort((a, b) => b.createdAt - a.createdAt);
          setAttempts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'quizAttempts')
      )
    );

    // 5. Announcements
    unsubs.push(
      onSnapshot(
        collection(db, 'announcements'),
        (snap) => {
          const list: Announcement[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: String(data.title || ''),
                body: String(data.body || ''),
                isPinned: Boolean(data.isPinned),
                authorId: String(data.authorId || ''),
                authorName: String(data.authorName || ''),
                createdAt: toMillis(data.createdAt),
                updatedAt: toMillis(data.updatedAt),
              };
            })
            .sort((a, b) => {
              if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
              return b.createdAt - a.createdAt;
            });
          setAnnouncements(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
      )
    );

    // 6. Questions (teacher sees all; student strictly queries own studentId)
    const questionsQuery = isTeacher
      ? collection(db, 'questions')
      : query(collection(db, 'questions'), where('studentId', '==', firebaseUser.uid));
    unsubs.push(
      onSnapshot(
        questionsQuery,
        (snap) => {
          const list: LessonQuestion[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                lessonId: String(data.lessonId || ''),
                lessonTitle: String(data.lessonTitle || ''),
                unitId: String(data.unitId || ''),
                studentId: String(data.studentId || ''),
                studentName: String(data.studentName || ''),
                questionText: String(data.questionText || ''),
                answerText: String(data.answerText || ''),
                status: data.status === 'answered' ? ('answered' as const) : ('open' as const),
                answeredBy: String(data.answeredBy || ''),
                createdAt: toMillis(data.createdAt),
                updatedAt: toMillis(data.updatedAt),
              };
            })
            .sort((a, b) => b.createdAt - a.createdAt);
          setQuestions(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'questions')
      )
    );

    // 7. Student Progress & Users (Teacher lists all; Student gets only own progress)
    if (isTeacher) {
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const list: UserProfile[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  uid: d.id,
                  fullName: String(data.fullName || ''),
                  email: String(data.email || ''),
                  phone: String(data.phone || ''),
                  gradeLevel: String(data.gradeLevel || ''),
                  avatarStoragePath: data.avatarStoragePath ? String(data.avatarStoragePath) : '',
                  joinRequestNote: data.joinRequestNote ? String(data.joinRequestNote) : '',
                  role: data.role === 'teacher' ? ('teacher' as const) : ('student' as const),
                  status:
                    data.status === 'approved'
                      ? ('approved' as const)
                      : data.status === 'rejected'
                        ? ('rejected' as const)
                        : ('pending' as const),
                  createdAt: toMillis(data.createdAt),
                  updatedAt: toMillis(data.updatedAt),
                };
              })
              .filter((u) => u.role === 'student')
              .sort((a, b) => b.createdAt - a.createdAt);
            setStudents(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'studentProgress'),
          (snap) => {
            const map: Record<string, StudentProgress> = {};
            for (const d of snap.docs) {
              const data = d.data();
              map[d.id] = {
                studentId: d.id,
                completedLessonIds: Array.isArray(data.completedLessonIds)
                  ? data.completedLessonIds.map(String)
                  : [],
                lastLessonId: String(data.lastLessonId || ''),
                lastUnitId: String(data.lastUnitId || ''),
                updatedAt: toMillis(data.updatedAt),
              };
            }
            setAllProgress(map);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'studentProgress')
        )
      );
    } else {
      const progressRef = doc(db, 'studentProgress', firebaseUser.uid);
      unsubs.push(
        onSnapshot(
          progressRef,
          (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              setAllProgress({
                [firebaseUser.uid]: {
                  studentId: firebaseUser.uid,
                  completedLessonIds: Array.isArray(data.completedLessonIds)
                    ? data.completedLessonIds.map(String)
                    : [],
                  lastLessonId: String(data.lastLessonId || ''),
                  lastUnitId: String(data.lastUnitId || ''),
                  updatedAt: toMillis(data.updatedAt),
                },
              });
            } else {
              setAllProgress({});
            }
          },
          (err) =>
            handleFirestoreError(err, OperationType.GET, `studentProgress/${firebaseUser.uid}`)
        )
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [isPreview, firebaseUser, profile, emailVerified]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      if (isPreview) {
        setAuthSubmitting(false);
        setLoadingAuth(false);
        return;
      }
      setAuthSubmitting(true);
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error));
      } finally {
        setAuthSubmitting(false);
        setLoadingAuth(false);
      }
    },
    [isPreview]
  );

  const registerStudent = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      gradeLevel?: string;
      joinRequestNote?: string;
    }) => {
      setAuthError(null);
      if (isPreview) {
        setAuthSubmitting(false);
        setLoadingAuth(false);
        return;
      }
      setAuthSubmitting(true);
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );
        const trimmedName = input.fullName.trim().slice(0, 100);
        const trimmedPhone = (input.phone || '').trim().slice(0, 30);
        const trimmedGrade = (input.gradeLevel || '').trim().slice(0, 80);
        const trimmedNote = (input.joinRequestNote || '').trim().slice(0, 400);

        const userRef = doc(db, 'users', cred.user.uid);
        await setDoc(userRef, {
          uid: cred.user.uid,
          fullName: trimmedName,
          email: cred.user.email || input.email.trim(),
          phone: trimmedPhone,
          gradeLevel: trimmedGrade,
          joinRequestNote: trimmedNote,
          role: 'student',
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking if email sending rate limited
        }
        // Automatically send the join request notification to the teacher's email
        try {
          const idToken = await cred.user.getIdToken();
          const resp = await fetch('/api/join-requests/send', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              fullName: trimmedName,
              phone: trimmedPhone,
              gradeLevel: trimmedGrade,
              joinRequestNote: trimmedNote,
              subjectName: courseSettings.subjectName,
              stageName: courseSettings.stageName,
            }),
          });
          if (resp.ok) {
            const resData = (await resp.json()) as JoinRequestNotifyResult;
            setLastJoinRequestResult(resData);
          }
        } catch {
          // Non-blocking: student can resend from PendingView
        }
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error));
      } finally {
        setAuthSubmitting(false);
        setLoadingAuth(false);
      }
    },
    [courseSettings.stageName, courseSettings.subjectName, isPreview]
  );

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (isPreview) {
      setAuthSubmitting(false);
      setLoadingAuth(false);
      return;
    }
    setAuthSubmitting(true);
    try {
      await signInWithGooglePopupSafely();
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setAuthSubmitting(false);
      setLoadingAuth(false);
    }
  }, [isPreview]);

  const resetPassword = useCallback(
    async (email: string): Promise<boolean> => {
      setAuthError(null);
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        setAuthError('يرجى كتابة بريدك الإلكتروني أولاً.');
        return false;
      }
      if (isPreview) {
        setAuthSubmitting(false);
        setLoadingAuth(false);
        return true;
      }
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        return true;
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code: string }).code)
            : '';
        // Do not reveal whether an account exists for the entered e-mail address
        if (code === 'auth/user-not-found') {
          return true;
        }
        setAuthError(mapFirebaseAuthError(error));
        return false;
      } finally {
        setAuthSubmitting(false);
        setLoadingAuth(false);
      }
    },
    [isPreview]
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    if (isPreview) {
      window.location.href = '/';
      return;
    }
    await signOut(auth);
  }, [isPreview]);

  const resendVerificationEmail = useCallback(async () => {
    if (isPreview || !auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, [isPreview]);

  const refreshVerificationStatus = useCallback(async () => {
    if (isPreview || !auth.currentUser) return true;
    await reload(auth.currentUser);
    const verified = Boolean(auth.currentUser.emailVerified);
    setEmailVerified(verified);
    return verified;
  }, [isPreview]);

  // ==================== STUDENT ACTIONS ====================

  const myProgress = profile ? allProgress[profile.uid] ?? null : null;

  const recordLessonVisit = useCallback(
    async (lesson: Lesson) => {
      if (!profile) return;
      const existing = allProgress[profile.uid];
      const nextCompleted = existing?.completedLessonIds ?? [];

      if (isPreview) {
        setAllProgress((prev) => ({
          ...prev,
          [profile.uid]: {
            studentId: profile.uid,
            completedLessonIds: nextCompleted,
            lastLessonId: lesson.id,
            lastUnitId: lesson.unitId,
            updatedAt: Date.now(),
          },
        }));
        return;
      }

      const path = `studentProgress/${profile.uid}`;
      try {
        const docRef = doc(db, 'studentProgress', profile.uid);
        if (existing) {
          await updateDoc(docRef, {
            completedLessonIds: nextCompleted,
            lastLessonId: lesson.id,
            lastUnitId: lesson.unitId,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            studentId: profile.uid,
            completedLessonIds: nextCompleted,
            lastLessonId: lesson.id,
            lastUnitId: lesson.unitId,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [allProgress, isPreview, profile]
  );

  const toggleLessonComplete = useCallback(
    async (lesson: Lesson) => {
      if (!profile) return;
      const existing = allProgress[profile.uid];
      const currentList = existing?.completedLessonIds ?? [];
      const isDone = currentList.includes(lesson.id);
      const nextCompleted = isDone
        ? currentList.filter((id) => id !== lesson.id)
        : [...currentList, lesson.id];

      if (isPreview) {
        setAllProgress((prev) => ({
          ...prev,
          [profile.uid]: {
            studentId: profile.uid,
            completedLessonIds: nextCompleted,
            lastLessonId: lesson.id,
            lastUnitId: lesson.unitId,
            updatedAt: Date.now(),
          },
        }));
        return;
      }

      const path = `studentProgress/${profile.uid}`;
      try {
        const docRef = doc(db, 'studentProgress', profile.uid);
        if (existing) {
          await updateDoc(docRef, {
            completedLessonIds: nextCompleted,
            lastLessonId: lesson.id,
            lastUnitId: lesson.unitId,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            studentId: profile.uid,
            completedLessonIds: nextCompleted,
            lastLessonId: lesson.id,
            lastUnitId: lesson.unitId,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [allProgress, isPreview, profile]
  );

  const submitQuizAttempt = useCallback(
    async (quiz: Quiz, answers: number[]): Promise<QuizAttempt> => {
      if (!profile) throw new Error('يجب تسجيل الدخول أولاً.');
      const graded = gradeQuizAttempt(quiz, answers);

      if (isPreview) {
        const created: QuizAttempt = {
          id: `attempt_${Date.now()}`,
          quizId: quiz.id,
          quizTitle: quiz.title,
          studentId: profile.uid,
          studentName: profile.fullName,
          answers,
          score: graded.score,
          totalQuestions: graded.totalQuestions,
          percentage: graded.percentage,
          passed: graded.passed,
          createdAt: Date.now(),
        };
        setAttempts((prev) => [created, ...prev]);
        return created;
      }

      try {
        const docRef = await addDoc(collection(db, 'quizAttempts'), {
          quizId: quiz.id,
          quizTitle: quiz.title.slice(0, 180),
          studentId: profile.uid,
          studentName: profile.fullName.slice(0, 100),
          answers,
          score: graded.score,
          totalQuestions: graded.totalQuestions,
          percentage: graded.percentage,
          passed: graded.passed,
          createdAt: serverTimestamp(),
        });
        return {
          id: docRef.id,
          quizId: quiz.id,
          quizTitle: quiz.title,
          studentId: profile.uid,
          studentName: profile.fullName,
          answers,
          score: graded.score,
          totalQuestions: graded.totalQuestions,
          percentage: graded.percentage,
          passed: graded.passed,
          createdAt: Date.now(),
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'quizAttempts');
      }
    },
    [isPreview, profile]
  );

  const submitLessonQuestion = useCallback(
    async (lesson: Lesson, questionText: string) => {
      if (!profile) return;
      const trimmed = questionText.trim().slice(0, 2000);
      if (isPreview) {
        const newQ: LessonQuestion = {
          id: `q_${Date.now()}`,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          unitId: lesson.unitId,
          studentId: profile.uid,
          studentName: profile.fullName,
          questionText: trimmed,
          answerText: '',
          status: 'open',
          answeredBy: '',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setQuestions((prev) => [newQ, ...prev]);
        return;
      }

      try {
        await addDoc(collection(db, 'questions'), {
          lessonId: lesson.id,
          lessonTitle: lesson.title.slice(0, 180),
          unitId: lesson.unitId,
          studentId: profile.uid,
          studentName: profile.fullName.slice(0, 100),
          questionText: trimmed,
          answerText: '',
          status: 'open',
          answeredBy: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'questions');
      }
    },
    [isPreview, profile]
  );

  const downloadProtectedAttachment = useCallback(
    async (attachment: LessonAttachment) => {
      if (isPreview || attachment.storagePath.startsWith('preview://')) {
        const content = `ملخص تدريبي من منصة Skilopia (سكيلوبيا)\nالملف: ${attachment.name}\n\nهذه نسخة معاينة تعليمية محمية. في بيئة الإنتاج يتم جلب ملف PDF مباشرة من Firebase Storage بعد التحقق من صلاحية الطالب.`;
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = attachment.name.replace(/\.pdf$/i, '.txt');
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }

      if (!attachment.storagePath) {
        throw new Error('الملف غير متاح حالياً، تواصل مع المدرس');
      }

      let blob: Blob;
      try {
        blob = await getBlob(ref(storage, attachment.storagePath));
      } catch {
        throw new Error('الملف غير متاح حالياً، تواصل مع المدرس');
      }

      if (!blob || blob.size === 0) {
        throw new Error('الملف غير متاح حالياً، تواصل مع المدرس');
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = attachment.name || 'document.pdf';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    },
    [isPreview]
  );

  const updateMyProfile = useCallback(
    async (input: { fullName: string; phone?: string; gradeLevel?: string }) => {
      if (!profile) return;
      const trimmedName = input.fullName.trim().slice(0, 100);
      const trimmedPhone = (input.phone || '').trim().slice(0, 30);
      const trimmedGrade = (input.gradeLevel || '').trim().slice(0, 80);

      if (isPreview) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                fullName: trimmedName,
                phone: trimmedPhone,
                gradeLevel: trimmedGrade,
                updatedAt: Date.now(),
              }
            : prev
        );
        return;
      }

      const path = `users/${profile.uid}`;
      try {
        await updateDoc(doc(db, 'users', profile.uid), {
          fullName: trimmedName,
          phone: trimmedPhone,
          gradeLevel: trimmedGrade,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isPreview, profile]
  );

  const uploadMyAvatar = useCallback(
    async (file: File, onProgress?: (percent: number) => void) => {
      if (!profile) return;
      const storagePath = buildAvatarStoragePath(profile.uid, file.name);
      const previousPath = profile.avatarStoragePath || '';

      if (isPreview) {
        onProgress?.(100);
        const previewPath = `preview://${storagePath}`;
        const localUrl = URL.createObjectURL(file);
        setManagedAvatarUrl(localUrl, previewPath);
        setProfile((prev) =>
          prev ? { ...prev, avatarStoragePath: previewPath, updatedAt: Date.now() } : prev
        );
        return;
      }

      const storageRef = ref(storage, storagePath);
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type,
      });

      await new Promise<void>((resolve, reject) => {
        task.on(
          'state_changed',
          (snapshot) => {
            if (snapshot.totalBytes > 0) {
              const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
              onProgress?.(pct);
            }
          },
          (err) => reject(err),
          () => resolve()
        );
      });

      const userPath = `users/${profile.uid}`;
      try {
        await updateDoc(doc(db, 'users', profile.uid), {
          avatarStoragePath: storagePath,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }

      const localUrl = URL.createObjectURL(file);
      setManagedAvatarUrl(localUrl, storagePath);

      if (previousPath && previousPath !== storagePath && !previousPath.startsWith('preview://')) {
        try {
          await deleteObject(ref(storage, previousPath));
        } catch {
          // Previous avatar object may already be missing
        }
      }
    },
    [isPreview, profile, setManagedAvatarUrl]
  );

  const removeMyAvatar = useCallback(async () => {
    if (!profile) return;
    const previousPath = profile.avatarStoragePath || '';

    if (isPreview) {
      setManagedAvatarUrl(null, '');
      setProfile((prev) =>
        prev ? { ...prev, avatarStoragePath: '', updatedAt: Date.now() } : prev
      );
      return;
    }

    const userPath = `users/${profile.uid}`;
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        avatarStoragePath: '',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }

    setManagedAvatarUrl(null, '');

    if (previousPath && !previousPath.startsWith('preview://')) {
      try {
        await deleteObject(ref(storage, previousPath));
      } catch {
        // Object may already be removed
      }
    }
  }, [isPreview, profile, setManagedAvatarUrl]);

  // ==================== STUDENT JOIN REQUEST EMAIL ====================

  const sendJoinRequestEmail = useCallback(
    async (note?: string): Promise<JoinRequestNotifyResult> => {
      if (!profile) {
        return {
          ok: false,
          delivered: false,
          provider: 'none',
          teacherEmailMasked: maskEmailAddress(BOOTSTRAPPED_ADMIN_EMAIL),
          message: 'يجب تسجيل الدخول أولاً.',
        };
      }

      const trimmedNote = (note ?? profile.joinRequestNote ?? '').trim().slice(0, 400);

      if (isPreview) {
        setProfile((prev) =>
          prev ? { ...prev, joinRequestNote: trimmedNote, updatedAt: Date.now() } : prev
        );
        const previewRes: JoinRequestNotifyResult = {
          ok: true,
          delivered: true,
          provider: 'smtp',
          teacherEmailMasked: maskEmailAddress(BOOTSTRAPPED_ADMIN_EMAIL),
          message: `تم إرسال طلب انضمامك مباشرةً إلى بريد المعلم (${maskEmailAddress(BOOTSTRAPPED_ADMIN_EMAIL)}) للموافقة أو الرفض.`,
        };
        setLastJoinRequestResult(previewRes);
        return previewRes;
      }

      // Persist optional joinRequestNote if the student's email is verified
      if (emailVerified && trimmedNote !== (profile.joinRequestNote ?? '')) {
        try {
          await updateDoc(doc(db, 'users', profile.uid), {
            joinRequestNote: trimmedNote,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking: continue sending the email even if Firestore update is skipped
        }
      }

      const currentUser = auth.currentUser;
      if (!currentUser) {
        return {
          ok: false,
          delivered: false,
          provider: 'none',
          teacherEmailMasked: maskEmailAddress(BOOTSTRAPPED_ADMIN_EMAIL),
          message: 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مجدداً.',
        };
      }

      const idToken = await currentUser.getIdToken();
      const resp = await fetch('/api/join-requests/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fullName: profile.fullName,
          phone: profile.phone || '',
          gradeLevel: profile.gradeLevel || '',
          joinRequestNote: trimmedNote,
          subjectName: courseSettings.subjectName,
          stageName: courseSettings.stageName,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as Partial<JoinRequestNotifyResult> & {
        error?: string;
      };

      if (!resp.ok) {
        const failedRes: JoinRequestNotifyResult = {
          ok: false,
          delivered: false,
          provider: data.provider ?? 'none',
          teacherEmailMasked:
            data.teacherEmailMasked ?? maskEmailAddress(BOOTSTRAPPED_ADMIN_EMAIL),
          message: data.error || data.message || 'تعذر إرسال طلب الانضمام حالياً.',
        };
        setLastJoinRequestResult(failedRes);
        return failedRes;
      }

      const okRes: JoinRequestNotifyResult = {
        ok: Boolean(data.ok),
        delivered: Boolean(data.delivered),
        provider: data.provider ?? 'none',
        teacherEmailMasked:
          data.teacherEmailMasked ?? maskEmailAddress(BOOTSTRAPPED_ADMIN_EMAIL),
        message:
          data.message ||
          'تم إرسال طلب انضمامك إلى بريد المعلم بنجاح.',
      };
      setLastJoinRequestResult(okRes);
      return okRes;
    },
    [courseSettings.stageName, courseSettings.subjectName, emailVerified, isPreview, profile]
  );

  // ==================== TEACHER ACTIONS ====================

  const verifyJoinActionLink = useCallback(
    async (
      studentId: string,
      token: string
    ): Promise<VerifiedJoinActionPayload | { valid: false; error: string }> => {
      if (isPreview && token === 'preview_demo_token_123456') {
        const found = students.find((s) => s.uid === studentId) ?? students[1];
        return {
          valid: true,
          studentId: found?.uid ?? studentId,
          studentName: found?.fullName ?? 'مريم طارق حسن',
          studentEmail: found?.email ?? 'mariam.new@skilopia.edu',
          studentPhone: found?.phone ?? '01122334455',
          studentGradeLevel: found?.gradeLevel ?? courseSettings.stageName,
          joinRequestNote: found?.joinRequestNote ?? 'طالبة في مجموعة الثلاثاء الساعة ٥ مساءً',
          action: 'approve',
          expiresAt: Date.now() + 86_400_000,
        };
      }

      try {
        const resp = await fetch('/api/join-requests/verify-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studentId, token }),
        });
        const data = (await resp.json().catch(() => ({}))) as
          | VerifiedJoinActionPayload
          | { valid: false; error?: string };
        if (!resp.ok || !('valid' in data) || !data.valid) {
          return {
            valid: false,
            error:
              ('error' in data && data.error) ||
              'رابط طلب الانضمام غير صالح أو انتهت صلاحيته.',
          };
        }
        return data;
      } catch {
        return {
          valid: false,
          error: 'تعذر التحقق من رابط طلب الانضمام. يرجى المحاولة مرة أخرى.',
        };
      }
    },
    [courseSettings.stageName, isPreview, students]
  );

  const sendTestTeacherEmail = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    if (isPreview) {
      return {
        ok: true,
        message: `تم إرسال رسالة تجريبية بنجاح إلى ${BOOTSTRAPPED_ADMIN_EMAIL} (وضع المعاينة).`,
      };
    }
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { ok: false, message: 'يجب تسجيل الدخول بحساب المعلم أولاً.' };
    }
    try {
      const idToken = await currentUser.getIdToken();
      const resp = await fetch('/api/email/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          subjectName: courseSettings.subjectName,
          stageName: courseSettings.stageName,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        return {
          ok: false,
          message: data.error || data.message || 'تعذر إرسال الرسالة التجريبية.',
        };
      }
      return {
        ok: true,
        message: data.message || 'تم إرسال الرسالة التجريبية إلى بريدك بنجاح.',
      };
    } catch {
      return { ok: false, message: 'تعذر الاتصال بخادم البريد حالياً.' };
    }
  }, [courseSettings.stageName, courseSettings.subjectName, isPreview]);

  const updateStudentStatus = useCallback(
    async (uid: string, status: ApprovalStatus) => {
      const targetStudent = students.find((s) => s.uid === uid);

      if (isPreview) {
        setStudents((prev) =>
          prev.map((s) => (s.uid === uid ? { ...s, status, updatedAt: Date.now() } : s))
        );
        return;
      }
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }

      // Notify student by email of approval or rejection (non-blocking)
      if (
        (status === 'approved' || status === 'rejected') &&
        targetStudent?.email &&
        auth.currentUser
      ) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          void fetch('/api/join-requests/notify-decision', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              studentEmail: targetStudent.email,
              studentName: targetStudent.fullName,
              decision: status,
              subjectName: courseSettings.subjectName,
              teacherName: courseSettings.teacherName,
            }),
          });
        } catch {
          // Non-blocking notification
        }
      }
    },
    [courseSettings.subjectName, courseSettings.teacherName, isPreview, students]
  );

  const saveCourseSettings = useCallback(
    async (input: Omit<CourseSettings, 'updatedAt'>) => {
      if (isPreview) {
        setCourseSettings({ ...input, updatedAt: Date.now() });
        return;
      }
      try {
        await setDoc(doc(db, 'settings', 'course'), {
          subjectName: input.subjectName.trim().slice(0, 120),
          stageName: input.stageName.trim().slice(0, 120),
          teacherName: input.teacherName.trim().slice(0, 100),
          welcomeMessage: input.welcomeMessage.trim().slice(0, 600),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'settings/course');
      }
    },
    [isPreview]
  );

  const saveUnit = useCallback(
    async (
      input: { title: string; description: string; order: number; isPublished: boolean },
      existingId?: string
    ): Promise<string> => {
      if (isPreview) {
        if (existingId) {
          setUnits((prev) =>
            prev
              .map((u) =>
                u.id === existingId ? { ...u, ...input, updatedAt: Date.now() } : u
              )
              .sort((a, b) => a.order - b.order)
          );
          return existingId;
        }
        const id = `unit_${Date.now()}`;
        setUnits((prev) =>
          [...prev, { id, ...input, createdAt: Date.now(), updatedAt: Date.now() }].sort(
            (a, b) => a.order - b.order
          )
        );
        return id;
      }

      try {
        if (existingId) {
          await updateDoc(doc(db, 'units', existingId), {
            title: input.title.trim().slice(0, 150),
            description: input.description.trim().slice(0, 800),
            order: input.order,
            isPublished: input.isPublished,
            updatedAt: serverTimestamp(),
          });
          return existingId;
        }
        const refDoc = await addDoc(collection(db, 'units'), {
          title: input.title.trim().slice(0, 150),
          description: input.description.trim().slice(0, 800),
          order: input.order,
          isPublished: input.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          existingId ? `units/${existingId}` : 'units'
        );
      }
    },
    [isPreview]
  );

  const deleteUnit = useCallback(
    async (unitId: string) => {
      if (isPreview) {
        setUnits((prev) => prev.filter((u) => u.id !== unitId));
        setLessons((prev) => prev.filter((l) => l.unitId !== unitId));
        return;
      }
      try {
        await deleteDoc(doc(db, 'units', unitId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `units/${unitId}`);
      }
    },
    [isPreview]
  );

  const uploadLessonMedia = useCallback(
    async (
      kind: 'video' | 'pdf',
      unitId: string,
      lessonId: string,
      file: File,
      onProgress?: (percent: number) => void
    ): Promise<{ storagePath: string; fileName: string; sizeBytes: number }> => {
      const storagePath = buildLessonStoragePath(kind, unitId, lessonId, file.name);
      if (isPreview) {
        onProgress?.(100);
        return {
          storagePath: `preview://${storagePath}`,
          fileName: file.name,
          sizeBytes: file.size,
        };
      }

      const storageRef = ref(storage, storagePath);
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type,
      });

      await new Promise<void>((resolve, reject) => {
        task.on(
          'state_changed',
          (snapshot) => {
            if (snapshot.totalBytes > 0) {
              const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
              onProgress?.(pct);
            }
          },
          (err) => reject(err),
          () => resolve()
        );
      });

      return {
        storagePath,
        fileName: file.name.slice(0, 200),
        sizeBytes: file.size,
      };
    },
    [isPreview]
  );

  const saveLesson = useCallback(
    async (
      input: {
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
      },
      existingId?: string
    ): Promise<string> => {
      if (isPreview) {
        if (existingId) {
          setLessons((prev) =>
            prev
              .map((l) =>
                l.id === existingId ? { ...l, ...input, updatedAt: Date.now() } : l
              )
              .sort((a, b) => a.order - b.order)
          );
          return existingId;
        }
        const id = `lesson_${Date.now()}`;
        setLessons((prev) =>
          [...prev, { id, ...input, createdAt: Date.now(), updatedAt: Date.now() }].sort(
            (a, b) => a.order - b.order
          )
        );
        return id;
      }

      try {
        if (existingId) {
          await updateDoc(doc(db, 'lessons', existingId), {
            unitId: input.unitId,
            title: input.title.trim().slice(0, 180),
            summary: input.summary.trim().slice(0, 500),
            content: input.content.trim().slice(0, 20000),
            order: input.order,
            durationMinutes: input.durationMinutes,
            videoStoragePath: input.videoStoragePath.slice(0, 500),
            videoFileName: input.videoFileName.slice(0, 200),
            attachments: input.attachments.slice(0, 10),
            isPublished: input.isPublished,
            updatedAt: serverTimestamp(),
          });
          return existingId;
        }
        const refDoc = await addDoc(collection(db, 'lessons'), {
          unitId: input.unitId,
          title: input.title.trim().slice(0, 180),
          summary: input.summary.trim().slice(0, 500),
          content: input.content.trim().slice(0, 20000),
          order: input.order,
          durationMinutes: input.durationMinutes,
          videoStoragePath: input.videoStoragePath.slice(0, 500),
          videoFileName: input.videoFileName.slice(0, 200),
          attachments: input.attachments.slice(0, 10),
          isPublished: input.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          existingId ? `lessons/${existingId}` : 'lessons'
        );
      }
    },
    [isPreview]
  );

  const deleteLesson = useCallback(
    async (lesson: Lesson) => {
      if (isPreview) {
        setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
        return;
      }
      try {
        await deleteDoc(doc(db, 'lessons', lesson.id));
        if (lesson.videoStoragePath && !lesson.videoStoragePath.startsWith('preview://')) {
          try {
            await deleteObject(ref(storage, lesson.videoStoragePath));
          } catch {
            // Storage object may already be removed
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `lessons/${lesson.id}`);
      }
    },
    [isPreview]
  );

  const saveQuiz = useCallback(
    async (
      input: {
        unitId: string;
        lessonId: string;
        title: string;
        description: string;
        passingScore: number;
        questions: QuizQuestion[];
        isPublished: boolean;
      },
      existingId?: string
    ): Promise<string> => {
      if (isPreview) {
        if (existingId) {
          setQuizzes((prev) =>
            prev.map((q) =>
              q.id === existingId ? { ...q, ...input, updatedAt: Date.now() } : q
            )
          );
          return existingId;
        }
        const id = `quiz_${Date.now()}`;
        setQuizzes((prev) => [
          { id, ...input, createdAt: Date.now(), updatedAt: Date.now() },
          ...prev,
        ]);
        return id;
      }

      try {
        if (existingId) {
          await updateDoc(doc(db, 'quizzes', existingId), {
            unitId: input.unitId,
            lessonId: input.lessonId,
            title: input.title.trim().slice(0, 180),
            description: input.description.trim().slice(0, 600),
            passingScore: input.passingScore,
            questions: input.questions.slice(0, 50),
            isPublished: input.isPublished,
            updatedAt: serverTimestamp(),
          });
          return existingId;
        }
        const refDoc = await addDoc(collection(db, 'quizzes'), {
          unitId: input.unitId,
          lessonId: input.lessonId,
          title: input.title.trim().slice(0, 180),
          description: input.description.trim().slice(0, 600),
          passingScore: input.passingScore,
          questions: input.questions.slice(0, 50),
          isPublished: input.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          existingId ? `quizzes/${existingId}` : 'quizzes'
        );
      }
    },
    [isPreview]
  );

  const deleteQuiz = useCallback(
    async (quizId: string) => {
      if (isPreview) {
        setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
        return;
      }
      try {
        await deleteDoc(doc(db, 'quizzes', quizId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `quizzes/${quizId}`);
      }
    },
    [isPreview]
  );

  const saveAnnouncement = useCallback(
    async (
      input: { title: string; body: string; isPinned: boolean },
      existingId?: string
    ) => {
      if (!profile) return;
      if (isPreview) {
        if (existingId) {
          setAnnouncements((prev) =>
            prev.map((a) =>
              a.id === existingId ? { ...a, ...input, updatedAt: Date.now() } : a
            )
          );
          return;
        }
        const item: Announcement = {
          id: `ann_${Date.now()}`,
          title: input.title.trim(),
          body: input.body.trim(),
          isPinned: input.isPinned,
          authorId: profile.uid,
          authorName: profile.fullName,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setAnnouncements((prev) => [item, ...prev]);
        return;
      }

      try {
        if (existingId) {
          await updateDoc(doc(db, 'announcements', existingId), {
            title: input.title.trim().slice(0, 180),
            body: input.body.trim().slice(0, 4000),
            isPinned: input.isPinned,
            updatedAt: serverTimestamp(),
          });
        } else {
          await addDoc(collection(db, 'announcements'), {
            title: input.title.trim().slice(0, 180),
            body: input.body.trim().slice(0, 4000),
            isPinned: input.isPinned,
            authorId: profile.uid,
            authorName: profile.fullName.slice(0, 100),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          existingId ? `announcements/${existingId}` : 'announcements'
        );
      }
    },
    [isPreview, profile]
  );

  const deleteAnnouncement = useCallback(
    async (id: string) => {
      if (isPreview) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
        return;
      }
      try {
        await deleteDoc(doc(db, 'announcements', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
      }
    },
    [isPreview]
  );

  const answerLessonQuestion = useCallback(
    async (questionId: string, answerText: string) => {
      if (!profile) return;
      const trimmed = answerText.trim().slice(0, 4000);
      if (isPreview) {
        setQuestions((prev) =>
          prev.map((q) =>
            q.id === questionId
              ? {
                  ...q,
                  answerText: trimmed,
                  status: 'answered',
                  answeredBy: profile.fullName,
                  updatedAt: Date.now(),
                }
              : q
          )
        );
        return;
      }

      try {
        await updateDoc(doc(db, 'questions', questionId), {
          answerText: trimmed,
          status: 'answered',
          answeredBy: profile.fullName.slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `questions/${questionId}`);
      }
    },
    [isPreview, profile]
  );

  const deleteLessonQuestion = useCallback(
    async (questionId: string) => {
      if (isPreview) {
        setQuestions((prev) => prev.filter((q) => q.id !== questionId));
        return;
      }
      try {
        await deleteDoc(doc(db, 'questions', questionId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `questions/${questionId}`);
      }
    },
    [isPreview]
  );

  return {
    previewMode,
    loadingAuth,
    authSubmitting,
    firebaseUser,
    emailVerified,
    profile,
    courseSettings,
    units,
    lessons,
    quizzes,
    attempts,
    announcements,
    questions,
    students,
    allProgress,
    myProgress,
    avatarPreviewUrl,
    emailStatus,
    lastJoinRequestResult,
    authError,
    clearAuthError,
    loginWithEmail,
    registerStudent,
    loginWithGoogle,
    resetPassword,
    logout,
    resendVerificationEmail,
    refreshVerificationStatus,
    sendJoinRequestEmail,
    recordLessonVisit,
    toggleLessonComplete,
    submitQuizAttempt,
    submitLessonQuestion,
    downloadProtectedAttachment,
    updateMyProfile,
    uploadMyAvatar,
    removeMyAvatar,
    verifyJoinActionLink,
    sendTestTeacherEmail,
    updateStudentStatus,
    saveCourseSettings,
    saveUnit,
    deleteUnit,
    saveLesson,
    deleteLesson,
    uploadLessonMedia,
    saveQuiz,
    deleteQuiz,
    saveAnnouncement,
    deleteAnnouncement,
    answerLessonQuestion,
    deleteLessonQuestion,
  };
}
