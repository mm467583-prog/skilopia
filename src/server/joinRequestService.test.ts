import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStudentDecisionEmail,
  buildTeacherJoinRequestEmail,
  createJoinActionToken,
  escapeHtml,
  getServerEmailConfig,
  maskEmail,
  verifyJoinActionToken,
} from './joinRequestService';
import { parseJoinActionParams, validateJoinRequestNote } from '../utils/lmsLogic';

const TEST_SECRET = 'test-signing-secret-for-unit-tests-only-32-chars';

test('createJoinActionToken and verifyJoinActionToken validate signatures and expiry', () => {
  const now = 1_700_000_000_000;
  const token = createJoinActionToken(
    {
      studentId: 'student_abc_123',
      studentName: 'مريم طارق حسن',
      studentEmail: 'mariam@skilopia.edu',
      studentPhone: '01122334455',
      studentGradeLevel: 'الصف الثالث الثانوي',
      joinRequestNote: 'مجموعة الثلاثاء',
      action: 'approve',
    },
    TEST_SECRET,
    now
  );

  const verified = verifyJoinActionToken(token, TEST_SECRET, now + 1000);
  assert.ok(verified);
  assert.equal(verified.valid, true);
  assert.equal(verified.studentId, 'student_abc_123');
  assert.equal(verified.studentName, 'مريم طارق حسن');
  assert.equal(verified.action, 'approve');

  // Tampered token must fail
  const tampered = `${token.slice(0, -3)}XYZ`;
  assert.equal(verifyJoinActionToken(tampered, TEST_SECRET, now + 1000), null);

  // Wrong secret must fail
  assert.equal(verifyJoinActionToken(token, 'wrong-secret', now + 1000), null);

  // Expired token (>7 days) must fail
  assert.equal(verifyJoinActionToken(token, TEST_SECRET, now + 8 * 24 * 60 * 60 * 1000), null);
});

test('buildTeacherJoinRequestEmail escapes HTML and includes approve and reject links', () => {
  const mail = buildTeacherJoinRequestEmail({
    studentName: 'طالب <script>alert(1)</script>',
    studentEmail: 'student@example.com',
    studentPhone: '01012345678',
    studentGradeLevel: 'الثالث الثانوي',
    joinRequestNote: 'ملاحظة <b>مهمة</b>',
    subjectName: 'الفيزياء',
    stageName: 'الثانوية العامة',
    approveUrl: 'https://skilopia.app/?joinAction=approve&studentId=u1&token=abc123',
    rejectUrl: 'https://skilopia.app/?joinAction=reject&studentId=u1&token=def456',
    reviewUrl: 'https://skilopia.app/?joinAction=review&studentId=u1&token=ghi789',
  });

  assert.ok(!mail.html.includes('<script>alert(1)</script>'));
  assert.ok(mail.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(mail.html.includes('قبول الطالب (موافقة)'));
  assert.ok(mail.html.includes('رفض الطلب'));
  assert.ok(mail.text.includes('joinAction=approve'));
  assert.ok(mail.text.includes('joinAction=reject'));
});

test('buildStudentDecisionEmail formats approved and rejected messages safely', () => {
  const approvedMail = buildStudentDecisionEmail({
    studentName: 'يوسف <img onerror=x>',
    decision: 'approved',
    subjectName: 'الفيزياء',
    teacherName: 'أ. محمد',
    appUrl: 'https://skilopia.app',
  });
  assert.ok(approvedMail.subject.includes('قبول'));
  assert.ok(!approvedMail.html.includes('<img onerror=x>'));
  assert.ok(approvedMail.html.includes('الدخول إلى دروسي الآن'));

  const rejectedMail = buildStudentDecisionEmail({
    studentName: 'يوسف',
    decision: 'rejected',
    subjectName: 'الفيزياء',
    teacherName: 'أ. محمد',
    appUrl: 'https://skilopia.app',
  });
  assert.ok(!rejectedMail.html.includes('الدخول إلى دروسي الآن'));
});

test('getServerEmailConfig detects SMTP, Resend, or unconfigured state cleanly', () => {
  const noneCfg = getServerEmailConfig({});
  assert.equal(noneCfg.configured, false);
  assert.equal(noneCfg.provider, 'none');
  assert.equal(noneCfg.teacherEmail, 'mm467583@gmail.com');

  const smtpCfg = getServerEmailConfig({
    SMTP_USER: 'teacher@gmail.com',
    SMTP_PASS: 'app-pass',
    TEACHER_EMAIL: 'custom.teacher@gmail.com',
  });
  assert.equal(smtpCfg.configured, true);
  assert.equal(smtpCfg.provider, 'smtp');
  assert.equal(smtpCfg.teacherEmail, 'custom.teacher@gmail.com');

  const resendCfg = getServerEmailConfig({
    RESEND_API_KEY: 're_demo_key',
  });
  assert.equal(resendCfg.configured, true);
  assert.equal(resendCfg.provider, 'resend');
});

test('parseJoinActionParams, maskEmail, escapeHtml, and validateJoinRequestNote handle edge cases', () => {
  assert.equal(escapeHtml(`"a" & 'b' <c>`), '&quot;a&quot; &amp; &#39;b&#39; &lt;c&gt;');
  assert.equal(maskEmail('mm467583@gmail.com'), 'mm***@gmail.com');
  assert.equal(validateJoinRequestNote('رسالة قصيرة'), null);
  assert.ok(validateJoinRequestNote('أ'.repeat(401)));

  const parsed = parseJoinActionParams(
    '?joinAction=approve&studentId=student_123&token=abcdef1234567890.signature123456'
  );
  assert.deepEqual(parsed, {
    action: 'approve',
    studentId: 'student_123',
    token: 'abcdef1234567890.signature123456',
  });

  // Invalid action or bad studentId must be rejected
  assert.equal(parseJoinActionParams('?joinAction=delete&studentId=u1&token=abcdef1234567890'), null);
  assert.equal(parseJoinActionParams('?joinAction=approve&studentId=../evil&token=abcdef1234567890'), null);
});
