import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Volume2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  BookOpen,
  Sparkles,
  RefreshCw,
  ArrowLeft,
  Copy,
  Check,
  Save,
  User,
  Globe2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { generateVoiceExplanation, generateSpeechResult } from '../lib/gemini';
import { useNavigate } from 'react-router-dom';
import { SmartMic } from './SmartMic';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { saveStudyNote, recordDailyActivity } from '../lib/studyUtils';
import { getSpeechCodeForLanguage } from '../lib/translationLanguages';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { useVoiceStudio } from '../lib/VoiceStudioContext';

interface VoiceNote {
  title: string;
  content: string;
  lang: string;
}

const QUICK_VOICE_LANGS = ['Hindi', 'Hinglish', 'English'] as const;

export const VoiceLearning: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { selectedVoice, effectivePlaybackVoice, preferences: voicePrefs } = useVoiceStudio();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentNote, setCurrentNote] = useState(0);
  const [topicInput, setTopicInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [voiceLang, setVoiceLang] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('niraj_voice_explain_lang');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || 'Hindi';
  });
  const updateVoiceLang = useCallback((nextLang: string) => {
    const clean = nextLang.trim() || 'Hindi';
    setVoiceLang(clean);
    try {
      localStorage.setItem('niraj_voice_explain_lang', clean);
    } catch {}
  }, []);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playRequestIdRef = useRef(0);

  const [notes, setNotes] = useState<VoiceNote[]>([
    {
      title: 'Dr. A.P.J. Abdul Kalam',
      content:
        'डॉ. ए.पी.जे. अब्दुल कलाम भारत के महान वैज्ञानिक और ग्यारहवें राष्ट्रपति थे। उन्हें मिसाइल मैन ऑफ इंडिया कहा जाता है। उनकी सबसे बड़ी विशेषता उनकी सादगी, कड़ी मेहनत और बच्चों व छात्रों के प्रति गहरा प्रेम था। उन्होंने अग्नि और पृथ्वी जैसी मिसाइलों के विकास में मुख्य भूमिका निभाई। वे हमेशा बड़े सपने देखने और उन्हें पूरा करने के लिए निरंतर प्रयास करने की प्रेरणा देते थे।',
      lang: 'hindi',
    },
    {
      title: 'Photosynthesis (Hindi)',
      content:
        'प्रकाश संश्लेषण वह प्रक्रिया है जिसके द्वारा हरे पौधे सूर्य के प्रकाश का उपयोग करके कार्बन डाइऑक्साइड और पानी से भोजन बनाते हैं। यह पृथ्वी पर जीवन के लिए बहुत महत्वपूर्ण है क्योंकि इससे हमें ऑक्सीजन मिलती है।',
      lang: 'hindi',
    },
    {
      title: "Newton's Laws (English)",
      content:
        "Newton's First Law states that an object will remain at rest or in uniform motion in a straight line unless acted upon by an external force. It is also known as the law of inertia.",
      lang: 'english',
    },
    {
      title: 'Cell Structure (Hindi)',
      content:
        'कोशिका जीवन की सबसे छोटी और बुनियादी इकाई है। सभी जीवित प्राणी कोशिकाओं से बने होते हैं। कोशिका के अंदर केंद्रक, माइटोकॉन्ड्रिया और अन्य अंग होते हैं जो मिलकर शरीर को ऊर्जा और जीवन देते हैं।',
      lang: 'hindi',
    },
  ]);

  const stopPlayback = useCallback(() => {
    playRequestIdRef.current += 1;

    if (audioElementRef.current) {
      try {
        audioElementRef.current.pause();
        audioElementRef.current.src = '';
      } catch {
        // Ignore cleanup errors
      }
      audioElementRef.current = null;
    }

    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {
        // Already stopped
      }
      audioSourceRef.current = null;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) {
      window.speechSynthesis.cancel();
    }

    setIsPlaying(false);
    setIsLoadingAudio(false);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, [stopPlayback]);

  const stripMarkdown = (text: string) => {
    if (typeof text !== 'string') return '';
    return text.replace(/[*#_~`>]/g, '').replace(/\[.*?\]\(.*?\)/g, '').trim();
  };

  const normalizeSpokenPronunciation = (text: string, lang: string) => {
    const lower = lang.toLowerCase();
    let spoken = text
      .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}]/gu, ' ')
      .replace(/[\uFE0E\uFE0F\u200D\u20E3\u2600-\u27BF]/g, ' ')
      .replace(/निरा[जज़]/g, 'नीरज')
      .replace(/नीरा[जज़]/g, 'नीरज');
    if (lower === 'hindi' || lower === 'hinglish' || /[\u0900-\u097F]/.test(spoken)) {
      spoken = spoken
        .replace(/\bNIRAJ\s+Smart\s*Study\s+AI\b/gi, 'नीरज स्मार्ट स्टडी ए आई')
        .replace(/\bNIRAJ\s+AI\b/gi, 'नीरज ए आई')
        .replace(/\bNIRAJ\b/gi, 'नीरज');
    } else {
      spoken = spoken.replace(/\bNIRAJ\b/gi, 'Neeraj');
    }
    return spoken.replace(/\s+/g, ' ').trim();
  };

  const speakWithBrowserFallback = useCallback(
    (cleanText: string, lang: string, requestId: number) => {
      if (playRequestIdRef.current !== requestId) return;
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        setIsPlaying(false);
        setIsLoadingAudio(false);
        return;
      }
      const spokenText = normalizeSpokenPronunciation(cleanText, lang);
      const utterance = new SpeechSynthesisUtterance(spokenText);
      const targetLang =
        lang.toLowerCase() === 'hinglish' ? 'hi-IN' : getSpeechCodeForLanguage(lang);
      const baseCode = targetLang.split('-')[0].toLowerCase();
      utterance.lang = targetLang;
      const voices = window.speechSynthesis.getVoices();
      const matchingVoice =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(baseCode));
      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }
      utterance.rate = voicePrefs.speechSpeed || 1.0;
      utterance.pitch = voicePrefs.pitch || 1.0;
      utterance.onstart = () => {
        if (playRequestIdRef.current === requestId) {
          setIsLoadingAudio(false);
          setIsPlaying(true);
        }
      };
      utterance.onend = () => {
        if (playRequestIdRef.current === requestId) {
          setIsPlaying(false);
          setIsLoadingAudio(false);
        }
      };
      utterance.onerror = () => {
        if (playRequestIdRef.current === requestId) {
          setIsPlaying(false);
          setIsLoadingAudio(false);
        }
      };
      setIsLoadingAudio(false);
      setIsPlaying(true);
      window.speechSynthesis.speak(utterance);
    },
    [voicePrefs.speechSpeed, voicePrefs.pitch]
  );

  const playText = useCallback(
    async (text: string, lang: string) => {
      const cleanText = normalizeSpokenPronunciation(stripMarkdown(text), lang);
      if (!cleanText) return;

      stopPlayback();
      const requestId = playRequestIdRef.current;
      setIsLoadingAudio(true);

      try {
        const speechResult = await generateSpeechResult(
          cleanText,
          effectivePlaybackVoice.geminiVoiceName || 'Puck',
          effectivePlaybackVoice.ttsStyle,
          {
            voiceId: effectivePlaybackVoice.id,
            gender: effectivePlaybackVoice.gender,
          }
        );
        if (playRequestIdRef.current !== requestId) return;

        const base64Audio = speechResult.audio;
        if (!base64Audio) {
          speakWithBrowserFallback(cleanText, lang, requestId);
          return;
        }

        const sanitizedBase64 = base64Audio
          .replace(/^data:audio\/[\w.+-]+;base64,/, '')
          .replace(/\s/g, '');

        // Try native WAV Audio playback first (Gemini 3.8 unary TTS returns complete audio/wav)
        try {
          const audio = new Audio(`data:audio/wav;base64,${sanitizedBase64}`);
          audio.playbackRate = voicePrefs.speechSpeed || 1.0;
          audioElementRef.current = audio;

          audio.onended = () => {
            if (playRequestIdRef.current === requestId) {
              setIsPlaying(false);
              audioElementRef.current = null;
            }
          };

          await audio.play();
          if (playRequestIdRef.current !== requestId) {
            audio.pause();
            return;
          }
          setIsLoadingAudio(false);
          setIsPlaying(true);
          return;
        } catch {
          audioElementRef.current = null;
        }

        // Fallback: WebAudio decode or raw 24kHz PCM16 decode
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
          audioContextRef.current = new (window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        }
        const audioContext = audioContextRef.current;
        if (audioContext.state === 'suspended') {
          await audioContext.resume();
        }

        const binaryString = window.atob(sanitizedBase64);
        const audioData = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          audioData[i] = binaryString.charCodeAt(i);
        }

        let audioBuffer: AudioBuffer;
        try {
          audioBuffer = await audioContext.decodeAudioData(audioData.buffer.slice(0));
        } catch {
          const numSamples = Math.floor(audioData.buffer.byteLength / 2);
          const pcm16 = new Int16Array(audioData.buffer, 0, numSamples);
          audioBuffer = audioContext.createBuffer(1, numSamples, 24000);
          const channelData = audioBuffer.getChannelData(0);
          for (let i = 0; i < numSamples; i++) {
            channelData[i] = pcm16[i] / 32768;
          }
        }

        if (playRequestIdRef.current !== requestId) return;

        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContext.destination);
        source.onended = () => {
          if (playRequestIdRef.current === requestId) {
            setIsPlaying(false);
            audioSourceRef.current = null;
          }
        };
        audioSourceRef.current = source;
        setIsLoadingAudio(false);
        setIsPlaying(true);
        source.start(0);
      } catch (err) {
        console.error('TTS playback failed, falling back to browser speech:', err);
        speakWithBrowserFallback(cleanText, lang, requestId);
      }
    },
    [stopPlayback, speakWithBrowserFallback, effectivePlaybackVoice, voicePrefs.speechSpeed]
  );

  const togglePlay = () => {
    if (isPlaying || isLoadingAudio) {
      stopPlayback();
    } else {
      const active = notes[currentNote];
      if (active) {
        playText(active.content, active.lang);
      }
    }
  };

  const handleExplainTopic = async (overrideTopic?: string) => {
    const queryText = (overrideTopic !== undefined ? overrideTopic : topicInput).trim();
    if (!queryText || loading) return;

    stopPlayback();
    setLoading(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const rawExplanation = await generateVoiceExplanation(queryText, voiceLang);
      const explanation =
        voiceLang.toLowerCase() === 'hindi'
          ? rawExplanation
              .replace(/निरा[जज़]/g, 'नीरज')
              .replace(/नीरा[जज़]/g, 'नीरज')
              .replace(/\bNIRAJ\s+AI\b/gi, 'नीरज AI')
              .replace(/\bNIRAJ\b/gi, 'नीरज')
          : rawExplanation.replace(/निरा[जज़]/g, 'नीरज').replace(/नीरा[जज़]/g, 'नीरज');
      const newNote: VoiceNote = {
        title: queryText,
        content: explanation,
        lang: voiceLang,
      };
      setNotes((prev) => [newNote, ...prev]);
      setCurrentNote(0);
      setTopicInput('');
      recordDailyActivity(user).catch(() => {});
      // Immediately speak the new explanation aloud
      playText(explanation, voiceLang);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to generate explanation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectNote = (idx: number, autoPlay = true) => {
    setCurrentNote(idx);
    setSaveSuccess(false);
    setSaveError(null);
    const target = notes[idx];
    if (autoPlay && target) {
      playText(target.content, target.lang);
    } else {
      stopPlayback();
    }
  };

  const handleCopy = () => {
    const active = notes[currentNote];
    if (!active) return;
    navigator.clipboard.writeText(`${active.title}\n\n${active.content}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToNotes = async () => {
    const active = notes[currentNote];
    if (!active || saving) return;
    setSaving(true);
    setSaveSuccess(false);
    setSaveError(null);
    try {
      await saveStudyNote({
        user,
        title: `Voice Explain: ${active.title}`,
        content: active.content,
        subject: 'Voice Explain',
        tags: ['Voice Explain', 'Audio'],
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      console.error('Failed to save voice note:', err);
      setSaveError(err?.message || 'Note save nahi ho paya. Kripya dobara try karein.');
    } finally {
      setSaving(false);
    }
  };

  const quickExamples = [
    'Dr. APJ Abdul Kalam',
    'Niraj Kumar Kannaujiya',
    'Albert Einstein',
    'Black Hole',
    'Swami Vivekananda',
  ];

  const activeNote = notes[currentNote];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/')}
          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
        <div className="flex-1 text-center pr-10">
          <h2 className="text-2xl sm:text-3xl font-black mb-1">Voice Explain Mode</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Kuchh bhi likhein — koi topic ya kisi ka naam — AI voice mein sab kuchh batayega
          </p>
        </div>
      </div>

      {/* Input Card */}
      <div className="bg-white dark:bg-[#1e1e1e] p-5 sm:p-6 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-black text-xs uppercase tracking-widest flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-500" /> Explain Any Topic or Name
          </h4>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
              {QUICK_VOICE_LANGS.map((langOption) => {
                const isActive = voiceLang.toLowerCase() === langOption.toLowerCase();
                return (
                  <button
                    key={langOption}
                    type="button"
                    onClick={() => {
                      updateVoiceLang(langOption);
                    }}
                    className={`px-3 py-1 text-[10px] font-bold uppercase rounded-md transition-all ${
                      isActive
                        ? 'bg-white dark:bg-gray-700 shadow-sm text-blue-600 dark:text-blue-400'
                        : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
                    }`}
                  >
                    {langOption}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowLangPicker(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                !QUICK_VOICE_LANGS.some((q) => q.toLowerCase() === voiceLang.toLowerCase())
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50'
              }`}
            >
              <Globe2 size={13} />
              <span>
                {!QUICK_VOICE_LANGS.some((q) => q.toLowerCase() === voiceLang.toLowerCase())
                  ? voiceLang
                  : 'More Languages'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleExplainTopic()}
            placeholder="Kisi ka naam ya koi bhi topic likhein (e.g. Mahatma Gandhi, Gravity...)"
            className="flex-1 px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm"
          />
          <SmartMic onResult={(text) => setTopicInput((prev) => `${prev} ${text}`.trim())} />
          <button
            onClick={() => handleExplainTopic()}
            disabled={!topicInput.trim() || loading}
            className="px-5 bg-blue-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 transition-all disabled:opacity-50 shrink-0"
          >
            {loading ? <RefreshCw size={18} className="animate-spin" /> : <Volume2 size={18} />}
            <span className="hidden sm:inline">{loading ? 'Thinking...' : 'Explain & Speak'}</span>
          </button>
        </div>

        {/* Quick Examples */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <User size={12} /> Try:
          </span>
          {quickExamples.map((example) => (
            <button
              key={example}
              disabled={loading}
              onClick={() => {
                setTopicInput(example);
                handleExplainTopic(example);
              }}
              className="px-3 py-1 text-xs font-medium bg-gray-100 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg transition-colors disabled:opacity-50"
            >
              {example}
            </button>
          ))}
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-2xl text-center"
          >
            <p className="text-xs text-red-600 dark:text-red-400 font-bold mb-2">{error}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => handleExplainTopic()}
                className="text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-blue-400 underline"
              >
                Try Again
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Audio Player Card */}
      {activeNote && (
        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[32px] p-6 sm:p-8 text-white shadow-2xl shadow-blue-500/20 relative overflow-hidden">
          <div className="relative z-10 flex flex-col items-center text-center space-y-6">
            <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-md border border-white/20">
              {isLoadingAudio ? (
                <RefreshCw size={32} className="animate-spin" />
              ) : (
                <Volume2 size={36} className={isPlaying ? 'animate-pulse' : ''} />
              )}
            </div>

            <div className="space-y-1">
              <h3
                data-no-translate="true"
                translate="no"
                className="text-2xl font-black notranslate"
              >
                {activeNote.title}
              </h3>
              <p className="text-blue-100 text-xs opacity-80">
                {isLoadingAudio
                  ? 'Preparing AI voice...'
                  : isPlaying
                    ? 'Speaking explanation aloud...'
                    : 'Tap play to listen'}
              </p>
              <button
                type="button"
                onClick={() => navigate('/voice-studio')}
                className="inline-flex items-center gap-1.5 mt-1 px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold transition-colors"
              >
                <span data-no-translate="true" translate="no" className="notranslate">
                  Voice: {selectedVoice.personalityName}
                </span>
                <span>· Change</span>
              </button>
            </div>

            <div className="w-full max-w-md h-1 bg-white/20 rounded-full overflow-hidden">
              <motion.div
                animate={{ x: isPlaying ? ['0%', '200%'] : '0%' }}
                transition={{ duration: 2, repeat: isPlaying ? Infinity : 0, ease: 'linear' }}
                className="w-1/3 h-full bg-white"
              />
            </div>

            <div className="flex items-center gap-6">
              <button
                onClick={() => handleSelectNote(currentNote > 0 ? currentNote - 1 : 0, false)}
                disabled={currentNote === 0}
                className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all disabled:opacity-30"
              >
                <SkipBack size={22} />
              </button>
              <button
                onClick={togglePlay}
                className="w-16 h-16 bg-white text-blue-600 rounded-full flex items-center justify-center shadow-xl hover:scale-105 transition-all active:scale-95"
              >
                {isLoadingAudio ? (
                  <RefreshCw size={28} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={28} fill="currentColor" />
                ) : (
                  <Play size={28} fill="currentColor" className="ml-1" />
                )}
              </button>
              <button
                onClick={() =>
                  handleSelectNote(
                    currentNote < notes.length - 1 ? currentNote + 1 : currentNote,
                    false
                  )
                }
                disabled={currentNote === notes.length - 1}
                className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all disabled:opacity-30"
              >
                <SkipForward size={22} />
              </button>
            </div>
          </div>

          <div className="absolute -right-20 -top-20 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-indigo-400/10 rounded-full blur-3xl" />
        </div>
      )}

      {/* Read-Along Explanation Text */}
      {activeNote && (
        <div className="bg-white dark:bg-[#1e1e1e] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h4 className="font-black text-sm uppercase tracking-widest text-blue-600 dark:text-blue-400">
                Explanation
              </h4>
              <span
                data-no-translate="true"
                translate="no"
                className="notranslate text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
              >
                {activeNote.lang}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="px-3 py-1.5 text-xs font-bold bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={handleSaveToNotes}
                disabled={saving || saveSuccess}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                  saveSuccess
                    ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                    : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30'
                }`}
              >
                {saving ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : saveSuccess ? (
                  <Check size={14} />
                ) : (
                  <Save size={14} />
                )}
                {saving ? 'Saving...' : saveSuccess ? 'Saved!' : 'Save Note'}
              </button>
            </div>
          </div>
          {saveError && (
            <div className="p-2.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
              {saveError}
            </div>
          )}
          <p
            data-no-translate="true"
            translate="no"
            className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap text-sm sm:text-base notranslate"
          >
            {activeNote.content}
          </p>
        </div>
      )}

      {/* History / Playlist */}
      <div className="space-y-3">
        <h4 className="font-black text-lg flex items-center gap-2">
          <BookOpen size={20} className="text-blue-600" /> Explained Topics & Names
        </h4>
        <div className="grid gap-3">
          {notes.map((note, idx) => (
            <button
              key={`${note.title}-${idx}`}
              onClick={() => handleSelectNote(idx, true)}
              className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 ${
                currentNote === idx
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                  : 'bg-white dark:bg-[#1e1e1e] border-gray-100 dark:border-gray-800 hover:border-blue-300'
              }`}
            >
              <div className="min-w-0">
                <p
                  data-no-translate="true"
                  translate="no"
                  className="font-bold text-sm truncate notranslate"
                >
                  {note.title}
                </p>
                <p
                  data-no-translate="true"
                  translate="no"
                  className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1 mt-0.5 notranslate"
                >
                  {note.content}
                </p>
              </div>
              {currentNote === idx && isPlaying ? (
                <Volume2 size={18} className="animate-pulse shrink-0" />
              ) : (
                <Play size={16} className="opacity-40 shrink-0" />
              )}
            </button>
          ))}
        </div>
      </div>

      <LanguageSelectorModal
        isOpen={showLangPicker}
        onClose={() => setShowLangPicker(false)}
        value={voiceLang}
        mode="tool"
        onSelect={(lang) => {
          updateVoiceLang(lang);
        }}
        title="Voice Explain Language"
      />
    </div>
  );
};
