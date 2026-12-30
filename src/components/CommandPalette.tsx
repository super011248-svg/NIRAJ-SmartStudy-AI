import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  Award,
  BookOpen,
  BrainCircuit,
  Camera,
  Crown,
  FileText,
  Gamepad2,
  HelpCircle,
  Home,
  Languages,
  Layers,
  Mic,
  Newspaper,
  Search,
  Settings,
  Shield,
  Target,
  Timer,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface CommandEntry {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  path: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  keywords: string;
}

const COMMANDS: CommandEntry[] = [
  { id: 'home', title: 'Home Dashboard', subtitle: 'Daily study goal, streak & quick tools', category: 'Core', path: '/', icon: Home, keywords: 'home dashboard overview' },
  { id: 'live-ai', title: 'Talk to NIRAJ AI (Live)', subtitle: 'Live voice, video call & smart whiteboard', category: 'Core', path: '/voice-assistant', icon: Mic, keywords: 'live ai voice video call speak talk teacher whiteboard' },
  { id: 'flashcards', title: 'Smart Flashcards', subtitle: 'Active recall & SM-2 spaced repetition (Offline)', category: 'Study', path: '/flashcards', icon: Layers, keywords: 'flashcards cards memory recall revision anki sm2 offline formulas' },
  { id: 'play-learn', title: 'Play & Learn Arena (Games)', subtitle: 'Speed Match, Rapid Fire, Word Puzzle & Memory Flip (Offline)', category: 'Study', path: '/play-learn', icon: Gamepad2, keywords: 'game play learn khel padhai match rapid fire memory puzzle offline fun' },
  { id: 'quiz', title: 'Smart Quiz & CBT Mock', subtitle: '15 quiz modes & 700+ verified MCQs', category: 'Study', path: '/quiz', icon: HelpCircle, keywords: 'quiz mcq test practice mock board jee neet' },
  { id: 'exam-mode', title: 'Exam Mode & Formula Sheets', subtitle: 'Class 11–12 PCM formula sheets & PYQs', category: 'Study', path: '/quiz?tab=exam', icon: Target, keywords: 'exam mode formula sheets pyq model paper up board' },
  { id: 'scan', title: 'Scan Question (Photo Solver)', subtitle: '7-part step-by-step OCR solver', category: 'Tools', path: '/scan', icon: Camera, keywords: 'scan photo camera ocr homework math solver' },
  { id: 'doubt', title: 'Ask AI Doubt Teacher', subtitle: 'Detailed bilingual explanations', category: 'Tools', path: '/doubt', icon: BrainCircuit, keywords: 'doubt ask chat teacher question help' },
  { id: 'summarize', title: 'Notes Summarizer & PDF', subtitle: '9 summary modes with export', category: 'Tools', path: '/summarize', icon: FileText, keywords: 'summarize summary pdf notes chapter' },
  { id: 'diagrams', title: 'Study Diagrams (2D & 3D)', subtitle: 'Interactive 3D models & labeled charts', category: 'Tools', path: '/diagrams', icon: Layers, keywords: 'diagram 3d model flowchart biology science' },
  { id: 'voice-explain', title: 'Voice Explain', subtitle: 'Type any topic & listen to an audio lecture', category: 'Tools', path: '/voice-learning', icon: Volume2, keywords: 'voice explain audio lecture listen' },
  { id: 'voice-studio', title: 'AI Voice Studio', subtitle: 'Switch distinct teacher & persona voices', category: 'Tools', path: '/voice-studio', icon: AudioLines, keywords: 'voice studio persona speaker audio' },
  { id: 'translator', title: 'Translator', subtitle: 'Indian & global languages', category: 'Tools', path: '/translator', icon: Languages, keywords: 'translator hindi english language' },
  { id: 'pomodoro', title: 'Pomodoro & Timetable', subtitle: 'Focus timer, alarm & study routine', category: 'Planner', path: '/pomodoro', icon: Timer, keywords: 'pomodoro timer alarm schedule routine focus' },
  { id: 'current-affairs', title: 'Current Affairs & GK', subtitle: 'Live 2026 exams, CMs & static GK', category: 'Study', path: '/current-affairs', icon: Newspaper, keywords: 'current affairs gk news upsc ssc railway' },
  { id: 'notes', title: 'Saved Notes Library', subtitle: 'Review & organize saved notes', category: 'Planner', path: '/notes', icon: BookOpen, keywords: 'notes saved library bookmarks' },
  { id: 'certificates', title: 'Certificates', subtitle: 'QR-verified achievement awards', category: 'Progress', path: '/certificates', icon: Award, keywords: 'certificates awards qr badges' },
  { id: 'leaderboard', title: 'Leaderboard', subtitle: 'Top students & live XP ranks', category: 'Progress', path: '/leaderboard', icon: Trophy, keywords: 'leaderboard rank top students xp' },
  { id: 'plans', title: 'Plans & Membership', subtitle: 'Manage AI credits, Plus & Pro', category: 'Account', path: '/plans', icon: Crown, keywords: 'plans membership upgrade pro plus credits billing' },
  { id: 'settings', title: 'Settings & Preferences', subtitle: 'Language, profile, permissions & safety', category: 'Account', path: '/settings', icon: Settings, keywords: 'settings profile language theme permissions' },
  { id: 'privacy', title: 'Privacy & Safety Center', subtitle: 'Privacy Policy, Terms & Delete Account', category: 'Account', path: '/privacy', icon: Shield, keywords: 'privacy terms data safety delete account child safety play store' },
];

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS.slice(0, 10);
    return COMMANDS.filter((c) =>
      `${c.title} ${c.subtitle} ${c.category} ${c.keywords}`.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (results.length > 0 ? (i - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        navigate(results[activeIndex].path);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, isOpen, navigate, onClose, results]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-4"
        >
          <motion.div
            key="cmd-panel"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <Search size={18} className="text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to any tool, deck, exam mode, or setting..."
                aria-label="Quick search commands"
                className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick search"
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-[56vh] overflow-y-auto py-1.5">
              {results.length > 0 ? (
                results.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        navigate(item.path);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/45 text-blue-700 dark:text-blue-200'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          size={18}
                          className={active ? 'text-blue-600 dark:text-blue-400 shrink-0' : 'text-slate-400 shrink-0'}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{item.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-400 hidden sm:inline">
                          {item.category}
                        </span>
                        <ArrowRight size={14} className={active ? 'opacity-100' : 'opacity-30'} />
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching tool found for &ldquo;{query}&rdquo;
                </div>
              )}
            </div>

            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>Use ↑ ↓ to navigate · Enter to open</span>
              <span>Esc to close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
