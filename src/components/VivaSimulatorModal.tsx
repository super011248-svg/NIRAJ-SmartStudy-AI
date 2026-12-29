import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookmarkPlus,
  CheckCircle2,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  Sparkles,
  StopCircle,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import {
  fetchVivaScorecard,
  fetchVivaTurn,
  type VivaRubricScorecard,
  type VivaTurnInput,
} from '../lib/studyFeaturesApi';
import {
  loadVivaSessionsLocal,
  saveVivaSession,
  syncVivaSessionsFromCloud,
  type VivaSessionRecord,
} from '../lib/vivaSessionsStore';
import { addAutoFlashcards } from '../lib/flashcardsStore';
import { recordQuizWeakTopics } from '../lib/weakAreaStore';

interface VivaSimulatorModalProps {
  open: boolean;
  onClose: () => void;
}

type SpeechPhase = 'idle' | 'listening' | 'thinking' | 'speaking';

function getSpeechLangCode(lang: string): string {
  const lower = (lang || '').toLowerCase();
  if (lower.includes('hindi') || lower.includes('hinglish')) return 'hi-IN';
  if (lower.includes('bengali')) return 'bn-IN';
  if (lower.includes('tamil')) return 'ta-IN';
  if (lower.includes('telugu')) return 'te-IN';
  if (lower.includes('marathi')) return 'mr-IN';
  if (lower.includes('gujarati')) return 'gu-IN';
  if (lower.includes('kannada')) return 'kn-IN';
  if (lower.includes('malayalam')) return 'ml-IN';
  if (lower.includes('punjabi')) return 'pa-IN';
  return 'en-IN';
}

function pickFastBrowserVoice(langCode: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  const lower = langCode.toLowerCase();
  const base = lower.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === lower && /google|natural|neural/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase() === lower) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base) && /google|natural|neural/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    null
  );
}

