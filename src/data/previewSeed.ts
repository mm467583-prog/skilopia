import type {
  Announcement,
  CourseSettings,
  Lesson,
  LessonQuestion,
  Quiz,
  QuizAttempt,
  StudentProgress,
  Unit,
  UserProfile,
} from '../types/lms';

const now = Date.now();
const day = 24 * 60 * 60 * 1000;

export const DEFAULT_COURSE_SETTINGS: CourseSettings = {
  subjectName: 'الفيزياء الحديثة والميكانيكا',
  stageName: 'الصف الثالث الثانوي',
  teacherName: 'أ. محمد عبد الله',
  welcomeMessage:
    'أهلاً بك في منصة سكيلوبيا التعليمية. تابع دروسك بالترتيب، وحل الاختبارات بعد كل وحدة، ولا تتردد في إرسال أسئلتك أسفل أي درس.',
  updatedAt: now - day,
};

export const PREVIEW_TEACHER_PROFILE: UserProfile = {
  uid: 'teacher_preview_1',
  fullName: 'أ. محمد عبد الله',
  email: 'mm467583@gmail.com',
  phone: '01012345678',
  gradeLevel: 'معلم المادة',
  role: 'teacher',
  status: 'approved',
  createdAt: now - 30 * day,
  updatedAt: now - day,
};

export const PREVIEW_STUDENT_PROFILE: UserProfile = {
  uid: 'student_preview_1',
  fullName: 'يوسف أحمد سالم',
  email: 'youssef.student@skilopia.edu',
  phone: '01098765432',
  gradeLevel: 'الصف الثالث الثانوي',
  role: 'student',
  status: 'approved',
  createdAt: now - 14 * day,
  updatedAt: now - 2 * day,
};

export const PREVIEW_PENDING_PROFILE: UserProfile = {
  uid: 'student_preview_pending',
  fullName: 'مريم طارق حسن',
  email: 'mariam.new@skilopia.edu',
  phone: '01122334455',
  gradeLevel: 'الصف الثالث الثانوي',
  joinRequestNote: 'طالبة في مجموعة الثلاثاء الساعة ٥ مساءً',
  role: 'student',
  status: 'pending',
  createdAt: now - 2 * 60 * 60 * 1000,
  updatedAt: now - 2 * 60 * 60 * 1000,
};

export const PREVIEW_STUDENTS: UserProfile[] = [
  PREVIEW_STUDENT_PROFILE,
  PREVIEW_PENDING_PROFILE,
  {
    uid: 'student_preview_2',
    fullName: 'سارة خالد منصور',
    email: 'sara.khaled@skilopia.edu',
    phone: '01244556677',
    gradeLevel: 'الصف الثالث الثانوي',
    role: 'student',
    status: 'approved',
    createdAt: now - 12 * day,
    updatedAt: now - 1 * day,
  },
  {
    uid: 'student_preview_3',
    fullName: 'عمر وليد فؤاد',
    email: 'omar.waleed@skilopia.edu',
    phone: '01533445566',
    gradeLevel: 'الصف الثالث الثانوي',
    role: 'student',
    status: 'pending',
    createdAt: now - 5 * 60 * 60 * 1000,
    updatedAt: now - 5 * 60 * 60 * 1000,
  },
];

export const PREVIEW_UNITS: Unit[] = [
  {
    id: 'unit_1',
    title: 'الوحدة الأولى: التيار الكهربي وقانون أوم',
    description: 'أساسيات شدة التيار وفرق الجهد والمقاومة الكهربية وتوصيل المقاومات على التوالي والتوازي.',
    order: 1,
    isPublished: true,
    createdAt: now - 20 * day,
    updatedAt: now - 5 * day,
  },
  {
    id: 'unit_2',
    title: 'الوحدة الثانية: التأثير المغناطيسي للتيار الكهربي',
    description: 'الفيض المغناطيسي، السلك المستقيم، الملف الدائري والحلزوني، وأجهزة القياس الكهربي.',
    order: 2,
    isPublished: true,
    createdAt: now - 15 * day,
    updatedAt: now - 3 * day,
  },
];

