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
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc, limit } from 'firebase/firestore';
import { StudyNote } from '../types';
import { useAuth } from '../lib/AuthContext';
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

  const { user, authReady } = useAuth();
  const uid = user?.uid;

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-bold">Smart Notes Storage</h2>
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
            filteredNotes.map((note) => (
              <div
                key={note.id}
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
                key={selectedNote.id}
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
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900/20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800 p-12 text-center text-gray-400">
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
    </div>
  );
};
