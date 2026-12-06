import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import type { EmailProviderKind, VerifiedJoinActionPayload } from '../types/lms.ts';

export const DEFAULT_TEACHER_EMAIL = 'mm467583@gmail.com';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface JoinActionTokenInput {
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
  studentGradeLevel?: string;
  joinRequestNote?: string;
  action: 'approve' | 'reject' | 'review';
}

interface SignedTokenBody extends JoinActionTokenInput {
  exp: number;
}

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidEmailFormat(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 1) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);
  return `${local.slice(0, Math.min(2, local.length))}***${domain}`;
}

export function createJoinActionToken(
  input: JoinActionTokenInput,
  secret: string,
  nowMs = Date.now()
): string {
  const body: SignedTokenBody = {
    studentId: input.studentId.slice(0, 128),
    studentName: input.studentName.trim().slice(0, 100),
    studentEmail: input.studentEmail.trim().slice(0, 200),
    studentPhone: (input.studentPhone || '').trim().slice(0, 30),
    studentGradeLevel: (input.studentGradeLevel || '').trim().slice(0, 80),
    joinRequestNote: (input.joinRequestNote || '').trim().slice(0, 400),
    action: input.action,
    exp: nowMs + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

export function verifyJoinActionToken(
  token: string,
  secret: string,
  nowMs = Date.now()
): VerifiedJoinActionPayload | null {
  if (typeof token !== 'string' || token.length < 16 || token.length > 2048) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const record = parsed as Partial<SignedTokenBody>;
  if (
    typeof record.studentId !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(record.studentId) ||
    typeof record.studentName !== 'string' ||
    record.studentName.trim().length < 2 ||
    typeof record.studentEmail !== 'string' ||
    !isValidEmailFormat(record.studentEmail) ||
    (record.action !== 'approve' && record.action !== 'reject' && record.action !== 'review') ||
    typeof record.exp !== 'number' ||
    !Number.isFinite(record.exp) ||
    record.exp < nowMs
  ) {
    return null;
  }

  return {
    valid: true,
    studentId: record.studentId,
    studentName: record.studentName.slice(0, 100),
    studentEmail: record.studentEmail.slice(0, 200),
    studentPhone: typeof record.studentPhone === 'string' ? record.studentPhone.slice(0, 30) : '',
    studentGradeLevel:
      typeof record.studentGradeLevel === 'string' ? record.studentGradeLevel.slice(0, 80) : '',
    joinRequestNote:
      typeof record.joinRequestNote === 'string' ? record.joinRequestNote.slice(0, 400) : '',
    action: record.action,
    expiresAt: record.exp,
  };
}

export function buildTeacherJoinRequestEmail(params: {
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
  studentGradeLevel?: string;
  joinRequestNote?: string;
  subjectName: string;
  stageName: string;
  approveUrl: string;
  rejectUrl: string;
  reviewUrl: string;
  isTest?: boolean;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(params.studentName);
  const safeEmail = escapeHtml(params.studentEmail);
  const safePhone = escapeHtml(params.studentPhone || 'غير مسجل');
  const safeGrade = escapeHtml(params.studentGradeLevel || params.stageName);
  const safeSubject = escapeHtml(params.subjectName);
  const safeNote = params.joinRequestNote ? escapeHtml(params.joinRequestNote) : '';
  const safeApproveUrl = escapeHtml(params.approveUrl);
  const safeRejectUrl = escapeHtml(params.rejectUrl);
  const safeReviewUrl = escapeHtml(params.reviewUrl);

  const prefix = params.isTest ? '[رسالة تجريبية] ' : '';
  const subject = `${prefix}طلب انضمام طالب جديد في سكيلوبيا: ${params.studentName}`;

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#F8FAFC;font-family:Cairo,Tahoma,Arial,sans-serif;color:#0F172A;direction:rtl;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#1E3A8A;padding:24px 28px;color:#FFFFFF;">
        <div style="font-size:13px;color:#F59000;font-weight:700;margin-bottom:6px;">منصة Skilopia — سكيلوبيا</div>
        <h1 style="margin:0;font-size:20px;font-weight:800;line-height:1.4;">طلب انضمام طالب جديد</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#DBEAFE;">المادة: ${safeSubject}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#0F172A;">
          مرحباً أستاذ، قام طالب جديد بالتسجيل وإرسال طلب انضمام إلى منصتك التعليمية. يمكنك مراجعة بياناته وقبول أو رفض الطلب مباشرة:
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin-bottom:22px;">
          <tr>
            <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#64748B;width:36%;">اسم الطالب</td>
            <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:14px;font-weight:700;color:#0F172A;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#64748B;">البريد الإلكتروني</td>
            <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:14px;color:#0F172A;direction:ltr;text-align:right;">${safeEmail}</td>
          </tr>
          <tr>
            <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#64748B;">الصف / المرحلة</td>
            <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:14px;color:#0F172A;">${safeGrade}</td>
          </tr>
          <tr>
            <td style="padding:12px 16px;${safeNote ? 'border-bottom:1px solid #E2E8F0;' : ''}font-size:13px;color:#64748B;">رقم الهاتف</td>
            <td style="padding:12px 16px;${safeNote ? 'border-bottom:1px solid #E2E8F0;' : ''}font-size:14px;color:#0F172A;direction:ltr;text-align:right;">${safePhone}</td>
          </tr>
          ${
            safeNote
              ? `<tr>
            <td style="padding:12px 16px;font-size:13px;color:#64748B;vertical-align:top;">رسالة الطالب</td>
            <td style="padding:12px 16px;font-size:14px;color:#0F172A;line-height:1.6;">${safeNote}</td>
          </tr>`
              : ''
          }
        </table>

        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 18px;">
          <tr>
            <td style="padding-left:10px;">
              <a href="${safeApproveUrl}" style="display:inline-block;background:#1E3A8A;color:#FFFFFF;text-decoration:none;font-weight:800;font-size:14px;padding:12px 24px;border-radius:10px;">
                قبول الطالب (موافقة)
              </a>
            </td>
            <td style="padding-right:10px;">
              <a href="${safeRejectUrl}" style="display:inline-block;background:#FFFFFF;color:#B91C1C;border:1px solid #FCA5A5;text-decoration:none;font-weight:800;font-size:14px;padding:12px 24px;border-radius:10px;">
                رفض الطلب
              </a>
            </td>
          </tr>
        </table>

        <p style="margin:0;font-size:12px;color:#64748B;text-align:center;line-height:1.7;">
          لحماية المنصة، سيتم تأكيد القرار بعد التحقق من تسجيل دخولك بحساب المعلم في
          <a href="${safeReviewUrl}" style="color:#1E3A8A;font-weight:700;">لوحة تحكم سكيلوبيا</a>.
          هذه الروابط صالحة لمدة ٧ أيام.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `منصة Skilopia (سكيلوبيا) - طلب انضمام طالب جديد`,
    `المادة: ${params.subjectName}`,
    ``,
    `اسم الطالب: ${params.studentName}`,
    `البريد الإلكتروني: ${params.studentEmail}`,
    `الصف / المرحلة: ${params.studentGradeLevel || params.stageName}`,
    `رقم الهاتف: ${params.studentPhone || 'غير مسجل'}`,
    params.joinRequestNote ? `رسالة الطالب: ${params.joinRequestNote}` : '',
    ``,
    `لقبول الطالب (موافقة): ${params.approveUrl}`,
    `لرفض الطلب: ${params.rejectUrl}`,
    `لمراجعة الطلب في لوحة التحكم: ${params.reviewUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

export function buildStudentDecisionEmail(params: {
  studentName: string;
  decision: 'approved' | 'rejected';
  subjectName: string;
  teacherName: string;
  appUrl: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(params.studentName);
  const safeSubject = escapeHtml(params.subjectName);
  const safeTeacher = escapeHtml(params.teacherName);
  const safeAppUrl = escapeHtml(params.appUrl);
  const isApproved = params.decision === 'approved';

  const subject = isApproved
    ? `تم قبول طلب انضمامك إلى منصة سكيلوبيا (${params.subjectName})`
    : `تحديث بخصوص طلب انضمامك إلى منصة سكيلوبيا (${params.subjectName})`;

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#F8FAFC;font-family:Cairo,Tahoma,Arial,sans-serif;color:#0F172A;direction:rtl;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#1E3A8A;padding:22px 28px;color:#FFFFFF;">
        <div style="font-size:13px;color:#F59000;font-weight:700;margin-bottom:4px;">منصة Skilopia — سكيلوبيا</div>
        <h1 style="margin:0;font-size:19px;font-weight:800;">
          ${isApproved ? 'تمت الموافقة على انضمامك!' : 'تحديث حالة طلب الانضمام'}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 16px;font-size:15px;line-height:1.8;color:#0F172A;">
          ${
            isApproved
              ? `أهلاً بك يا <strong>${safeName}</strong>، وافق ${safeTeacher} على طلب انضمامك إلى مادة <strong>${safeSubject}</strong>. يمكنك الآن الدخول إلى المنصة ومشاهدة جميع الدروس والاختبارات.`
              : `مرحباً يا <strong>${safeName}</strong>، نعتذر منك، لم تتم الموافقة على طلب انضمامك إلى مادة <strong>${safeSubject}</strong> حالياً. يمكنك التواصل مع ${safeTeacher} لمزيد من التفاصيل.`
          }
        </p>
        ${
          isApproved
            ? `<div style="text-align:center;margin-top:24px;">
          <a href="${safeAppUrl}" style="display:inline-block;background:#F59000;color:#0F172A;text-decoration:none;font-weight:800;font-size:14px;padding:12px 26px;border-radius:10px;">
            الدخول إلى دروسي الآن
          </a>
        </div>`
            : ''
        }
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = isApproved
    ? `أهلاً بك يا ${params.studentName}، وافق ${params.teacherName} على طلب انضمامك إلى مادة ${params.subjectName} على منصة سكيلوبيا.\nيمكنك الدخول الآن: ${params.appUrl}`
    : `مرحباً يا ${params.studentName}، لم تتم الموافقة على طلب انضمامك إلى مادة ${params.subjectName} حالياً. يرجى التواصل مع ${params.teacherName}.`;

  return { subject, html, text };
}

export interface ServerEmailConfig {
  teacherEmail: string;
  provider: EmailProviderKind;
  configured: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  fromAddress: string;
  resendApiKey: string;
}

export function getServerEmailConfig(env: NodeJS.ProcessEnv = process.env): ServerEmailConfig {
  const teacherEmailCandidate = (env.TEACHER_EMAIL || '').trim();
  const teacherEmail = isValidEmailFormat(teacherEmailCandidate)
    ? teacherEmailCandidate
    : DEFAULT_TEACHER_EMAIL;

  const smtpUser = (env.SMTP_USER || '').trim();
  const smtpPass = (env.SMTP_PASS || '').trim();
  const smtpHost = (env.SMTP_HOST || 'smtp.gmail.com').trim();
  const parsedPort = Number.parseInt(env.SMTP_PORT || '587', 10);
  const smtpPort = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 587;

  const resendApiKey = (env.RESEND_API_KEY || '').trim();

  let provider: EmailProviderKind = 'none';
  if (smtpUser && smtpPass) {
    provider = 'smtp';
  } else if (resendApiKey) {
    provider = 'resend';
  }

  const fromAddress =
    (env.SMTP_FROM || env.EMAIL_FROM || '').trim() ||
    (provider === 'smtp' ? `Skilopia <${smtpUser}>` : 'Skilopia <onboarding@resend.dev>');

  return {
    teacherEmail,
    provider,
    configured: provider !== 'none',
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPass,
    fromAddress,
    resendApiKey,
  };
}

export async function dispatchServerEmail(
  config: ServerEmailConfig,
  mail: { to: string; subject: string; html: string; text: string }
): Promise<{ delivered: boolean; provider: EmailProviderKind; error?: string }> {
  if (!config.configured) {
    return { delivered: false, provider: 'none' };
  }

  if (config.provider === 'smtp') {
    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPass,
      },
    });
    await transporter.sendMail({
      from: config.fromAddress,
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
    return { delivered: true, provider: 'smtp' };
  }

  if (config.provider === 'resend') {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.fromAddress,
        to: [mail.to],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return {
        delivered: false,
        provider: 'resend',
        error: `Resend HTTP ${response.status}${errBody ? `: ${errBody.slice(0, 160)}` : ''}`,
      };
    }
    return { delivered: true, provider: 'resend' };
  }

  return { delivered: false, provider: 'none' };
}