export const PREVIEW_LESSONS: Lesson[] = [
  {
    id: 'lesson_1',
    unitId: 'unit_1',
    title: 'شدة التيار الكهربي وفرق الجهد',
    summary: 'مفهوم الشحنة الكهربية واتجاه التيار التقليدي والفعلي وكيفية حساب فرق الجهد بين نقطتين.',
    content:
      'يُعرَّف التيار الكهربي بأنه فيض من الشحنات الكهربية التي تسري خلال موصل عند وجود فرق جهد بين طرفيه.\n\n١. شدة التيار الكهربي (I): هي كمية الشحنة الكهربية (Q) المارة عبر مقطع معين من موصل في زمن قدره ثانية واحدة، وتقاس بوحدة الأمبير.\n\n٢. فرق الجهد الكهربي (V): هو الشغل المبذول لنقل شحنة مقدارها واحد كولوم بين نقطتين، ويقاس بوحدة الفولت.\n\nتأكد من مراجعة الأمثلة المحلولة في ملف PDF المرفق قبل الانتقال إلى الدرس التالي.',
    order: 1,
    durationMinutes: 18,
    videoStoragePath: 'preview://lesson_1_video',
    videoFileName: '01_electric_current.mp4',
    attachments: [
      {
        name: 'ملخص_الدرس_الأول_وتدريبات.pdf',
        storagePath: 'preview://lesson_1_pdf',
        sizeBytes: 1_450_000,
      },
    ],
    isPublished: true,
    createdAt: now - 19 * day,
    updatedAt: now - 5 * day,
  },
  {
    id: 'lesson_2',
    unitId: 'unit_1',
    title: 'قانون أوم والمقاومة النوعية',
    summary: 'العلاقة الطردية بين فرق الجهد وشدة التيار والعوامل المؤثرة في مقاومة الموصل.',
    content:
      'ينص قانون أوم على أن شدة التيار الكهربي المار في موصل تتناسب طردياً مع فرق الجهد بين طرفيه عند ثبوت درجة الحرارة.\n\nالعوامل التي تتوقف عليها المقاومة الكهربية (R):\n- طول الموصل (تناسب طردي)\n- مساحة مقطع الموصل (تناسب عكسي)\n- نوع مادة الموصل (المقاومة النوعية)\n- درجة الحرارة.',
    order: 2,
    durationMinutes: 24,
    videoStoragePath: 'preview://lesson_2_video',
    videoFileName: '02_ohms_law.mp4',
    attachments: [
      {
        name: 'مسائل_قانون_أوم_المحلولة.pdf',
        storagePath: 'preview://lesson_2_pdf',
        sizeBytes: 2_120_000,
      },
    ],
    isPublished: true,
    createdAt: now - 18 * day,
    updatedAt: now - 4 * day,
  },
  {
    id: 'lesson_3',
    unitId: 'unit_2',
    title: 'الفيض المغناطيسي وكثافة الفيض',
    summary: 'حساب الفيض المغناطيسي العمودي والمائل وتطبيق قاعدة اليد اليمنى لأمبير.',
    content:
      'الفيض المغناطيسي (Φm) يمثل العدد الكلي لخطوط الفيض المغناطيسي المارة عمودياً عبر مساحة معينة.\n\nعندما يميل الملف بزاوية θ مع خطوط الفيض فإن الفيض يحسب من العلاقة Φm = B · A · sin(θ).',
    order: 1,
    durationMinutes: 21,
    videoStoragePath: 'preview://lesson_3_video',
    videoFileName: '03_magnetic_flux.mp4',
    attachments: [],
    isPublished: true,
    createdAt: now - 14 * day,
    updatedAt: now - 2 * day,
  },
];

export const PREVIEW_QUIZZES: Quiz[] = [
  {
    id: 'quiz_1',
    unitId: 'unit_1',
    lessonId: 'lesson_2',
    title: 'اختبار تقييم الوحدة الأولى: قانون أوم',
    description: '٣ أسئلة اختيار من متعدد لقياس الفهم السريع لقانون أوم والمقاومة النوعية.',
    passingScore: 70,
    isPublished: true,
    createdAt: now - 10 * day,
    updatedAt: now - 3 * day,
    questions: [
      {
        id: 'qq_1',
        prompt: 'ما وحدة قياس شدة التيار الكهربي في النظام الدولي؟',
        options: ['الفولت', 'الأمبير', 'الأوم', 'الكولوم'],
        correctIndex: 1,
        explanation: 'شدة التيار الكهربي تقاس بالأمبير (A) وتساوي كولوم لكل ثانية.',
      },
      {
        id: 'qq_2',
        prompt: 'إذا تضاعف طول سلك منتظم المقطع مع ثبوت مساحته ونوع مادته، فإن مقاومته:',
        options: ['تقل للنصف', 'تظل ثابتة', 'تتضاعف', 'تزداد أربع مرات'],
        correctIndex: 2,
        explanation: 'المقاومة تتناسب طردياً مع طول السلك R = ρL/A.',
      },
      {
        id: 'qq_3',
        prompt: 'موصل يمر به تيار شدته 2 أمبير عند فرق جهد 12 فولت، كم تكون مقاومته؟',
        options: ['6 أوم', '24 أوم', '10 أوم', '14 أوم'],
        correctIndex: 0,
        explanation: 'من قانون أوم: R = V / I = 12 / 2 = 6 أوم.',
      },
    ],
  },
];

