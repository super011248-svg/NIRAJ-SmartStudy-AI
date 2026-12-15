import type { User } from 'firebase/auth';

export const OWNER_GMAIL = 'nirajkannaujiya920@gmail.com';

/**
 * Returns true ONLY when the user is signed in via Google with the verified
 * Owner Gmail (nirajkannaujiya920@gmail.com).
 * Used to restrict:
 * 1) Double-tap Admin Panel access trigger
 * 2) Teaching/saving permanent custom facts into the AI Knowledge Base
 */
export function isVerifiedOwnerUser(user: User | null | undefined): boolean {
  if (!user?.email || !user.emailVerified) return false;
  return user.email.trim().toLowerCase() === OWNER_GMAIL;
}
