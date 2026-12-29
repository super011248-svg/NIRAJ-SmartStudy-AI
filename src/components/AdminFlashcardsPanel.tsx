import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  FLASHCARD_CLASSES,
  FLASHCARD_DECKS,
  type FlashcardClassLevel,
  type FlashcardDeckId,
  type FlashcardItem,
} from '../data/flashcardDecks';
import {
  addCustomFlashcard,
  deleteCustomFlashcard,
  editCustomFlashcard,
  exportFlashcardPackJson,
  getAllFlashcards,
  importFlashcardPackJson,
  loadFlashcardState,
  resetAllAdminCardEdits,
  restoreBuiltInCard,
  toggleHideBuiltInCard,
  updateBuiltInCardOverride,
} from '../lib/flashcardsStore';

type StatusFilter = 'all' | 'custom' | 'edited' | 'hidden';

interface EditorDraft {
  editingId: string | null; // null when creating new
  isCustom: boolean;
  classLevel: FlashcardClassLevel;
  deck: FlashcardDeckId | 'custom';
  subject: string;
  examTag: string;
  front: string;
  frontHi: string;
  back: string;
  backHi: string;
  definition: string;
  definitionHi: string;
  example: string;
  hint: string;
}

const EMPTY_DRAFT: EditorDraft = {
  editingId: null,
  isCustom: true,
  classLevel: 'class_12',
  deck: 'physics',
  subject: 'Physics',
  examTag: 'Class 12 Board',
  front: '',
  frontHi: '',
  back: '',
  backHi: '',
  definition: '',
  definitionHi: '',
  example: '',
  hint: '',
};

