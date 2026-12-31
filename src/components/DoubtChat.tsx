import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  GraduationCap,
  ArrowLeft,
  X,
  Save,
  Check,
  Volume2,
  VolumeX,
  Trash2,
  ChevronDown,
  Zap,
  RefreshCw,
  User,
  Brain,
  FileText,
  Globe2,
  History,
  ExternalLink,
} from 'lucide-react';
import { askDoubtTeacherStyleWithSources, ChatTurnPayload, type LiveSearchSource } from '../lib/gemini';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';
import { useAuth } from '../lib/AuthContext';
import { getOrCreateGuestIdentity } from '../lib/guestIdentity';
import { saveStudyNote, recordDailyActivity } from '../lib/studyUtils';
import { handlePossibleTeachCommand } from '../lib/customKnowledge';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import { consumeStudyBridge, saveStudyBridge } from '../lib/studyBridge';
import {
  AiChatMemoryEntry,
  buildLongTermMemoryContext,
  getLocalAiChatMemories,
  loadAiChatMemories,
  saveAiChatMemoryExchange,
} from '../lib/aiMemoryService';
import { Logo } from './Logo';
import { SmartMic } from './SmartMic';
import { ImagePicker } from './ImagePicker';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { getSpeechCodeForLanguage } from '../lib/translationLanguages';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import { NIRAJBrain } from '../lib/brain';
import { detectLanguageSwitch } from '../nativeBrain';

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  image?: string;
  isError?: boolean;
  sources?: LiveSearchSource[];
  isLiveGrounded?: boolean;
}

