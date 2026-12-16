import type { User } from 'firebase/auth';

export const OWNER_GMAIL = 'nirajkannaujiya920@gmail.com';
export const VERIFIED_OWNER_EMAILS = new Set<string>([
  'nirajkannaujiya920@gmail.com',
  'mahaveerprasad9125425127@gmail.com',
]);

/**
 * Returns true ONLY when the user is signed in via Google with a verified
 * Owner Gmail account.
 * Used to restrict:
 * 1) Double-tap Admin Panel access trigger
 * 2) Teaching/saving permanent custom facts into the global AI Knowledge Base
 */
export function isVerifiedOwnerUser(user: User | null | undefined): boolean {
  if (!user?.email || !user.emailVerified) return false;
  return VERIFIED_OWNER_EMAILS.has(user.email.trim().toLowerCase());
}