export const AdminFlashcardsPanel: React.FC = () => {
  const [storeState, setStoreState] = useState(() => loadFlashcardState());
  const [classFilter, setClassFilter] = useState<'all' | FlashcardClassLevel>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allCards = useMemo(
    () => getAllFlashcards(storeState, { includeHidden: true }),
    [storeState]
  );

  const showNotice = (text: string, type: 'ok' | 'err' = 'ok') => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hiddenSet = new Set(storeState.hiddenCardIds);
    return allCards.filter((card) => {
      if (classFilter !== 'all' && card.classLevel !== classFilter) return false;
      const isHidden = hiddenSet.has(card.id);
      const isEdited = Boolean(storeState.overrides[card.id]);
      if (statusFilter === 'custom' && !card.isCustom) return false;
      if (statusFilter === 'edited' && !isEdited) return false;
      if (statusFilter === 'hidden' && !isHidden) return false;
      if (!q) return true;
      return `${card.front} ${card.frontHi || ''} ${card.back} ${card.backHi || ''} ${card.subject} ${card.definition || ''} ${card.definitionHi || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allCards, classFilter, searchQuery, statusFilter, storeState.hiddenCardIds, storeState.overrides]);

  const counts = useMemo(
    () => ({
      total: allCards.length,
      class12: allCards.filter((c) => c.classLevel === 'class_12').length,
      class10: allCards.filter((c) => c.classLevel === 'class_10').length,
      competitive: allCards.filter((c) => c.classLevel === 'competitive').length,
      custom: storeState.customCards.length,
      edited: Object.keys(storeState.overrides).length,
      hidden: storeState.hiddenCardIds.length,
    }),
    [allCards, storeState.customCards.length, storeState.hiddenCardIds.length, storeState.overrides]
  );

  const openNewDraft = () => {
    setFormError('');
    setDraft({
      ...EMPTY_DRAFT,
      classLevel: classFilter === 'all' ? 'class_12' : classFilter,
      deck:
        classFilter === 'class_10'
          ? 'c10_science'
          : classFilter === 'competitive'
            ? 'gk_polity'
            : 'physics',
      subject:
        classFilter === 'class_10'
          ? 'Science'
          : classFilter === 'competitive'
            ? 'GK & Polity'
            : 'Physics',
      examTag:
        classFilter === 'class_10'
          ? 'Class 10 Board'
          : classFilter === 'competitive'
            ? 'SSC · UPSC · RRB'
            : 'Class 12 Board',
    });
  };

  const openEditDraft = (card: FlashcardItem) => {
    setFormError('');
    setDraft({
      editingId: card.id,
      isCustom: Boolean(card.isCustom),
      classLevel: card.classLevel,
      deck: card.deck,
      subject: card.subject,
      examTag: card.examTag,
      front: card.front,
      frontHi: card.frontHi || '',
      back: card.back,
      backHi: card.backHi || '',
      definition: card.definition || '',
      definitionHi: card.definitionHi || '',
      example: card.example || '',
      hint: card.hint || '',
    });
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.front.trim() || !draft.back.trim()) {
      setFormError('Question (English) and Answer (English) are required.');
      return;
    }

    const payload = {
      classLevel: draft.classLevel,
      deck: draft.deck,
      subject: draft.subject.trim() || 'General',
      examTag: draft.examTag.trim() || 'Board',
      front: draft.front.trim(),
      frontHi: draft.frontHi.trim() || undefined,
      back: draft.back.trim(),
      backHi: draft.backHi.trim() || undefined,
      definition: draft.definition.trim() || undefined,
      definitionHi: draft.definitionHi.trim() || undefined,
      example: draft.example.trim() || undefined,
      hint: draft.hint.trim() || undefined,
    };

    if (!draft.editingId) {
      setStoreState(addCustomFlashcard(payload));
      showNotice('New flashcard added offline — live in Flashcards & Play Arena!');
    } else if (draft.isCustom) {
      setStoreState(editCustomFlashcard(draft.editingId, payload));
      showNotice('Custom flashcard updated offline.');
    } else {
      setStoreState(updateBuiltInCardOverride(draft.editingId, payload));
      showNotice('Built-in flashcard updated offline (can be restored anytime).');
    }

    setDraft(null);
    setFormError('');
  };

  const handleExport = () => {
    const json = exportFlashcardPackJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niraj-flashcards-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Offline JSON backup downloaded.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importFlashcardPackJson(text);
      if (res.ok && res.state) {
        setStoreState(res.state);
        showNotice(res.message);
      } else {
        showNotice(res.message, 'err');
      }
    } catch {
      showNotice('Failed to read backup file.', 'err');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <section className="space-y-5">
      {/* Header & Actions */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Offline Flashcards &amp; Question Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Add, edit, hide, or export Class 12, Class 10 &amp; Competitive cards with full Paribhasha — syncs live to Flashcards &amp; Play Arena without any server.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Upload size={14} />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download size={14} />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={openNewDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus size={14} />
              <span>Add Question</span>
            </button>
          </div>
        </div>

        {/* Clean Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#101319]">
            <p className="text-slate-500">Total Bank</p>
            <p className="text-base font-bold text-slate-900 dark:text-white">{counts.total}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#101319]">
            <p className="text-slate-500">Class 12</p>
            <p className="text-base font-bold text-blue-600 dark:text-sky-400">{counts.class12}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#101319]">
            <p className="text-slate-500">Class 10</p>
            <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">{counts.class10}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#101319]">
            <p className="text-slate-500">Competitive</p>
            <p className="text-base font-bold text-amber-600 dark:text-amber-400">{counts.competitive}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#101319] col-span-2 sm:col-span-1">
            <p className="text-slate-500">Custom / Edited</p>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              {counts.custom} / {counts.edited}
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search question, Hindi text, answer, or Paribhasha..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: 'All Classes' },
                ...FLASHCARD_CLASSES.map((c) => ({ id: c.id, label: c.label })),
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setClassFilter(btn.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  classFilter === btn.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `All (${allCards.length})` },
                { id: 'custom', label: `Custom (${counts.custom})` },
                { id: 'edited', label: `Edited (${counts.edited})` },
                { id: 'hidden', label: `Hidden (${counts.hidden})` },
              ] as { id: StatusFilter; label: string }[]
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  statusFilter === s.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          {(counts.edited > 0 || counts.hidden > 0) && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-semibold"
            >
              <RotateCcw size={13} />
              <span>Restore built-in defaults</span>
            </button>
          )}
        </div>
      </div>

      {/* Cards List */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {filteredCards.length > 0 ? (
          filteredCards.map((card) => {
            const isHidden = storeState.hiddenCardIds.includes(card.id);
            const isEdited = Boolean(storeState.overrides[card.id]);
            return (
              <div
                key={card.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  isHidden ? 'opacity-55 bg-slate-50/70 dark:bg-slate-900/30' : ''
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {card.classLevel === 'class_12'
                      ? 'Class 12'
                      : card.classLevel === 'class_10'
                        ? 'Class 10'
                        : 'Competitive'}{' '}
                    · {card.subject} · {card.examTag}
                    {card.isCustom ? ' · Custom' : ''}
                    {isEdited ? ' · Edited' : ''}
                    {isHidden ? ' · Hidden' : ''}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {card.front}
                  </p>
                  {card.frontHi && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{card.frontHi}</p>
                  )}
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    <span className="font-semibold">Ans:</span> {card.back}
                  </p>
                  {(card.definitionHi || card.definition) && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      <span className="font-semibold">परिभाषा:</span>{' '}
                      {card.definitionHi || card.definition}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditDraft(card)}
                    aria-label="Edit card"
                    className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  >
                    <Pencil size={15} />
                  </button>
                  {!card.isCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        setStoreState(toggleHideBuiltInCard(card.id));
                        showNotice(isHidden ? 'Card restored to students.' : 'Card hidden from students.');
                      }}
                      aria-label={isHidden ? 'Show card' : 'Hide card'}
                      className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    >
                      {isHidden ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                  )}
                  {!card.isCustom && isEdited && (
                    <button
                      type="button"
                      onClick={() => {
                        setStoreState(restoreBuiltInCard(card.id));
                        showNotice('Original built-in text restored.');
                      }}
                      aria-label="Restore original"
                      className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    >
                      <RotateCcw size={15} />
                    </button>
                  )}
                  {card.isCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        setStoreState(deleteCustomFlashcard(card.id));
                        showNotice('Custom card deleted.');
                      }}
                      aria-label="Delete custom card"
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            No flashcards match your current search or filter.
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {draft && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDraft(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {draft.editingId ? 'Edit Flashcard & Paribhasha' : 'Add New Flashcard'}
              </h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Close editor"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDraft} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Class / Track
                  </label>
                  <select
                    value={draft.classLevel}
                    onChange={(e) => {
                      const cls = e.target.value as FlashcardClassLevel;
                      const firstDeck = FLASHCARD_DECKS.find((d) => d.classLevel === cls);
                      setDraft({
                        ...draft,
                        classLevel: cls,
                        deck: firstDeck?.id || 'custom',
                        subject: firstDeck?.name || draft.subject,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  >
                    <option value="class_12">Class 12</option>
                    <option value="class_10">Class 10</option>
                    <option value="competitive">Competitive &amp; GK</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Subject Deck
                  </label>
                  <select
                    value={draft.deck}
                    onChange={(e) => {
                      const deckId = e.target.value as FlashcardDeckId | 'custom';
                      const meta = FLASHCARD_DECKS.find((d) => d.id === deckId);
                      setDraft({
                        ...draft,
                        deck: deckId,
                        subject: meta ? meta.name : draft.subject,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  >
                    {FLASHCARD_DECKS.filter((d) => d.classLevel === draft.classLevel).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                    <option value="custom">Custom Subject</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Exam Tag
                  </label>
                  <input
                    type="text"
                    value={draft.examTag}
                    onChange={(e) => setDraft({ ...draft, examTag: e.target.value })}
                    placeholder="Class 12 Board · JEE"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Question (English) *
                  </label>
                  <textarea
                    rows={2}
                    value={draft.front}
                    onChange={(e) => setDraft({ ...draft, front: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    प्रश्न (Hindi)
                  </label>
                  <textarea
                    rows={2}
                    value={draft.frontHi}
                    onChange={(e) => setDraft({ ...draft, frontHi: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm resize-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Short Answer (English) *
                  </label>
                  <textarea
                    rows={2}
                    value={draft.back}
                    onChange={(e) => setDraft({ ...draft, back: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    संक्षिप्त उत्तर (Hindi)
                  </label>
                  <textarea
                    rows={2}
                    value={draft.backHi}
                    onChange={(e) => setDraft({ ...draft, backHi: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm resize-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Full Definition / Explanation (EN)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.definition}
                    onChange={(e) => setDraft({ ...draft, definition: e.target.value })}
                    placeholder="Clear step-by-step explanation so students fully grasp the concept..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    पूरी परिभाषा / व्याख्या (Hindi)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.definitionHi}
                    onChange={(e) => setDraft({ ...draft, definitionHi: e.target.value })}
                    placeholder="सरल हिंदी में पूरी परिभाषा ताकि प्रश्न पूरी तरह समझ आ जाए..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm resize-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Example / Real-life Tip
                  </label>
                  <input
                    type="text"
                    value={draft.example}
                    onChange={(e) => setDraft({ ...draft, example: e.target.value })}
                    placeholder="e.g. Lemon juice ≈ pH 2.2"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Hint
                  </label>
                  <input
                    type="text"
                    value={draft.hint}
                    onChange={(e) => setDraft({ ...draft, hint: e.target.value })}
                    placeholder="Memory keyword..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Save Offline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restore Defaults Confirm Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-center"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Restore all built-in cards?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All built-in edits and hidden flags will reset to original defaults. Your custom cards stay safe.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setStoreState(resetAllAdminCardEdits());
                  setConfirmResetOpen(false);
                  showNotice('All built-in flashcards restored to defaults.');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Restore Defaults
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
