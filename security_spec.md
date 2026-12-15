# Security Specification — NIRAJ SmartStudy AI

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are denied for read and write.
2. **PII Isolation**: `/users/{userId}` contains email PII and can only be read (`get`) by the owning user (`request.auth.uid == userId`). Blanket reads and `list` queries on `/users` are forbidden.
3. **Strict Ownership & Query Enforcement**: Every document in `/notes`, `/quizResults`, `/tasks`, and `/saved_images` belongs to a single user via `userId`. All `list` queries MUST enforce `resource.data.userId == request.auth.uid` on the server side (no client delegation, no `resource == null` in `list`).
4. **Verified Identity for Writes**: All create/update/delete operations require `request.auth != null && request.auth.token.email_verified == true` and strict `incoming().userId == request.auth.uid`.
5. **Immutable Audit & Ownership Fields**: `userId`, `uid`, `createdAt`, and `timestamp` can never be changed after creation. Quiz results and saved images are immutable once created.
6. **Temporal Integrity**: `createdAt` (notes, tasks, saved_images) and `timestamp` (quizResults) MUST equal `request.time` on create.
7. **Volumetric & Schema Enforcement**: Every string and array is bounded by `.size()` checks matching `firebase-blueprint.json`; `keys().hasAll(...)` + `keys().hasOnly(...)` reject shadow fields on create; `affectedKeys().hasOnly(...)` restricts update actions.
8. **User Level & Daily Limit Integrity**: `/users/{userId}` validates `level` against `['free', 'plus', 'pro']`, enforces `YYYY-MM-DD` date regex on `dailyUsageDate`/`dailyNoteXpDate`/`streakXpDate`, and bounds numeric counters (`dailyUsageCount <= 500`, `dailyNoteXpCount <= 50`, `quizzesCompleted <= 100000`, `totalPoints <= 10000000`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated List Read**: Unauthenticated user lists `/notes`.
2. **Cross-User Note Read**: User B attempts `get` or `list` of User A's `/notes/{noteId}`.
3. **PII Blanket Read**: User B attempts `get` on `/users/{userA}` to harvest email PII.
4. **Identity Spoofing on Create**: User B creates a note in `/notes/{id}` with `userId: userA`.
5. **Shadow Field Injection (Ghost Field)**: User A creates a note with extra field `isAdmin: true`.
6. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a task in `/tasks/{id}`.
7. **Timestamp Forgery**: User A creates a note with a backdated `createdAt` timestamp not equal to `request.time`.
8. **ID Poisoning**: User A writes to `/notes/` using a document ID containing invalid characters or exceeding 128 chars.
9. **Value Poisoning on Update**: User A updates `/tasks/{taskId}` setting `completed` to `"yes"` (string instead of boolean).
10. **Immutable Field Tampering**: User A updates `/tasks/{taskId}` attempting to modify `userId` or `createdAt`.
11. **Terminal State Violation**: User A attempts to update `/quizResults/{resultId}` to inflate `score` after submission.
12. **Array / Volumetric Exhaustion**: User A creates a note with `tags` containing 15 items (> max 10) or `title` exceeding 200 characters.
13. **Invalid Tier / Quota Poisoning**: User A updates `/users/{userA}` with `level: "admin"` or `dailyUsageCount: -5` or malformed `dailyUsageDate: "not-a-date"`.
