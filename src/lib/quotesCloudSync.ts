import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

export interface CloudQuoteItem {
  id: string;
  text: string;
  author?: string;
  category?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

const BOOK_QUOTES_COLLECTION = 'bookQuotes';
const MAX_QUOTES_QUERY = 200;

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    typeof (value as { toDate?: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }
  return new Date().toISOString();
}

export function generateQuoteId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `q_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    }
  } catch {
    // ignore
  }
  const rand = Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4);
  return `q_${rand.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export function canWriteCloudQuotes(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

export async function listCloudQuotes(): Promise<CloudQuoteItem[]> {
  try {
    const q = query(
      collection(db, BOOK_QUOTES_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(MAX_QUOTES_QUERY)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() || {};
        const text = typeof data.text === 'string' ? data.text.trim() : '';
        if (!text) return null;
        return {
          id: typeof data.id === 'string' && data.id.trim() ? data.id.trim() : d.id,
          text,
          author:
            typeof data.author === 'string' && data.author.trim()
              ? data.author.trim()
              : undefined,
          category:
            typeof data.category === 'string' && data.category.trim()
              ? data.category.trim().toLowerCase()
              : 'motivation',
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
          createdBy:
            typeof data.createdBy === 'string' && data.createdBy.trim()
              ? data.createdBy.trim()
              : undefined,
        } as CloudQuoteItem;
      })
      .filter((item): item is CloudQuoteItem => item !== null);
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, BOOK_QUOTES_COLLECTION);
    } catch {
      return [];
    }
  }
}

export async function createCloudQuote(input: {
  id: string;
  text: string;
  author?: string;
  category?: string;
}): Promise<CloudQuoteItem> {
  const cleanId = input.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const text = input.text.replace(/\r\n/g, '\n').trim().slice(0, 2000);
  const author = (input.author || '').trim().slice(0, 120);
  const category = (input.category || 'motivation').trim().toLowerCase().slice(0, 60) || 'motivation';
  const createdBy = (auth.currentUser?.email || auth.currentUser?.uid || '').trim().slice(0, 120);

  if (!cleanId || cleanId.length < 3) {
    throw new Error('Invalid quote ID.');
  }
  if (!text) {
    throw new Error('Quote text is required.');
  }

  const payload: Record<string, unknown> = {
    id: cleanId,
    text,
    category,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (author) payload.author = author;
  if (createdBy) payload.createdBy = createdBy;

  const docPath = `${BOOK_QUOTES_COLLECTION}/${cleanId}`;
  try {
    await setDoc(doc(db, BOOK_QUOTES_COLLECTION, cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  const nowIso = new Date().toISOString();
  return {
    id: cleanId,
    text,
    author: author || undefined,
    category,
    createdAt: nowIso,
    updatedAt: nowIso,
    createdBy: createdBy || undefined,
  };
}

export async function updateCloudQuote(
  id: string,
  patch: { text: string; author?: string; category?: string }
): Promise<void> {
  const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const text = patch.text.replace(/\r\n/g, '\n').trim().slice(0, 2000);
  const author = (patch.author || '').trim().slice(0, 120);
  const category = (patch.category || 'motivation').trim().toLowerCase().slice(0, 60) || 'motivation';

  const docPath = `${BOOK_QUOTES_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(doc(db, BOOK_QUOTES_COLLECTION, cleanId), {
      text,
      category,
      author: author ? author : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudQuote(id: string): Promise<void> {
  const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const docPath = `${BOOK_QUOTES_COLLECTION}/${cleanId}`;
  try {
    await deleteDoc(doc(db, BOOK_QUOTES_COLLECTION, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
