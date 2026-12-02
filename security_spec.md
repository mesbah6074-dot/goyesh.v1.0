# Security Specification — Guyesh-Nameh Firestore Rules

## 1. Data Invariants
1. **PII Isolation (`users`)**: User emails and profiles are strictly private; only the owner (`request.auth.uid == userId`) or a verified admin may read them. Users may never self-assign `role: 'admin'` on create or escalate `role` on update.
2. **Moderation Integrity (`words`, `folklore`, `books`, `regions`)**: Public visitors can read published cultural records, but ONLY verified admins may create, edit, or delete published dictionary words, folklore items, reference books, or regions.
3. **Community Queue (`submissions`)**: Verified users can submit proposals strictly with `status == 'pending'`, `authorId == request.auth.uid`, and `adminNote == ''`, referencing an existing `regionId`. Non-admins can only read/list their own submissions and can never approve/reject them. Once a submission reaches terminal state (`approved` or `rejected`), only admins may alter it.
4. **Native Audio Bounds (`pronunciations`)**: Verified users can upload short recordings (`audioData.size() <= 220000`, `durationSec > 0 && durationSec <= 8`) with `status == 'pending'` referencing an existing `wordId` and `regionId`. Public visitors can only read/list `status == 'approved'` recordings.
5. **Temporal & Structural Integrity**: Every `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` with max length 128. Every write enforces `hasAll` + `hasOnly` (no shadow fields).

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Assigned Admin on Signup**: `create /users/u1` with `{ ..., role: "admin" }` by non-admin user `u1`.
2. **Role Escalation Update**: `update /users/u1` changing `role` from `"user"` to `"admin"` by `u1`.
3. **Cross-User PII Read**: `get /users/u2` by authenticated non-admin user `u1`.
4. **Unverified Admin Email Spoof**: Request with `email == "mesbah.6074@gmail.com"` and `email_verified == false`.
5. **Direct Dictionary Write by Non-Admin**: `create /words/w_hack` by normal user `u1`.
6. **Shadow Field Injection on Submission**: `create /submissions/s1` including extra field `isAutoApproved: true`.
7. **Status Bypass on Submission**: `create /submissions/s2` with `status: "approved"` by normal user `u1`.
8. **Identity Spoofing on Submission**: `create /submissions/s3` with `authorId: "other_user"` by `u1`.
9. **Orphaned Submission**: `create /submissions/s4` with non-existent `regionId: "fake_city"`.
10. **Terminal State Mutation**: Non-admin attempting `update /submissions/s_approved` after approval.
11. **Oversized Audio / Denial-of-Wallet**: `create /pronunciations/p1` with `audioData` exceeding 220,000 chars or `durationSec: 60`.
12. **Timestamp Forgery & ID Poisoning**: `create /submissions/../../../evil` or `createdAt` not equal to `request.time`.
