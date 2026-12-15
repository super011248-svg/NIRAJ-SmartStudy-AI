/**
 * Phase 0: Payload-First Security TDD specification for NIRAJ SmartStudy AI.
 * Verifies that all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED
 * when executed against the Firebase Rules Unit Testing emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  docId: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated List Read on notes',
    collection: 'notes',
    docId: '',
    operation: 'list',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User Note Read',
    collection: 'notes',
    docId: 'note_owned_by_userA',
    operation: 'get',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'PII Blanket Read on users',
    collection: 'users',
    docId: 'userA',
    operation: 'get',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    collection: 'notes',
    docId: 'spoofed_note_1',
    operation: 'create',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    payload: {
      userId: 'userA',
      title: 'Spoofed',
      content: 'Malicious content',
      createdAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection (Ghost Field)',
    collection: 'notes',
    docId: 'shadow_note_1',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userA',
      title: 'Valid Title',
      content: 'Valid Content',
      createdAt: 'SERVER_TIMESTAMP',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unverified Email Write',
    collection: 'tasks',
    docId: 'unverified_task_1',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: false },
    payload: {
      userId: 'userA',
      title: 'Revise Physics',
      completed: false,
      createdAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    collection: 'notes',
    docId: 'forged_ts_note',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userA',
      title: 'Backdated Note',
      content: 'Forged timestamp',
      createdAt: new Date('2020-01-01T00:00:00Z'),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID Poisoning',
    collection: 'notes',
    docId: 'a'.repeat(150),
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userA',
      title: 'Valid Title',
      content: 'Valid Content',
      createdAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Poisoning on Task Update',
    collection: 'tasks',
    docId: 'task_owned_by_userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      completed: 'yes',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable Field Tampering on Task Update',
    collection: 'tasks',
    docId: 'task_owned_by_userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userB',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Violation on QuizResult Update',
    collection: 'quizResults',
    docId: 'quiz_owned_by_userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      score: 100,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Array / Volumetric Exhaustion on Note Create',
    collection: 'notes',
    docId: 'overflow_note_1',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userA',
      title: 'x'.repeat(250),
      content: 'Valid content',
      tags: Array.from({ length: 15 }, (_, i) => `tag-${i}`),
      createdAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Invalid Tier & Quota Poisoning on UserProfile Update',
    collection: 'users',
    docId: 'userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      level: 'admin',
      dailyUsageCount: -5,
      dailyUsageDate: 'not-a-date',
    },
    expected: 'PERMISSION_DENIED',
  },
];
