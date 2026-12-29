// Privacy-filtered context manager
// Ensures user preferences and session history are cleanly separated
export async function getSanitizedSharedContext(
  userId: string,
  sessionId: string,
  subject: string | undefined,
  allowPersonalContext: boolean
): Promise<string> {
  const safeSubject = subject?.trim().slice(0, 80);
  const baseContext = safeSubject
    ? `Current Study Subject: ${safeSubject}.\n`
    : 'General Study Context.\n';

  if (!allowPersonalContext) {
    return `${baseContext}Privacy Mode Active: No personal history or external tracking shared.`;
  }

  const safeSession = sessionId?.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default';
  const hasAuthenticatedUser = Boolean(userId && userId !== 'anon');

  return `${baseContext}User session ${safeSession} active (${
    hasAuthenticatedUser ? 'authenticated study profile' : 'guest session'
  }). Follow approved study preferences only.`;
}
