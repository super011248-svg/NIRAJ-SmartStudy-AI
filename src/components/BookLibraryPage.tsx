import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronRight,
  Crown,
  Download,
  FileCheck2,
  FileText,
  Flame,
  GitBranch,
  HelpCircle,
  Loader2,
  Lock,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  LIBRARY_CLASSES,
  LIBRARY_STREAMS,
  getBooksForClassAndMedium,
  isLibraryClassId,
  type LibraryBook,
  type LibraryClassId,
  type LibraryMedium,
  type LibraryStream,
} from '../data/bookLibraryCatalog';
import { getShelfFilterConfig, getSubBookLabel } from '../data/ncertLibraryStructure';
import {
  areSubjectKeysEquivalent,
  getSolutionsDirectoryForClass,
  type ClassSolutionSubject,
} from '../data/classSolutionsDirectory';
import {
  CLASS_12_DRIVE_PDFS,
  DRIVE_PDF_CATEGORIES,
  getDriveDownloadUrl,
  getDrivePreviewUrl,
  getDriveViewUrl,
  type Class12DrivePdf,
  type DrivePdfCategory,
} from '../data/class12DrivePdfs';
import { downloadStudyContentAsPdf } from '../lib/studyNotesPdf';
import { StudyPdfPreviewModal, type PdfPreviewPayload } from './StudyPdfPreviewModal';
import { SubjectBookIcon } from './LibraryBookIcons';
import { RealPdfBookReader, formatPdfSize, type BookPdfItem } from './RealPdfBookReader';
import { BookStudyAssetsModal } from './BookStudyAssetsModal';
import { QuotesHubModal } from './QuotesHubModal';
import { BookMetadataEditModal, type MoreCategoryOption } from './BookMetadataEditModal';
import { MoreBooksSection } from './MoreBooksSection';
import { StudyNotesUploadPanel } from './StudyNotesUploadPanel';
import {
  backupBookPdfPermanently,
  deleteBookPdfFromCloud,
  fetchCloudBackedBooksFromFirestore,
} from '../lib/bookLibraryCloudStorage';
import {
  autoCachePdfList,
  getCachedAssetBlobUrlSync,
  getOfflineBookList,
  getOfflineCounts,
  getOfflineMoreCategories,
  getOfflinePdfUrlSet,
  getOfflineSyncProgress,
  getSavedOfflineBooks,
  removeOfflinePdf,
  resolveOfflineAssetUrl,
  saveManyOfflineBooks,
  saveOfflineBook,
  saveOfflineBookList,
  saveOfflineCounts,
  saveOfflineMoreCategories,
  saveOfflinePdf,
  subscribeOfflineSyncProgress,
  syncAllLibraryOfflineInBackground,
  warmLibraryAssetUrlsOffline,
  type OfflineSyncProgress,
} from '../lib/bookLibraryOfflineCache';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { isPlusOrHigher, resolveEffectivePlanTier } from '../lib/planTierAccess';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';

import imgGroup6to8 from '../assets/images/library_group_6_8_1798440747708.jpg';
import imgGroup9to10 from '../assets/images/library_group_9_10_1798440747757.jpg';
import imgGroup11to12 from '../assets/images/library_group_11_12_1798440749758.jpg';
import imgClassBook from '../assets/images/library_class_book_1798440748717.jpg';
import imgChapterBook from '../assets/images/library_chapter_book_1798440748318.jpg';

type ClassGroupId = '1-2' | '3-5' | '6-8' | '9-10' | '11-12';
type LibraryView =
  | 'home'
  | 'group'
  | 'subjects'
  | 'books'
  | 'solutions'
  | 'solved_papers'
  | 'more_books'
  | 'study_notes'
  | 'offline_library';
type BookPdfCategory = 'book' | 'solution' | 'question_bank';
type BookCountsMap = Record<
  string,
  Record<string, { count: number; hasAllBook: boolean; mcqCount: number }>
>;

interface ClassGroupConfig {
  id: ClassGroupId;
  titleHi: string;
  titleEn: string;
  subtitleHi: string;
  subtitleEn: string;
  classes: LibraryClassId[];
  image: string;
  featured?: boolean;
}

const CLASS_GROUPS: ClassGroupConfig[] = [
  {
    id: '1-2',
    titleHi: 'कक्षा 1 से 2',
    titleEn: 'Class 1 to 2',
    subtitleHi: 'कक्षा 1, कक्षा 2 (प्राथमिक)',
    subtitleEn: 'Class 1, Class 2 (Primary)',
    classes: ['1', '2'],
    image: imgClassBook,
  },
  {
    id: '3-5',
    titleHi: 'कक्षा 3 से 5',
    titleEn: 'Class 3 to 5',
    subtitleHi: 'कक्षा 3, कक्षा 4, कक्षा 5',
    subtitleEn: 'Class 3, Class 4, Class 5',
    classes: ['3', '4', '5'],
    image: imgChapterBook,
  },
  {
    id: '6-8',
    titleHi: 'कक्षा 6 से 8',
    titleEn: 'Class 6 to 8',
    subtitleHi: 'कक्षा 6, कक्षा 7, कक्षा 8',
    subtitleEn: 'Class 6, Class 7, Class 8',
    classes: ['6', '7', '8'],
    image: imgGroup6to8,
    featured: true,
  },
  {
    id: '9-10',
    titleHi: 'कक्षा 9 से 10',
    titleEn: 'Class 9 to 10',
    subtitleHi: 'कक्षा 9, कक्षा 10',
    subtitleEn: 'Class 9, Class 10',
    classes: ['9', '10'],
    image: imgGroup9to10,
  },
  {
    id: '11-12',
    titleHi: 'कक्षा 11 से 12',
    titleEn: 'Class 11 to 12',
    subtitleHi: 'कक्षा 11, कक्षा 12',
    subtitleEn: 'Class 11, Class 12',
    classes: ['11', '12'],
    image: imgGroup11to12,
  },
];

function classToGroup(cls: LibraryClassId): ClassGroupId {
  if (cls === '1' || cls === '2') return '1-2';
  if (cls === '3' || cls === '4' || cls === '5') return '3-5';
  if (cls === '6' || cls === '7' || cls === '8') return '6-8';
  if (cls === '9' || cls === '10') return '9-10';
  return '11-12';
}

function isGroupId(val: string | null): val is ClassGroupId {
  return val === '1-2' || val === '3-5' || val === '6-8' || val === '9-10' || val === '11-12';
}