let chatMsgSeq = 0;
function createChatMsgId(prefix: string = 'msg'): string {
  chatMsgSeq += 1;
  return `${prefix}_${Date.now()}_${chatMsgSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

const QUICK_PROMPTS = [
  'Explain Photosynthesis step-by-step',
  'Trigonometry formulas with short tricks',
  'Indian Constitution Important Articles',
  'Solve Quadratic Equations with examples',
];

export const DoubtChat: React.FC = () => {
  const navigate = useNavigate();
  const { t, language, aiLanguage } = useLanguage();
  const { user } = useAuth();
  const { speakText: studioSpeakText, stopSpeaking: studioStopSpeaking, effectivePlaybackVoice } = useVoiceStudio();
  const [confirmClear, setConfirmClear] = useState(false);
  const [showLangModal, setShowLangModal] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const sessionStorageKey = `niraj_doubt_session_v2_${user?.uid || getOrCreateGuestIdentity().id}`;
  const longMemoriesRef = useRef<AiChatMemoryEntry[]>([]);
  const [memoryCount, setMemoryCount] = useState(0);

  const [chatLanguage, setChatLanguage] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('niraj_doubt_chat_lang');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || language;
  });
  useEffect(() => {
    try {
      if (!localStorage.getItem('niraj_doubt_chat_lang')) {
        setChatLanguage(aiLanguage || language);
      }
    } catch {
      setChatLanguage(aiLanguage || language);
    }
  }, [aiLanguage, language]);
  const [replyMode, setReplyMode] = useState<'auto' | 'hindi' | 'english'>('auto');
  const effectiveLanguage =
    replyMode === 'hindi' ? 'Hindi' : replyMode === 'english' ? 'English' : chatLanguage || aiLanguage || language;

  const getInitialMessage = (langOverride?: string) => {
    const active = langOverride || effectiveLanguage || language;
    switch (active) {
      case 'Bhojpuri':
        return 'प्रणाम! 🙏\n\nहम नीरज AI बानी — NIRAJ SmartStudy AI में रउआ पढ़ाई के साथी। बताईं, आज कवन विषय पढ़े के बा भा कवनो सवाल पूछे के बा? 😊';
      case 'Hindi':
        return 'नमस्ते! 🙏\n\nमैं नीरज AI हूँ — NIRAJ SmartStudy AI में आपका शैक्षणिक AI शिक्षक और अध्ययन साथी।\n\nबताइए, आज पढ़ाई में मैं आपकी क्या सहायता करूँ? कोई नया सवाल पूछना है या किसी पुराने टॉपिक को दोहराना है? 😊';
      case 'Bengali':
        return 'নমস্কার বন্ধু! আমি নীরজ AI — NIRAJ SmartStudy AI-এর তোমার ব্যক্তিগত AI শিক্ষক ও বন্ধু। যেকোনো প্রশ্ন করো, আমি সহজভাবে বুঝিয়ে দেব এবং আমাদের আগের কথাও মনে রাখব! 😊';
      case 'Marathi':
        return 'नमस्ते मित्रा! मी नीरज AI आहे — NIRAJ SmartStudy AI मधील तुमचा वैयक्तिक AI शिक्षक आणि मित्र. कोणतीही शंका विचारा, मी मित्रासारखं सोप्या भाषेत समजावून सांगेन! 😊';
      case 'Telugu':
        return 'నమస్తే ఫ్రెండ్! నేను నీరజ్ AI — NIRAJ SmartStudy AI లో మీ వ్యక్తిగత AI టీచర్ & స్నేహితుడిని. ఏ సందేహమైనా అడగండి, స్నేహితుడిలా సులభంగా వివరిస్తాను! 😊';
      case 'Tamil':
        return 'வணக்கம் நண்பா! நான் நீரஜ் AI — NIRAJ SmartStudy AI-இல் உங்கள் தனிப்பட்ட AI ஆசிரியர் மற்றும் நண்பர். எந்த சந்தேகத்தையும் கேளுங்கள், எளிமையாக புரிய வைக்கிறேன்! 😊';
      case 'Gujarati':
        return 'નમસ્તે મિત્ર! હું નીરજ AI છું — NIRAJ SmartStudy AI માં તમારો પર્સનલ AI શિક્ષક અને દોસ્ત. કોઈ પણ શંકા પૂછો, હું દોસ્તની જેમ સરળ ભાષામાં સમજાવીશ! 😊';
      case 'Urdu':
        return 'نمستے دوست! میں نیرج AI ہوں — NIRAJ SmartStudy AI میں آپ کا پرسنل AI ٹیچر اور دوست۔ کوئی بھی سوال پوچھیں، میں دوست کی طرح آسان زبان میں سمجھاؤں گا! 😊';
      default:
        return 'Hey friend! I am NIRAJ AI — your friendly personal AI Teacher & study buddy in NIRAJ SmartStudy AI. Ask me any doubt, send a photo, or ask about our past talks — I remember our conversations like a real friend and explain everything clearly! 😊';
    }
  };

  // Always open ASK chat as a fresh, clean screen when reopened.
  // Every conversation is automatically saved in the background into History / AI Memory backup.
  const createFreshMessages = (langOverride?: string): ChatMessage[] => [
    { id: createChatMsgId('welcome'), role: 'ai', text: getInitialMessage(langOverride) },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(() => createFreshMessages());
  const [input, setInput] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('autoSpeak') || 'true');
    } catch {
      return true;
    }
  });
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Sync persistent long-term memory (Firestore + local cache) across ASK AI & Live AI
  useEffect(() => {
    let active = true;
    const localInitial = getLocalAiChatMemories(user);
    longMemoriesRef.current = localInitial;
    setMemoryCount(localInitial.length);

    loadAiChatMemories(user)
      .then((loaded) => {
        if (!active) return;
        longMemoriesRef.current = loaded;
        setMemoryCount(loaded.length);
      })
      .catch(() => {});

    const onUpdated = () => {
      const latest = getLocalAiChatMemories(user);
      longMemoriesRef.current = latest;
      setMemoryCount(latest.length);
    };
    window.addEventListener('niraj-memory-updated', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('niraj-memory-updated', onUpdated);
    };
  }, [user]);

  // Ensure any old session transcript is cleared and reset cleanly on account switch
  useEffect(() => {
    try {
      sessionStorage.removeItem(sessionStorageKey);
    } catch {
      // ignore
    }
    setMessages(createFreshMessages());
  }, [sessionStorageKey]);

  // Consume cross-feature studyBridge payload
  useEffect(() => {
    const bridged = consumeStudyBridge('doubt');
    if (bridged) {
      const nextText = bridged.prompt || bridged.text || bridged.topic || '';
      if (nextText.trim()) {
        setInput(nextText.trim());
        if (bridged.autoSubmit) {
          setTimeout(() => {
            handleSend(nextText.trim(), null);
          }, 200);
        }
      }
    }
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      studioStopSpeaking();
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
        } catch {}
      }
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, [studioStopSpeaking]);

  useEffect(() => {
    if (messages.length === 1 && messages[0].role === 'ai') {
      setMessages([
        { id: messages[0].id || createChatMsgId('welcome'), role: 'ai', text: getInitialMessage(effectiveLanguage) },
      ]);
    }
  }, [effectiveLanguage]);

  useEffect(() => {
    const handleScroll = () => {
      if (scrollRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        setShowScrollBottom(scrollHeight - scrollTop - clientHeight > 100);
      }
    };
    const current = scrollRef.current;
    current?.addEventListener('scroll', handleScroll);
    return () => current?.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  };

  const clearChat = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setConfirmClear(false);
    studioStopSpeaking();
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {}
      audioSourceRef.current = null;
    }
    if (window.speechSynthesis?.speaking) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMsgId(null);
    setMessages(createFreshMessages());
    try {
      sessionStorage.removeItem(sessionStorageKey);
    } catch {}
  };

  useEffect(() => {
    if (scrollRef.current && !showScrollBottom) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, showScrollBottom]);

  const handleImageSelect = (base64: string) => {
    setImage(base64);
  };

  const handleSend = async (overrideText?: string, overrideImage?: string | null) => {
    const textToSend = overrideText !== undefined ? overrideText : input;
    const imageToSend = overrideImage !== undefined ? overrideImage : image;
    if ((!textToSend.trim() && !imageToSend) || loading) return;
    const isCurrentlyOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isCurrentlyOffline && imageToSend) {
      setMessages((prev) => [
        ...prev,
        {
          id: createChatMsgId('err'),
          role: 'ai',
          text: `⚠️ **${t('offlineError')}**`,
          isError: true,
        },
      ]);
      return;
    }

    const userMsg: ChatMessage = {
      id: createChatMsgId('usr'),
      role: 'user',
      text: textToSend,
      image: imageToSend || undefined,
    };
    const snapshotHistory = messages.slice(-14);
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setImage(null);
    setLoading(true);

    try {
      // Check owner-only permanent teach command before standard AI response
      if (!imageToSend && textToSend.trim()) {
        const teachResult = await handlePossibleTeachCommand(
          textToSend,
          snapshotHistory.map((m) => ({ role: m.role, text: m.text }))
        );
        if (teachResult.handled && teachResult.reply) {
          const teachMsgId = createChatMsgId('ai');
          setMessages((prev) => [...prev, { id: teachMsgId, role: 'ai', text: teachResult.reply! }]);
          setLoading(false);
          if (autoSpeak) handleSpeak(teachResult.reply, undefined, teachMsgId);
          return;
        }
      }

      const historyPayload: ChatTurnPayload[] = snapshotHistory
        .filter((m) => !m.isError && m.text.trim())
        .map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          text: m.text.slice(0, 1400),
        }));

      const base64 = userMsg.image ? userMsg.image.split(',')[1] : undefined;
      const memoryContext = buildLongTermMemoryContext(
        longMemoriesRef.current,
        userMsg.text,
        3000
      );

      const switchedLang = !userMsg.image ? detectLanguageSwitch(userMsg.text) : null;
      const nextReplyLang = switchedLang
        ? switchedLang === 'bhojpuri'
          ? 'Bhojpuri'
          : switchedLang === 'english'
            ? 'English'
            : switchedLang === 'hinglish'
              ? 'Hinglish'
              : 'Hindi'
        : effectiveLanguage;
      if (switchedLang) {
        setReplyMode('auto');
        setChatLanguage(nextReplyLang);
        try {
          localStorage.setItem('niraj_doubt_chat_lang', nextReplyLang);
        } catch {}
      }

      const brainResult = await NIRAJBrain.sochoAurJawabDo(
        userMsg.text || 'फोटो से सवाल हल करें',
        Boolean(userMsg.image),
        isCurrentlyOffline
          ? undefined
          : async (q) => {
              const res = await askDoubtTeacherStyleWithSources(
                q,
                base64,
                nextReplyLang,
                historyPayload,
                memoryContext || undefined
              );
              return res.text;
            },
        nextReplyLang
      );

      const aiMsgId = createChatMsgId('ai');
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          role: 'ai',
          text: brainResult.jawab,
        },
      ]);
      setLoading(false);
      recordDailyActivity(user).catch(() => {});

      // Save permanently into Human-Like Long-Term Memory
      if (brainResult.jawab && brainResult.jawab.trim()) {
        saveAiChatMemoryExchange({
          user,
          source: 'ask_ai',
          userText: userMsg.text.trim() || '(Image Question)',
          aiText: brainResult.jawab,
          language: effectiveLanguage,
        })
          .then((saved) => {
            if (saved) {
              longMemoriesRef.current = getLocalAiChatMemories(user);
              setMemoryCount(longMemoriesRef.current.length);
            }
          })
          .catch(() => {});
      }

      if (autoSpeak) {
        handleSpeak(brainResult.jawab, undefined, aiMsgId);
      }
    } catch (err: any) {
      console.warn('Ask Doubt request failed:', err?.message || err);
      const errorMessage = err?.message || t('errorOccurred');
      setMessages((prev) => [
        ...prev,
        {
          id: createChatMsgId('err'),
          role: 'ai',
          text: `⚠️ **Error:** ${errorMessage}`,
          isError: true,
        },
      ]);
      setLoading(false);
    }
  };

  const retryLastMessage = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      setMessages((prev) => prev.slice(0, -2));
      handleSend(lastUserMsg.text, lastUserMsg.image || null);
    }
  };

  const toggleAutoSpeak = () => {
    const newState = !autoSpeak;
    setAutoSpeak(newState);
    localStorage.setItem('autoSpeak', JSON.stringify(newState));
    if (!newState) {
      studioStopSpeaking();
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
        } catch {}
        audioSourceRef.current = null;
      }
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      setSpeakingMsgId(null);
    }
  };

  const base64ToUint8Array = (base64: string) => {
    const sanitizedBase64 = base64.replace(/^data:audio\/\w+;base64,/, '').replace(/\s/g, '');
    const binaryString = window.atob(sanitizedBase64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const handleSpeak = async (t_text?: string, preGeneratedAudio?: string, msgId?: string) => {
    const safeText = typeof t_text === 'string' ? t_text.trim() : '';
    if (!safeText && !preGeneratedAudio) return;

    // If user clicked Listen on the currently speaking message, cleanly stop playback
    if (msgId && isSpeaking && speakingMsgId === msgId) {
      studioStopSpeaking();
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
        } catch {}
        audioSourceRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      setSpeakingMsgId(null);
      return;
    }

    studioStopSpeaking();
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {}
      audioSourceRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }

    if (!preGeneratedAudio && safeText) {
      setSpeakingMsgId(msgId || null);
      await studioSpeakText(safeText, {
        language: effectiveLanguage,
        onStart: () => setIsSpeaking(true),
        onEnd: () => {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        },
      });
      return;
    }

    setIsSpeaking(true);
    setSpeakingMsgId(msgId || null);
    try {
      const voice = effectivePlaybackVoice.geminiVoiceName || 'Puck';
      const { generateSpeech } = await import('../lib/gemini');
      const base64Audio =
        preGeneratedAudio ||
        (safeText
          ? await generateSpeech(safeText, voice, effectivePlaybackVoice.ttsStyle, {
              voiceId: effectivePlaybackVoice.id,
              gender: effectivePlaybackVoice.gender,
            })
          : null);

      if (!base64Audio || typeof base64Audio !== 'string') {
        if (!safeText || typeof window === 'undefined' || !('speechSynthesis' in window)) {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
          return;
        }
        const speechCode = getSpeechCodeForLanguage(effectiveLanguage);
        const isHindiSpeech =
          speechCode.startsWith('hi') || /[\u0900-\u097F]/.test(safeText);
        const spokenFallback = safeText
          .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}]/gu, ' ')
          .replace(/[\uFE0E\uFE0F\u200D\u20E3\u2600-\u27BF]/g, ' ')
          .replace(/[#*`_]/g, '')
          .replace(/निरा[जज़]/g, 'नीरज')
          .replace(/\bNIRAJ\s+Smart\s*Study\s+AI\b/gi, isHindiSpeech ? 'नीरज स्मार्ट स्टडी ए आई' : 'Neeraj SmartStudy AI')
          .replace(/\bNIRAJ\s+AI\b/gi, isHindiSpeech ? 'नीरज ए आई' : 'Neeraj AI')
          .replace(/\bNIRAJ\b/gi, isHindiSpeech ? 'नीरज' : 'Neeraj')
          .replace(/\s+/g, ' ')
          .trim();
        const utterance = new SpeechSynthesisUtterance(spokenFallback);
        utterance.lang = speechCode;
        utterance.rate = 1.0;
        utterance.onend = () => {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        };
        window.speechSynthesis.speak(utterance);
        return;
      }

      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const audioData = base64ToUint8Array(base64Audio);
      let audioBuffer: AudioBuffer;
      try {
        audioBuffer = await audioContextRef.current.decodeAudioData(audioData.buffer.slice(0));
      } catch {
        const buffer = audioData.buffer;
        const numSamples = Math.floor(buffer.byteLength / 2);
        const pcm16 = new Int16Array(buffer, 0, numSamples);
        audioBuffer = audioContextRef.current.createBuffer(1, numSamples, 24000);
        const channelData = audioBuffer.getChannelData(0);
        for (let i = 0; i < numSamples; i++) {
          channelData[i] = pcm16[i] / 32768;
        }
      }

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
        audioSourceRef.current = null;
      };
      source.start(0);
      audioSourceRef.current = source;
    } catch (error) {
      console.error('Speech generation error:', error);
      setIsSpeaking(false);
      setSpeakingMsgId(null);
    }
  };

  const saveToNotes = async (text: string, messageIdx: number) => {
    if (saving === messageIdx) return;
    setSaving(messageIdx);
    try {
      const prevMsg = messages[messageIdx - 1];
      const baseTitle =
        prevMsg?.role === 'user' && prevMsg.text.trim()
          ? prevMsg.text.trim()
          : text.replace(/[#*`_]/g, '').trim();
      await saveStudyNote({
        user,
        title: `AI Doubt: ${baseTitle.substring(0, 40)}`,
        content: text,
        subject: 'AI Doubt',
        tags: ['AI Doubt', 'Study'],
      });
      setTimeout(() => setSaving((curr) => (curr === messageIdx ? null : curr)), 2500);
    } catch (err) {
      console.error('Failed to save doubt note:', err);
      setSaving(null);
    }
  };

  const sendToQuiz = (text: string, messageIdx: number) => {
    const prevMsg = messages[messageIdx - 1];
    const topic =
      prevMsg?.role === 'user' && prevMsg.text.trim()
        ? prevMsg.text.trim().slice(0, 90)
        : text.replace(/[#*`_]/g, '').trim().slice(0, 90);
    saveStudyBridge({ target: 'quiz', topic, quizType: 'subject' });
    navigate('/quiz');
  };

  const sendToSummarizer = (text: string) => {
    saveStudyBridge({ target: 'summarize', text });
    navigate('/summarize');
  };

  return (
    <div className="h-[calc(100vh-180px)] sm:h-[calc(100vh-200px)] flex flex-col bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xl overflow-hidden">
      <div className="p-3 bg-blue-600 text-white flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => navigate('/')}
            className="p-1.5 hover:bg-white/20 rounded-lg transition-colors shrink-0"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-md shrink-0">
            <GraduationCap size={20} />
          </div>
          <div className="min-w-0">
            <h3 className="font-black text-xs uppercase tracking-widest truncate">{t('ask')}</h3>
            <p className="text-[9px] text-blue-100 opacity-85 truncate">
              {t('explainLikeTeacher')} • Memory Active
            </p>
          </div>
        </div>
        <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 ml-auto">
          {isVerifiedOwnerUser(user) && (
            <button
              onClick={() => navigate('/notes?tab=memory')}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white/15 hover:bg-white/25 rounded-xl text-[10px] font-bold shrink-0"
              title="View Saved AI Memory & Past Chats"
            >
              <History size={12} />
              <span className="hidden sm:inline">Memory</span>
              {memoryCount > 0 && (
                <span className="px-1 py-0.2 bg-white/25 rounded text-[9px] tabular-nums">
                  {memoryCount}
                </span>
              )}
            </button>
          )}
          <button
            onClick={() => setShowLangModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-white/15 hover:bg-white/25 rounded-xl text-[10px] font-bold shrink-0"
            title="Select Study Language"
          >
            <Globe2 size={12} />
            <span className="max-w-[75px] truncate">{effectiveLanguage}</span>
          </button>
          <button
            onClick={toggleAutoSpeak}
            className={`p-2 rounded-xl transition-all shrink-0 ${
              autoSpeak
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-blue-100 hover:text-white hover:bg-white/10'
            }`}
            title={autoSpeak ? 'Auto-Speak ON' : 'Auto-Speak OFF'}
          >
            {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button
            onClick={clearChat}
            className={`px-2 py-1.5 rounded-xl transition-colors flex items-center gap-1 text-[10px] font-bold shrink-0 ${
              confirmClear ? 'bg-red-500 text-white' : 'text-blue-100 hover:text-white'
            }`}
            title={t('clearChat')}
          >
            <Trash2 size={16} />
            {confirmClear && <span>Confirm?</span>}
          </button>
          <div className="hidden md:flex items-center gap-1 bg-white/10 p-1 rounded-xl shrink-0">
            {(['auto', 'hindi', 'english'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setReplyMode(l)}
                className={`px-2 py-1 text-[10px] font-black rounded-lg transition-all uppercase tracking-wider whitespace-nowrap ${
                  replyMode === l ? 'bg-white text-blue-600 shadow-sm' : 'text-blue-100 hover:text-white'
                }`}
              >
                {l === 'auto' ? 'Auto' : l}
              </button>
            ))}
          </div>
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 bg-green-400/20 rounded-xl border border-green-400/35 shrink-0 whitespace-nowrap">
            <Zap size={11} className="text-green-300 fill-green-300 shrink-0" />
            <span className="text-[9px] font-black text-green-300 uppercase tracking-wider">Turbo 2.0</span>
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3 scroll-smooth relative">
        {messages.map((msg, idx) => (
            <motion.div
              key={`${msg.id}-${idx}`}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] p-3 rounded-xl shadow-sm relative group ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white rounded-tr-none'
                    : 'bg-gray-50 dark:bg-gray-900/50 dark:text-gray-200 rounded-tl-none border border-gray-100 dark:border-gray-800'
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5 opacity-50 text-[8px] font-black uppercase tracking-widest">
                  {msg.role === 'user' ? (
                    <User size={10} />
                  ) : (
                    <Logo size="sm" className="w-3 h-3" rounded="rounded-full" />
                  )}
                  {msg.role === 'user' ? t('you') : 'NIRAJ AI'}
                </div>
                {msg.image && (
                  <img
                    src={msg.image}
                    alt="User upload"
                    referrerPolicy="no-referrer"
                    className="w-full h-32 object-cover rounded-lg mb-2 border border-gray-100 dark:border-gray-800"
                  />
                )}
                <div
                  data-no-translate="true"
                  className="prose prose-xs dark:prose-invert max-w-none [&_p]:my-2.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0"
                >
                  <Markdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                    {msg.text}
                  </Markdown>
                </div>
                {msg.role === 'ai' && msg.isError && (
                  <div className="flex flex-wrap items-center gap-3 mt-2">
                    <button
                      onClick={retryLastMessage}
                      className="text-[10px] font-black uppercase tracking-widest text-blue-500 hover:text-blue-400 underline"
                    >
                      {t('retryNow')}
                    </button>
                    {(msg.text.toLowerCase().includes('credit') ||
                      msg.text.toLowerCase().includes('limit') ||
                      msg.text.toLowerCase().includes('plan')) && (
                      <>
                        <button
                          onClick={() => navigate('/plans')}
                          className="text-[10px] font-black uppercase tracking-widest text-amber-500 underline"
                        >
                          View Plans
                        </button>
                      </>
                    )}
                  </div>
                )}
                {msg.role === 'ai' && !msg.isError && (
                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-gray-100 dark:border-gray-800">
                    <button
                      onClick={() => handleSpeak(msg.text, undefined, msg.id)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                        isSpeaking && speakingMsgId === msg.id
                          ? 'bg-blue-100 text-blue-600'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-blue-500'
                      }`}
                    >
                      <Volume2 size={13} className={isSpeaking && speakingMsgId === msg.id ? 'animate-pulse' : ''} />
                      {isSpeaking && speakingMsgId === msg.id ? 'Stop' : 'Listen'}
                    </button>
                    {idx > 0 && (
                      <>
                        <button
                          onClick={() => saveToNotes(msg.text, idx)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-blue-500 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          {saving === idx ? <Check size={13} className="text-green-500" /> : <Save size={13} />}
                          {saving === idx ? 'Saved' : 'Save'}
                        </button>
                        <button
                          onClick={() => sendToQuiz(msg.text, idx)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 rounded-lg text-[10px] font-black uppercase tracking-wider hover:bg-emerald-100 transition-all"
                        >
                          <Brain size={13} />
                          Practice Quiz
                        </button>
                        <button
                          onClick={() => sendToSummarizer(msg.text)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 rounded-lg text-[10px] font-black uppercase tracking-wider hover:bg-orange-100 transition-all"
                        >
                          <FileText size={13} />
                          Summarize
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          ))}

        {messages.length <= 1 && !loading && (
          <div className="pt-2 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                onClick={() => handleSend(q, null)}
                className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/60 transition"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <AnimatePresence>
          {showScrollBottom && (
            <motion.button
              key="doubt-scroll-bottom"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={scrollToBottom}
              className="absolute bottom-4 right-4 w-10 h-10 bg-white dark:bg-gray-800 text-blue-600 rounded-full shadow-lg border border-gray-100 dark:border-gray-700 flex items-center justify-center z-10"
            >
              <ChevronDown size={20} />
            </motion.button>
          )}
        </AnimatePresence>
        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-2xl rounded-tl-none border border-gray-100 dark:border-gray-800 flex items-center gap-2">
              <RefreshCw size={16} className="animate-spin text-blue-600" />
              <span className="text-xs font-bold text-gray-400">{t('aiThinking')}</span>
            </div>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/20 space-y-3">
        <AnimatePresence>
          {image && (
            <motion.div
              key="doubt-image-preview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="relative w-16 h-16 rounded-lg overflow-hidden border-2 border-blue-500"
            >
              <img src={image} alt="Preview" className="w-full h-full object-cover" />
              <button
                onClick={() => setImage(null)}
                className="absolute top-1 right-1 p-0.5 bg-black/50 text-white rounded-full"
              >
                <X size={10} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-2">
            <ImagePicker onImageSelect={handleImageSelect} className="mb-1" />
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={t('askDoubt')}
                className="flex-1 px-4 py-3 bg-white dark:bg-[#1e1e1e] border-2 border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm text-sm"
              />
              <SmartMic onResult={(text) => setInput((prev) => (prev ? `${prev} ${text}` : text))} />
            </div>
          </div>
          <button
            onClick={() => handleSend()}
            disabled={(!input.trim() && !image) || loading}
            className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-all active:scale-95 disabled:opacity-50 ${
              loading
                ? 'bg-gray-100 dark:bg-gray-800 text-blue-600'
                : 'bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-blue-500/20 hover:scale-105'
            }`}
          >
            {loading ? (
              <RefreshCw size={20} className="animate-spin" />
            ) : (
              <div className="flex flex-col items-center">
                <Send size={16} />
                <span className="text-[7px] font-black uppercase">{t('send')}</span>
              </div>
            )}
          </button>
        </div>
      </div>

      <LanguageSelectorModal
        isOpen={showLangModal}
        mode="tool"
        title="Ask Doubt Reply Language"
        value={effectiveLanguage}
        onSelect={(langName) => {
          setChatLanguage(langName);
          setReplyMode('auto');
          try {
            localStorage.setItem('niraj_doubt_chat_lang', langName);
          } catch {}
        }}
        onClose={() => {
          setShowLangModal(false);
        }}
      />
    </div>
  );
};
