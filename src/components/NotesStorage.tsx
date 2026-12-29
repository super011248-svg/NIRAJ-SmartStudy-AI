import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  Trash2,
  FileText,
  Clock,
  Sparkles,
  RefreshCw,
  Plus,
  X,
  Save,
  Check,
  Printer,
  Download,
  Eye,
  Brain,
  History,
  MessageSquare,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { downloadStudyContentAsPdf } from '../lib/studyNotesPdf';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc, limit } from 'firebase/firestore';
import { StudyNote } from '../types';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { saveStudyBridge } from '../lib/studyBridge';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import {
  AiChatMemoryEntry,
  clearAllAiChatMemories,
  deleteAiChatMemoryEntry,
  formatRelativeDayLabel,
  getLocalAiChatMemories,
  loadAiChatMemories,
} from '../lib/aiMemoryService';
import {
  toMillis,
  toDateSafe,
  saveStudyNote,
  getGuestNotes,
  deleteGuestNote,
  clearGuestNotes,
} from '../lib/studyUtils';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

export const NotesStorage: React.FC = () => {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [search, setSearch] = useState('');
  const [selectedNote, setSelectedNote] = useState<StudyNote | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Manual New Note Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('General');
  const [newContent, setNewContent] = useState('');
  const [isSavingNew, setIsSavingNew] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [justSavedNotice, setJustSavedNotice] = useState(false);

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, authReady } = useAuth();
  const isDeveloperOwner = isVerifiedOwnerUser(user);
  const [activeTab, setActiveTab] = useState<'notes' | 'memory'>(() => {
    const t = searchParams.get('tab');
    if (isVerifiedOwnerUser(user) && t === 'memory') return 'memory';
    return 'notes';
  });
  const { consumePdfExportQuota } = useMembership();
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [previewNote, setPreviewNote] = useState<StudyNote | null>(null);
  const uid = user?.uid;

  const handleDownloadNoteA4Pdf = async (note: StudyNote) => {
    const q = consumePdfExportQuota();
    if (!q.allowed) {
      setPdfNotice(q.reason || 'Daily PDF limit reached.');
      return;
    }
    setPdfNotice(null);
    setIsExportingPdf(true);
    try {
      const safeName = (note.title || 'study-note')
        .replace(/[^a-zA-Z0-9\u0900-\u097F _-]/g, '')
        .trim()
        .slice(0, 48) || 'study-note';
      const combinedBody = [
        note.summary ? `Key Summary:\n${note.summary}\n` : '',
        note.content || '',
      ]
        .filter(Boolean)
        .join('\n\n');
      await downloadStudyContentAsPdf({
        title: note.title || 'Saved Study Note',
        subtitle: `Subject: ${note.subject || 'General'} · Saved Note (A4 Ready)`,
        metaLine: `Date: ${formatDate(note.createdAt)} · NIRAJ SmartStudy AI`,
        bodyText: combinedBody,
        fileName: `${safeName}-A4.pdf`,
      });
    } catch (err) {
      console.error('A4 PDF export failed:', err);
      setPdfNotice('PDF export failed. Please try Print / Save PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Persistent Saved AI Memory state
  const [memories, setMemories] = useState<AiChatMemoryEntry[]>([]);
  const [memorySearch, setMemorySearch] = useState('');
  const [memorySourceFilter, setMemorySourceFilter] = useState<'all' | 'ask_ai' | 'live_ai'>('all');
  const [selectedMemory, setSelectedMemory] = useState<AiChatMemoryEntry | null>(null);
  const [confirmClearMemories, setConfirmClearMemories] = useState(false);
  const [isClearingMemories, setIsClearingMemories] = useState(false);
  const [savedMemoryNoteId, setSavedMemoryNoteId] = useState<string | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'memory' && isDeveloperOwner) {
      setActiveTab('memory');
    } else if (tabParam === 'notes' || !tabParam) {
      setActiveTab('notes');
    }
  }, [searchParams, isDeveloperOwner]);

  useEffect(() => {
    if (!authReady) return;
    let mounted = true;
    setMemories(getLocalAiChatMemories(user));
    loadAiChatMemories(user)
      .then((list) => {
        if (mounted) setMemories(list);
      })
      .catch(() => {});

    const onUpdated = () => {
      if (mounted) setMemories(getLocalAiChatMemories(user));
    };
    window.addEventListener('niraj-memory-updated', onUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('niraj-memory-updated', onUpdated);
    };
  }, [authReady, user]);

  const formatDate = (date: any) => {
    const parsed = toDateSafe(date);
    return parsed ? parsed.toLocaleDateString() : 'Today';
  };

  useEffect(() => {
    if (!authReady) return;

    if (!uid) {
      const loadGuest = () => setNotes(getGuestNotes());
      loadGuest();
      window.addEventListener('niraj-notes-updated', loadGuest);
      return () => window.removeEventListener('niraj-notes-updated', loadGuest);
    }

    // Query without compound orderBy to avoid composite-index errors; sort client-side
    const q = query(
      collection(db, 'notes'),
      where('userId', '==', uid),
      limit(100)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() } as StudyNote))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setNotes(data);
        setSelectedNote((prev) => {
          if (!prev) return null;
          return data.find((n) => n.id === prev.id) || null;
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notes');
      }
    );
    return () => unsubscribe();
  }, [authReady, uid]);

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim() || isSavingNew) return;
    setIsSavingNew(true);
    setCreateError(null);
    try {
      await saveStudyNote({
        user,
        title: newTitle.trim(),
        subject: newSubject.trim() || 'General',
        content: newContent.trim(),
        tags: [newSubject.trim() || 'General', 'Manual'],
      });
      setNewTitle('');
      setNewSubject('General');
      setNewContent('');
      setShowCreateModal(false);
      setJustSavedNotice(true);
      setTimeout(() => setJustSavedNotice(false), 2500);
    } catch (err: any) {
      console.error('Failed to save note:', err);
      setCreateError(err?.message || 'Note save nahi ho paya. Kripya dobara try karein.');
    } finally {
      setIsSavingNew(false);
    }
  };

  const deleteNote = async (id: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      if (!uid || id.startsWith('local-')) {
        deleteGuestNote(id);
      } else {
        await deleteDoc(doc(db, 'notes', id));
      }
      if (selectedNote?.id === id) setSelectedNote(null);
      setDeletingId(null);
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete note.');
      console.error('Delete note error:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const clearAllNotes = async () => {
    if (notes.length === 0) return;
    setIsClearingAll(true);
    setDeleteError(null);
    try {
      if (!uid) {
        clearGuestNotes();
      } else {
        const promises = notes.map((note) => deleteDoc(doc(db, 'notes', note.id)));
        await Promise.all(promises);
      }
      setSelectedNote(null);
      setShowClearAllConfirm(false);
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to clear all notes.');
      console.error('Clear notes error:', err);
    } finally {
      setIsClearingAll(false);
    }
  };

  const filteredNotes = notes.filter(
    (n) =>
      (n.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (n.subject || '').toLowerCase().includes(search.toLowerCase()) ||
      (n.content || '').toLowerCase().includes(search.toLowerCase())
  );

  const filteredMemories = memories.filter((m) => {
    if (memorySourceFilter !== 'all' && m.source !== memorySourceFilter) return false;
    if (!memorySearch.trim()) return true;
    const q = memorySearch.toLowerCase();
    return (
      m.userText.toLowerCase().includes(q) ||
      m.aiText.toLowerCase().includes(q) ||
      formatRelativeDayLabel(m.dateKey).toLowerCase().includes(q)
    );
  });

  const handleDeleteMemory = async (id: string) => {
    await deleteAiChatMemoryEntry(user, id);
    setMemories((prev) => prev.filter((item) => item.id !== id));
    if (selectedMemory?.id === id) setSelectedMemory(null);
  };

  const handleClearAllMemories = async () => {
    if (!confirmClearMemories) {
      setConfirmClearMemories(true);
      setTimeout(() => setConfirmClearMemories(false), 3500);
      return;
    }
    setIsClearingMemories(true);
    try {
      await clearAllAiChatMemories(user);
      setMemories([]);
      setSelectedMemory(null);
      setConfirmClearMemories(false);
    } finally {
      setIsClearingMemories(false);
    }
  };

  const handleSaveMemoryToNote = async (entry: AiChatMemoryEntry) => {
    setSavedMemoryNoteId(entry.id);
    try {
      await saveStudyNote({
        user,
        title: `Memory: ${entry.userText.slice(0, 48)}`,
        subject: entry.source === 'live_ai' ? 'Live AI Chat' : 'ASK AI Chat',
        content: `Question:\n${entry.userText}\n\nNIRAJ AI Reply:\n${entry.aiText}`,
        tags: ['AI Memory', entry.source === 'live_ai' ? 'Live AI' : 'ASK AI'],
      });
      setJustSavedNotice(true);
      setTimeout(() => {
        setJustSavedNotice(false);
        setSavedMemoryNoteId((curr) => (curr === entry.id ? null : curr));
      }, 2400);
    } catch {
      setSavedMemoryNoteId(null);
    }
  };

  return (
    <div className="space-y-6">
      {false ? (
        <div className="space-y-5">
          {/* Info Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 text-white p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-white/15 px-2.5 py-1 rounded-lg">
                <Brain size={12} /> Human-Like Long-Term AI Memory Active
              </div>
              <h2 className="text-lg sm:text-xl font-black">Saved AI Chats & Memory</h2>
              <p className="text-xs text-blue-100 leading-relaxed max-w-2xl">
                When you close and reopen <strong>NIRAJ SmartStudy AI</strong>, your chat screen starts fresh and clean — while NIRAJ AI remembers all your past ASK AI &amp; Live AI talks saved here, just like a close friend!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/doubt')}
                className="px-3.5 py-2 rounded-xl bg-white text-indigo-700 text-xs font-black hover:bg-indigo-50 transition flex items-center gap-1.5"
              >
                <MessageSquare size={14} /> ASK AI
              </button>
              <button
                type="button"
                onClick={() => navigate('/voice')}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black transition flex items-center gap-1.5 border border-white/20"
              >
                <Zap size={14} /> Live AI
              </button>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'ask_ai', 'live_ai'] as const).map((filterKey) => (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setMemorySourceFilter(filterKey)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    memorySourceFilter === filterKey
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  {filterKey === 'all' ? 'All Chats' : filterKey === 'ask_ai' ? 'ASK AI' : 'Live AI'}
                </button>
              ))}
              {memories.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllMemories}
                  disabled={isClearingMemories}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    confirmClearMemories
                      ? 'bg-red-600 text-white'
                      : 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100'
                  }`}
                >
                  <Trash2 size={13} />
                  {confirmClearMemories ? 'Tap again to erase memory' : 'Clear Memory'}
                </button>
              )}
            </div>
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                value={memorySearch}
                onChange={(e) => setMemorySearch(e.target.value)}
                placeholder="Search past talks or yesterday..."
                className="w-full pl-9 pr-4 py-2 bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {justSavedNotice && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-xs font-bold text-green-700 dark:text-green-400 flex items-center gap-2">
              <Check size={16} /> Saved into your Study Notes!
            </div>
          )}

          {/* Memory Master-Detail Grid */}
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-1 space-y-2.5 max-h-[68vh] overflow-y-auto pr-1">
              {filteredMemories.length > 0 ? (
                filteredMemories.map((entry, idx) => (
                  <div
                    key={`${entry.id}-${idx}`}
                    onClick={() => setSelectedMemory(entry)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedMemory(entry);
                      }
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      selectedMemory?.id === entry.id
                        ? 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-500 shadow-sm'
                        : 'bg-white dark:bg-[#1e1e1e] border-gray-200 dark:border-gray-800 hover:border-indigo-300 dark:hover:border-indigo-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                          entry.source === 'live_ai'
                            ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            : 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {entry.source === 'live_ai' ? 'Live AI' : 'ASK AI'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-gray-400 font-semibold">
                          {formatRelativeDayLabel(entry.dateKey)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteMemory(entry.id);
                          }}
                          className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                          title="Delete this memory"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <p className="font-bold text-xs text-gray-900 dark:text-white line-clamp-1">
                      You: {entry.userText}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">
                      NIRAJ AI: {entry.aiText.replace(/[#*`_]/g, '')}
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 px-4 bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 text-gray-400 space-y-2">
                  <History size={32} className="mx-auto opacity-30" />
                  <p className="text-xs font-bold text-gray-600 dark:text-gray-300">
                    No saved AI talks yet
                  </p>
                  <p className="text-[11px]">
                    Start chatting in ASK AI or Live AI — NIRAJ AI will remember every conversation automatically here!
                  </p>
                </div>
              )}
            </div>

            <div className="md:col-span-2">
              {selectedMemory ? (
                <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-black px-2.5 py-1 rounded-lg ${
                          selectedMemory.source === 'live_ai'
                            ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            : 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {selectedMemory.source === 'live_ai' ? 'Live AI Conversation' : 'ASK AI Conversation'}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                        <Clock size={12} /> {formatRelativeDayLabel(selectedMemory.dateKey)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMemory(selectedMemory.id)}
                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-blue-600 text-white">
                      <div className="text-[10px] font-black uppercase tracking-wider opacity-80 mb-1">
                        You Asked
                      </div>
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">
                        {selectedMemory.userText}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800">
                      <div className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
                        NIRAJ AI Replied
                      </div>
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown
                          remarkPlugins={[remarkMath]}
                          rehypePlugins={[rehypeKatex]}
                        >
                          {selectedMemory.aiText}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                    <button
                      type="button"
                      onClick={() => {
                        saveStudyBridge({
                          target: 'doubt',
                          prompt: `Continue our earlier discussion about: ${selectedMemory.userText.slice(0, 140)}`,
                        });
                        navigate('/doubt');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition"
                    >
                      Continue in ASK AI <ArrowRight size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveMemoryToNote(selectedMemory)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition"
                    >
                      {savedMemoryNoteId === selectedMemory.id ? (
                        <>
                          <Check size={14} /> Saved to Notes
                        </>
                      ) : (
                        <>
                          <Save size={14} /> Save as Study Note
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="h-full min-h-[280px] flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900/20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800 p-10 text-center text-gray-400">
                  <History size={44} className="mb-3 opacity-25" />
                  <p className="font-bold text-sm text-gray-600 dark:text-gray-300">
                    Select any past chat to view full details
                  </p>
                  <p className="text-xs mt-1 max-w-md">
                    NIRAJ AI automatically remembers these conversations even after you close and reopen the app — ask &quot;Kal humne kya baat ki thi?&quot; anytime!
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold">Smart Notes Storage</h2>
              <button
                type="button"
                onClick={() => navigate('/quiz?tab=exam')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all shadow-sm"
              >
                <BookOpen size={14} /> Exam Mode &amp; Model Papers
              </button>
              <button
                onClick={() => {
                  setCreateError(null);
                  setShowCreateModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all shadow-sm"
              >
                <Plus size={15} /> New Note
              </button>
              {notes.length > 0 && (
                <button
                  onClick={() => setShowClearAllConfirm(true)}
                  className="flex items-center gap-2 px-3 py-2 bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 rounded-xl text-xs font-bold hover:bg-red-100 dark:hover:bg-red-900/20 transition-all"
                >
                  <Trash2 size={14} /> Clear All
                </button>
              )}
            </div>
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                className="w-full pl-10 pr-4 py-2 bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {justSavedNotice && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-xs font-bold text-green-700 dark:text-green-400 flex items-center gap-2">
              <Check size={16} /> Note saved successfully!
            </div>
          )}

          <div className="grid md:grid-cols-3 gap-6">
        {/* Create Note Modal */}
        <AnimatePresence>
          {showCreateModal && (
            <motion.div
              key="notes-create-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                className="bg-white dark:bg-[#1e1e1e] p-6 rounded-[2rem] shadow-2xl max-w-md w-full border border-gray-100 dark:border-gray-800"
              >
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-xl font-black">Create Study Note</h3>
                  <button
                    onClick={() => setShowCreateModal(false)}
                    className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full"
                  >
                    <X size={18} />
                  </button>
                </div>
                <form onSubmit={handleCreateNote} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                      Note Title
                    </label>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Newton's Laws of Motion"
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={newSubject}
                      onChange={(e) => setNewSubject(e.target.value)}
                      placeholder="Physics, Math, Hindi..."
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                      Note Content
                    </label>
                    <textarea
                      required
                      rows={5}
                      value={newContent}
                      onChange={(e) => setNewContent(e.target.value)}
                      placeholder="Write your notes here..."
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                  </div>

                  {createError && (
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs rounded-xl border border-red-100 dark:border-red-900/30">
                      {createError}
                    </div>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      disabled={isSavingNew}
                      className="flex-1 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl font-bold text-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-all disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingNew || !newTitle.trim() || !newContent.trim()}
                      className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isSavingNew ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                      {isSavingNew ? 'Saving...' : 'Save Note'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {deletingId && (
            <motion.div
              key="notes-delete-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-white dark:bg-[#1e1e1e] p-6 rounded-[2rem] shadow-2xl max-w-sm w-full text-center"
              >
                <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 size={32} />
                </div>
                <h3 className="text-xl font-bold mb-2">Delete Note?</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  Are you sure you want to delete this note? This action cannot be undone.
                </p>

                {deleteError && (
                  <div className="mb-4 p-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs rounded-lg border border-red-100 dark:border-red-900/30">
                    {deleteError}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={() => setDeletingId(null)}
                    disabled={isDeleting}
                    className="flex-1 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl font-bold hover:bg-gray-200 transition-all disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => deleteNote(deletingId)}
                    disabled={isDeleting}
                    className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isDeleting && <RefreshCw size={16} className="animate-spin" />}
                    {isDeleting ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Clear All Confirmation Modal */}
        <AnimatePresence>
          {showClearAllConfirm && (
            <motion.div
              key="notes-clear-all-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-white dark:bg-[#1e1e1e] p-6 rounded-[2rem] shadow-2xl max-w-sm w-full text-center"
              >
                <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 size={32} />
                </div>
                <h3 className="text-xl font-bold mb-2">Clear All Notes?</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  Are you sure you want to delete ALL {notes.length} notes? This action cannot be undone.
                </p>

                {deleteError && (
                  <div className="mb-4 p-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs rounded-lg border border-red-100 dark:border-red-900/30">
                    {deleteError}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowClearAllConfirm(false)}
                    disabled={isClearingAll}
                    className="flex-1 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl font-bold hover:bg-gray-200 transition-all disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={clearAllNotes}
                    disabled={isClearingAll}
                    className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isClearingAll && <RefreshCw size={16} className="animate-spin" />}
                    {isClearingAll ? 'Clearing...' : 'Clear All'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Notes List */}
        <div className="md:col-span-1 space-y-3 max-h-[70vh] overflow-y-auto pr-2 scrollbar-thin">
          {filteredNotes.length > 0 ? (
            filteredNotes.map((note, idx) => (
              <div
                key={`${note.id}-${idx}`}
                onClick={() => setSelectedNote(note)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedNote(note);
                  }
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  selectedNote?.id === note.id
                    ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-500 shadow-sm'
                    : 'bg-white dark:bg-[#1e1e1e] border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[10px] bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">
                    {note.subject}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-gray-400">{formatDate(note.createdAt)}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingId(note.id);
                      }}
                      className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <h4 className="font-bold text-sm line-clamp-1">{note.title}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">
                  {note.summary || note.content}
                </p>
                <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-800/80">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewNote(note);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:underline"
                  >
                    <Eye size={12} /> Preview A4
                  </button>
                  <span className="text-gray-300 dark:text-gray-700" aria-hidden="true">·</span>
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDownloadNoteA4Pdf(note);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline disabled:opacity-50"
                  >
                    <Download size={12} /> PDF
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 text-gray-400 space-y-3">
              <p className="italic">No notes found</p>
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors"
              >
                + Create Your First Note
              </button>
            </div>
          )}
        </div>

        {/* Note Detail */}
        <div className="md:col-span-2">
          <AnimatePresence mode="wait">
            {selectedNote ? (
              <motion.div
                key={selectedNote.id || 'notes-selected-detail'}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden"
              >
                {selectedNote.imageUrl && (
                  <div className="w-full h-48 overflow-hidden border-b border-gray-200 dark:border-gray-800">
                    <img
                      src={selectedNote.imageUrl}
                      alt="Note"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6 space-y-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-2xl font-bold break-words">{selectedNote.title}</h3>
                      <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <Clock size={12} /> {formatDate(selectedNote.createdAt)}
                        </span>
                        <span className="flex items-center gap-1">
                          <BookOpen size={12} /> {selectedNote.subject}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setDeletingId(selectedNote.id)}
                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition-all shrink-0"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>

                  <div className="space-y-4">
                    {selectedNote.summary && (
                      <div className="p-4 bg-blue-50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/20">
                        <h5 className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                          <Sparkles size={12} /> AI Summary
                        </h5>
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                          <ReactMarkdown
                            remarkPlugins={[remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                          >
                            {selectedNote.summary}
                          </ReactMarkdown>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <h5 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                        <FileText size={12} /> Content
                      </h5>
                      <div className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap text-sm leading-relaxed">
                        {selectedNote.content}
                      </div>
                    </div>

                    {pdfNotice && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-between gap-2 print:hidden">
                        <span>{pdfNotice}</span>
                        <button
                          onClick={() => navigate('/plans')}
                          className="underline font-black shrink-0"
                        >
                          Upgrade
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100 dark:border-gray-800 print:hidden">
                      <button
                        type="button"
                        onClick={() => setPreviewNote(selectedNote)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100"
                      >
                        <Eye size={14} /> A4 Preview
                      </button>
                      <button
                        type="button"
                        disabled={isExportingPdf}
                        onClick={() => void handleDownloadNoteA4Pdf(selectedNote)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-50"
                      >
                        <Download size={14} /> {isExportingPdf ? 'Generating PDF…' : 'Download A4 PDF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const q = consumePdfExportQuota();
                          if (!q.allowed) {
                            setPdfNotice(q.reason || 'Daily PDF limit reached.');
                            return;
                          }
                          setPdfNotice(null);
                          window.print();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <Printer size={14} /> Print
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveStudyBridge({
                            target: 'summarize',
                            text: selectedNote.content,
                          });
                          navigate('/summarize');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs font-bold hover:bg-blue-100"
                      >
                        <Sparkles size={14} /> Summarize
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveStudyBridge({
                            target: 'quiz',
                            topic: selectedNote.title,
                            quizType: 'subject',
                          });
                          navigate('/quiz');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-100"
                      >
                        <Brain size={14} /> Practice Quiz
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div key="notes-empty-detail" className="h-full flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900/20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800 p-12 text-center text-gray-400">
                <BookOpen size={48} className="mb-4 opacity-20" />
                <p className="font-medium">Select a note to view details</p>
                <p className="text-xs mt-1">
                  Your scanned questions, summaries, voice explanations, and custom notes appear here
                </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
        </>
      )}

      {/* A4 Sheet Preview Modal */}
      <AnimatePresence>
        {previewNote && (
          <motion.div
            key="a4-note-preview-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewNote(null)}
            className="fixed inset-0 z-[110] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-100 dark:bg-[#0f131f] border border-slate-300 dark:border-slate-700 overflow-hidden shadow-2xl"
            >
              {/* Modal Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 bg-white dark:bg-[#141824] border-b border-slate-200 dark:border-slate-800 shrink-0">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    A4 PDF Preview (210 × 297 mm)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Exact print-ready layout before downloading
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={() => void handleDownloadNoteA4Pdf(previewNote)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Download size={14} /> {isExportingPdf ? 'Exporting…' : 'Download A4 PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewNote(null)}
                    aria-label="Close A4 preview"
                    className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Scrollable White A4 Paper Sheet */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center">
                <article
                  className="w-full max-w-[680px] min-h-[780px] bg-white text-slate-900 rounded-sm border border-slate-300 shadow-lg flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <div className="h-2.5 w-full bg-[#1e3a8a]" />
                    <div className="px-6 sm:px-10 py-7 space-y-5">
                      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                        <div>
                          <p className="text-lg font-extrabold text-[#1e3a8a] tracking-tight">
                            NIRAJ SmartStudy AI
                          </p>
                          <p className="text-[11px] font-medium text-slate-500">
                            A4 Print-Ready Study Notes · {previewNote.subject || 'General'}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums shrink-0">
                          {formatDate(previewNote.createdAt)}
                        </span>
                      </div>

                      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                        {previewNote.title}
                      </h2>

                      {previewNote.summary && (
                        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200/80 space-y-1.5">
                          <p className="text-xs font-bold text-blue-900">Key Summary</p>
                          <div className="prose prose-sm max-w-none text-slate-800">
                            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                              {previewNote.summary}
                            </ReactMarkdown>
                          </div>
                        </div>
                      )}

                      <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {previewNote.content}
                      </div>
                    </div>
                  </div>
                  <div className="px-6 sm:px-10 py-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Saved Offline · NIRAJ SmartStudy AI</span>
                    <span>A4 Portrait · Page 1</span>
                  </div>
                </article>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
