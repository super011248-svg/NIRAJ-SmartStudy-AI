# Security Summary

A full security review of the application's Firestore Security Rules (`/firestore.rules`) and related Firestore client paths was completed, verified with `npx eslint firestore.rules` (0 errors, 0 warnings), and deployed to the active Firestore database.

## Reviewed Files
- `/firestore.rules` (all 29 matched collections plus global default-deny rule)
- `/firebase-blueprint.json`
- `/src/lib/UsageLimitContext.tsx`
- `/src/lib/MembershipContext.tsx`
- `/src/lib/certificateService.ts`
- `/src/lib/manualPaymentService.ts`
- `/src/lib/leaderboardService.ts`
- `/src/lib/studyUtils.ts`

## Issues Resolved

| Severity | Area | What Was Hardened |
| --- | --- | --- |
| High | User XP & Level 10 Free Pro Reward (`/users`, `/userSubscriptions`) | Prevented self-inflation of `totalPoints` to instantly unlock the Level 10 7-day Pro reward. Bounded `totalPoints`, `streak`, `quizzesCompleted`, `quizAccuracySum`, and `dailyNoteXpCount`; enforced email ownership on create and immutability on update; restricted `totalPoints` to monotonic bounded increments per write; locked `level10WeeklyRewardClaimed` to verified 25,000+ XP accounts; and required `paymentReference == 'LEVEL10_FREE_WEEKLY_7D'`, valid `startsAt`/`expiresAt`, matching email, and non-overwrite of active paid Pro plans. |
| High | Official Certificates (`/certificates`, `/certificateUsage`) | Prevented forging high-level or Pro-tier certificates by verifying `totalXp >= minXpForLevel(levelNumber)`, `totalXp <= users/{uid}.totalPoints`, and `membershipPlan` against verified `/userSubscriptions/{uid}`. Added `isValidCertificate` validation to admin `update`, extracted `isValidCertificateUsage`, enforced `isValidId(usageId)`, and added `existsAfter` cross-checks linking usage counters to newly created certificates. |
| Medium | UTR Duplicate Registry (`/utrRegistry`) | Tightened `get` so signed-in users can only read nonexistent keys or their own UTR entries (admins retain full read access), preventing cross-user exposure of `userId`, `submissionId`, `planId`, and `amountInr`. Updated `checkDuplicateUtr` in `src/lib/manualPaymentService.ts` to treat `permission-denied` cleanly as an already-claimed UTR. |
| Medium | Blocked User Moderation Notes (`/blockedUsers`) | Restricted `get` so unauthenticated callers can no longer probe arbitrary Google user IDs to read admin block reasons; only admins, the signed-in account owner, or guest session IDs can check their own block status. |
| Medium | Public Leaderboard & Guest Telemetry (`/xpLeaderboard`, `/guestSessions`) | Added upper bounds (`studyXp <= 10000000`), level-to-XP consistency (`studyXp >= minXpForLevel(level)`), monotonic update guards, per-update delta caps, and cross-checks against `users/{uid}.totalPoints` for Google entries so scores cannot be wildly inflated or wiped. |
| Medium | Notifications & Payment Requests (`/userNotifications`, `/paymentRequests`) | Added full `isValidUserNotification(incoming())` validation on `userNotifications` updates and hardened `paymentRequests.screenshotUrl` to require `/api/payments/proof/` or `http(s)://` URLs for paid requests while allowing empty `screenshotUrl` only for ₹0 100%-OFF promo redemptions with a coupon code. |
| Low | Voice Studio Admin Config (`/appSettings`) | Added array element type validation (`customVoices.size() == 0 || customVoices[0] is map`) on `isValidVoiceStudioSettings`. |

## Safeguards Verified

| Area | Verified Protection |
| --- | --- |
| Default-Deny Net | Global `match /{document=**} { allow read, write: if false; }` remains active at the top of `/firestore.rules`. |
| Admin Verification | `isAdmin()` and `isOwnerTeacher()` consistently require `request.auth.token.email_verified == true`. |
| Private PII Isolation | `/users`, `/userSubscriptions`, `/paymentRequests`, `/userNotifications`, `/notes`, `/quizResults`, `/tasks`, `/saved_images`, `/aiChatMemories`, and `/userVoicePreferences` isolate reads to the authenticated owner or verified admin. |
| Immutable Audit & Billing Logs | `/adminAuditLogs` and `/paymentRequests` prohibit client deletes; `/quizResults`, `/userActivity`, `/appRatings`, and `/guestUsernames` disallow updates. |
| Static Rules Lint | `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`) passed with 0 errors and 0 warnings. |
| Dependency Audit | Read-only audit noted upstream transitive advisories in installed packages (`vite`, `react-router`, `protobufjs`, `ws`, etc.) which should be upgraded during planned package maintenance. |

## PoC Verification

1. **Self-Inflated XP to Free Pro Reward**: Before patching, a verified user could write `totalPoints: 25000` to `/users/{uid}` in a single request and immediately execute `isValidLevel10WeeklyRewardClaim` with an arbitrary `expiresAt` and `paymentReference`. After patching, `/users/{uid}` rejects single-write jumps above the bounded delta (`+2500`, or `+10000` on initial create/migration), and `isValidLevel10WeeklyRewardClaim` enforces `paymentReference == 'LEVEL10_FREE_WEEKLY_7D'`, valid `startsAt < expiresAt`, matching verified email, and blocks overwriting active paid Pro plans.
2. **Forged Level 10 / Pro Certificate**: Before patching, a verified user with 0 XP on a Free plan could create a `/certificates/NSSAI...` document declaring `levelNumber: 10`, `totalXp: 500000`, and `membershipPlan: 'pro'`. After patching, `/certificates` `allow create` verifies `incoming().totalXp >= minXpForLevel(incoming().levelNumber)`, `incoming().totalXp <= users/{uid}.totalPoints`, and `incoming().membershipPlan == 'free' || incoming().membershipPlan == getVerifiedActivePlan(uid)`.
3. **Cross-User UTR Metadata Disclosure**: Before patching, any signed-in user calling `getDoc(doc(db, 'utrRegistry', '<other-user-utr>'))` received the other user's `userId`, `submissionId`, `planId`, and `amountInr`. After patching, `/utrRegistry` `allow get` denies reads when `resource != null && resource.data.userId != request.auth.uid && !isAdmin()`, while duplicate detection in `checkDuplicateUtr` still blocks reuse cleanly.
4. **Arbitrary UID Block-Reason Probing**: Before patching, an unauthenticated request to `getDoc(doc(db, 'blockedUsers', '<any-google-uid>'))` succeeded and returned admin `reason` text. After patching, `/blockedUsers` `allow get` denies requests for Google UIDs unless the caller is the signed-in owner or an admin.
5. **Leaderboard & Guest Score Spoofing/Wiping**: Before patching, writes to `/xpLeaderboard` or `/guestSessions` had no upper cap on `studyXp`, no level-XP consistency check, and allowed lowering an existing entry's score to `0`. After patching, both collections enforce upper bounds, monotonic non-decreasing `studyXp`, bounded deltas, and Google leaderboard cross-checks against `/users/{uid}.totalPoints`.
