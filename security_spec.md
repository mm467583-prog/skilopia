# Skilopia Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Approval Gate**: Unauthenticated users, unverified accounts, pending students (`status == 'pending'`), and rejected students (`status == 'rejected'`) can NEVER read curriculum content (`units`, `lessons`, `quizzes`, `announcements`) or Firebase Storage videos/PDFs.
2. **No Privilege Escalation**: During user profile creation (`/users/{userId}`), a non-admin user MUST create their own document (`uid == request.auth.uid`) with `role == 'student'` and `status == 'pending'`. They can NEVER self-assign `role == 'teacher'` or `status == 'approved'`.
3. **PII Isolation**: `/users/{userId}` contains email and phone PII. Only the document owner (`request.auth.uid == userId`) or a verified teacher/admin can `get` it. Only a verified teacher/admin can `list` `/users`.
4. **Student Data Isolation**: Each student can only `get`/`list` their own `/quizAttempts`, `/studentProgress/{uid}`, and `/questions`. Cross-student reads and writes are strictly denied.
5. **Immutable Audit & Grades**: `/quizAttempts` are immutable once created (students cannot edit scores after submission). `createdAt` and owner/student IDs are immutable across all collections.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` (server timestamps).
7. **Relational Integrity**: Creating a lesson requires its parent `unitId` to exist; creating a quiz requires its parent `unitId` to exist; creating a quiz attempt requires `quizId` to exist; creating a lesson question requires `lessonId` and `unitId` to exist.
8. **Storage Video Protection**: Videos under `/courses/videos/{unitId}/{lessonId}/{fileName}` and PDFs under `/courses/attachments/{unitId}/{lessonId}/{fileName}` allow `read` strictly to verified teachers or verified students whose Firestore user document has `status == 'approved'`, and allow `write` strictly to verified teachers with content-type and size limits.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Registration**: Student tries to create `/users/{uid}` with `{ role: 'teacher', status: 'approved' }` -> MUST FAIL.
2. **Self-Approval Update**: Pending student tries to update `/users/{uid}` with `{ status: 'approved' }` -> MUST FAIL.
3. **Shadow Ghost Field**: Student updates `/users/{uid}` with `{ fullName: 'Ali', isVerified: true }` -> MUST FAIL (`hasOnly` rejects ghost key).
4. **Email Spoofing**: Unverified user (`email_verified == false`) with admin email attempts to read `/users` -> MUST FAIL.
5. **Cross-Student PII Read**: Student A tries to `get` `/users/studentB` -> MUST FAIL.
6. **Pending Student Content Scrape**: Pending student (`status == 'pending'`) attempts to `list` `/lessons` or `get` `/units/u1` -> MUST FAIL.
7. **Quiz Grade Tampering**: Student A attempts to `update` `/quizAttempts/att1` to change `score: 10` -> MUST FAIL.
8. **Cross-Student Attempt Creation**: Student A creates `/quizAttempts/att2` with `studentId: 'studentB'` -> MUST FAIL.
9. **Question Answer Forgery**: Student creates `/questions/q1` with `status: 'answered'` and `answerText: 'fake'` -> MUST FAIL.
10. **ID Poisoning**: Attacker writes to `/questions/{1500-char-invalid-id}` -> MUST FAIL (`isValidId`).
11. **Value Poisoning**: Student updates `/studentProgress/{uid}` with `completedLessonIds: 'not-a-list'` -> MUST FAIL (`isValidStudentProgress`).
12. **Timestamp Forgery**: Student creates `/questions/q2` with a client-fabricated `createdAt` instead of `request.time` -> MUST FAIL.