export const PREVIEW_ATTEMPTS: QuizAttempt[] = [
  {
    id: 'attempt_1',
    quizId: 'quiz_1',
    quizTitle: 'اختبار تقييم الوحدة الأولى: قانون أوم',
    studentId: 'student_preview_1',
    studentName: 'يوسف أحمد سالم',
    answers: [1, 2, 0],
    score: 3,
    totalQuestions: 3,
    percentage: 100,
    passed: true,
    createdAt: now - 2 * day,
  },
];

export const PREVIEW_PROGRESS_LIST: StudentProgress[] = [
  {
    studentId: 'student_preview_1',
    completedLessonIds: ['lesson_1'],
    lastLessonId: 'lesson_2',
    lastUnitId: 'unit_1',
    updatedAt: now - day,
  },
  {
    studentId: 'student_preview_2',
    completedLessonIds: ['lesson_1', 'lesson_2', 'lesson_3'],
    lastLessonId: 'lesson_3',
    lastUnitId: 'unit_2',
    updatedAt: now - 3 * day,
  },
];

export const PREVIEW_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann_1',
    title: 'موعد المراجعة المباشرة للوحدة الأولى',
    body: 'يرجى الانتهاء من مشاهدة جميع دروس الوحدة الأولى وحل اختبار قانون أوم قبل يوم الخميس الساعة ٨ مساءً.',
    isPinned: true,
    authorId: 'teacher_preview_1',
    authorName: 'أ. محمد عبد الله',
    createdAt: now - 2 * day,
    updatedAt: now - 2 * day,
  },
  {
    id: 'ann_2',
    title: 'إضافة ملف تدريبات جديد للدرس الثاني',
    body: 'تم رفع ملف PDF جديد يحتوي على ٢٠ مسألة محلولة بالتفصيل على قانون أوم والمقاومة النوعية.',
    isPinned: false,
    authorId: 'teacher_preview_1',
    authorName: 'أ. محمد عبد الله',
    createdAt: now - 5 * day,
    updatedAt: now - 5 * day,
  },
];

export const PREVIEW_QUESTIONS: LessonQuestion[] = [
  {
    id: 'q_1',
    lessonId: 'lesson_2',
    lessonTitle: 'قانون أوم والمقاومة النوعية',
    unitId: 'unit_1',
    studentId: 'student_preview_1',
    studentName: 'يوسف أحمد سالم',
    questionText: 'هل تتغير المقاومة النوعية للمادة عند زيادة مساحة مقطع السلك للضعف؟',
    answerText:
      'لا يا يوسف، المقاومة النوعية خاصية فيزيائية مميزة للمادة لا تتغير إلا بتغير نوع المادة أو درجة الحرارة فقط.',
    status: 'answered',
    answeredBy: 'أ. محمد عبد الله',
    createdAt: now - 3 * day,
    updatedAt: now - 2 * day,
  },
  {
    id: 'q_2',
    lessonId: 'lesson_1',
    lessonTitle: 'شدة التيار الكهربي وفرق الجهد',
    unitId: 'unit_1',
    studentId: 'student_preview_2',
    studentName: 'سارة خالد منصور',
    questionText: 'في المسألة الثالثة بملف الـ PDF، لماذا حوّلنا الزمن من دقائق إلى ثوانٍ قبل التعويض؟',
    answerText: '',
    status: 'open',
    answeredBy: '',
    createdAt: now - 6 * 60 * 60 * 1000,
    updatedAt: now - 6 * 60 * 60 * 1000,
  },
];
