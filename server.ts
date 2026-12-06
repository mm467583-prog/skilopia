import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import {
  buildStudentDecisionEmail,
  buildTeacherJoinRequestEmail,
  createJoinActionToken,
  DEFAULT_TEACHER_EMAIL,
  dispatchServerEmail,
  getServerEmailConfig,
  isValidEmailFormat,
  maskEmail,
  verifyJoinActionToken,
} from './src/server/joinRequestService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number.parseInt(process.env.PORT || '3000', 10) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Read signing secret from env with secure ephemeral fallback (never hardcoded)
const JOIN_ACTION_SECRET =
  (process.env.JOIN_ACTION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

interface FirebaseWebConfig {
  apiKey?: string;
}

function loadFirebaseWebApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseWebConfig;
    return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();

interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
}

async function verifyFirebaseBearerToken(req: Request): Promise<VerifiedFirebaseIdentity | null> {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match || !FIREBASE_WEB_API_KEY) return null;

  const idToken = match[1].trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return {
      uid: String(user.localId),
      email: String(user.email).toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
      displayName: String(user.displayName || ''),
    };
  } catch {
    return null;
  }
}

function isAuthorizedTeacher(
  identity: VerifiedFirebaseIdentity,
  teacherEmail: string
): boolean {
  if (!identity.emailVerified) return false;
  const email = identity.email.toLowerCase();
  return (
    email === teacherEmail.toLowerCase() || email === DEFAULT_TEACHER_EMAIL.toLowerCase()
  );
}

function resolveSafeAppBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to request host
    }
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim();
  const safeHost = /^[a-zA-Z0-9._:-]{1,255}$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

// Per-student rate limit (60s cooldown, max 5 emails/hour) to prevent abuse
const studentSendHistory = new Map<string, number[]>();