export const VivaSimulatorModal: React.FC<VivaSimulatorModalProps> = ({ open, onClose }) => {
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { speakText, stopSpeaking } = useVoiceStudio();

  const [step, setStep] = useState<'setup' | 'active' | 'scorecard'>('setup');
  const [mode, setMode] = useState<'viva' | 'interview' | 'speaking'>('viva');
  const [topic, setTopic] = useState('Class 12 Physics — Electrostatics');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [language, setLanguage] = useState<string>(aiLanguage || 'English');
  const [withHints, setWithHints] = useState(true);
  const [speechRate, setSpeechRate] = useState<number>(1.15);

  const [history, setHistory] = useState<VivaTurnInput[]>([]);
  const [instantFeedback, setInstantFeedback] = useState('');
  const [currentHint, setCurrentHint] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [loadingTurn, setLoadingTurn] = useState(false);

  // Dual Voice Modes: single-shot Mic-to-Text + Hands-Free Continuous Live Talk
  const [listening, setListening] = useState(false);
  const [liveTalkOn, setLiveTalkOn] = useState(false);
  const [speechPhase, setSpeechPhase] = useState<SpeechPhase>('idle');
  const [liveInterimText, setLiveInterimText] = useState('');
  const [micWarning, setMicWarning] = useState<string | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [scoring, setScoring] = useState(false);
  const [scorecard, setScorecard] = useState<VivaRubricScorecard | null>(null);
  const [pastSessions, setPastSessions] = useState<VivaSessionRecord[]>(() =>
    loadVivaSessionsLocal(user?.uid)
  );
  const [toast, setToast] = useState<string | null>(null);

  // Refs for fresh state inside speech callbacks & robust cleanup
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const speakWatchdogRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const liveTranscriptRef = useRef<string>('');
  const speakTokenRef = useRef<number>(0);

  const openRef = useRef(open);
  const stepRef = useRef(step);
  const liveTalkOnRef = useRef(liveTalkOn);
  const loadingTurnRef = useRef(loadingTurn);
  const historyRef = useRef(history);
  const languageRef = useRef(language);
  const speechRateRef = useRef(speechRate);
  const topicRef = useRef(topic);
  const modeRef = useRef(mode);
  const difficultyRef = useRef(difficulty);
  const withHintsRef = useRef(withHints);

  openRef.current = open;
  stepRef.current = step;
  liveTalkOnRef.current = liveTalkOn;
  loadingTurnRef.current = loadingTurn;
  historyRef.current = history;
  languageRef.current = language;
  speechRateRef.current = speechRate;
  topicRef.current = topic;
  modeRef.current = mode;
  difficultyRef.current = difficulty;
  withHintsRef.current = withHints;

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (speakWatchdogRef.current !== null) {
      window.clearTimeout(speakWatchdogRef.current);
      speakWatchdogRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort?.();
        rec.stop?.();
      } catch {
        // ignore
      }
    }
    liveTranscriptRef.current = '';
    setListening(false);
    setLiveInterimText('');
  }, []);

  const stopFastSpeech = useCallback(() => {
    speakTokenRef.current += 1;
    if (speakWatchdogRef.current !== null) {
      window.clearTimeout(speakWatchdogRef.current);
      speakWatchdogRef.current = null;
    }
    stopSpeaking();
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }, [stopSpeaking]);

  // Pre-warm device TTS voices list so first reply speaks with zero delay
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // ignore
    }
  }, []);

  // Auto-scroll transcript to newest message
  useEffect(() => {
    if (step !== 'active') return;
    const el = chatScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [history, loadingTurn, liveInterimText, step]);

  useEffect(() => {
    if (!open) return;
    void syncVivaSessionsFromCloud(user).then(setPastSessions);
  }, [open, user]);

  useEffect(() => {
    if (!open || step !== 'active') return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [open, step]);

  useEffect(() => {
    if (!open) {
      setLiveTalkOn(false);
      liveTalkOnRef.current = false;
      setSpeechPhase('idle');
      stopFastSpeech();
      stopRecognition();
      clearTimers();
    }
  }, [open, stopFastSpeech, stopRecognition, clearTimers]);

  useEffect(() => {
    return () => {
      liveTalkOnRef.current = false;
      stopFastSpeech();
      stopRecognition();
      clearTimers();
    };
  }, [stopFastSpeech, stopRecognition, clearTimers]);

  const startLiveListeningRef = useRef<() => void>(() => {});

  const speakFast = useCallback(
    (text: string, onDone?: () => void) => {
      const cleaned = (text || '').replace(/[*#`_~]/g, '').trim();
      if (!cleaned) {
        setSpeechPhase('idle');
        onDone?.();
        return;
      }

      stopFastSpeech();
      const myToken = speakTokenRef.current;
      const langCode = getSpeechLangCode(languageRef.current);

      const finish = () => {
        if (speakTokenRef.current !== myToken) return;
        if (speakWatchdogRef.current !== null) {
          window.clearTimeout(speakWatchdogRef.current);
          speakWatchdogRef.current = null;
        }
        setSpeechPhase('idle');
        onDone?.();
      };

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        // Fallback to Voice Studio audio if browser SpeechSynthesis is missing
        setSpeechPhase('speaking');
        void speakText(cleaned, { language: languageRef.current, onEnd: finish });
        return;
      }

      try {
        const utter = new SpeechSynthesisUtterance(cleaned);
        utter.lang = langCode;
        const chosenVoice = pickFastBrowserVoice(langCode);
        if (chosenVoice) utter.voice = chosenVoice;
        utter.rate = Math.min(1.6, Math.max(0.85, speechRateRef.current));
        utter.pitch = 1.02;
        utter.onstart = () => {
          if (speakTokenRef.current !== myToken) return;
          setSpeechPhase('speaking');
        };
        utter.onend = finish;
        utter.onerror = finish;

        setSpeechPhase('speaking');
        window.speechSynthesis.speak(utter);

        // Safety watchdog in case a mobile WebView drops the `onend` event
        const estimatedMs = Math.max(
          4500,
          Math.min(22000, Math.round((cleaned.length / 10) * 1000 / Math.max(0.85, speechRateRef.current)) + 3000)
        );
        speakWatchdogRef.current = window.setTimeout(finish, estimatedMs);
      } catch {
        finish();
      }
    },
    [speakText, stopFastSpeech]
  );

  const submitAnswerInternal = useCallback(
    async (textToSend: string, fromLiveLoop: boolean) => {
      const answer = textToSend.trim();
      if (!answer || loadingTurnRef.current) return;

      stopFastSpeech();
      if (fromLiveLoop) stopRecognition();

      const updatedHistory: VivaTurnInput[] = [...historyRef.current, { role: 'student', text: answer }];
      historyRef.current = updatedHistory;
      setHistory(updatedHistory);
      setTypedAnswer('');
      setLiveInterimText('');
      setShowHint(false);
      setLoadingTurn(true);
      loadingTurnRef.current = true;
      setSpeechPhase('thinking');

      try {
        const turn = await fetchVivaTurn({
          mode: modeRef.current,
          topic: topicRef.current.trim(),
          difficulty: difficultyRef.current,
          language: languageRef.current,
          withHints: withHintsRef.current,
          history: updatedHistory,
          studentAnswer: answer,
        });
        if (!openRef.current || stepRef.current !== 'active') return;

        const nextHist: VivaTurnInput[] = [...updatedHistory, { role: 'examiner', text: turn.examinerReply }];
        historyRef.current = nextHist;
        setHistory(nextHist);
        setInstantFeedback(turn.instantFeedback);
        setCurrentHint(turn.translatedHint);
        setLoadingTurn(false);
        loadingTurnRef.current = false;

        // Instant zero-wait spoken reply; auto-rearms mic when Live Talk is ON
        speakFast(turn.examinerReply, () => {
          if (openRef.current && stepRef.current === 'active' && liveTalkOnRef.current) {
            restartTimerRef.current = window.setTimeout(() => {
              if (openRef.current && stepRef.current === 'active' && liveTalkOnRef.current && !loadingTurnRef.current) {
                startLiveListeningRef.current();
              }
            }, 220);
          }
        });
      } catch (err: any) {
        setLoadingTurn(false);
        loadingTurnRef.current = false;
        setSpeechPhase('idle');
        setMicWarning(err?.message || 'Reply failed — please try again.');
        if (openRef.current && stepRef.current === 'active' && liveTalkOnRef.current) {
          restartTimerRef.current = window.setTimeout(() => {
            if (openRef.current && stepRef.current === 'active' && liveTalkOnRef.current && !loadingTurnRef.current) {
              startLiveListeningRef.current();
            }
          }, 900);
        }
      }
    },
    [speakFast, stopFastSpeech, stopRecognition]
  );

  const startLiveListening = useCallback(() => {
    if (!openRef.current || stepRef.current !== 'active' || !liveTalkOnRef.current) return;
    if (loadingTurnRef.current) return;

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setLiveTalkOn(false);
      liveTalkOnRef.current = false;
      setMicWarning('Live voice recognition is unavailable on this browser. Use typed answers below.');
      return;
    }

    stopRecognition();
    try {
      const rec = new SpeechRec();
      rec.lang = getSpeechLangCode(languageRef.current);
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let committed = '';
      liveTranscriptRef.current = '';

      rec.onresult = (e: any) => {
        if (!liveTalkOnRef.current) return;
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const piece = String(e.results[i]?.[0]?.transcript || '');
          if (e.results[i].isFinal) {
            committed = `${committed} ${piece}`.trim();
          } else {
            interim = `${interim} ${piece}`.trim();
          }
        }
        const combined = `${committed} ${interim}`.trim();
        liveTranscriptRef.current = combined;
        setLiveInterimText(combined);

        if (silenceTimerRef.current !== null) {
          window.clearTimeout(silenceTimerRef.current);
        }
        if (combined.length >= 2) {
          // Auto-send quickly after student finishes speaking (~1.05s natural pause)
          silenceTimerRef.current = window.setTimeout(() => {
            const finalText = liveTranscriptRef.current.trim();
            if (finalText && liveTalkOnRef.current && !loadingTurnRef.current) {
              stopRecognition();
              void submitAnswerInternal(finalText, true);
            }
          }, 1050);
        }
      };

      rec.onerror = (ev: any) => {
        const errCode = String(ev?.error || '');
        if (errCode === 'no-speech' || errCode === 'aborted') {
          return;
        }
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setLiveTalkOn(false);
          liveTalkOnRef.current = false;
          stopRecognition();
          setSpeechPhase('idle');
          setMicWarning('Microphone permission denied. Allow mic access or use text input below.');
          return;
        }
        setListening(false);
      };

      rec.onend = () => {
        if (!liveTalkOnRef.current || !openRef.current || stepRef.current !== 'active') {
          setListening(false);
          return;
        }
        const pending = liveTranscriptRef.current.trim();
        if (pending && !loadingTurnRef.current) {
          liveTranscriptRef.current = '';
          setListening(false);
          void submitAnswerInternal(pending, true);
          return;
        }
        // Silently keep Live Talk listening if examiner is not speaking/thinking
        if (!loadingTurnRef.current) {
          setListening(false);
          restartTimerRef.current = window.setTimeout(() => {
            if (
              openRef.current &&
              stepRef.current === 'active' &&
              liveTalkOnRef.current &&
              !loadingTurnRef.current &&
              recognitionRef.current === null
            ) {
              startLiveListeningRef.current();
            }
          }, 260);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      setSpeechPhase('listening');
      setMicWarning(null);
    } catch {
      setLiveTalkOn(false);
      liveTalkOnRef.current = false;
      setSpeechPhase('idle');
      setMicWarning('Could not start Live Talk microphone. You can still type or tap Mic below.');
    }
  }, [stopRecognition, submitAnswerInternal]);

  startLiveListeningRef.current = startLiveListening;

  const toggleLiveTalk = useCallback(() => {
    if (liveTalkOnRef.current) {
      setLiveTalkOn(false);
      liveTalkOnRef.current = false;
      stopRecognition();
      stopFastSpeech();
      setSpeechPhase('idle');
      return;
    }
    stopFastSpeech();
    setLiveTalkOn(true);
    liveTalkOnRef.current = true;
    setMicWarning(null);
    startLiveListening();
  }, [startLiveListening, stopFastSpeech, stopRecognition]);

  const handleInterruptAndSpeak = useCallback(() => {
    stopFastSpeech();
    if (!liveTalkOnRef.current) {
      setLiveTalkOn(true);
      liveTalkOnRef.current = true;
    }
    startLiveListening();
  }, [startLiveListening, stopFastSpeech]);

  if (!open) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleStart = async (startInLiveTalk: boolean) => {
    if (!topic.trim()) return;
    stopFastSpeech();
    stopRecognition();
    setHistory([]);
    historyRef.current = [];
    setInstantFeedback('');
    setCurrentHint('');
    setShowHint(false);
    setElapsedSec(0);
    setScorecard(null);
    setMicWarning(null);
    setLiveInterimText('');
    setLiveTalkOn(startInLiveTalk);
    liveTalkOnRef.current = startInLiveTalk;
    setStep('active');
    stepRef.current = 'active';
    setLoadingTurn(true);
    loadingTurnRef.current = true;
    setSpeechPhase('thinking');

    try {
      const turn = await fetchVivaTurn({
        mode,
        topic: topic.trim(),
        difficulty,
        language,
        withHints,
        history: [],
      });
      if (!openRef.current || stepRef.current !== 'active') return;

      const initHist: VivaTurnInput[] = [{ role: 'examiner', text: turn.examinerReply }];
      historyRef.current = initHist;
      setHistory(initHist);
      setCurrentHint(turn.translatedHint);
      setLoadingTurn(false);
      loadingTurnRef.current = false;

      speakFast(turn.examinerReply, () => {
        if (openRef.current && stepRef.current === 'active' && liveTalkOnRef.current) {
          restartTimerRef.current = window.setTimeout(() => {
            if (openRef.current && stepRef.current === 'active' && liveTalkOnRef.current && !loadingTurnRef.current) {
              startLiveListeningRef.current();
            }
          }, 220);
        }
      });
    } catch (err: any) {
      setLoadingTurn(false);
      loadingTurnRef.current = false;
      setSpeechPhase('idle');
      setMicWarning(err?.message || 'Could not start examiner turn. Try sending a typed answer.');
    }
  };

  const handleSubmitAnswer = async (textToSend?: string) => {
    const answer = (textToSend ?? typedAnswer).trim();
    if (!answer || loadingTurn) return;
    await submitAnswerInternal(answer, false);
  };

  // Single-shot Mic-to-Text mode (puts spoken words live into the text input so user can review/send or auto-send)
  const toggleSingleMic = () => {
    if (liveTalkOn) {
      setLiveTalkOn(false);
      liveTalkOnRef.current = false;
    }
    if (listening) {
      stopRecognition();
      setSpeechPhase('idle');
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicWarning('Voice input is unavailable on this browser. Type your answer below to continue smoothly.');
      return;
    }
    stopFastSpeech();
    try {
      const rec = new SpeechRec();
      rec.lang = getSpeechLangCode(language);
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      let latestFinal = '';
      rec.onresult = (e: any) => {
        let interim = '';
        for (let i = 0; i < e.results.length; i++) {
          const piece = String(e.results[i]?.[0]?.transcript || '');
          if (e.results[i].isFinal) {
            latestFinal = `${latestFinal} ${piece}`.trim();
          } else {
            interim = `${interim} ${piece}`.trim();
          }
        }
        const liveText = `${latestFinal} ${interim}`.trim();
        setTypedAnswer(liveText);
      };
      rec.onerror = () => {
        setListening(false);
        setSpeechPhase('idle');
        setMicWarning('Microphone permission denied or noisy. Allow mic access or use typed answers below.');
      };
      rec.onend = () => {
        setListening(false);
        setSpeechPhase('idle');
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      setSpeechPhase('listening');
      setMicWarning(null);
    } catch {
      setMicWarning('Could not start microphone. Type your answer below.');
    }
  };

  const handleEndAndScore = async () => {
    setLiveTalkOn(false);
    liveTalkOnRef.current = false;
    stopFastSpeech();
    stopRecognition();
    clearTimers();
    setSpeechPhase('idle');
    setScoring(true);
    setStep('scorecard');
    try {
      const card = await fetchVivaScorecard({
        mode,
        topic: topic.trim(),
        difficulty,
        language,
        transcript: history,
      });
      setScorecard(card);
      const saved = await saveVivaSession(user, {
        mode,
        topic: topic.trim(),
        difficulty,
        language,
        durationSec: elapsedSec,
        turnCount: history.filter((t) => t.role === 'student').length,
        scorecard: card,
      });
      setPastSessions((prev) => [saved, ...prev].slice(0, 20));
      speakFast(card.recapScript);
    } catch (err: any) {
      setMicWarning(err?.message || 'Could not compute rubric scorecard.');
    } finally {
      setScoring(false);
    }
  };

  const handleSendWeakTopics = () => {
    if (!scorecard || scorecard.weakTopics.length === 0) return;
    const subj = topic.trim().split('—')[0].trim() || 'Viva';
    scorecard.weakTopics.forEach((wt) => {
      recordQuizWeakTopics({
        user,
        subject: subj,
        topic: wt,
        totalQuestions: 1,
        correctCount: 0,
        missed: [
          {
            question: `Viva oral check: ${wt}`,
            correctAnswer:
              scorecard.improvements[0] ||
              `Structure your definition, formula/rule, and 1 example of ${wt}.`,
          },
        ],
      });
    });
    addAutoFlashcards({
      sourceType: 'manual',
      user,
      cards: scorecard.weakTopics.map((wt) => ({
        subject: subj,
        front: `Viva Concept to Strengthen: ${wt}`,
        back:
          scorecard.improvements[0] ||
          `Structure your definition, formula/rule, and 1 example of ${wt}.`,
      })),
    });
    setToast('Weak concepts sent to Weak-Area Coach & Flashcards!');
    window.setTimeout(() => setToast(null), 3200);
  };

  const levelBadgeCls = (lvl: string) => {
    if (lvl === 'Strong') {
      return 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
    }
    if (lvl === 'Developing') {
      return 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800';
    }
    return 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800';
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
              Live Oral Exam &amp; Viva Simulator
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Fast Hands-Free Live Talk + Mic-to-Text chat with instant voice replies
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {step === 'active' && (
              <>
                <span data-no-translate="true" translate="no" className="notranslate px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                  {language}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
                  {formatTimer(elapsedSec)}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Viva Simulator"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {toast && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 size={15} />
              <span>{toast}</span>
            </div>
          )}

          {step === 'setup' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['viva', 'Board Viva'],
                    ['interview', 'Interview'],
                    ['speaking', 'Speaking'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`min-h-[46px] rounded-xl border text-xs font-bold transition-colors ${
                      mode === m
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Topic</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Electrostatics, DBMS Interview, Daily Spoken English"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span>Difficulty</span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="easy">Easy · Friendly</option>
                    <option value="medium">Medium · Exam Level</option>
                    <option value="hard">Hard · Panel Grilling</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span>Language</span>
                  <select
                    data-no-translate="true"
                    value={language}
                    onChange={(e) => {
                      const nextLang = e.target.value;
                      setLanguage(nextLang);
                      languageRef.current = nextLang;
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Hinglish">Hinglish</option>
                  </select>
                </label>
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2">
                  <Languages size={15} className="text-sky-500" />
                  Enable Translated Hints during Viva
                </span>
                <input
                  type="checkbox"
                  checked={withHints}
                  onChange={(e) => setWithHints(e.target.checked)}
                  className="w-4 h-4 accent-sky-600"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleStart(true)}
                  className="min-h-[48px] w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Phone size={16} />
                  <span>Start Live Talk (Hands-Free)</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleStart(false)}
                  className="min-h-[48px] w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Mic size={16} />
                  <span>Start Mic-to-Text Viva</span>
                </button>
              </div>

              {pastSessions.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Recent Scorecards</p>
                  <div className="space-y-1.5">
                    {pastSessions.slice(0, 3).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">{s.topic}</span>
                        <span className={`shrink-0 px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums ${levelBadgeCls(s.scorecard.levelLabel)}`}>
                          {s.scorecard.overallScore}/100 · {s.scorecard.levelLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'active' && (
            <div className="space-y-3">
              {/* Hands-Free Live Talk Control Bar + Speed Selector */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/50 p-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={toggleLiveTalk}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                      liveTalkOn
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-400'
                    }`}
                  >
                    {liveTalkOn ? (
                      <>
                        <PhoneOff size={14} />
                        <span>Live Talk ON</span>
                      </>
                    ) : (
                      <>
                        <Phone size={14} />
                        <span>Enable Live Talk</span>
                      </>
                    )}
                  </button>

                  {speechPhase === 'speaking' && (
                    <button
                      type="button"
                      onClick={handleInterruptAndSpeak}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Mic size={13} />
                      <span>Interrupt</span>
                    </button>
                  )}

                  <span
                    className={`text-[11px] font-semibold truncate ${
                      speechPhase === 'listening'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : speechPhase === 'thinking'
                          ? 'text-sky-600 dark:text-sky-400'
                          : speechPhase === 'speaking'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {speechPhase === 'listening'
                      ? liveTalkOn
                        ? '● Listening (auto-sends)...'
                        : '● Listening...'
                      : speechPhase === 'thinking'
                        ? 'Replying...'
                        : speechPhase === 'speaking'
                          ? 'Speaking...'
                          : liveTalkOn
                            ? 'Ready'
                            : 'Text + Mic mode'}
                  </span>
                </div>

                {/* Instant Voice Speed Selector */}
                <div className="inline-flex items-center gap-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 shrink-0">
                  {[
                    { label: '1×', val: 1.0 },
                    { label: '1.2×', val: 1.2 },
                    { label: '1.4×', val: 1.4 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setSpeechRate(opt.val)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                        Math.abs(speechRate - opt.val) < 0.08
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {micWarning && (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                  {micWarning}
                </div>
              )}

              {instantFeedback && (
                <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                  <span className="font-bold">Coach Tip: </span>
                  <span data-no-translate="true" translate="no">{instantFeedback}</span>
                </div>
              )}

              {/* Chat transcript (AI reply appears immediately in text + speaks right away) */}
              <div ref={chatScrollRef} className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {history.map((turn, idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                      turn.role === 'examiner'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white mr-6'
                        : 'bg-sky-600 text-white ml-6'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                        {turn.role === 'examiner' ? 'Examiner' : 'You'}
                      </span>
                      {turn.role === 'examiner' && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => speakFast(turn.text)}
                            title="Fast instant replay"
                            aria-label="Replay question fast"
                            className="p-1 rounded-lg hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                          >
                            <Volume2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              stopFastSpeech();
                              setSpeechPhase('speaking');
                              void speakText(turn.text, {
                                language,
                                onEnd: () => setSpeechPhase('idle'),
                              });
                            }}
                            title="Play in Voice Studio voice"
                            aria-label="Play in Voice Studio voice"
                            className="p-1 rounded-lg hover:bg-slate-200/80 dark:hover:bg-slate-700 text-sky-600 dark:text-sky-400 transition-colors"
                          >
                            <Sparkles size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                    <div data-no-translate="true" translate="no" className="notranslate">
                      {turn.text}
                    </div>
                  </div>
                ))}

                {/* Live spoken caption while talking in Hands-Free Live Talk */}
                {liveTalkOn && liveInterimText && (
                  <div className="rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300/70 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 ml-6">
                    <span className="block text-[10px] font-bold uppercase tracking-wider opacity-75 mb-0.5">
                      Speaking Live...
                    </span>
                    <span data-no-translate="true" translate="no" className="notranslate">
                      {liveInterimText}
                    </span>
                  </div>
                )}

                {loadingTurn && (
                  <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                    <Loader2 size={14} className="animate-spin" />
                    <span>Examiner is replying...</span>
                  </div>
                )}
              </div>

              {withHints && currentHint && (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400"
                  >
                    <Languages size={13} />
                    <span>{showHint ? 'Hide Translated Hint' : 'Need Hint (Translated)'}</span>
                  </button>
                  {showHint && (
                    <p data-no-translate="true" translate="no" className="notranslate text-xs px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800 text-slate-700 dark:text-slate-200">
                      {currentHint}
                    </p>
                  )}
                </div>
              )}

              {/* Classic Mic-to-Text + Typing Controls (always available alongside Live Talk!) */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSubmitAnswer();
                  }}
                  placeholder="Speak with mic (fills live) or type your answer..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleSubmitAnswer()}
                  disabled={loadingTurn || !typedAnswer.trim()}
                  aria-label="Send Answer"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white flex items-center justify-center disabled:opacity-50"
                >
                  <Send size={16} />
                </button>
                <button
                  type="button"
                  onClick={toggleSingleMic}
                  aria-label={listening && !liveTalkOn ? 'Stop Mic' : 'Mic to Text'}
                  title="Mic-to-Text (edit before sending)"
                  className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-white ${
                    listening && !liveTalkOn
                      ? 'bg-red-600 animate-pulse'
                      : 'bg-slate-900 dark:bg-emerald-600'
                  }`}
                >
                  {listening && !liveTalkOn ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
              </div>

              <div className="pt-2 flex justify-between items-center gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setLiveTalkOn(false);
                    liveTalkOnRef.current = false;
                    stopFastSpeech();
                    stopRecognition();
                    clearTimers();
                    setSpeechPhase('idle');
                    setStep('setup');
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Change Topic
                </button>
                <button
                  type="button"
                  disabled={history.length < 2}
                  onClick={() => void handleEndAndScore()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <StopCircle size={14} />
                  <span>End &amp; Score Viva</span>
                </button>
              </div>
            </div>
          )}

          {step === 'scorecard' && (
            <div className="space-y-4">
              {scoring ? (
                <div className="py-10 text-center space-y-2">
                  <Loader2 size={28} className="mx-auto text-sky-500 animate-spin" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Evaluating Clarity, Accuracy, Vocabulary &amp; Confidence...
                  </p>
                </div>
              ) : scorecard ? (
                <>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-sky-600 text-white flex items-center justify-center font-bold text-lg tabular-nums">
                        {scorecard.overallScore}
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Rubric Scorecard</p>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                          <Award size={16} className="text-amber-500" />
                          <span>{scorecard.levelLabel}</span>
                        </h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakFast(scorecard.recapScript)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Volume2 size={14} />
                      <span>Hear Recap</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {scorecard.criteria.map((c) => (
                      <div key={c.key} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-800 dark:text-slate-100">{c.label}</span>
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] tabular-nums ${levelBadgeCls(c.level)}`}>
                            {c.score} · {c.level}
                          </span>
                        </div>
                        <p data-no-translate="true" translate="no" className="notranslate text-[11px] text-slate-500 dark:text-slate-400">{c.feedback}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 space-y-1">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">● Strengths</p>
                      {scorecard.strengths.map((s, i) => (
                        <p key={i} data-no-translate="true" translate="no" className="notranslate text-slate-700 dark:text-slate-200">• {s}</p>
                      ))}
                    </div>
                    <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 space-y-1">
                      <p className="font-bold text-amber-800 dark:text-amber-300">▲ Improvements</p>
                      {scorecard.improvements.map((s, i) => (
                        <p key={i} data-no-translate="true" translate="no" className="notranslate text-slate-700 dark:text-slate-200">• {s}</p>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {scorecard.weakTopics.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSendWeakTopics}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <BookmarkPlus size={14} />
                        <span>Send Weak Points to Coach &amp; Flashcards</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setStep('setup')}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    >
                      Practice Another Viva
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