function encodeBase64Utf8(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

type BookPartFilter = 'all' | 'part1' | 'part2';
const PART1_RE = /\bpart[\s_-]*1\b|भाग[\s_-]*1|-p1-/i;
const PART2_RE = /\bpart[\s_-]*2\b|भाग[\s_-]*2|-p2-/i;
function matchesBookPart(book: BookPdfItem, part: BookPartFilter): boolean {
  if (part === 'all') return true;
  const partStr = String(book.part || '').trim().toLowerCase();
  if (part === 'part1' && (partStr === '1' || partStr === 'part 1' || partStr === 'part1')) {
    return true;
  }
  if (part === 'part2' && (partStr === '2' || partStr === 'part 2' || partStr === 'part2')) {
    return true;
  }
  const hay = [book.bookNumber, book.title, book.titleHi, book.topic, book.topicHi]
    .filter(Boolean)
    .join(' ');
  return part === 'part1' ? PART1_RE.test(hay) : PART2_RE.test(hay);
}

function sanitizeLibraryError(
  raw: unknown,
  fallbackHi: string,
  fallbackEn: string,
  isHi: boolean
): string {
  const msg = raw instanceof Error ? raw.message : String(raw || '');
  if (!msg || /\{.*"error"|503|429|resource_exhausted|quota|unavailable|unexpected token|internal server/i.test(msg)) {
    return isHi ? fallbackHi : fallbackEn;
  }
  return msg.length > 160 ? (isHi ? fallbackHi : fallbackEn) : msg;
}

const OfflineSafeImg: React.FC<React.ImgHTMLAttributes<HTMLImageElement>> = ({
  src,
  alt,
  ...rest
}) => {
  const rawSrc = typeof src === 'string' ? src : '';
  const [resolvedSrc, setResolvedSrc] = useState<string>(
    () => getCachedAssetBlobUrlSync(rawSrc) || rawSrc
  );

  useEffect(() => {
    let cancelled = false;
    const syncHit = getCachedAssetBlobUrlSync(rawSrc);
    if (syncHit) {
      setResolvedSrc(syncHit);
      return;
    }
    setResolvedSrc(rawSrc);
    if (rawSrc) {
      resolveOfflineAssetUrl(rawSrc)
        .then((nextUrl) => {
          if (!cancelled && nextUrl) setResolvedSrc(nextUrl);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [rawSrc]);

  return <img src={resolvedSrc} alt={alt} {...rest} />;
};

export const BookLibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { activePlan } = useMembership();
  const { isAdminAuthenticated, session: adminSession } = useAdminAuth();

  const effectivePlan = resolveEffectivePlanTier(activePlan, user);
  const isOwnerOrAdmin = isAdminAuthenticated || isVerifiedOwnerUser(user);
  const canDownloadPdf = isPlusOrHigher(effectivePlan) || isOwnerOrAdmin;

  const [medium, setMedium] = useState<LibraryMedium>(() => {
    const pm = searchParams.get('medium');
    if (pm === 'hindi' || pm === 'english') return pm;
    try {
      const saved = localStorage.getItem('niraj_quiz_lang') || '';
      return /english/i.test(saved) ? 'english' : 'hindi';
    } catch {
      return 'hindi';
    }
  });

  const isHi = medium === 'hindi';

  const [selectedGroup, setSelectedGroup] = useState<ClassGroupId | null>(() => {
    const pg = searchParams.get('group');
    if (isGroupId(pg)) return pg;
    const pc = searchParams.get('class');
    return isLibraryClassId(pc) ? classToGroup(pc) : null;
  });

  const [selectedClass, setSelectedClass] = useState<LibraryClassId | null>(() => {
    const pc = searchParams.get('class');
    return isLibraryClassId(pc) ? pc : null;
  });

  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string | null>(() =>
    searchParams.get('subject')
  );

  const [view, setView] = useState<LibraryView>(() => {
    const pv = searchParams.get('view');
    if (pv === 'solved_papers') return 'solved_papers';
    if (pv === 'solutions') return 'solutions';
    if (pv === 'more_books') return 'more_books';
    if (pv === 'study_notes') return 'study_notes';
    if (pv === 'offline_library') return 'offline_library';
    if (searchParams.get('subject') && isLibraryClassId(searchParams.get('class'))) {
      return 'books';
    }
    if (isLibraryClassId(searchParams.get('class'))) {
      return 'subjects';
    }
    if (isGroupId(searchParams.get('group'))) {
      return 'group';
    }
    return 'home';
  });

  const [stream, setStream] = useState<LibraryStream | 'all'>('all');
  const [paperCategory, setPaperCategory] = useState<'all' | DrivePdfCategory>('all');
  const [paperSearch, setPaperSearch] = useState('');
  const [previewPdf, setPreviewPdf] = useState<PdfPreviewPayload | null>(null);

  const [countsMap, setCountsMap] = useState<BookCountsMap>({});
  const [subjectPdfs, setSubjectPdfs] = useState<BookPdfItem[]>([]);
  const [loadingPdfs, setLoadingPdfs] = useState(false);
  const [activeReaderBook, setActiveReaderBook] = useState<BookPdfItem | null>(null);
  const [studyAssetsBook, setStudyAssetsBook] = useState<BookPdfItem | null>(null);
  const [upgradeModalBook, setUpgradeModalBook] = useState<BookPdfItem | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadBookNumber, setUploadBookNumber] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadTopic, setUploadTopic] = useState('');
  const [uploadMedium, setUploadMedium] = useState<'both' | 'hindi' | 'english'>(medium);
  const [uploadCategory, setUploadCategory] = useState<BookPdfCategory>('book');
  const [uploadClassOverride, setUploadClassOverride] = useState<LibraryClassId>('10');
  const [uploadSubjectOverride, setUploadSubjectOverride] = useState<string>('english');
  const [uploadIsAllBook, setUploadIsAllBook] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [shelfCategoryFilter, setShelfCategoryFilter] = useState<'all' | BookPdfCategory>('all');
  const [uploadPart, setUploadPart] = useState<'none' | 'part1' | 'part2'>('none');
  const [shelfPartFilter, setShelfPartFilter] = useState<BookPartFilter>('all');
  const [shelfSubBookFilter, setShelfSubBookFilter] = useState<string>('all');
  const [uploadSubBook, setUploadSubBook] = useState<string>('');
  const [showQuotesModal, setShowQuotesModal] = useState(false);
  const [offlineUrls, setOfflineUrls] = useState<Set<string>>(() => getOfflinePdfUrlSet());
  const [offlineSync, setOfflineSync] = useState<OfflineSyncProgress>(() => getOfflineSyncProgress());
  const [offlineClassFilter, setOfflineClassFilter] = useState<'all' | LibraryClassId>('all');
  const cloudBackedRef = useRef<BookPdfItem[]>([]);
  const [moreCategories, setMoreCategories] = useState<MoreCategoryOption[]>([]);
  const [editingBook, setEditingBook] = useState<BookPdfItem | null>(null);
  const [solutionFilterClass, setSolutionFilterClass] = useState<'all' | LibraryClassId>('all');
  const [solutionFilterCat, setSolutionFilterCat] = useState<'all' | 'solution' | 'question_bank'>('all');
  const [solutionSearch, setSolutionSearch] = useState('');
  const [solutionPdfs, setSolutionPdfs] = useState<BookPdfItem[]>([]);
  const [loadingSolutions, setLoadingSolutions] = useState(false);
  const [selectedClass11SolSubject, setSelectedClass11SolSubject] = useState<string | null>(null);
  const [selectedClass11SolSub, setSelectedClass11SolSub] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (adminSession?.token) {
      headers['x-admin-token'] = adminSession.token;
    }
    if (user) {
      try {
        const idToken = await user.getIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch {
        // ignore
      }
    }
    return headers;
  }, [adminSession?.token, user]);

  useEffect(() => {
    const next = new URLSearchParams();
    next.set('medium', medium);
    if (view === 'solved_papers') {
      next.set('view', 'solved_papers');
    } else if (view === 'solutions') {
      next.set('view', 'solutions');
    } else if (view === 'more_books') {
      next.set('view', 'more_books');
    } else if (view === 'study_notes') {
      next.set('view', 'study_notes');
    } else if (view === 'offline_library') {
      next.set('view', 'offline_library');
    } else if (selectedGroup) {
      next.set('group', selectedGroup);
      if (selectedClass && (view === 'subjects' || view === 'books')) {
        next.set('class', selectedClass);
      }
      if (selectedSubjectKey && view === 'books') {
        next.set('subject', selectedSubjectKey);
      }
    }
    setSearchParams(next, { replace: true });
  }, [view, medium, selectedGroup, selectedClass, selectedSubjectKey, setSearchParams]);

  const mergeWithCloudBooks = useCallback(
    (
      serverItems: BookPdfItem[],
      filter?: { classId?: string; subjectKey?: string; medium?: LibraryMedium }
    ): BookPdfItem[] => {
      const seen = new Set(serverItems.map((it) => it.id));
      const extras = cloudBackedRef.current.filter((cb) => {
        if (seen.has(cb.id)) return false;
        if (filter?.classId && cb.classId !== filter.classId) return false;
        if (filter?.subjectKey && !areSubjectKeysEquivalent(cb.subjectKey, filter.subjectKey)) {
          return false;
        }
        if (filter?.medium && cb.medium !== 'both' && cb.medium !== filter.medium) {
          return false;
        }
        return true;
      });
      return extras.length > 0 ? [...serverItems, ...extras] : serverItems;
    },
    []
  );

  const fetchCounts = useCallback(async () => {
    const mergeCloudCounts = (base: BookCountsMap): BookCountsMap => {
      const next: BookCountsMap = { ...base };
      const existingCounts = new Set<string>();
      for (const cb of cloudBackedRef.current) {
        if (cb.section === 'more_books') continue;
        if (cb.medium !== 'both' && cb.medium !== medium) continue;
        const key = `${cb.classId}::${cb.subjectKey}`;
        if (!existingCounts.has(key)) {
          existingCounts.add(key);
        }
        if (!next[cb.classId]?.[cb.subjectKey]) {
          next[cb.classId] = {
            ...(next[cb.classId] || {}),
            [cb.subjectKey]: {
              count: 1,
              hasAllBook: Boolean(cb.isAllBookPdf),
              mcqCount: cb.mcqCount || 0,
            },
          };
        }
      }
      return next;
    };

    try {
      const res = await fetch(`/api/book-library/counts?medium=${encodeURIComponent(medium)}`);
      if (!res.ok) {
        const cached = getOfflineCounts<BookCountsMap>(medium);
        if (cached) setCountsMap(mergeCloudCounts(cached));
        return;
      }
      const data = await res.json();
      if (data?.ok && data.counts) {
        const nextCounts = mergeCloudCounts(data.counts as BookCountsMap);
        setCountsMap(nextCounts);
        saveOfflineCounts(medium, nextCounts);
      }
    } catch {
      const cached = getOfflineCounts<BookCountsMap>(medium);
      if (cached) setCountsMap(mergeCloudCounts(cached));
    }
  }, [medium]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  useEffect(() => {
    const libraryAssetUrls = [
      imgGroup6to8,
      imgGroup9to10,
      imgGroup11to12,
      imgClassBook,
      imgChapterBook,
      '/icon-192.png',
    ];
    void warmLibraryAssetUrlsOffline(libraryAssetUrls);

    const unsubscribe = subscribeOfflineSyncProgress((progress) => {
      setOfflineSync(progress);
      setOfflineUrls(getOfflinePdfUrlSet());
    });

    let active = true;
    (async () => {
      const cloudItems = await fetchCloudBackedBooksFromFirestore().catch(() => [] as BookPdfItem[]);
      if (!active) return;
      if (cloudItems.length > 0) {
        cloudBackedRef.current = cloudItems;
        saveManyOfflineBooks(cloudItems);
        void fetchCounts();
      }
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void syncAllLibraryOfflineInBackground({
          extraBooks: cloudItems,
          extraAssetUrls: libraryAssetUrls,
          onPdfCached: (updatedSet) => {
            if (active) setOfflineUrls(updatedSet);
          },
        });
      }
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [fetchCounts]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/book-library/more-categories');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.categories)) {
            setMoreCategories(data.categories);
            saveOfflineMoreCategories(data.categories);
            return;
          }
        }
      } catch {
        // offline fallback below
      }
      const cached = getOfflineMoreCategories<MoreCategoryOption>();
      if (cached) setMoreCategories(cached);
    })();
  }, []);

  const fetchSubjectBooks = useCallback(async () => {
    if (!selectedClass || !selectedSubjectKey) {
      setSubjectPdfs([]);
      return;
    }
    const cacheKey = `${selectedClass}_${medium}_${selectedSubjectKey}`;
    const offlineFallback = () => {
      const cached = getOfflineBookList<BookPdfItem>(cacheKey);
      if (cached && cached.length > 0) return cached;
      return getSavedOfflineBooks().filter(
        (b) =>
          b.section !== 'more_books' &&
          b.classId === selectedClass &&
          areSubjectKeysEquivalent(b.subjectKey, selectedSubjectKey) &&
          (b.medium === 'both' || b.medium === medium)
      ) as BookPdfItem[];
    };

    setLoadingPdfs(true);
    try {
      const qs = new URLSearchParams({
        classId: selectedClass,
        medium,
        subjectKey: selectedSubjectKey,
      });
      const res = await fetch(`/api/book-library?${qs.toString()}`);
      if (!res.ok) {
        setSubjectPdfs(mergeWithCloudBooks(offlineFallback(), { classId: selectedClass, subjectKey: selectedSubjectKey, medium }));
        return;
      }
      const data = await res.json();
      const rawItems = Array.isArray(data?.items) ? (data.items as BookPdfItem[]) : [];
      const items = mergeWithCloudBooks(rawItems, {
        classId: selectedClass,
        subjectKey: selectedSubjectKey,
        medium,
      });
      setSubjectPdfs(items);
      saveOfflineBookList(cacheKey, items);
      saveManyOfflineBooks(items);
      autoCachePdfList(items, (updatedSet) => setOfflineUrls(updatedSet)).catch(() => undefined);
    } catch {
      setSubjectPdfs(offlineFallback());
    } finally {
      setLoadingPdfs(false);
    }
  }, [selectedClass, selectedSubjectKey, medium, mergeWithCloudBooks]);

  const fetchSolutionPdfs = useCallback(async () => {
    const cacheKey = `solutions_${medium}_${solutionFilterClass}`;
    const offlineFallback = () => {
      const cached = getOfflineBookList<BookPdfItem>(cacheKey);
      if (cached && cached.length > 0) return cached;
      return getSavedOfflineBooks().filter(
        (b) =>
          (b.category === 'solution' || b.category === 'question_bank') &&
          (b.medium === 'both' || b.medium === medium) &&
          (solutionFilterClass === 'all' || b.classId === solutionFilterClass)
      ) as BookPdfItem[];
    };

    setLoadingSolutions(true);
    try {
      const qs = new URLSearchParams({ medium });
      if (solutionFilterClass !== 'all') qs.set('classId', solutionFilterClass);
      const res = await fetch(`/api/book-library?${qs.toString()}`);
      if (!res.ok) {
        setSolutionPdfs(offlineFallback());
        return;
      }
      const data = await res.json();
      const rawAll = Array.isArray(data?.items) ? (data.items as BookPdfItem[]) : [];
      const mergedAll = mergeWithCloudBooks(rawAll, {
        classId: solutionFilterClass !== 'all' ? solutionFilterClass : undefined,
        medium,
      });
      const filtered = mergedAll.filter(
        (it) => (it.category || 'book') === 'solution' || (it.category || 'book') === 'question_bank'
      );
      setSolutionPdfs(filtered);
      saveOfflineBookList(cacheKey, filtered);
      saveManyOfflineBooks(filtered);
      autoCachePdfList(filtered, (updatedSet) => setOfflineUrls(updatedSet)).catch(() => undefined);
    } catch {
      setSolutionPdfs(offlineFallback());
    } finally {
      setLoadingSolutions(false);
    }
  }, [medium, solutionFilterClass, mergeWithCloudBooks]);

  useEffect(() => {
    if (view === 'books') {
      fetchSubjectBooks();
    } else if (view === 'solutions') {
      fetchSolutionPdfs();
    }
  }, [view, fetchSubjectBooks, fetchSolutionPdfs]);

  const activeGroupMeta = useMemo(
    () => CLASS_GROUPS.find((g) => g.id === selectedGroup) || null,
    [selectedGroup]
  );

  const activeClassMeta = useMemo(
    () => (selectedClass ? LIBRARY_CLASSES.find((c) => c.id === selectedClass) || null : null),
    [selectedClass]
  );

  const subjects = useMemo<LibraryBook[]>(() => {
    if (!selectedClass) return [];
    const hasStreams = selectedClass === '11' || selectedClass === '12';
    return getBooksForClassAndMedium(selectedClass, medium, hasStreams ? stream : 'all');
  }, [selectedClass, medium, stream]);

  const activeSubjectMeta = useMemo<LibraryBook | null>(() => {
    if (!selectedSubjectKey) return null;
    return subjects.find((b) => b.subjectKey === selectedSubjectKey) || null;
  }, [subjects, selectedSubjectKey]);

  const handleToggleMedium = (next: LibraryMedium) => {
    setMedium(next);
    try {
      localStorage.setItem('niraj_quiz_lang', next === 'hindi' ? 'Hindi' : 'English');
    } catch {
      // ignore
    }
  };

  const goBack = () => {
    if (activeReaderBook) {
      setActiveReaderBook(null);
      return;
    }
    if (view === 'books') {
      setSelectedSubjectKey(null);
      setShelfPartFilter('all');
      setShelfSubBookFilter('all');
      setView('subjects');
    } else if (view === 'subjects') {
      setSelectedClass(null);
      setSelectedSubjectKey(null);
      setStream('all');
      setView('group');
    } else if (
      view === 'group' ||
      view === 'solved_papers' ||
      view === 'solutions' ||
      view === 'more_books' ||
      view === 'study_notes' ||
      view === 'offline_library'
    ) {
      setSelectedGroup(null);
      setSelectedClass(null);
      setSelectedSubjectKey(null);
      setView('home');
    } else {
      navigate('/');
    }
  };

  const openGroup = (groupId: ClassGroupId) => {
    setSelectedGroup(groupId);
    setSelectedClass(null);
    setSelectedSubjectKey(null);
    setStream('all');
    setView('group');
  };

  const openClass = (classId: LibraryClassId) => {
    setSelectedGroup(classToGroup(classId));
    setSelectedClass(classId);
    setSelectedSubjectKey(null);
    setShelfPartFilter('all');
    setShelfSubBookFilter('all');
    setStream('all');
    setView('subjects');
  };

  const openSubject = (subjectKey: string) => {
    setSelectedSubjectKey(subjectKey);
    setShelfPartFilter('all');
    setShelfSubBookFilter('all');
    setView('books');
  };

  const handleStartQuiz = (subject?: LibraryBook | null) => {
    const params = new URLSearchParams();
    if (selectedClass) {
      params.set('class', selectedClass);
      params.set('medium', medium);
    }
    if (subject) {
      params.set('subject', subject.subjectKey);
    }
    navigate(`/school-quiz${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleRequestDownload = useCallback(
    async (book: BookPdfItem) => {
      if (!canDownloadPdf) {
        setUpgradeModalBook(book);
        return;
      }
      setBusyAction(`dl_${book.id}`);
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch(`/api/book-library/download/${encodeURIComponent(book.id)}`, {
          headers: authHeaders,
        });
        if (res.status === 403) {
          setUpgradeModalBook(book);
          return;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          showToast('err', data?.error || (isHi ? 'डाउनलोड असफल रहा।' : 'Download failed.'));
          return;
        }
        const blob = await res.blob();
        saveOfflinePdf(book.pdfUrl, blob, book.cloudPdfUrl)
          .then((ok) => {
            if (ok) {
              saveOfflineBook(book);
              setOfflineUrls(getOfflinePdfUrlSet());
            }
          })
          .catch(() => undefined);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = book.pdfOriginalName || `${book.bookNumber}_${book.title}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast(
          'ok',
          isHi ? 'असली PDF आपके फ़ोन में डाउनलोड व ऑफ़लाइन सेव हो गई!' : 'Real PDF downloaded & saved offline!'
        );
      } catch {
        showToast('err', isHi ? 'डाउनलोड करते समय त्रुटि हुई।' : 'Could not download PDF.');
      } finally {
        setBusyAction(null);
      }
    },
    [canDownloadPdf, getAuthHeaders, isHi, showToast]
  );

  const handleSaveOffline = useCallback(
    async (book: BookPdfItem) => {
      setBusyAction(`off_${book.id}`);
      try {
        const ok = await saveOfflinePdf(book.pdfUrl, undefined, book.cloudPdfUrl);
        if (ok) {
          saveOfflineBook(book);
          setOfflineUrls(getOfflinePdfUrlSet());
          showToast(
            'ok',
            isHi
              ? 'यह PDF अब बिना इंटरनेट (Offline) भी खुल जाएगी!'
              : 'PDF saved for offline reading!'
          );
        } else {
          showToast(
            'err',
            isHi
              ? 'ऑफ़लाइन सेव नहीं हो सकी। कृपया इंटरनेट जांचें या बाद में कोशिश करें।'
              : 'Could not save PDF offline right now.'
          );
        }
      } finally {
        setBusyAction(null);
      }
    },
    [isHi, showToast]
  );

  const handleTriggerFullOfflineSync = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast(
        'err',
        isHi
          ? 'इंटरनेट बंद है। पहले एक बार इंटरनेट चालू करके सिंक करें।'
          : 'You are offline. Connect to internet once to sync.'
      );
      return;
    }
    const res = await syncAllLibraryOfflineInBackground({
      force: true,
      extraBooks: cloudBackedRef.current,
      extraAssetUrls: [
        imgGroup6to8,
        imgGroup9to10,
        imgGroup11to12,
        imgClassBook,
        imgChapterBook,
        '/icon-192.png',
      ],
      onPdfCached: (updatedSet) => setOfflineUrls(updatedSet),
    });
    if (res.status === 'done') {
      showToast(
        'ok',
        isHi
          ? `सभी कक्षाओं की ${res.cachedBooks} PDF किताबें ऑफ़लाइन सेव हो गईं!`
          : `${res.cachedBooks} PDF books across all classes synced offline!`
      );
    }
  }, [isHi, showToast]);

  const handleReplacePdf = useCallback(
    async (book: BookPdfItem, file: File) => {
      if (!isOwnerOrAdmin) return;
      if (file.size > 50 * 1024 * 1024) {
        showToast('err', isHi ? 'PDF फ़ाइल 50 MB से छोटी होनी चाहिए।' : 'PDF must be 50 MB or less.');
        return;
      }
      setBusyAction(`rep_${book.id}`);
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch(`/api/book-library/${encodeURIComponent(book.id)}/replace-pdf`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/pdf',
            'X-Book-Meta': encodeBase64Utf8({ originalName: file.name }),
            ...authHeaders,
          },
          body: file,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok || !data?.item) {
          showToast('err', data?.error || (isHi ? 'PDF बदलने में त्रुटि।' : 'Failed to replace PDF.'));
          return;
        }
        let updated = data.item as BookPdfItem;
        const cloudRes = await backupBookPdfPermanently({
          item: updated,
          file,
          authHeaders,
        });
        updated = cloudRes.item;
        setSubjectPdfs((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setSolutionPdfs((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setActiveReaderBook((prev) => (prev?.id === updated.id ? updated : prev));
        saveOfflinePdf(updated.pdfUrl, file, updated.cloudPdfUrl)
          .then((ok) => {
            if (ok) {
              saveOfflineBook(updated);
              setOfflineUrls(getOfflinePdfUrlSet());
            }
          })
          .catch(() => undefined);
        showToast(
          'ok',
          cloudRes.ok
            ? isHi
              ? 'PDF सर्वर और क्लाउड दोनों पर परमानेंट सेव हो गई!'
              : 'PDF replaced & backed up permanently to Cloud!'
            : isHi
              ? 'PDF सर्वर पर सेव हो गई (क्लाउड बैकअप अभी चालू नहीं है)।'
              : 'PDF saved on server (Cloud backup not active yet).'
        );
      } catch {
        showToast('err', isHi ? 'नेटवर्क त्रुटि। कृपया दोबारा प्रयास करें।' : 'Network error.');
      } finally {
        setBusyAction(null);
      }
    },
    [getAuthHeaders, isHi, isOwnerOrAdmin, showToast]
  );

  const handleReaderOfflineCached = useCallback(() => {
    setOfflineUrls(getOfflinePdfUrlSet());
  }, []);

  const openUploadModal = (
    cat: BookPdfCategory,
    classOverride?: LibraryClassId,
    subjectOverride?: string
  ) => {
    setUploadError(null);
    setUploadCategory(cat);
    setUploadMedium(medium);
    if (classOverride) setUploadClassOverride(classOverride);
    if (subjectOverride) setUploadSubjectOverride(subjectOverride);
    const effectiveClass = classOverride || selectedClass;
    if ((effectiveClass === '11' || effectiveClass === '12') && shelfPartFilter !== 'all') {
      setUploadPart(shelfPartFilter);
    } else {
      setUploadPart('none');
    }
    setUploadSubBook(shelfSubBookFilter !== 'all' ? shelfSubBookFilter : '');
    setShowUploadModal(true);
  };

  const openEditModal = (book: BookPdfItem) => {
    setEditingBook(book);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClassId: LibraryClassId =
      view === 'solutions' ? uploadClassOverride : selectedClass || uploadClassOverride;
    const targetSubjectKey =
      view === 'solutions' ? uploadSubjectOverride : selectedSubjectKey || uploadSubjectOverride;
    if (!targetClassId || !targetSubjectKey) return;
    if (uploadFiles.length === 0) {
      setUploadError(isHi ? 'कृपया कम से कम एक .pdf फ़ाइल चुनें।' : 'Please select at least one .pdf file.');
      return;
    }

    setUploadError(null);
    setBusyAction('upload');
    const authHeaders = await getAuthHeaders();
    let uploadedCount = 0;
    let cloudSavedCount = 0;

    try {
      const isSeniorClass = targetClassId === '11' || targetClassId === '12';
      const applyPartPrefix = isSeniorClass && uploadPart !== 'none';
      const partCode = uploadPart === 'part1' ? 'P1' : 'P2';
      const partPrefixHi = uploadPart === 'part1' ? 'भाग 1' : 'भाग 2';
      const partPrefixEn = uploadPart === 'part1' ? 'Part 1' : 'Part 2';
      const partRe = uploadPart === 'part1' ? PART1_RE : PART2_RE;

      for (let i = 0; i < uploadFiles.length; i += 1) {
        const file = uploadFiles[i];
        if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
          throw new Error(`${file.name} एक मान्य PDF फ़ाइल नहीं है।`);
        }
        if (file.size > 50 * 1024 * 1024) {
          throw new Error(`${file.name} 50 MB से बड़ी है।`);
        }

        const cleanNameTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
        const baseTitle =
          uploadFiles.length === 1 && uploadTitle.trim() ? uploadTitle.trim() : cleanNameTitle;
        const finalTitle =
          applyPartPrefix && !partRe.test(baseTitle)
            ? `${uploadMedium === 'hindi' ? partPrefixHi : partPrefixEn} — ${baseTitle}`
            : baseTitle;
        const catPrefix =
          uploadCategory === 'solution' ? 'SOL' : uploadCategory === 'question_bank' ? 'QB' : targetSubjectKey.slice(0, 3).toUpperCase();
        const autoNumber =
          uploadFiles.length === 1 && uploadBookNumber.trim()
            ? uploadBookNumber.trim()
            : applyPartPrefix
              ? `${targetClassId}-${catPrefix}-${partCode}-${String(
                  (view === 'solutions' ? solutionPdfs.length : subjectPdfs.length) + i + 1
                ).padStart(2, '0')}`
              : `${targetClassId}-${catPrefix}-${String(
                  (view === 'solutions' ? solutionPdfs.length : subjectPdfs.length) + i + 1
                ).padStart(2, '0')}`;

        const rawTopic = uploadTopic.trim() || (uploadIsAllBook ? 'Complete Book PDF' : cleanNameTitle);
        const rawTopicHi = uploadTopic.trim() || (uploadIsAllBook ? 'संपूर्ण पुस्तक PDF' : cleanNameTitle);
        const finalTopic =
          applyPartPrefix && !partRe.test(rawTopic) ? `${partPrefixEn} · ${rawTopic}` : rawTopic;
        const finalTopicHi =
          applyPartPrefix && !partRe.test(rawTopicHi) ? `${partPrefixHi} · ${rawTopicHi}` : rawTopicHi;

        setUploadProgressText(
          isHi
            ? `अपलोड हो रहा है (${i + 1}/${uploadFiles.length}): ${file.name}`
            : `Uploading (${i + 1}/${uploadFiles.length}): ${file.name}`
        );

        const metaHeader = encodeBase64Utf8({
          classId: targetClassId,
          medium: uploadMedium,
          stream: activeSubjectMeta?.stream || 'general',
          category: uploadCategory,
          subjectKey: targetSubjectKey,
          bookNumber: autoNumber,
          title: finalTitle,
          titleHi: finalTitle,
          topic: finalTopic,
          topicHi: finalTopicHi,
          subBook: uploadSubBook.trim() || undefined,
          part: applyPartPrefix ? (uploadPart === 'part1' ? 1 : 2) : undefined,
          isAllBookPdf: uploadIsAllBook,
          order: (view === 'solutions' ? solutionPdfs.length : subjectPdfs.length) + i + 1,
          originalName: file.name,
        });

        const res = await fetch('/api/book-library/upload', {
          method: 'POST',
          headers: {
            ...authHeaders,
            'Content-Type': 'application/pdf',
            'X-Book-Meta': metaHeader,
          },
          body: file,
        });

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok || !data?.item) {
          throw new Error(data?.error || `Upload failed for ${file.name}`);
        }
        const createdItem = data.item as BookPdfItem;
        setUploadProgressText(
          isHi
            ? `क्लाउड में परमानेंट सेव (${i + 1}/${uploadFiles.length}): ${file.name}`
            : `Backing up to Cloud (${i + 1}/${uploadFiles.length}): ${file.name}`
        );
        const cloudRes = await backupBookPdfPermanently({
          item: createdItem,
          file,
          authHeaders,
        });
        if (cloudRes.ok) cloudSavedCount += 1;
        const finalItem = cloudRes.item || createdItem;
        saveOfflinePdf(finalItem.pdfUrl, file, finalItem.cloudPdfUrl)
          .then((ok) => {
            if (ok) {
              saveOfflineBook(finalItem);
              setOfflineUrls(getOfflinePdfUrlSet());
            }
          })
          .catch(() => undefined);
        uploadedCount += 1;
      }

      setUploadFiles([]);
      setUploadBookNumber('');
      setUploadTitle('');
      setUploadTopic('');
      setUploadIsAllBook(false);
      setUploadPart('none');
      setUploadSubBook('');
      setUploadProgressText(null);
      setShowUploadModal(false);
      showToast(
        'ok',
        cloudSavedCount === uploadedCount
          ? isHi
            ? `${uploadedCount} PDF सर्वर + क्लाउड में परमानेंट सेव हो गईं!`
            : `${uploadedCount} PDF(s) permanently backed up to Cloud!`
          : isHi
            ? `${uploadedCount} PDF सेव हो गईं (${cloudSavedCount} क्लाउड बैकअप)। Firebase Storage चालू होने पर बाकी भी क्लाउड में सेव होंगी।`
            : `${uploadedCount} PDF(s) saved (${cloudSavedCount} cloud backed up).`
      );
      await Promise.all([
        view === 'solutions' ? fetchSolutionPdfs() : fetchSubjectBooks(),
        fetchCounts(),
      ]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusyAction(null);
      setUploadProgressText(null);
    }
  };

  const handleDeleteBook = async (book: BookPdfItem) => {
    setBusyAction(`del_${book.id}`);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/book-library/${encodeURIComponent(book.id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast('err', data?.error || (isHi ? 'हटाया नहीं जा सका।' : 'Could not delete PDF.'));
        return;
      }
      void deleteBookPdfFromCloud(book);
      void removeOfflinePdf(book.pdfUrl).then(() => {
        setOfflineUrls(getOfflinePdfUrlSet());
      }).catch(() => undefined);
      if (activeReaderBook?.id === book.id) setActiveReaderBook(null);
      showToast('ok', isHi ? 'PDF बुक हटा दी गई।' : 'Book PDF removed.');
      await Promise.all([fetchSubjectBooks(), fetchSolutionPdfs(), fetchCounts()]);
    } catch {
      showToast('err', isHi ? 'त्रुटि हुई।' : 'Delete failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateMcqs = async (book: BookPdfItem) => {
    setBusyAction(`mcq_${book.id}`);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/book-library/${encodeURIComponent(book.id)}/generate-mcqs`, {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ count: 12 }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast(
          'err',
          sanitizeLibraryError(
            data?.error,
            'MCQ बनाने में समस्या आई। कृपया पुनः प्रयास करें।',
            'Could not generate MCQs right now.',
            isHi
          )
        );
        return;
      }
      if (data.item) {
        setSubjectPdfs((prev) => prev.map((b) => (b.id === book.id ? data.item : b)));
        setSolutionPdfs((prev) => prev.map((b) => (b.id === book.id ? data.item : b)));
        if (activeReaderBook?.id === book.id) setActiveReaderBook(data.item);
      }
      fetchCounts();
      showToast(
        'ok',
        isHi
          ? `${data.mcqCount} प्रश्न School Quiz में जोड़ दिए गए!`
          : `${data.mcqCount} MCQs added to School Quiz!`
      );
    } catch {
      showToast('err', isHi ? 'MCQ बनाने में त्रुटि हुई।' : 'Failed to generate MCQs.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleIndexNativeAi = async (book: BookPdfItem) => {
    setBusyAction(`ai_${book.id}`);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/book-library/${encodeURIComponent(book.id)}/index-native-ai`, {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast(
          'err',
          sanitizeLibraryError(
            data?.error,
            'AI से जोड़ने में त्रुटि हुई। कृपया बाद में पुनः प्रयास करें।',
            'AI indexing failed. Please retry shortly.',
            isHi
          )
        );
        return;
      }
      if (data.item) {
        setSubjectPdfs((prev) => prev.map((b) => (b.id === book.id ? data.item : b)));
        setSolutionPdfs((prev) => prev.map((b) => (b.id === book.id ? data.item : b)));
        if (activeReaderBook?.id === book.id) setActiveReaderBook(data.item);
      }
      showToast(
        'ok',
        isHi ? 'यह किताब अब Native AI से जुड़ गई है!' : 'Book indexed into Native AI!'
      );
    } catch {
      showToast('err', isHi ? 'AI इंडेक्सिंग असफल रही।' : 'Failed to index into AI.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateStudyAssets = async (book: BookPdfItem) => {
    setBusyAction(`pack_${book.id}`);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/book-library/${encodeURIComponent(book.id)}/generate-study-assets`, {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast(
          'err',
          sanitizeLibraryError(
            data?.error,
            'AI पैक बनाने में समस्या आई। कृपया पुनः प्रयास करें।',
            'Failed to generate AI pack.',
            isHi
          )
        );
        return;
      }
      if (data.item) {
        setSubjectPdfs((prev) => prev.map((b) => (b.id === book.id ? data.item : b)));
        setSolutionPdfs((prev) => prev.map((b) => (b.id === book.id ? data.item : b)));
        if (activeReaderBook?.id === book.id) setActiveReaderBook(data.item);
      }
      fetchCounts();
      const mcqN = typeof data.mcqCount === 'number' ? data.mcqCount : data.item?.mcqCount ?? 0;
      const diagN = typeof data.diagramCount === 'number' ? data.diagramCount : data.item?.diagramCount ?? 0;
      showToast(
        'ok',
        isHi
          ? `AI पैक तैयार! ${mcqN} MCQ, ${data.hasMindMap ? 'माइंड मैप' : ''}${data.hasMindMap && diagN > 0 ? ' + ' : ''}${diagN > 0 ? `${diagN} डायग्राम` : ''}`
          : `AI Pack ready! ${mcqN} MCQs, ${data.hasMindMap ? 'Mind Map' : ''}${data.hasMindMap && diagN > 0 ? ' + ' : ''}${diagN > 0 ? `${diagN} diagrams` : ''}`
      );
    } catch {
      showToast('err', isHi ? 'AI पैक बनाने में त्रुटि।' : 'Failed to generate AI pack.');
    } finally {
      setBusyAction(null);
    }
  };

  const openDrivePdfPreview = (pdf: Class12DrivePdf) => {
    setPreviewPdf({
      title: isHi ? pdf.titleHi : pdf.title,
      subtitle: `${pdf.board} · ${pdf.yearLabel}`,
      metaLine: `${isHi ? pdf.subjectHi : pdf.subject} · ${pdf.chapter}`,
      keyPoints: pdf.keyPoints,
      bodyText: isHi ? pdf.summaryHi : pdf.summary,
      fileName: `${pdf.id}.pdf`,
      pdfUrl: getDrivePreviewUrl(pdf.driveId),
      downloadUrl: getDriveDownloadUrl(pdf.driveId),
      externalUrl: getDriveViewUrl(pdf.driveId),
      isHindi: isHi,
    });
  };

  const shelfFilterConfig = useMemo(() => {
    if (!selectedClass || !selectedSubjectKey) {
      return { mode: 'none' as const, subBooks: [], parts: [] };
    }
    return getShelfFilterConfig(selectedClass, selectedSubjectKey, subjectPdfs);
  }, [selectedClass, selectedSubjectKey, subjectPdfs]);

  const filteredShelfPdfs = useMemo(() => {
    return subjectPdfs.filter((b) => {
      if (shelfCategoryFilter !== 'all' && (b.category || 'book') !== shelfCategoryFilter) {
        return false;
      }
      if (shelfFilterConfig.mode === 'parts' && shelfPartFilter !== 'all') {
        if (!matchesBookPart(b, shelfPartFilter)) return false;
      }
      if (shelfFilterConfig.mode === 'sub_books' && shelfSubBookFilter !== 'all') {
        const bookSub = String(b.subBook || '').trim().toLowerCase();
        if (bookSub !== shelfSubBookFilter.toLowerCase()) {
          return false;
        }
      }
      return true;
    });
  }, [subjectPdfs, shelfCategoryFilter, shelfPartFilter, shelfSubBookFilter, shelfFilterConfig.mode]);

  const activeSolDirectory = useMemo<ClassSolutionSubject[]>(() => {
    if (solutionFilterClass === 'all') return [];
    return getSolutionsDirectoryForClass(solutionFilterClass, medium);
  }, [solutionFilterClass, medium]);

  const activeSolSubjectObj = useMemo<ClassSolutionSubject | null>(() => {
    if (solutionFilterClass === 'all' || !selectedClass11SolSubject) return null;
    return activeSolDirectory.find((s) => s.id === selectedClass11SolSubject) || null;
  }, [solutionFilterClass, activeSolDirectory, selectedClass11SolSubject]);

  const getSolCountForSubject = useCallback(
    (subjectKey: string) => {
      if (solutionFilterClass === 'all') return 0;
      let total = 0;
      for (const b of solutionPdfs) {
        if (b.classId !== solutionFilterClass) continue;
        if (areSubjectKeysEquivalent(b.subjectKey, subjectKey)) {
          total += 1;
        }
      }
      return total;
    },
    [solutionPdfs, solutionFilterClass]
  );

  const filteredSolutions = useMemo(() => {
    const q = solutionSearch.trim().toLowerCase();
    return solutionPdfs.filter((b) => {
      const cat = b.category || 'book';
      if (solutionFilterCat !== 'all' && cat !== solutionFilterCat) return false;
      if (solutionFilterClass !== 'all' && activeSolSubjectObj) {
        if (!areSubjectKeysEquivalent(b.subjectKey, activeSolSubjectObj.subjectKey)) {
          return false;
        }
        if (selectedClass11SolSub) {
          const subObj = activeSolSubjectObj.subSubjects.find(
            (sub) => sub.id === selectedClass11SolSub
          );
          if (subObj) {
            const hay = `${b.title} ${b.titleHi} ${b.topic} ${b.topicHi || ''} ${b.subBook || ''} ${b.bookNumber}`.toLowerCase();
            if (!subObj.matchTerms.some((term) => hay.includes(term.toLowerCase()))) {
              return false;
            }
          }
        }
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.titleHi.toLowerCase().includes(q) ||
        b.topic.toLowerCase().includes(q) ||
        b.subjectKey.toLowerCase().includes(q) ||
        b.bookNumber.toLowerCase().includes(q)
      );
    });
  }, [
    solutionPdfs,
    solutionFilterCat,
    solutionSearch,
    solutionFilterClass,
    activeSolSubjectObj,
    selectedClass11SolSub,
  ]);

  const filteredSolvedPapers = useMemo(() => {
    const q = paperSearch.trim().toLowerCase();
    return CLASS_12_DRIVE_PDFS.filter((p) => {
      if (paperCategory !== 'all' && p.category !== paperCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.titleHi.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q) ||
        p.subjectHi.toLowerCase().includes(q) ||
        p.chapter.toLowerCase().includes(q)
      );
    });
  }, [paperCategory, paperSearch]);

  const shellCardClass =
    'group relative w-full text-left rounded-2xl bg-[#0e1729]/95 border border-slate-700/70 hover:border-blue-500/80 transition-all duration-200 shadow-[0_0_24px_rgba(37,99,235,0.08)] hover:shadow-[0_0_28px_rgba(59,130,246,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';

  const quotesButton = (
    <button
      type="button"
      onClick={() => setShowQuotesModal(true)}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:via-orange-400 hover:to-rose-400 text-slate-950 text-xs font-extrabold tracking-wide shadow-[0_0_20px_rgba(245,158,11,0.35)] active:scale-95 transition-all whitespace-nowrap shrink-0"
      title={
        isHi
          ? 'ऊर्जा से भरे विचार (QUOTES) पढ़ें, कॉपी व WhatsApp शेयर करें'
          : 'Read, Copy & Share Energetic Quotes'
      }
    >
      <Flame size={14} className="fill-slate-950/80" />
      <span>QUOTES</span>
    </button>
  );

  const mediumToggle = (
    <div className="inline-flex items-center rounded-xl bg-[#0c1424] border border-slate-700/80 p-1 shrink-0">
      <button
        type="button"
        onClick={() => handleToggleMedium('hindi')}
        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
          isHi ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
        }`}
      >
        हिंदी
      </button>
      <button
        type="button"
        onClick={() => handleToggleMedium('english')}
        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
          !isHi ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
        }`}
      >
        English
      </button>
    </div>
  );

  if (activeReaderBook) {
    return (
      <>
        <RealPdfBookReader
          book={activeReaderBook}
          isHi={isHi}
          canDownload={canDownloadPdf}
          isAdmin={isOwnerOrAdmin}
          onBack={() => setActiveReaderBook(null)}
          onRequestDownload={handleRequestDownload}
          onGenerateMcqs={isOwnerOrAdmin ? handleGenerateMcqs : undefined}
          onIndexNativeAi={isOwnerOrAdmin ? handleIndexNativeAi : undefined}
          onDeleteBook={isOwnerOrAdmin ? handleDeleteBook : undefined}
          onReplacePdf={isOwnerOrAdmin ? handleReplacePdf : undefined}
          onOfflineCached={handleReaderOfflineCached}
          busyAction={busyAction}
        />

        {upgradeModalBook && (
          <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0e1729] border border-amber-400/50 p-6 text-center space-y-4 shadow-2xl">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                <Crown size={24} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-white">
                  {isHi ? 'PDF डाउनलोड — Plus / Pro' : 'Download PDF — Plus / Pro'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {isHi
                    ? 'यह असली PDF किताब ऐप में पढ़ना सभी के लिए बिल्कुल फ़्री है! इसे अपने फ़ोन में सेव/डाउनलोड करने के लिए Plus या Pro प्लान चुनें।'
                    : 'Reading every textbook inside the app is 100% free! Upgrade to Plus or Pro to download the original PDF to your device.'}
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setUpgradeModalBook(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                >
                  {isHi ? 'पढ़ते रहें' : 'Keep Reading'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUpgradeModalBook(null);
                    setActiveReaderBook(null);
                    navigate('/plans');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-xs font-bold text-slate-950 shadow-lg"
                >
                  {isHi ? 'प्लान देखें' : 'View Plans'}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] rounded-3xl bg-gradient-to-b from-[#070d1a] via-[#091224] to-[#060a14] border border-slate-800/80 shadow-[0_20px_60px_rgba(0,0,0,0.45)] p-4 sm:p-6 lg:p-8 text-slate-100">
      <div className="max-w-4xl mx-auto space-y-6">
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold shadow-2xl flex items-center gap-2 ${
              toast.type === 'ok'
                ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-200'
                : 'bg-rose-950/95 border-rose-500/60 text-rose-200'
            }`}
          >
            {toast.type === 'ok' ? <CheckCircle2 size={16} /> : <X size={16} />}
            <span>{toast.text}</span>
          </div>
        )}

        {view === 'home' && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <OfflineSafeImg
                    src={imgGroup6to8}
                    alt="Digital Library"
                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    {isHi ? 'मेरी लाइब्रेरी' : 'My Digital Library'}
                  </h1>
                </div>
                <p className="text-sm text-slate-400">
                  {isHi
                    ? 'असली PDF किताबें — ऊपर-नीचे स्क्रॉल करके पढ़ें (फ़्री पढ़ें • Plus/Pro डाउनलोड)'
                    : 'Original PDF textbooks — scroll vertically page-by-page (Free read • Plus/Pro download)'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                {mediumToggle}
                {quotesButton}
              </div>
            </div>

            <div className="space-y-4">
              {CLASS_GROUPS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => openGroup(grp.id)}
                  className={`${shellCardClass} flex items-center gap-4 sm:gap-5 px-4 sm:px-6 py-4 sm:py-5 min-h-[104px] sm:min-h-[118px] ${
                    grp.featured
                      ? 'border-blue-500/85 shadow-[0_0_28px_rgba(59,130,246,0.28)] bg-gradient-to-r from-[#0e1a33] via-[#0e1729] to-[#0b1324]'
                      : 'border-slate-700/75 hover:border-purple-400/70'
                  }`}
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-[#0d1526] shrink-0 flex items-center justify-center ring-1 ring-white/10">
                    <OfflineSafeImg
                      src={grp.image}
                      alt={isHi ? grp.titleHi : grp.titleEn}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                      {isHi ? grp.titleHi : grp.titleEn}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1">
                      {isHi ? grp.subtitleHi : grp.subtitleEn}
                    </p>
                  </div>
                  <ChevronRight
                    size={22}
                    className="text-blue-400 group-hover:translate-x-1 transition-transform shrink-0"
                  />
                </button>
              ))}

              <button
                type="button"
                onClick={() => setView('more_books')}
                className={`${shellCardClass} flex items-center gap-4 sm:gap-5 px-4 sm:px-6 py-4 sm:py-5 min-h-[100px] border-amber-500/45 hover:border-amber-400 bg-gradient-to-r from-[#1a1409] via-[#121728] to-[#0b1324]`}
              >
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-amber-500/25 via-orange-500/20 to-rose-500/25 border border-amber-400/40 shrink-0 flex items-center justify-center">
                  <Sparkles size={28} className="text-amber-300" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    {isHi ? 'अधिक किताबें / More Books' : 'More Books & Inspiration'}
                  </h2>
                  <p className="text-xs sm:text-sm text-amber-200/80 mt-1">
                    {isHi
                      ? 'मोटिवेशनल किताबें, जीवनियाँ, कॉम्पिटिटिव व अन्य संग्रह'
                      : 'Motivational books, biographies, competitive exams & more'}
                  </p>
                </div>
                <ChevronRight
                  size={22}
                  className="text-amber-400 group-hover:translate-x-1 transition-transform shrink-0"
                />
              </button>
            </div>

            <section className="pt-3 space-y-3.5">
              <h2 className="text-base sm:text-lg font-bold text-white">
                {isHi ? 'अन्य शैक्षणिक सामग्री' : 'Other Study Resources'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={() => setView('study_notes')}
                  className={`${shellCardClass} flex items-center gap-3.5 px-4 py-4 min-h-[76px]`}
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
                    <NotebookPen size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {isHi ? 'स्टडी नोट्स' : 'Study Notes'}
                    </p>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {isHi ? 'कक्षा 1–12 नोट्स अपलोड व पढ़ें' : 'Class 1–12 upload & read'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setView('solutions')}
                  className={`${shellCardClass} flex items-center gap-3.5 px-4 py-4 min-h-[76px]`}
                >
                  <div className="w-11 h-11 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                    <HelpCircle size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {isHi ? 'सॉल्यूशन व प्रश्न बैंक' : 'Solutions & Q-Bank'}
                    </p>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {isHi ? 'टेक्स्टबुक हल PDF प्रीव्यू' : 'Textbook solution PDFs'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setView('solved_papers')}
                  className={`${shellCardClass} flex items-center gap-3.5 px-4 py-4 min-h-[76px]`}
                >
                  <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                    <FileCheck2 size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {isHi ? 'सॉल्व्ड पेपर्स' : 'Solved Papers'}
                    </p>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {isHi ? 'पिछले वर्षों के पेपर' : 'Past board PDFs'}
                    </p>
                  </div>
                </button>
              </div>
            </section>
          </>
        )}

        {view === 'offline_library' && (() => {
          const allSaved = getSavedOfflineBooks() as BookPdfItem[];
          const filteredOffline = allSaved.filter((b) => {
            if (b.fileMissing && !offlineUrls.has(b.pdfUrl) && !b.cloudPdfUrl) return false;
            if (offlineClassFilter !== 'all' && b.classId !== offlineClassFilter) return false;
            return b.medium === 'both' || b.medium === medium;
          });
          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={goBack}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0e1729] border border-slate-700/80 hover:border-blue-500 text-slate-200 hover:text-white transition-colors shrink-0"
                    aria-label="Back"
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                      {isHi ? 'ऑफ़लाइन लाइब्रेरी (बिना NET)' : 'Offline Library (No Internet)'}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-400">
                      {isHi
                        ? 'फ़ोन से डिलीट होने पर भी ऐप में हमेशा सुरक्षित • कक्षा 1 से 12'
                        : 'Saved permanently inside the app even without internet · Class 1–12'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {mediumToggle}
                  <button
                    type="button"
                    disabled={offlineSync.status === 'syncing'}
                    onClick={() => void handleTriggerFullOfflineSync()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors disabled:opacity-60"
                  >
                    <RefreshCw
                      size={14}
                      className={offlineSync.status === 'syncing' ? 'animate-spin' : ''}
                    />
                    {isHi ? 'सभी सिंक करें' : 'Sync All'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setOfflineClassFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                    offlineClassFilter === 'all'
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {isHi ? 'सभी (1–12)' : 'All (1–12)'}
                </button>
                {[...LIBRARY_CLASSES].reverse().map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setOfflineClassFilter(cls.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                      offlineClassFilter === cls.id
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    {isHi ? `कक्षा ${cls.id}` : `Class ${cls.id}`}
                  </button>
                ))}
              </div>

              {filteredOffline.length === 0 ? (
                <div className="rounded-2xl bg-[#0e1729]/90 border border-dashed border-slate-700 p-8 text-center space-y-3">
                  <WifiOff className="w-9 h-9 mx-auto text-emerald-400/80" />
                  <p className="text-sm font-bold text-white">
                    {isHi
                      ? 'इस फ़िल्टर में अभी कोई ऑफ़लाइन किताब सेव नहीं मिली'
                      : 'No offline books found for this filter yet'}
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {isHi
                      ? 'इंटरनेट चालू होने पर ऊपर "सभी सिंक करें" दबाएँ — सभी कक्षाओं की PDF ऑटो-सेव हो जाएँगी।'
                      : 'Tap "Sync All" while online to download and store all books across classes.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOffline.map((book) => {
                    const cached = offlineUrls.has(book.pdfUrl);
                    return (
                      <div key={book.id} className={`${shellCardClass} p-4 flex flex-col gap-3`}>
                        <div className="flex items-start gap-3.5">
                          <SubjectBookIcon subjectKey={book.subjectKey} size={48} />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/40 text-blue-300 text-[10px] font-bold">
                                {isHi ? `कक्षा ${book.classId}` : `Class ${book.classId}`}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold">
                                {book.bookNumber}
                              </span>
                              {cached && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">
                                  <CheckCircle2 size={10} />
                                  {isHi ? 'ऑफ़लाइन तैयार' : 'Offline Ready'}
                                </span>
                              )}
                            </div>
                            <h2
                              onClick={() => setActiveReaderBook(book)}
                              className="text-sm sm:text-base font-bold text-white leading-snug cursor-pointer hover:text-blue-300"
                            >
                              {isHi ? book.titleHi || book.title : book.title}
                            </h2>
                            <p className="text-xs text-slate-400 truncate">
                              {isHi ? book.topicHi || book.topic : book.topic} ·{' '}
                              {formatPdfSize(book.pdfSizeBytes)}
                              {book.pageCount > 0
                                ? ` · ${book.pageCount} ${isHi ? 'पृष्ठ' : 'pages'}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => setActiveReaderBook(book)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors"
                          >
                            <BookOpen size={14} />
                            {isHi ? 'पढ़ें (Offline)' : 'Read (Offline)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setStudyAssetsBook(book)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/45 text-indigo-200 text-xs font-bold transition-colors"
                          >
                            <GitBranch size={13} />
                            {isHi ? 'माइंड मैप' : 'Mind Map'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          );
        })()}

        {view === 'more_books' && (
          <MoreBooksSection
            isHi={isHi}
            isAdmin={isOwnerOrAdmin}
            getAuthHeaders={getAuthHeaders}
            onBack={() => setView('home')}
            onReadBook={(book) => setActiveReaderBook(book)}
          />
        )}

        {view === 'study_notes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0e1729] border border-slate-700/80 hover:border-blue-500 text-slate-200 hover:text-white transition-colors shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                    {isHi ? 'स्टडी नोट्स (Class 1–12)' : 'Study Notes (Class 1–12)'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isHi
                      ? 'कक्षा के हिसाब से अपने PDF, DOC, DOCX और इमेज नोट्स अपलोड करें व पढ़ें'
                      : 'Upload, filter, view and download class-wise PDF, DOC, DOCX and image notes'}
                  </p>
                </div>
              </div>
              {mediumToggle}
            </div>

            <div className="dark">
              <StudyNotesUploadPanel />
            </div>
          </div>
        )}

        {view === 'group' && activeGroupMeta && (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0e1729] border border-slate-700/80 hover:border-blue-500 text-slate-200 hover:text-white transition-colors shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                    {isHi ? activeGroupMeta.titleHi : activeGroupMeta.titleEn}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isHi ? 'अपनी कक्षा चुनें' : 'Select your class'}
                  </p>
                </div>
              </div>
              {mediumToggle}
            </div>

            <div className="space-y-3.5">
              {activeGroupMeta.classes.map((clsId) => {
                const clsMeta = LIBRARY_CLASSES.find((c) => c.id === clsId);
                if (!clsMeta) return null;
                const classTotalPdfs = Object.values(countsMap[clsId] || {}).reduce(
                  (acc, b) => acc + b.count,
                  0
                );
                return (
                  <button
                    key={clsId}
                    type="button"
                    onClick={() => openClass(clsId)}
                    className={`${shellCardClass} flex items-center gap-4 px-4 sm:px-5 py-4 min-h-[86px]`}
                  >
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[#0d1526] shrink-0 ring-1 ring-white/10">
                      <OfflineSafeImg
                        src={imgClassBook}
                        alt={isHi ? clsMeta.labelHi : clsMeta.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-base sm:text-lg font-bold text-white">
                        {isHi ? clsMeta.labelHi : clsMeta.label}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-400 mt-0.5 tabular-nums">
                        {classTotalPdfs > 0
                          ? isHi
                            ? `${classTotalPdfs} रियल PDF किताबें उपलब्ध`
                            : `${classTotalPdfs} real PDF books available`
                          : isHi
                          ? 'सभी विषयों की PDF शेल्फ'
                          : 'Real PDF textbook shelves'}
                      </p>
                    </div>
                    <ChevronRight
                      size={20}
                      className="text-blue-400 group-hover:translate-x-1 transition-transform shrink-0"
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}

        {view === 'subjects' && activeClassMeta && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0e1729] border border-slate-700/80 hover:border-blue-500 text-slate-200 hover:text-white transition-colors shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                    {isHi ? activeClassMeta.labelHi : activeClassMeta.label}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isHi ? 'विषय चुनें' : 'Choose a subject'}
                  </p>
                </div>
              </div>
              {mediumToggle}
            </div>

            {activeClassMeta.hasStreams && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {LIBRARY_STREAMS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStream(st.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                      stream === st.id
                        ? 'bg-blue-600 border-blue-500 text-white shadow-sm'
                        : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white hover:border-blue-500/60'
                    }`}
                  >
                    {isHi ? st.labelHi : st.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {subjects.map((book) => {
                const stats = countsMap[book.classId]?.[book.subjectKey];
                const pdfCount = stats?.count || 0;
                const subText =
                  pdfCount > 0
                    ? isHi
                      ? `${pdfCount} रियल PDF उपलब्ध`
                      : `${pdfCount} real PDF${pdfCount > 1 ? 's' : ''}`
                    : isHi
                    ? 'किताब PDF के लिए तैयार'
                    : 'Ready for real PDFs';
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => openSubject(book.subjectKey)}
                    className={`${shellCardClass} flex items-center gap-3.5 px-4 py-3.5 min-h-[74px]`}
                  >
                    <SubjectBookIcon subjectKey={book.subjectKey} size={46} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm sm:text-base font-bold text-white truncate">
                          {isHi ? book.subjectHi : book.subject}
                        </h2>
                        {stats?.hasAllBook && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[9px] font-extrabold uppercase tracking-wider shrink-0">
                            ALL BOOK PDF
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5 tabular-nums">
                        {subText}
                      </p>
                    </div>
                    <ChevronRight
                      size={20}
                      className="text-blue-400 group-hover:translate-x-1 transition-transform shrink-0"
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}

        {view === 'books' && activeClassMeta && activeSubjectMeta && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0e1729] border border-slate-700/80 hover:border-blue-500 text-slate-200 hover:text-white transition-colors shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-2xl font-bold text-white truncate">
                    {isHi
                      ? `${activeClassMeta.labelHi} · ${activeSubjectMeta.subjectHi}`
                      : `${activeClassMeta.label} · ${activeSubjectMeta.subject}`}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 truncate">
                    {isHi
                      ? 'असली PDF किताबें — स्क्रॉल करके पढ़ें (फ़्री पढ़ें • Plus/Pro डाउनलोड)'
                      : 'Original PDF books — continuous scroll reader (Free read • Plus/Pro download)'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {mediumToggle}
                {isOwnerOrAdmin && (
                  <button
                    type="button"
                    onClick={() => openUploadModal('book')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 shadow-md shadow-emerald-600/20"
                  >
                    <Upload size={14} />
                    {isHi ? 'रियल PDF जोड़ें' : 'Upload PDF'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleStartQuiz(activeSubjectMeta)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <HelpCircle size={14} />
                  {isHi ? 'क्विज़' : 'Quiz'}
                </button>
              </div>
            </div>

            {shelfFilterConfig.mode === 'parts' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setShelfPartFilter('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    shelfPartFilter === 'all'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {isHi ? 'सभी' : 'All'}
                </button>
                {shelfFilterConfig.parts.map((pNum) => {
                  const ptId = pNum === 1 ? 'part1' : 'part2';
                  return (
                    <button
                      key={ptId}
                      type="button"
                      onClick={() => setShelfPartFilter(ptId)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                        shelfPartFilter === ptId
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                      }`}
                    >
                      {isHi ? `भाग ${pNum}` : `Part ${pNum}`}
                    </button>
                  );
                })}
              </div>
            )}

            {shelfFilterConfig.mode === 'sub_books' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setShelfSubBookFilter('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    shelfSubBookFilter === 'all'
                      ? 'bg-amber-600 border-amber-500 text-white'
                      : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {isHi ? 'सभी किताबें' : 'All Books'}
                </button>
                {shelfFilterConfig.subBooks.map((sb) => (
                  <button
                    key={sb.id}
                    type="button"
                    onClick={() => setShelfSubBookFilter(sb.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                      shelfSubBookFilter === sb.id
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    {isHi ? sb.nameHi : sb.name}
                  </button>
                ))}
              </div>
            )}

            {subjectPdfs.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', hi: 'सभी PDF', en: 'All PDFs' },
                    { id: 'book', hi: 'किताबें', en: 'Textbooks' },
                    { id: 'solution', hi: 'टेक्स्टबुक सॉल्यूशन', en: 'Solutions' },
                    { id: 'question_bank', hi: 'प्रश्न बैंक', en: 'Question Bank' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setShelfCategoryFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                      shelfCategoryFilter === tab.id
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    {isHi ? tab.hi : tab.en}
                  </button>
                ))}
              </div>
            )}

            {loadingPdfs ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 size={28} className="animate-spin text-blue-400" />
                <span className="text-xs font-semibold">
                  {isHi ? 'PDF किताबें लोड हो रही हैं...' : 'Loading PDF books...'}
                </span>
              </div>
            ) : filteredShelfPdfs.length === 0 ? (
              <div className="rounded-2xl bg-[#0e1729]/90 border border-dashed border-slate-700 p-8 sm:p-10 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden bg-[#0d1526] ring-1 ring-white/10">
                  <OfflineSafeImg
                    src={imgChapterBook}
                    alt="Empty PDF shelf"
                    className="w-full h-full object-cover opacity-85"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="max-w-md mx-auto space-y-2.5">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
                    {isHi ? 'जल्द आ रहा है · Coming Soon' : 'Coming Soon'}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {medium === 'english'
                      ? isHi
                        ? 'English Medium की PDF जल्द आ रही हैं'
                        : 'English Medium PDFs — Coming Soon'
                      : isHi
                        ? 'इस सेक्शन की PDF जल्द आ रही हैं'
                        : 'PDF Books — Coming Soon'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {medium === 'english'
                      ? isHi
                        ? 'हिंदी मीडियम की PDF अलग टैब में रहती हैं। जल्द ही यहाँ English Medium की असली PDF पुस्तकें जोड़ी जाएँगी।'
                        : 'Hindi Medium PDFs live in a separate tab. Official English Medium PDF books will be uploaded here soon.'
                      : isHi
                        ? 'यहाँ असली PDF किताबें और संपूर्ण सॉल्यूशन PDF जल्द ही जोड़ी जाएँगी। तब तक आप अन्य उपलब्ध विषय पढ़ सकते हैं।'
                        : 'Original PDF textbooks and complete solution PDFs are coming soon to this section.'}
                  </p>
                </div>
                {isOwnerOrAdmin && (
                  <button
                    type="button"
                    onClick={() => openUploadModal(shelfCategoryFilter === 'all' ? 'book' : shelfCategoryFilter)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-lg shadow-emerald-600/25"
                  >
                    <Plus size={16} />
                    {isHi ? 'पहली रियल PDF अपलोड करें' : 'Upload First Real PDF'}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredShelfPdfs.map((book) => (
                  <div
                    key={book.id}
                    className={`${shellCardClass} p-4 flex flex-col gap-3`}
                  >
                    <div className="flex items-start gap-3.5">
                      <button
                        type="button"
                        onClick={() => setActiveReaderBook(book)}
                        className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[#0d1526] shrink-0 ring-1 ring-white/10"
                      >
                        <OfflineSafeImg
                          src={imgChapterBook}
                          alt={book.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          referrerPolicy="no-referrer"
                        />
                      </button>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/40 text-blue-300 text-[11px] font-bold tabular-nums">
                            {isHi ? `बुक #${book.bookNumber}` : `Book #${book.bookNumber}`}
                          </span>
                          {(book.category || 'book') === 'solution' && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                              {isHi ? 'सॉल्यूशन PDF' : 'SOLUTION'}
                            </span>
                          )}
                          {(book.category || 'book') === 'question_bank' && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[10px] font-extrabold uppercase tracking-wider">
                              {isHi ? 'प्रश्न बैंक' : 'QUESTION BANK'}
                            </span>
                          )}
                          {book.isAllBookPdf && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                              ALL BOOK PDF
                            </span>
                          )}
                          {book.mcqCount > 0 && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[10px] font-bold tabular-nums">
                              {book.mcqCount} Quiz MCQs
                            </span>
                          )}
                          {book.aiIndexed && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[10px] font-bold">
                              <Brain size={10} /> AI Ready
                            </span>
                          )}
                          {(book.hasMindMap || (book.diagramCount || 0) > 0) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-[10px] font-bold">
                              <GitBranch size={10} />
                              {book.hasMindMap
                                ? isHi
                                  ? 'माइंड मैप'
                                  : 'Mind Map'
                                : ''}
                              {book.hasMindMap && (book.diagramCount || 0) > 0 ? ' · ' : ''}
                              {(book.diagramCount || 0) > 0
                                ? `${book.diagramCount} ${isHi ? 'डायग्राम' : 'Diagrams'}`
                                : ''}
                            </span>
                          )}
                          {shelfFilterConfig.mode === 'sub_books' && book.subBook && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[10px] font-bold">
                              {getSubBookLabel(book.classId, book.subjectKey, book.subBook, isHi)}
                            </span>
                          )}
                          {shelfFilterConfig.mode === 'parts' &&
                            (Number(book.part) === 1 || Number(book.part) === 2) &&
                            !/भाग\s*[12]|part\s*[12]/i.test(isHi ? book.titleHi : book.title) && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10px] font-bold">
                                {isHi ? `भाग ${Number(book.part)}` : `Part ${Number(book.part)}`}
                              </span>
                            )}
                          {book.chapterNumber &&
                            !/अध्याय\s*\d+|chapter\s*\d+/i.test(isHi ? book.titleHi : book.title) && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-[10px] font-bold">
                                {isHi ? `अध्याय ${book.chapterNumber}` : `Ch ${book.chapterNumber}`}
                              </span>
                            )}
                          {offlineUrls.has(book.pdfUrl) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">
                              <WifiOff size={10} />
                              {isHi ? 'ऑफ़लाइन तैयार' : 'Offline Ready'}
                            </span>
                          )}
                          {book.autoGenStatus === 'pending' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold">
                              <Loader2 size={10} className="animate-spin" />
                              {isHi ? 'AI तैयार हो रहा...' : 'Generating AI...'}
                            </span>
                          )}
                        </div>

                        <h2
                          onClick={() => setActiveReaderBook(book)}
                          className="text-sm sm:text-base font-bold text-white leading-snug cursor-pointer hover:text-blue-300 transition-colors"
                        >
                          {isHi ? book.titleHi : book.title}
                        </h2>
                        <p className="text-xs text-slate-400 truncate">
                          {isHi ? book.topicHi : book.topic} · {formatPdfSize(book.pdfSizeBytes)}
                          {book.pageCount > 0
                            ? ` · ${book.pageCount} ${isHi ? 'पृष्ठ' : 'pages'}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveReaderBook(book)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors shadow-sm"
                        >
                          <BookOpen size={14} />
                          {isHi ? 'पढ़ें (फ़्री PDF)' : 'Read PDF (Free)'}
                        </button>

                        <button
                          type="button"
                          disabled={busyAction === `off_${book.id}`}
                          onClick={() => handleSaveOffline(book)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 border ${
                            offlineUrls.has(book.pdfUrl)
                              ? 'bg-emerald-600/20 border-emerald-500/45 text-emerald-200'
                              : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-600/70 text-slate-200'
                          }`}
                          title={isHi ? 'बिना इंटरनेट पढ़ने के लिए सेव करें' : 'Save for offline reading'}
                        >
                          {busyAction === `off_${book.id}` ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : offlineUrls.has(book.pdfUrl) ? (
                            <CheckCircle2 size={13} />
                          ) : (
                            <Download size={13} />
                          )}
                          {offlineUrls.has(book.pdfUrl)
                            ? isHi
                              ? 'सेव है'
                              : 'Saved'
                            : isHi
                              ? 'Offline Save'
                              : 'Save Offline'}
                        </button>

                        <button
                          type="button"
                          disabled={busyAction === `dl_${book.id}`}
                          onClick={() => handleRequestDownload(book)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
                            canDownloadPdf
                              ? 'bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/50 text-emerald-300'
                              : 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-300'
                          }`}
                        >
                          {busyAction === `dl_${book.id}` ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : canDownloadPdf ? (
                            <Download size={13} />
                          ) : (
                            <Lock size={13} />
                          )}
                          {canDownloadPdf
                            ? isHi
                              ? 'डाउनलोड PDF'
                              : 'Download PDF'
                            : isHi
                            ? 'डाउनलोड (Plus/Pro)'
                            : 'Download (Plus/Pro)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudyAssetsBook(book)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/45 text-indigo-200 text-xs font-bold transition-colors"
                        >
                          <GitBranch size={13} />
                          {isHi ? 'माइंड मैप' : 'Mind Map'}
                        </button>
                      </div>

                      {isOwnerOrAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleGenerateMcqs(book)}
                            title={isHi ? 'PDF से School Quiz MCQ बनाएँ' : 'Generate School Quiz MCQs'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-400/40 text-purple-200 text-[11px] font-semibold disabled:opacity-50"
                          >
                            {busyAction === `mcq_${book.id}` ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Sparkles size={12} />
                            )}
                            MCQ
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleIndexNativeAi(book)}
                            title={isHi ? 'Native AI में जोड़ें' : 'Index into Native AI'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-400/40 text-sky-200 text-[11px] font-semibold disabled:opacity-50"
                          >
                            {busyAction === `ai_${book.id}` ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Brain size={12} />
                            )}
                            AI
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleGenerateStudyAssets(book)}
                            title={isHi ? 'Quiz + Mind Map + डायग्राम बनाएँ' : 'Generate Quiz + Mind Map + Diagrams'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/40 text-indigo-200 text-[11px] font-semibold disabled:opacity-50"
                          >
                            {busyAction === `pack_${book.id}` ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <GitBranch size={12} />
                            )}
                            {isHi ? 'AI पैक' : 'AI Pack'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => openEditModal(book)}
                            title={isHi ? 'नाम / विवरण एडिट करें' : 'Edit PDF Details'}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-400/40 text-amber-200 disabled:opacity-50"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleDeleteBook(book)}
                            title={isHi ? 'बुक हटाएँ' : 'Delete Book'}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/40 text-rose-200 disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {view === 'solutions' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0e1729] border border-slate-700/80 hover:border-blue-500 text-slate-200 hover:text-white transition-colors shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                    {isHi ? 'सॉल्यूशन व प्रश्न बैंक (PDF)' : 'Solutions & Question Bank'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isHi
                      ? 'टेक्स्टबुक संपूर्ण हल PDF — प्रीव्यू/पढ़ें (फ़्री) • डाउनलोड (Plus/Pro)'
                      : 'Complete textbook solution PDFs — Free preview • Plus/Pro download'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {mediumToggle}
                {isOwnerOrAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      openUploadModal(
                        'solution',
                        solutionFilterClass === 'all' ? '10' : solutionFilterClass,
                        activeSolSubjectObj?.subjectKey || 'english'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-md shadow-emerald-600/20"
                  >
                    <Upload size={14} />
                    {isHi ? 'सॉल्यूशन PDF जोड़ें' : 'Add Solution PDF'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/school-quiz')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <HelpCircle size={14} />
                  {isHi ? 'स्कूल क्विज़' : 'School Quiz'}
                </button>
              </div>
            </div>

            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={solutionSearch}
                onChange={(e) => setSolutionSearch(e.target.value)}
                placeholder={isHi ? 'विषय, कक्षा या सॉल्यूशन नाम खोजें...' : 'Search class, subject or solution PDF...'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0e1729] border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', hi: 'सभी', en: 'All' },
                    { id: 'solution', hi: 'टेक्स्टबुक सॉल्यूशन', en: 'Solutions' },
                    { id: 'question_bank', hi: 'प्रश्न बैंक', en: 'Question Bank' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSolutionFilterCat(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                      solutionFilterCat === cat.id
                        ? 'bg-purple-600 border-purple-500 text-white'
                        : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    {isHi ? cat.hi : cat.en}
                  </button>
                ))}
              </div>
              <select
                value={solutionFilterClass}
                onChange={(e) => {
                  const nextCls = e.target.value as 'all' | LibraryClassId;
                  setSolutionFilterClass(nextCls);
                  setSelectedClass11SolSubject(null);
                  setSelectedClass11SolSub(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#0e1729] border border-slate-700/80 text-xs font-semibold text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">{isHi ? 'सभी कक्षाएँ (1–12)' : 'All Classes (1–12)'}</option>
                {LIBRARY_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isHi ? c.labelHi : c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Class 1–12 A-to-Z Selector Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setSolutionFilterClass('all');
                  setSelectedClass11SolSubject(null);
                  setSelectedClass11SolSub(null);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                  solutionFilterClass === 'all'
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-sm'
                    : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                }`}
              >
                {isHi ? 'सभी (1–12)' : 'All (1–12)'}
              </button>
              {LIBRARY_CLASSES.map((c) => {
                const isSelected = solutionFilterClass === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSolutionFilterClass(c.id);
                      setSelectedClass11SolSubject(null);
                      setSelectedClass11SolSub(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                      isSelected
                        ? 'bg-indigo-600 border-indigo-400 text-white shadow-sm shadow-indigo-500/25'
                        : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white hover:border-indigo-400/60'
                    }`}
                  >
                    {isHi ? `कक्षा ${c.id}` : `Class ${c.id}`}
                  </button>
                );
              })}
            </div>

            {/* Class 1 to 12 Overview Picker when "All Classes" is active */}
            {solutionFilterClass === 'all' && (
              <div className="rounded-2xl bg-[#0b1324] border border-indigo-500/30 p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <BookOpen size={16} className="text-indigo-400" />
                    {isHi
                      ? 'कक्षा 1 से 12 — विषय और किताबों के अनुसार सॉल्यूशन'
                      : 'Class 1 to 12 — Solutions by Subject & Book Name'}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                    {isHi
                      ? 'किसी भी कक्षा पर क्लिक करके उसके सभी विषय और किताबों के नाम देखें।'
                      : 'Tap any class to view all of its subjects and textbook names.'}
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {LIBRARY_CLASSES.map((c) => {
                    const dir = getSolutionsDirectoryForClass(c.id, medium);
                    const totalBooks = dir.reduce((sum, s) => sum + s.subSubjects.length, 0);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSolutionFilterClass(c.id);
                          setSelectedClass11SolSubject(null);
                          setSelectedClass11SolSub(null);
                        }}
                        className="p-3 rounded-xl bg-[#0e1729] border border-slate-700/75 hover:border-indigo-400/70 text-left transition-colors"
                      >
                        <p className="text-xs sm:text-sm font-bold text-white">
                          {isHi ? c.labelHi : c.label}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {dir.length} {isHi ? 'विषय' : 'subjects'} · {totalBooks}{' '}
                          {isHi ? 'किताबें' : 'books'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Selected Class (1 to 12) Strictly A-to-Z Subjects & Books Directory */}
            {solutionFilterClass !== 'all' && activeSolDirectory.length > 0 && (
              <div className="rounded-2xl bg-[#0b1324] border border-indigo-500/35 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                      <BookOpen size={16} className="text-indigo-400" />
                      {isHi
                        ? `कक्षा ${solutionFilterClass} — सभी विषय और किताबों के नाम (${activeSolDirectory.length} विषय)`
                        : `Class ${solutionFilterClass} — Subjects & Books (${activeSolDirectory.length})`}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                      {isHi
                        ? 'किसी विषय पर क्लिक करके उसकी किताबें/सब-सब्जेक्ट्स और सॉल्यूशन PDF देखें।'
                        : 'Click any subject to expand its exact books/sub-subjects and matching solution PDFs.'}
                    </p>
                  </div>
                  {selectedClass11SolSubject && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClass11SolSubject(null);
                        setSelectedClass11SolSub(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
                    >
                      {isHi ? 'सभी विषय दिखाएँ' : 'Show All Subjects'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {activeSolDirectory.map((subj) => {
                    const isOpen = selectedClass11SolSubject === subj.id;
                    const pdfCount = getSolCountForSubject(subj.subjectKey);
                    const firstLetter = subj.name.charAt(0).toUpperCase();
                    return (
                      <div
                        key={subj.id}
                        className={`rounded-xl border transition-all ${
                          isOpen
                            ? 'bg-indigo-950/50 border-indigo-400/70 sm:col-span-2 lg:col-span-3'
                            : 'bg-[#0e1729] border-slate-700/70 hover:border-indigo-400/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isOpen) {
                              setSelectedClass11SolSubject(null);
                              setSelectedClass11SolSub(null);
                            } else {
                              setSelectedClass11SolSubject(subj.id);
                              setSelectedClass11SolSub(null);
                            }
                          }}
                          className="w-full p-3 flex items-center justify-between gap-2.5 text-left"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 border ${
                                isOpen
                                  ? 'bg-indigo-600 border-indigo-400 text-white'
                                  : 'bg-indigo-500/15 border-indigo-400/30 text-indigo-300'
                              }`}
                            >
                              {firstLetter}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-white truncate">
                                {subj.name}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {subj.nameHi} · {subj.subSubjects.length}{' '}
                                {isHi ? 'किताब / भाग' : subj.subSubjects.length === 1 ? 'book' : 'books'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {pdfCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                                {pdfCount} PDF
                              </span>
                            )}
                            <ChevronRight
                              size={15}
                              className={`text-slate-400 transition-transform ${
                                isOpen ? 'rotate-90 text-indigo-300' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {isOpen && (
                          <div className="px-3 pb-3 pt-1 border-t border-indigo-500/25 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedClass11SolSub(null)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                  selectedClass11SolSub === null
                                    ? 'bg-indigo-600 border-indigo-400 text-white'
                                    : 'bg-[#0e1729] border-slate-700 text-slate-300 hover:text-white'
                                }`}
                              >
                                {isHi ? 'सभी किताबें' : 'All Books'}
                              </button>
                              {subj.subSubjects.map((sub) => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedClass11SolSub(
                                      selectedClass11SolSub === sub.id ? null : sub.id
                                    )
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                    selectedClass11SolSub === sub.id
                                      ? 'bg-purple-600 border-purple-400 text-white'
                                      : 'bg-[#0e1729] border-slate-700 text-slate-200 hover:border-indigo-400/60'
                                  }`}
                                >
                                  {isHi && sub.nameHi && sub.nameHi !== sub.name
                                    ? `${sub.name} (${sub.nameHi})`
                                    : sub.name}
                                </button>
                              ))}
                              {isOwnerOrAdmin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openUploadModal('solution', solutionFilterClass, subj.subjectKey)
                                  }
                                  className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                                >
                                  <Plus size={12} />
                                  {isHi ? 'PDF जोड़ें' : 'Add PDF'}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {loadingSolutions ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 size={28} className="animate-spin text-purple-400" />
                <span className="text-xs font-semibold">
                  {isHi ? 'सॉल्यूशन PDF लोड हो रही हैं...' : 'Loading solution PDFs...'}
                </span>
              </div>
            ) : filteredSolutions.length === 0 ? (
              <div className="rounded-2xl bg-[#0e1729]/90 border border-dashed border-slate-700 p-8 sm:p-10 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden bg-[#0d1526] ring-1 ring-white/10">
                  <OfflineSafeImg
                    src={imgChapterBook}
                    alt="Solutions shelf"
                    className="w-full h-full object-cover opacity-85"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="max-w-md mx-auto space-y-2.5">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
                    {isHi ? 'जल्द आ रहा है · Coming Soon' : 'Coming Soon'}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {activeSolSubjectObj
                      ? isHi
                        ? `कक्षा ${solutionFilterClass} · ${activeSolSubjectObj.nameHi} के सॉल्यूशन जल्द आ रहे हैं`
                        : `Solutions for Class ${solutionFilterClass} · ${activeSolSubjectObj.name} — Coming Soon`
                      : isHi
                      ? 'सॉल्यूशन व प्रश्न बैंक PDF जल्द आ रही हैं'
                      : 'Solution & Question Bank PDFs — Coming Soon'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {isHi
                      ? 'जल्द ही यहाँ कक्षा 1 से 12 की असली सॉल्यूशन व प्रश्न बैंक PDF जोड़ी जाएँगी। एक बार खुलने के बाद वे ऑफ़लाइन भी चल सकेंगी।'
                      : 'Official Class 1–12 solution and question bank PDFs are coming soon. Once opened online, they stay readable offline too.'}
                  </p>
                </div>
                {isOwnerOrAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      openUploadModal(
                        'solution',
                        solutionFilterClass === 'all' ? '10' : solutionFilterClass,
                        activeSolSubjectObj?.subjectKey || 'english'
                      )
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-lg shadow-emerald-600/25"
                  >
                    <Plus size={16} />
                    {isHi ? 'सॉल्यूशन / प्रश्न बैंक PDF अपलोड करें' : 'Upload Solution PDF'}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredSolutions.map((book) => (
                  <div key={book.id} className={`${shellCardClass} p-4 flex flex-col gap-3`}>
                    <div className="flex items-start gap-3.5">
                      <button
                        type="button"
                        onClick={() => setActiveReaderBook(book)}
                        className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[#0d1526] shrink-0 ring-1 ring-white/10"
                      >
                        <OfflineSafeImg
                          src={imgChapterBook}
                          alt={book.title}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </button>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/40 text-blue-300 text-[11px] font-bold">
                            {isHi ? `कक्षा ${book.classId}` : `Class ${book.classId}`}
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold uppercase">
                            {book.subjectKey}
                          </span>
                          {(book.category || 'book') === 'solution' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold">
                              {isHi ? 'सॉल्यूशन PDF' : 'SOLUTION'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[10px] font-extrabold">
                              {isHi ? 'प्रश्न बैंक' : 'QUESTION BANK'}
                            </span>
                          )}
                          {book.isAllBookPdf && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                              ALL BOOK PDF
                            </span>
                          )}
                          {(book.mcqCount || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/40 text-violet-200 text-[10px] font-bold">
                              <HelpCircle size={10} /> {book.mcqCount} MCQ
                            </span>
                          )}
                          {book.aiIndexed && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[10px] font-bold">
                              <Brain size={10} /> AI Ready
                            </span>
                          )}
                          {(book.hasMindMap || (book.diagramCount || 0) > 0) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-[10px] font-bold">
                              <GitBranch size={10} />
                              {book.hasMindMap
                                ? isHi
                                  ? 'माइंड मैप'
                                  : 'Mind Map'
                                : ''}
                              {book.hasMindMap && (book.diagramCount || 0) > 0 ? ' · ' : ''}
                              {(book.diagramCount || 0) > 0
                                ? `${book.diagramCount} ${isHi ? 'डायग्राम' : 'Diagrams'}`
                                : ''}
                            </span>
                          )}
                          {book.autoGenStatus === 'pending' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold">
                              <Loader2 size={10} className="animate-spin" />
                              {isHi ? 'AI तैयार हो रहा...' : 'Generating AI...'}
                            </span>
                          )}
                        </div>
                        <h2
                          onClick={() => setActiveReaderBook(book)}
                          className="text-sm sm:text-base font-bold text-white leading-snug cursor-pointer hover:text-blue-300 transition-colors"
                        >
                          {isHi ? book.titleHi : book.title}
                        </h2>
                        <p className="text-xs text-slate-400 truncate">
                          {isHi ? book.topicHi : book.topic} · {formatPdfSize(book.pdfSizeBytes)}
                          {book.pageCount > 0 ? ` · ${book.pageCount} ${isHi ? 'पृष्ठ' : 'pages'}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveReaderBook(book)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                        >
                          <BookOpen size={14} />
                          {isHi ? 'प्रीव्यू / पढ़ें (फ़्री)' : 'Preview / Read (Free)'}
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === `dl_${book.id}`}
                          onClick={() => handleRequestDownload(book)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-50 ${
                            canDownloadPdf
                              ? 'bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/50 text-emerald-300'
                              : 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-300'
                          }`}
                        >
                          {busyAction === `dl_${book.id}` ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : canDownloadPdf ? (
                            <Download size={13} />
                          ) : (
                            <Lock size={13} />
                          )}
                          {canDownloadPdf
                            ? isHi ? 'डाउनलोड PDF' : 'Download PDF'
                            : isHi ? 'डाउनलोड (Plus/Pro)' : 'Download (Plus/Pro)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudyAssetsBook(book)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/45 text-indigo-200 text-xs font-bold transition-colors"
                        >
                          <GitBranch size={13} />
                          {isHi ? 'माइंड मैप' : 'Mind Map'}
                        </button>
                      </div>
                      {isOwnerOrAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleGenerateMcqs(book)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-400/40 text-purple-200 text-[11px] font-semibold disabled:opacity-50"
                          >
                            {busyAction === `mcq_${book.id}` ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                            MCQ
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleIndexNativeAi(book)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-400/40 text-sky-200 text-[11px] font-semibold disabled:opacity-50"
                          >
                            {busyAction === `ai_${book.id}` ? <Loader2 size={12} className="animate-spin" /> : <Brain size={12} />}
                            AI
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleGenerateStudyAssets(book)}
                            title={isHi ? 'Quiz + Mind Map + डायग्राम बनाएँ' : 'Generate Quiz + Mind Map + Diagrams'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/40 text-indigo-200 text-[11px] font-semibold disabled:opacity-50"
                          >
                            {busyAction === `pack_${book.id}` ? <Loader2 size={12} className="animate-spin" /> : <GitBranch size={12} />}
                            {isHi ? 'AI पैक' : 'AI Pack'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => openEditModal(book)}
                            title={isHi ? 'नाम / विवरण एडिट करें' : 'Edit PDF Details'}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-400/40 text-amber-200 disabled:opacity-50"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleDeleteBook(book)}
                            title={isHi ? 'बुक हटाएँ' : 'Delete Book'}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/40 text-rose-200 disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {view === 'solved_papers' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0e1729] border border-slate-700/80 hover:border-blue-500 text-slate-200 hover:text-white transition-colors shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                    {isHi ? 'सॉल्व्ड पेपर्स व प्रश्न बैंक' : 'Solved Papers & Archive'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isHi ? 'UP बोर्ड मॉडल पेपर व पिछले वर्षों के PDF' : 'Board model papers & past PDFs'}
                  </p>
                </div>
              </div>
              {mediumToggle}
            </div>

            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={paperSearch}
                onChange={(e) => setPaperSearch(e.target.value)}
                placeholder={isHi ? 'विषय या पेपर खोजें...' : 'Search subject or paper...'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0e1729] border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {DRIVE_PDF_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPaperCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    paperCategory === cat.id
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#0e1729] border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {isHi ? cat.labelHi : cat.label}
                </button>
              ))}
            </div>

            {filteredSolvedPapers.length === 0 ? (
              <div className="rounded-2xl bg-[#0e1729]/90 border border-dashed border-slate-700 p-8 sm:p-10 text-center space-y-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
                  {isHi ? 'जल्द आ रहा है · Coming Soon' : 'Coming Soon'}
                </span>
                <h2 className="text-base sm:text-lg font-bold text-white">
                  {isHi ? 'इस फ़िल्टर में अभी कोई पेपर उपलब्ध नहीं है' : 'Solved Papers — Coming Soon'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                  {isHi
                    ? 'अन्य कैटेगरी चुनें या थोड़ी प्रतीक्षा करें — जल्द ही यहाँ नए सॉल्व्ड पेपर जोड़े जाएँगे।'
                    : 'Try another filter or check back soon — more solved papers are on the way.'}
                </p>
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredSolvedPapers.map((pdf) => (
                <button
                  key={pdf.id}
                  type="button"
                  onClick={() => openDrivePdfPreview(pdf)}
                  className={`${shellCardClass} flex items-start gap-3 p-3.5`}
                >
                  <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-white line-clamp-2">
                      {isHi ? pdf.titleHi : pdf.title}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 truncate">
                      {isHi ? pdf.subjectHi : pdf.subject} · {pdf.yearLabel}
                    </p>
                  </div>
                </button>
              ))}
            </div>
            )}
          </>
        )}
      </div>

      {isOwnerOrAdmin && showUploadModal && (view === 'solutions' || (activeClassMeta && activeSubjectMeta)) && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUploadSubmit}
            className="w-full max-w-lg rounded-2xl bg-[#0e1729] border border-emerald-500/40 shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto text-slate-100"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isHi ? 'रियल PDF अपलोड करें' : 'Upload Real PDF'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {view === 'solutions'
                    ? isHi
                      ? 'सॉल्यूशन / प्रश्न बैंक / पाठ्यपुस्तक चुनें'
                      : 'Choose class, subject & category'
                    : isHi
                    ? `${activeClassMeta?.labelHi} · ${activeSubjectMeta?.subjectHi}`
                    : `${activeClassMeta?.label} · ${activeSubjectMeta?.subject}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  setUploadFiles(files);
                  if (files.length === 1 && !uploadTitle.trim()) {
                    setUploadTitle(files[0].name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim());
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-5 rounded-xl border-2 border-dashed border-emerald-500/50 hover:border-emerald-400 bg-[#070d1a] flex flex-col items-center justify-center gap-2 text-center transition-colors"
              >
                <Upload size={26} className="text-emerald-400" />
                <span className="text-xs sm:text-sm font-bold text-white">
                  {uploadFiles.length > 0
                    ? isHi
                      ? `${uploadFiles.length} PDF फ़ाइल चुनी गई`
                      : `${uploadFiles.length} PDF file(s) selected`
                    : isHi
                    ? 'यहाँ क्लिक करके असली .pdf चुनें (एक साथ कई भी)'
                    : 'Click to choose real .pdf file(s) (max 50 MB each)'}
                </span>
                {uploadFiles.length > 0 && (
                  <div className="text-[11px] text-slate-400 space-y-0.5 max-h-20 overflow-y-auto">
                    {uploadFiles.map((f) => (
                      <div key={f.name}>
                        {f.name} ({formatPdfSize(f.size)})
                      </div>
                    ))}
                  </div>
                )}
              </button>
            </div>

            {view === 'solutions' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    {isHi ? 'कक्षा चुनें' : 'Class'}
                  </label>
                  <select
                    value={uploadClassOverride}
                    onChange={(e) => setUploadClassOverride(e.target.value as LibraryClassId)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {LIBRARY_CLASSES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isHi ? c.labelHi : c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    {isHi ? 'विषय चुनें' : 'Subject'}
                  </label>
                  <select
                    value={uploadSubjectOverride}
                    onChange={(e) => setUploadSubjectOverride(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="accountancy">Accountancy (लेखाशास्त्र)</option>
                    <option value="biology">Biology (जीव विज्ञान)</option>
                    <option value="business">Business Studies (व्यवसाय अध्ययन)</option>
                    <option value="chemistry">Chemistry (रसायन विज्ञान)</option>
                    <option value="computer">Computer Science / IP</option>
                    <option value="economics">Economics (अर्थशास्त्र)</option>
                    <option value="english">English (अंग्रेज़ी)</option>
                    <option value="evs">EVS (पर्यावरण अध्ययन)</option>
                    <option value="geography">Geography (भूगोल)</option>
                    <option value="gk">General Knowledge (सामान्य ज्ञान)</option>
                    <option value="hindi">Hindi (हिन्दी)</option>
                    <option value="history">History (इतिहास)</option>
                    <option value="mathematics">Mathematics (गणित)</option>
                    <option value="math">Math (गणित - 1–5)</option>
                    <option value="pe_health">Physical Education (शारीरिक शिक्षा)</option>
                    <option value="physics">Physics (भौतिक विज्ञान)</option>
                    <option value="pol_science">Political Science (राजनीति विज्ञान)</option>
                    <option value="psychology">Psychology (मनोविज्ञान)</option>
                    <option value="sanskrit">Sanskrit (संस्कृत)</option>
                    <option value="science">Science (विज्ञान)</option>
                    <option value="sociology">Sociology (समाजशास्त्र)</option>
                    <option value="social_science">Social Science (सामाजिक विज्ञान)</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">
                {isHi ? 'श्रेणी (Category)' : 'Category'}
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as BookPdfCategory)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="book">{isHi ? 'पाठ्यपुस्तक (Textbook PDF)' : 'Textbook PDF'}</option>
                <option value="solution">{isHi ? 'टेक्स्टबुक संपूर्ण सॉल्यूशन (Solution PDF)' : 'Textbook Solution PDF'}</option>
                <option value="question_bank">{isHi ? 'प्रश्न बैंक (Question Bank PDF)' : 'Question Bank PDF'}</option>
              </select>
            </div>

            {(() => {
              const effClass = view === 'solutions' ? uploadClassOverride : selectedClass;
              const effSubj = view === 'solutions' ? uploadSubjectOverride : selectedSubjectKey;
              const cfg = effClass && effSubj ? getShelfFilterConfig(effClass, effSubj) : { mode: 'none' as const, subBooks: [], parts: [] };
              if (cfg.mode === 'parts') {
                return (
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      {isHi ? 'भाग (Part)' : 'Book Part'}
                    </label>
                    <select
                      value={uploadPart}
                      onChange={(e) => setUploadPart(e.target.value as 'none' | 'part1' | 'part2')}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="none">
                        {isHi ? 'सामान्य / एकल PDF' : 'General / Single PDF'}
                      </option>
                      {cfg.parts.map((pNum) => (
                        <option key={pNum} value={pNum === 1 ? 'part1' : 'part2'}>
                          {isHi ? `भाग ${pNum} (Part ${pNum})` : `Part ${pNum}`}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }
              if (cfg.mode === 'sub_books') {
                return (
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      {isHi ? 'किताब / सब-बुक चुनें' : 'Select Book / Sub-Book'}
                    </label>
                    <select
                      value={uploadSubBook}
                      onChange={(e) => setUploadSubBook(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="">{isHi ? 'स्वतः चुनें / कोई नहीं' : 'Auto-detect / None'}</option>
                      {cfg.subBooks.map((sb) => (
                        <option key={sb.id} value={sb.id}>
                          {isHi ? `${sb.nameHi} (${sb.name})` : sb.name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }
              return null;
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">
                  {isHi ? 'बुक नंबर (Book #)' : 'Book Number'}
                </label>
                <input
                  type="text"
                  value={uploadBookNumber}
                  onChange={(e) => setUploadBookNumber(e.target.value)}
                  placeholder={`${view === 'solutions' ? uploadClassOverride : selectedClass}-${(view === 'solutions' ? uploadSubjectOverride : selectedSubjectKey)?.slice(0, 3).toUpperCase()}-01`}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">
                  {isHi ? 'माध्यम (Medium)' : 'Medium'}
                </label>
                <select
                  value={uploadMedium}
                  onChange={(e) => setUploadMedium(e.target.value as 'both' | 'hindi' | 'english')}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="both">{isHi ? 'दोनों (Hindi & English)' : 'Both Mediums'}</option>
                  <option value="hindi">{isHi ? 'केवल हिंदी मीडियम' : 'Hindi Medium'}</option>
                  <option value="english">{isHi ? 'केवल English मीडियम' : 'English Medium'}</option>
                </select>
              </div>
            </div>

            {uploadFiles.length <= 1 && (
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">
                  {isHi ? 'किताब / PDF का नाम' : 'Book / PDF Title'}
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder={
                    isHi ? 'जैसे: Flamingo — Class 12 English' : 'e.g., Flamingo — Class 12 English'
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">
                {isHi ? 'टॉपिक / यूनिट' : 'Topic / Unit'}
              </label>
              <input
                type="text"
                value={uploadTopic}
                onChange={(e) => setUploadTopic(e.target.value)}
                placeholder={
                  isHi
                    ? 'जैसे: Unit 1 Fables & Folk Tales या Complete Book'
                    : 'e.g., Unit 1 Fables & Folk Tales'
                }
                className="w-full px-3 py-2.5 rounded-xl bg-[#070d1a] border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 cursor-pointer">
              <input
                type="checkbox"
                checked={uploadIsAllBook}
                onChange={(e) => setUploadIsAllBook(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded"
              />
              <span className="text-xs font-bold text-amber-200">
                {isHi
                  ? 'यह पूरी किताब है — "ALL BOOK PDF" बैज दिखाएँ'
                  : 'Complete textbook — show "ALL BOOK PDF" badge'}
              </span>
            </label>

            {uploadProgressText && (
              <div className="flex items-center gap-2 text-xs text-blue-300 font-semibold">
                <Loader2 size={14} className="animate-spin" />
                <span>{uploadProgressText}</span>
              </div>
            )}
            {uploadError && (
              <p className="text-xs text-rose-300 font-semibold bg-rose-950/50 border border-rose-500/40 rounded-lg p-2.5">
                {uploadError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busyAction === 'upload'}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg disabled:opacity-50"
              >
                {busyAction === 'upload' && <Loader2 size={14} className="animate-spin" />}
                {isHi ? 'सेव व अपलोड करें' : 'Save & Upload'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isOwnerOrAdmin && editingBook && (
        <BookMetadataEditModal
          book={editingBook}
          isHi={isHi}
          getAuthHeaders={getAuthHeaders}
          moreCategories={moreCategories}
          onClose={() => setEditingBook(null)}
          onSaved={async (updated) => {
            if (activeReaderBook?.id === updated.id) {
              setActiveReaderBook(updated);
            }
            setEditingBook(null);
            showToast('ok', isHi ? 'PDF विवरण अपडेट हो गया!' : 'PDF details updated!');
            await Promise.all([fetchSubjectBooks(), fetchSolutionPdfs(), fetchCounts()]);
          }}
        />
      )}

      {upgradeModalBook && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0e1729] border border-amber-400/50 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
              <Crown size={24} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-white">
                {isHi ? 'PDF डाउनलोड — Plus / Pro' : 'Download PDF — Plus / Pro'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isHi
                  ? 'यह असली PDF किताब ऐप में पढ़ना सबके लिए बिल्कुल फ़्री है! इसे अपने फ़ोन में डाउनलोड करने के लिए Plus या Pro प्लान चुनें।'
                  : 'Reading every textbook inside the app is completely free! Upgrade to Plus or Pro to download the original PDF to your device.'}
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setUpgradeModalBook(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                {isHi ? 'बंद करें' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUpgradeModalBook(null);
                  navigate('/plans');
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-xs font-bold text-slate-950 shadow-lg"
              >
                {isHi ? 'प्लान देखें' : 'View Plans'}
              </button>
            </div>
          </div>
        </div>
      )}

      <StudyPdfPreviewModal
        isOpen={Boolean(previewPdf)}
        payload={previewPdf}
        onClose={() => setPreviewPdf(null)}
        onConfirmDownload={() => {
          if (!previewPdf) return;
          downloadStudyContentAsPdf({
            title: previewPdf.title,
            subtitle: previewPdf.subtitle,
            metaLine: previewPdf.metaLine,
            keyPoints: previewPdf.keyPoints,
            bodyText: previewPdf.bodyText,
            fileName: previewPdf.fileName,
          });
        }}
      />
      <BookStudyAssetsModal
        book={studyAssetsBook}
        isAdmin={isOwnerOrAdmin}
        getAuthHeaders={getAuthHeaders}
        onClose={() => setStudyAssetsBook(null)}
        onOpenQuiz={() => {
          setStudyAssetsBook(null);
          navigate('/school-quiz');
        }}
      />
      <QuotesHubModal
        isOpen={showQuotesModal}
        onClose={() => setShowQuotesModal(false)}
        isHi={isHi}
        isAdmin={isOwnerOrAdmin}
        getAuthHeaders={getAuthHeaders}
      />
    </div>
  );
};