function checkStudentRateLimit(uid: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;
  const timestamps = (studentSendHistory.get(uid) || []).filter((t) => t > oneHourAgo);

  const last = timestamps[timestamps.length - 1];
  if (last && now - last < 60_000) {
    return { allowed: false, retryAfterSec: Math.ceil((60_000 - (now - last)) / 1000) };
  }
  if (timestamps.length >= 5) {
    return { allowed: false, retryAfterSec: 600 };
  }
  timestamps.push(now);
  studentSendHistory.set(uid, timestamps);
  return { allowed: true };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  // 1. Email service configuration status
  app.get('/api/email/status', async (req: Request, res: Response) => {
    const identity = await verifyFirebaseBearerToken(req);
    const config = getServerEmailConfig();

    if (!identity) {
      res.status(401).json({ error: 'يجب تسجيل الدخول أولاً.' });
      return;
    }

    const teacher = isAuthorizedTeacher(identity, config.teacherEmail);
    res.json({
      configured: config.configured,
      provider: config.provider,
      ...(teacher ? { teacherEmail: config.teacherEmail } : {}),
    });
  });

  // 2. Send student join request email to the teacher with signed Approve / Reject links
  app.post('/api/join-requests/send', async (req: Request, res: Response) => {
    const identity = await verifyFirebaseBearerToken(req);
    if (!identity) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لإرسال طلب الانضمام.' });
      return;
    }

    const limit = checkStudentRateLimit(identity.uid);
    if (!limit.allowed) {
      res.status(429).json({
        error: `يرجى الانتظار ${limit.retryAfterSec ?? 60} ثانية قبل إعادة إرسال طلب الانضمام.`,
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;

    const fullName =
      typeof body.fullName === 'string' && body.fullName.trim().length >= 2
        ? body.fullName.trim().slice(0, 100)
        : identity.displayName || identity.email.split('@')[0] || 'طالب جديد';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
    const gradeLevel =
      typeof body.gradeLevel === 'string' ? body.gradeLevel.trim().slice(0, 80) : '';
    const joinRequestNote =
      typeof body.joinRequestNote === 'string' ? body.joinRequestNote.trim().slice(0, 400) : '';
    const subjectName =
      typeof body.subjectName === 'string' && body.subjectName.trim().length >= 2
        ? body.subjectName.trim().slice(0, 120)
        : 'المادة الدراسية';
    const stageName =
      typeof body.stageName === 'string' && body.stageName.trim().length >= 2
        ? body.stageName.trim().slice(0, 120)
        : 'المرحلة الدراسية';

    const config = getServerEmailConfig();
    const baseUrl = resolveSafeAppBaseUrl(req);

    const tokenBase = {
      studentId: identity.uid,
      studentName: fullName,
      studentEmail: identity.email,
      studentPhone: phone,
      studentGradeLevel: gradeLevel,
      joinRequestNote,
    };

    const approveToken = createJoinActionToken(
      { ...tokenBase, action: 'approve' },
      JOIN_ACTION_SECRET
    );
    const rejectToken = createJoinActionToken(
      { ...tokenBase, action: 'reject' },
      JOIN_ACTION_SECRET
    );
    const reviewToken = createJoinActionToken(
      { ...tokenBase, action: 'review' },
      JOIN_ACTION_SECRET
    );

    const approveUrl = `${baseUrl}/?joinAction=approve&studentId=${encodeURIComponent(identity.uid)}&token=${encodeURIComponent(approveToken)}`;
    const rejectUrl = `${baseUrl}/?joinAction=reject&studentId=${encodeURIComponent(identity.uid)}&token=${encodeURIComponent(rejectToken)}`;
    const reviewUrl = `${baseUrl}/?joinAction=review&studentId=${encodeURIComponent(identity.uid)}&token=${encodeURIComponent(reviewToken)}`;

    const emailPayload = buildTeacherJoinRequestEmail({
      studentName: fullName,
      studentEmail: identity.email,
      studentPhone: phone,
      studentGradeLevel: gradeLevel,
      joinRequestNote,
      subjectName,
      stageName,
      approveUrl,
      rejectUrl,
      reviewUrl,
    });

    try {
      const dispatchResult = await dispatchServerEmail(config, {
        to: config.teacherEmail,
        subject: emailPayload.subject,
        html: emailPayload.html,
        text: emailPayload.text,
      });

      if (dispatchResult.error) {
        console.error('Join request email dispatch failed:', dispatchResult.error);
      }

      // Security: Never return signed teacher action URLs back to the student caller
      res.json({
        ok: true,
        delivered: dispatchResult.delivered,
        provider: dispatchResult.provider,
        teacherEmailMasked: maskEmail(config.teacherEmail),
        message: dispatchResult.delivered
          ? `تم إرسال طلب انضمامك مباشرةً إلى بريد المعلم (${maskEmail(config.teacherEmail)}) للموافقة أو الرفض.`
          : 'تم تسجيل طلبك في لوحة تحكم المعلم بنجاح. لتفعيل الإشعار الفوري عبر البريد الإلكتروني يرجى ضبط إعدادات البريد في لوحة المعلم.',
      });
    } catch (err) {
      console.error('Unexpected error dispatching join request email:', err instanceof Error ? err.message : 'unknown');
      res.status(502).json({
        ok: false,
        delivered: false,
        provider: config.provider,
        teacherEmailMasked: maskEmail(config.teacherEmail),
        message: 'تم تسجيل طلبك في لوحة المعلم، لكن تعذر إرسال رسالة البريد حالياً.',
      });
    }
  });

  // 3. Verify signed Approve / Reject link token from teacher email
  app.post('/api/join-requests/verify-token', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';

    const verified = verifyJoinActionToken(token, JOIN_ACTION_SECRET);
    if (!verified || (studentId && verified.studentId !== studentId)) {
      res.status(400).json({
        valid: false,
        error: 'رابط طلب الانضمام غير صالح أو انتهت صلاحيته. يمكنك مراجعة الطلب من قائمة الطلاب مباشرة.',
      });
      return;
    }

    res.json(verified);
  });

  // 4. Notify student by email when teacher approves or rejects their request
  app.post('/api/join-requests/notify-decision', async (req: Request, res: Response) => {
    const identity = await verifyFirebaseBearerToken(req);
    const config = getServerEmailConfig();
    if (!identity || !isAuthorizedTeacher(identity, config.teacherEmail)) {
      res.status(403).json({ error: 'هذه العملية مخصصة لمعلم المادة فقط.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const studentEmail = typeof body.studentEmail === 'string' ? body.studentEmail.trim() : '';
    const studentName = typeof body.studentName === 'string' ? body.studentName.trim().slice(0, 100) : '';
    const decision = body.decision === 'approved' || body.decision === 'rejected' ? body.decision : null;
    const subjectName =
      typeof body.subjectName === 'string' && body.subjectName.trim().length >= 2
        ? body.subjectName.trim().slice(0, 120)
        : 'المادة الدراسية';
    const teacherName =
      typeof body.teacherName === 'string' && body.teacherName.trim().length >= 2
        ? body.teacherName.trim().slice(0, 100)
        : 'معلم المادة';

    if (!decision || !studentName || !isValidEmailFormat(studentEmail)) {
      res.status(400).json({ error: 'بيانات الطالب أو القرار غير مكتملة.' });
      return;
    }

    const mail = buildStudentDecisionEmail({
      studentName,
      decision,
      subjectName,
      teacherName,
      appUrl: resolveSafeAppBaseUrl(req),
    });

    try {
      const result = await dispatchServerEmail(config, {
        to: studentEmail,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      });
      res.json({ ok: true, delivered: result.delivered, provider: result.provider });
    } catch {
      res.json({ ok: false, delivered: false, provider: config.provider });
    }
  });

  // 5. Teacher-only test email endpoint to verify SMTP / Resend delivery to teacher inbox
  app.post('/api/email/test', async (req: Request, res: Response) => {
    const identity = await verifyFirebaseBearerToken(req);
    const config = getServerEmailConfig();
    if (!identity || !isAuthorizedTeacher(identity, config.teacherEmail)) {
      res.status(403).json({ error: 'فقط معلم المادة يمكنه إرسال رسالة تجريبية.' });
      return;
    }

    if (!config.configured) {
      res.status(400).json({
        ok: false,
        delivered: false,
        provider: 'none',
        error:
          'خدمة البريد غير مفعلة بعد. أضف بيانات SMTP (أو مفتاح Resend) في إعدادات الأسرار (Secrets) ثم أعد المحاولة.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const subjectName =
      typeof body.subjectName === 'string' && body.subjectName.trim().length >= 2
        ? body.subjectName.trim().slice(0, 120)
        : 'منصة سكيلوبيا';
    const stageName =
      typeof body.stageName === 'string' && body.stageName.trim().length >= 2
        ? body.stageName.trim().slice(0, 120)
        : 'المرحلة الدراسية';

    const baseUrl = resolveSafeAppBaseUrl(req);
    const demoBase = {
      studentId: 'demo_student_test',
      studentName: 'طالب تجريبي (اختبار البريد)',
      studentEmail: 'student.demo@skilopia.edu',
      studentPhone: '01000000000',
      studentGradeLevel: stageName,
      joinRequestNote: 'رسالة تجريبية للتأكد من وصول طلبات الانضمام إلى بريدك مع أزرار الموافقة والرفض.',
    };
    const approveToken = createJoinActionToken({ ...demoBase, action: 'approve' }, JOIN_ACTION_SECRET);
    const rejectToken = createJoinActionToken({ ...demoBase, action: 'reject' }, JOIN_ACTION_SECRET);
    const reviewToken = createJoinActionToken({ ...demoBase, action: 'review' }, JOIN_ACTION_SECRET);

    const mail = buildTeacherJoinRequestEmail({
      studentName: demoBase.studentName,
      studentEmail: demoBase.studentEmail,
      studentPhone: demoBase.studentPhone,
      studentGradeLevel: demoBase.studentGradeLevel,
      joinRequestNote: demoBase.joinRequestNote,
      subjectName,
      stageName,
      approveUrl: `${baseUrl}/?joinAction=approve&studentId=${demoBase.studentId}&token=${encodeURIComponent(approveToken)}`,
      rejectUrl: `${baseUrl}/?joinAction=reject&studentId=${demoBase.studentId}&token=${encodeURIComponent(rejectToken)}`,
      reviewUrl: `${baseUrl}/?joinAction=review&studentId=${demoBase.studentId}&token=${encodeURIComponent(reviewToken)}`,
      isTest: true,
    });

    try {
      const result = await dispatchServerEmail(config, {
        to: config.teacherEmail,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      });
      if (!result.delivered) {
        res.status(502).json({
          ok: false,
          delivered: false,
          provider: result.provider,
          error: result.error || 'تعذر إرسال البريد التجريبي. تحقق من بيانات الإرسال.',
        });
        return;
      }
      res.json({
        ok: true,
        delivered: true,
        provider: result.provider,
        teacherEmail: config.teacherEmail,
        message: `تم إرسال رسالة تجريبية بنجاح إلى ${config.teacherEmail}.`,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        delivered: false,
        provider: config.provider,
        error:
          err instanceof Error
            ? `فشل الاتصال بخادم البريد: ${err.message}`
            : 'فشل إرسال البريد التجريبي.',
      });
    }
  });

  // Frontend serving: Vite middleware in dev, static dist in production
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Skilopia server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
