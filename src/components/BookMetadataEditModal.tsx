import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Save, Sparkles, X } from 'lucide-react';
import type { BookPdfItem } from './RealPdfBookReader';
import {
  getSubBooksFor,
  LIBRARY_CLASSES,
  type LibraryClassId,
} from '../data/bookLibraryCatalog';

export interface MoreCategoryOption {
  id: string;
  name: string;
  nameHi: string;
}

interface BookMetadataEditModalProps {
  book: BookPdfItem | null;
  isHi: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  moreCategories?: MoreCategoryOption[];
  onClose: () => void;
  onSaved: (updated: BookPdfItem) => void;
}

export const BookMetadataEditModal: React.FC<BookMetadataEditModalProps> = ({
  book,
  isHi,
  getAuthHeaders,
  moreCategories = [],
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [topic, setTopic] = useState('');
  const [topicHi, setTopicHi] = useState('');
  const [bookNumber, setBookNumber] = useState('');
  const [order, setOrder] = useState('1');
  const [chapterNumber, setChapterNumber] = useState('');
  const [classId, setClassId] = useState<string>('12');
  const [subjectKey, setSubjectKey] = useState('');
  const [medium, setMedium] = useState<'hindi' | 'english' | 'both'>('hindi');
  const [part, setPart] = useState('');
  const [subBook, setSubBook] = useState('');
  const [author, setAuthor] = useState('');
  const [section, setSection] = useState<'school' | 'more_books'>('school');
  const [moreCategory, setMoreCategory] = useState('');
  const [published, setPublished] = useState(true);
  const [isAllBookPdf, setIsAllBookPdf] = useState(false);

  const [saving, setSaving] = useState(false);
  const [autoRenaming, setAutoRenaming] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!book) return;
    setTitle(book.title || '');
    setTitleHi(book.titleHi || '');
    setTopic(book.topic || '');
    setTopicHi(book.topicHi || '');
    setBookNumber(book.bookNumber || '');
    setOrder(String(book.order ?? 1));
    setChapterNumber(book.chapterNumber ? String(book.chapterNumber) : '');
    setClassId(book.classId || '12');
    setSubjectKey(book.subjectKey || '');
    setMedium(book.medium || 'hindi');
    setPart(book.part ? String(book.part) : '');
    setSubBook(book.subBook || '');
    setAuthor(book.author || '');
    setSection(book.section === 'more_books' ? 'more_books' : 'school');
    setMoreCategory(book.moreCategory || '');
    setPublished(book.published !== false);
    setIsAllBookPdf(Boolean(book.isAllBookPdf));
    setError('');
    setStatusMsg('');
  }, [book]);

  const subBookOptions = useMemo(() => {
    if (!classId || !subjectKey) return [];
    return getSubBooksFor(classId, subjectKey);
  }, [classId, subjectKey]);

  if (!book) return null;

  const handleAutoRename = async () => {
    setAutoRenaming(true);
    setError('');
    setStatusMsg('');
    try {
      const authHeaders = await getAuthHeaders();
      const resp = await fetch(`/api/book-library/${encodeURIComponent(book.id)}/auto-rename`, {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.item) {
        throw new Error(data.error || 'Auto-rename failed');
      }
      const updated = data.item as BookPdfItem;
      setTitle(updated.title || '');
      setTitleHi(updated.titleHi || '');
      setChapterNumber(updated.chapterNumber ? String(updated.chapterNumber) : '');
      setPart(updated.part ? String(updated.part) : '');
      setSubBook(updated.subBook || '');
      setTopic(updated.topic || '');
      setTopicHi(updated.topicHi || '');
      setStatusMsg(
        isHi
          ? 'PDF से अध्याय संख्या व नाम स्वतः पहचान कर अपडेट हो गया!'
          : 'Auto-detected chapter number & title from PDF!'
      );
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-rename failed.');
    } finally {
      setAutoRenaming(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !titleHi.trim()) {
      setError(isHi ? 'कम से कम एक शीर्षक आवश्यक है।' : 'At least one title is required.');
      return;
    }

    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      const authHeaders = await getAuthHeaders();
      const payload: Record<string, unknown> = {
        title: title.trim() || titleHi.trim(),
        titleHi: titleHi.trim() || title.trim(),
        topic: topic.trim(),
        topicHi: topicHi.trim(),
        bookNumber: bookNumber.trim(),
        order: Number(order) || 1,
        chapterNumber: chapterNumber.trim() ? Number(chapterNumber) : undefined,
        classId,
        subjectKey: subjectKey.trim(),
        medium,
        part: part.trim() ? Number(part) : undefined,
        subBook: subBook.trim(),
        author: author.trim(),
        section,
        moreCategory: section === 'more_books' ? moreCategory.trim() : '',
        published,
        isAllBookPdf,
      };
      const resp = await fetch(`/api/book-library/${encodeURIComponent(book.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.item) {
        throw new Error(data.error || 'Failed to update book');
      }
      onSaved(data.item as BookPdfItem);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? 'किताब / PDF एडिट करें' : 'Edit Book / PDF Metadata'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl border border-indigo-400/30 bg-slate-950 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 bg-indigo-950/40">
          <div>
            <h2 className="text-base font-bold text-white">
              {isHi ? 'PDF / अध्याय विवरण एडिट करें' : 'Edit PDF / Chapter Metadata'}
            </h2>
            <p className="text-[11px] text-slate-400 truncate max-w-[280px] sm:max-w-sm">
              {book.pdfOriginalName || book.pdfFileName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {/* Auto-Rename Banner */}
          <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-amber-100">
              <div className="font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                {isHi ? 'ऑटो अध्याय नाम पहचान' : 'Auto-Rename from PDF'}
              </div>
              <p className="text-[11px] text-amber-200/80">
                {isHi
                  ? 'PDF के अंदर देखकर अध्याय संख्या, शीर्षक व भाग अपने-आप भरें।'
                  : 'Inspect PDF content to detect chapter number, title, and part.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAutoRename}
              disabled={autoRenaming}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-60"
            >
              {autoRenaming ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {isHi ? 'Auto Rename' : 'Auto Rename'}
            </button>
          </div>

          {statusMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs">
              {statusMsg}
            </div>
          )}
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs">
              {error}
            </div>
          )}

          {/* Titles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'शीर्षक (English)' : 'Title (English)'}
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white focus:border-indigo-400 outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'शीर्षक (हिंदी)' : 'Title (Hindi)'}
              </span>
              <input
                type="text"
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white focus:border-indigo-400 outline-none"
              />
            </label>
          </div>

          {/* Section / Class / Subject */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'सेक्शन' : 'Section'}
              </span>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value as 'school' | 'more_books')}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="school">{isHi ? 'स्कूल (कक्षा 1–12)' : 'School (1–12)'}</option>
                <option value="more_books">{isHi ? 'अधिक किताबें' : 'More Books'}</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'माध्यम' : 'Medium'}
              </span>
              <select
                value={medium}
                onChange={(e) => setMedium(e.target.value as 'hindi' | 'english' | 'both')}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="hindi">हिंदी (Hindi)</option>
                <option value="english">English</option>
                <option value="both">{isHi ? 'दोनों (Both)' : 'Both'}</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'भाग (Part)' : 'Part'}
              </span>
              <select
                value={part}
                onChange={(e) => setPart(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="">{isHi ? 'कोई नहीं' : 'None'}</option>
                <option value="1">Part 1</option>
                <option value="2">Part 2</option>
                <option value="3">Part 3</option>
              </select>
            </label>
          </div>

          {section === 'school' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  {isHi ? 'कक्षा' : 'Class'}
                </span>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value as LibraryClassId)}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                >
                  {LIBRARY_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isHi ? c.labelHi : c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  {isHi ? 'विषय Key' : 'Subject Key'}
                </span>
                <input
                  type="text"
                  value={subjectKey}
                  onChange={(e) => setSubjectKey(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  {isHi ? 'उप-पुस्तक (Sub-book)' : 'Sub-Book'}
                </span>
                {subBookOptions.length > 0 ? (
                  <select
                    value={subBook}
                    onChange={(e) => setSubBook(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="">{isHi ? 'चुनें / सामान्य' : 'General / None'}</option>
                    {subBookOptions.map((sb) => (
                      <option key={sb.id} value={sb.id}>
                        {isHi ? sb.nameHi || sb.name : sb.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={subBook}
                    onChange={(e) => setSubBook(e.target.value)}
                    placeholder={isHi ? 'जैसे: वसंत / Kshitij' : 'e.g. Vasant / Kshitij'}
                    className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                )}
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  {isHi ? 'श्रेणी (Category)' : 'More Books Category'}
                </span>
                <select
                  value={moreCategory}
                  onChange={(e) => setMoreCategory(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="">{isHi ? 'चुनें' : 'Select category'}</option>
                  {moreCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isHi ? c.nameHi || c.name : c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  {isHi ? 'लेखक (Author)' : 'Author'}
                </span>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                />
              </label>
            </div>
          )}

          {/* Numbers & Ordering */}
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'अध्याय #' : 'Chapter #'}
              </span>
              <input
                type="number"
                min={0}
                value={chapterNumber}
                onChange={(e) => setChapterNumber(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'बुक कोड' : 'Book #'}
              </span>
              <input
                type="text"
                value={bookNumber}
                onChange={(e) => setBookNumber(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'क्रम (Order)' : 'Order'}
              </span>
              <input
                type="number"
                min={1}
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
            </label>
          </div>

          {/* Topics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'टॉपिक (English)' : 'Topic (English)'}
              </span>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {isHi ? 'टॉपिक (हिंदी)' : 'Topic (Hindi)'}
              </span>
              <input
                type="text"
                value={topicHi}
                onChange={(e) => setTopicHi(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
            </label>
          </div>

          {/* Flags */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="rounded border-white/30"
              />
              {isHi ? 'प्रकाशित (सभी को दिखे)' : 'Published (visible to users)'}
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isAllBookPdf}
                onChange={(e) => setIsAllBookPdf(e.target.checked)}
                className="rounded border-white/30"
              />
              {isHi ? 'पूर्ण पुस्तक PDF' : 'Full Book PDF'}
            </label>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              {isHi ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {isHi ? 'सेव करें' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
