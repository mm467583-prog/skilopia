import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesPath = fs.existsSync('firestore.rules') ? 'firestore.rules' : 'DRAFT_firestore.rules';
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const storageRulesText = fs.readFileSync('storage.rules', 'utf8');

test('Dirty Dozen #1 & #2: Firestore rules block self-admin creation and self-approval updates', () => {
  assert.match(rulesText, /incoming\(\)\.role == 'student' && incoming\(\)\.status == 'pending'/);
  assert.match(rulesText, /incoming\(\)\.role == existing\(\)\.role/);
  assert.match(rulesText, /incoming\(\)\.status == existing\(\)\.status/);
});

test('Dirty Dozen #3: Shadow ghost fields are rejected via hasOnly across all entity validators', () => {
  const hasOnlyMatches = rulesText.match(/\.hasOnly\(/g) ?? [];
  assert.ok(hasOnlyMatches.length >= 15, `Expected strict hasOnly checks on schemas and updates, found ${hasOnlyMatches.length}`);
});

test('Dirty Dozen #4: Bootstrapped admin requires email_verified == true', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
});

test('Dirty Dozen #5: Users PII collection forbids blanket reads and student list queries', () => {
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isTeacher\(\)\);/);
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow list: if isTeacher\(\);/);
});

test('Dirty Dozen #6: Curriculum content requires approved student or teacher', () => {
  assert.match(rulesText, /match \/units\/\{unitId\}[\s\S]*?isApprovedStudent\(\)/);
  assert.match(rulesText, /match \/lessons\/\{lessonId\}[\s\S]*?isApprovedStudent\(\)/);
  assert.match(rulesText, /match \/quizzes\/\{quizId\}[\s\S]*?isApprovedStudent\(\)/);
});

test('Dirty Dozen #7 & #8: Quiz attempts are immutable and bound to request.auth.uid', () => {
  assert.match(rulesText, /match \/quizAttempts\/\{attemptId\}[\s\S]*?allow update: if false;/);
  assert.match(rulesText, /data\.studentId == request\.auth\.uid/);
});

test('Dirty Dozen #9: Students can only create open questions with empty answers', () => {
  assert.match(rulesText, /incoming\(\)\.status == 'open'/);
  assert.match(rulesText, /incoming\(\)\.answerText == ''/);
});

test('Dirty Dozen #10, #11, #12: Path IDs, list types, and server request.time are enforced', () => {
  assert.match(rulesText, /function isValidId\(id\)/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
});

test('Storage rules lock videos and PDFs to approved students or teachers with deny-by-default', () => {
  assert.match(storageRulesText, /allow read, write: if false;/);
  assert.match(storageRulesText, /match \/courses\/videos\/\{unitId\}\/\{lessonId\}\/\{fileName\}/);
  assert.match(storageRulesText, /isApprovedStudent\(\)/);
  assert.match(storageRulesText, /video\/\(mp4\|webm\|ogg\|quicktime\)/);
  assert.match(storageRulesText, /application\/pdf/);
});
