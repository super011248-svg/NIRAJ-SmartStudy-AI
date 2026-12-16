import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { askVoiceAssistant, ChatTurnPayload, generateSpeech } from '../lib/gemini';
import { PermissionManager } from './PermissionManager';
import { useLanguage } from '../lib/LanguageContext';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import {
  resolveEffectivePlanTier,
  getScreenSharePlanAccess,
} from '../lib/planTierAccess';
import { getOrCreateGuestIdentity } from '../lib/guestIdentity';
import { recordDailyActivity } from '../lib/studyUtils';
import { logUserActivity } from '../lib/activityTracker';
import { handlePossibleTeachCommand } from '../lib/customKnowledge';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import { auth } from '../firebase';
import {
  AiChatMemoryEntry,
  buildLongTermMemoryContext,
  getLocalAiChatMemories,
  loadAiChatMemories,
  saveAiChatMemoryExchange,
} from '../lib/aiMemoryService';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { getSpeechCodeForLanguage } from '../lib/translationLanguages';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import {
  GESTURE_REACTION_MAP,
  CustomGestureDefinition,
  GestureHistoryRecord,
  VisualReactionCategory,
  loadCustomGestures,
  saveCustomGestures,
  loadGestureHistory,
  saveGestureHistory,
} from '../lib/gestureReactionCatalog';
import {
  Mic,
  MicOff,
  Volume2,
  Sparkles,
  ArrowLeft,
  RefreshCw,
  Send,
  User,
  Zap,
  ShieldCheck,
  X,
  Sliders,
  Trash2,
  Globe2,
  History,
  Video,
  VideoOff,
  SwitchCamera,
  PhoneOff,
  Eye,
  Lock,
  Crown,
  MonitorUp,
  MonitorOff,
  Pause,
  Play,
  AudioLines,
  Activity,
  Plus,
} from 'lucide-react';

interface VoiceMessage {
  role: 'user' | 'ai';
  text: string;
}

const LIVE_HUMAN_AVATAR_URL = '/assets/aistudio/IMG_20261211_170518_d9846bf6.png';

export const VoiceAssistant: React.FC = () => {
  const navigate = useNavigate();
  const { t, language, aiLanguage } = useLanguage();
  const { user } = useAuth();
  const { activePlan, hasFeature } = useMembership();
  const effectivePlan = resolveEffectivePlanTier(activePlan, user);
  const screenShareAccess = getScreenSharePlanAccess(effectivePlan, hasFeature);
  const screenCapTimeoutRef = useRef<number | null>(null);
  const {
    selectedVoice,
    effectivePlaybackVoice,
    preferences: voicePrefs,
    adminConfig: voiceAdminConfig,
    speakText: studioSpeakText,
    stopSpeaking: studioStopSpeaking,
    activatePersonalVoiceByCommand,
  } = useVoiceStudio();
  const canUseLiveVideoCall = effectivePlan === 'plus' || effectivePlan === 'pro';
  const [showVideoUpgradePrompt, setShowVideoUpgradePrompt] = useState(false);

  // Independent reply language for Live AI (does NOT overwrite App UI language)
  const [liveLanguage, setLiveLanguage] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('niraj_live_ai_lang');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || language || 'Hindi';
  });
  const activeLanguage = liveLanguage;

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [isLiveConnecting, setIsLiveConnecting] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const isMicMutedRef = useRef(false);
  const [isAiPaused, setIsAiPaused] = useState(false);
  const isAiPausedRef = useRef(false);
  const [gestureHistory, setGestureHistory] = useState<GestureHistoryRecord[]>(() =>
    loadGestureHistory()
  );
  const [customGestures, setCustomGestures] = useState<CustomGestureDefinition[]>(() =>
    loadCustomGestures()
  );
  const customGesturesRef = useRef<CustomGestureDefinition[]>(customGestures);
  const [showReactionDrawer, setShowReactionDrawer] = useState(false);
  const [reactionDrawerTab, setReactionDrawerTab] = useState<'history' | 'custom'>('history');
  const [newCustomName, setNewCustomName] = useState('');
  const [newCustomDesc, setNewCustomDesc] = useState('');
  const [newCustomReplyHi, setNewCustomReplyHi] = useState('');
  const [newCustomReplyEn, setNewCustomReplyEn] = useState('');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showLangModal, setShowLangModal] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [noiseThreshold, setNoiseThreshold] = useState(() => {
    const saved = localStorage.getItem('voice_noise_threshold');
    return saved ? parseInt(saved, 10) : 60;
  });

  // Live Camera (Front & Back) + Lifelike Avatar Voice Reactivity
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [aiAudioLevel, setAiAudioLevel] = useState(0);
  const [userAudioLevel, setUserAudioLevel] = useState(0);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const videoIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isCameraOnRef = useRef(false);
  const cameraFacingRef = useRef<'user' | 'environment'>('user');
  const pendingStartWithCameraRef = useRef(false);
  const olderVideoFrameRef = useRef<string | null>(null);
  const prevVideoFrameRef = useRef<string | null>(null);
  const latestVideoFrameRef = useRef<string | null>(null);
  const prevMotionLumaRef = useRef<Uint8Array | null>(null);
  const lastMotionScoreRef = useRef<number>(0);
  const gestureCheckInFlightRef = useRef<boolean>(false);
  const lastGestureSentRef = useRef<{ gesture: string; at: number }>({ gesture: '', at: 0 });
  const lastTrackedExpressionRef = useRef<string>('neutral');
  const lastRespondedExpressionRef = useRef<string>('neutral');

  // Live Screen Sharing state (Start / Pause / Resume / Stop with persistent indicator)
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isScreenPaused, setIsScreenPaused] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [showScreenConsentModal, setShowScreenConsentModal] = useState(false);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const screenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isScreenSharingRef = useRef(false);
  const isScreenPausedRef = useRef(false);
  const pendingStartWithScreenRef = useRef(false);

  const sessionStorageKey = `niraj_voice_session_v2_${user?.uid || getOrCreateGuestIdentity().id}`;
  const thresholdRef = useRef(0.012);
  const longMemoriesRef = useRef<AiChatMemoryEntry[]>([]);
  const liveRecentTurnsRef = useRef<Array<{ role: 'user' | 'ai'; text: string }>>([]);
  const [memoryCount, setMemoryCount] = useState(0);
  const [liveKnowledgeToast, setLiveKnowledgeToast] = useState<string | null>(null);

  useEffect(() => {
    isMicMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  useEffect(() => {
    isAiPausedRef.current = isAiPaused;
  }, [isAiPaused]);

  useEffect(() => {
    customGesturesRef.current = customGestures;
  }, [customGestures]);

  useEffect(() => {
    isCameraOnRef.current = isCameraOn;
  }, [isCameraOn]);

  useEffect(() => {
    cameraFacingRef.current = cameraFacing;
  }, [cameraFacing]);

  useEffect(() => {
    const scaled = 0.028 - (noiseThreshold / 100) * 0.025;
    thresholdRef.current = scaled;
    localStorage.setItem('voice_noise_threshold', noiseThreshold.toString());
  }, [noiseThreshold]);

  // Sync persistent long-term memory across ASK AI & Live AI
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

  const getInitialMessage = useCallback(() => {
    switch (activeLanguage) {
      case 'Hindi':
        return 'नमस्ते दोस्त! मैं नीरज AI हूँ — NIRAJ SmartStudy AI में तुम्हारा टीचर और सबसे अच्छा दोस्त। नीचे माइक या कैमरा दबाओ और मुझसे बिल्कुल इंसान की तरह आमने-सामने लाइव बात करो!';
      case 'Bengali':
        return 'নমস্কার বন্ধু! আমি নীরজ AI — NIRAJ SmartStudy AI-এ তোমার শিক্ষক ও বন্ধু। নিচে মাইক বা ক্যামেরা অন করে আমার সাথে সরাসরি কথা বলো!';
      case 'Marathi':
        return 'नमस्ते मित्रा! मी नीरज AI आहे — NIRAJ SmartStudy AI मधील तुमचा शिक्षक आणि मित्र. खाली माइक किंवा कॅमेरा सुरू करून माझ्याशी थेट बोला!';
      case 'Telugu':
        return 'నమస్తే ఫ్రెండ్! నేను నీరజ్ AI — NIRAJ SmartStudy AI లో మీ టీచర్ & స్నేహితుడిని. కింద మైక్ లేదా కెమెరా ఆన్ చేసి నాతో లైవ్‌గా మాట్లాడండి!';
      case 'Tamil':
        return 'வணக்கம் நண்பா! நான் நீரஜ் AI — NIRAJ SmartStudy AI-இல் உங்கள் ஆசிரியர் & நண்பர். கீழே மைக் அல்லது கேமராவை ஆன் செய்து நேரடியாகப் பேசுங்கள்!';
      case 'Gujarati':
        return 'નમસ્તે મિત્ર! હું નીરજ AI છું — NIRAJ SmartStudy AI માં તમારો શિક્ષક અને દોસ્ત. નીચે માઇક કે કેમેરા ઓન કરીને મારી સાથે લાઈવ વાત કરો!';
      case 'Urdu':
        return 'نمستے دوست! میں نیرج AI ہوں — NIRAJ SmartStudy AI میں آپ کا ٹیچر اور دوست۔ نیچے مائک یا کیمرا آن کر کے مجھ سے لائیو بات کریں!';
      default:
        return 'Hey friend! I am NIRAJ AI — your personal teacher & study buddy in NIRAJ SmartStudy AI. Tap the mic or camera below to talk to me live face-to-face!';
    }
  }, [activeLanguage]);

  // Always open NIRAJ Live AI with a clean, fresh screen when returning or reopening the app.
  // Every conversation is automatically saved in the background into AI Memory / History.
  const createFreshMessages = useCallback((): VoiceMessage[] => {
    return [{ role: 'ai', text: getInitialMessage() }];
  }, [getInitialMessage]);

  const [messages, setMessages] = useState<VoiceMessage[]>(() => createFreshMessages());
  const messagesRef = useRef<VoiceMessage[]>(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const isLiveActiveRef = useRef(false);
  const isLoadingRef = useRef(false);
  const createFreshMessagesRef = useRef(createFreshMessages);

  useEffect(() => {
    isLiveActiveRef.current = isLive || isLiveConnecting;
  }, [isLive, isLiveConnecting]);

  useEffect(() => {
    isLoadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    createFreshMessagesRef.current = createFreshMessages;
  }, [createFreshMessages]);

  // Clear any legacy session transcript and reset chat screen cleanly on mount / account change / leave
  useEffect(() => {
    try {
      sessionStorage.removeItem(sessionStorageKey);
    } catch {}
    setMessages(createFreshMessagesRef.current());

    const clearScreenOnLeave = () => {
      try {
        sessionStorage.removeItem(sessionStorageKey);
      } catch {}
      setMessages(createFreshMessagesRef.current());
    };

    const handlePageHide = () => {
      clearScreenOnLeave();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && !isLiveActiveRef.current && !isLoadingRef.current) {
        clearScreenOnLeave();
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      try {
        sessionStorage.removeItem(sessionStorageKey);
      } catch {}
    };
  }, [sessionStorageKey]);
  const [showPermissionManager, setShowPermissionManager] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveInputContextRef = useRef<AudioContext | null>(null);
  const liveOutputContextRef = useRef<AudioContext | null>(null);
  const liveOutputAnalyserRef = useRef<AnalyserNode | null>(null);
  const liveOutputGainRef = useRef<GainNode | null>(null);
  const duckRestoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechHoldUntilRef = useRef<number>(0);
  const bargeInSpeechStartRef = useRef<number>(0);
  const lastUserSpokeAtRef = useRef<number>(0);
  const lastAiFinishedAtRef = useRef<number>(0);
  const analyserRafRef = useRef<number>(0);
  const nextPlayTimeRef = useRef<number>(0);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const liveAudioSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const isAiPlaybackActiveRef = useRef<boolean>(false);
  const manualLiveStopRef = useRef<boolean>(false);
  const liveReconnectAttemptsRef = useRef<number>(0);
  const liveReconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const livePingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const liveUserTurnRef = useRef<string>('');
  const liveAiTurnRef = useRef<string>('');
  const lastUserLevelUpdateRef = useRef<number>(0);

  const [permissionStatus, setPermissionStatus] = useState<PermissionState | 'prompt'>('prompt');

  useEffect(() => {
    if (scrollRef.current && !isLive) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, isLive]);

  const stopCamera = useCallback(() => {
    if (videoIntervalRef.current) {
      clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((tr) => tr.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    olderVideoFrameRef.current = null;
    prevVideoFrameRef.current = null;
    latestVideoFrameRef.current = null;
    prevMotionLumaRef.current = null;
    lastMotionScoreRef.current = 0;
    lastTrackedExpressionRef.current = 'neutral';
    lastRespondedExpressionRef.current = 'neutral';
    isCameraOnRef.current = false;
    setIsCameraOn(false);
    setCameraError(null);
  }, []);

  const stopScreenShare = useCallback(() => {
    if (screenIntervalRef.current) {
      clearInterval(screenIntervalRef.current);
      screenIntervalRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((tr) => {
        try {
          tr.onended = null;
          tr.stop();
        } catch {}
      });
      screenStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    const wasSharing = isScreenSharingRef.current;
    isScreenSharingRef.current = false;
    isScreenPausedRef.current = false;
    setIsScreenSharing(false);
    setIsScreenPaused(false);
    if (wasSharing && liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
      try {
        liveWsRef.current.send(JSON.stringify({ type: 'screenContext', active: false }));
      } catch {}
    }
  }, []);

  const captureAndSendScreenFrame = useCallback(() => {
    const ws = liveWsRef.current;
    const video = screenVideoRef.current;
    if (
      !ws ||
      ws.readyState !== WebSocket.OPEN ||
      !video ||
      !isScreenSharingRef.current ||
      isScreenPausedRef.current
    ) {
      return;
    }
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;
    if (ws.bufferedAmount > 160_000) return;

    try {
      let canvas = screenCanvasRef.current;
      if (!canvas) {
        canvas = document.createElement('canvas');
        screenCanvasRef.current = canvas;
      }
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.max(320, Math.round(video.videoWidth * scale));
      const h = Math.max(180, Math.round(video.videoHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      const base64Jpeg = dataUrl.split(',')[1];
      if (base64Jpeg) {
        ws.send(JSON.stringify({ screen: base64Jpeg }));
      }
    } catch {
      // Ignore single-frame capture failures
    }
  }, []);

  const startScreenShare = useCallback(async () => {
    setScreenError(null);
    if (!voiceAdminConfig.screenShareConfig.enabled) {
      setScreenError('Live Screen Sharing is currently paused by the administrator.');
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== 'function'
    ) {
      setScreenError(
        'Live Screen Sharing is not supported inside this browser/WebView. Open NIRAJ SmartStudy AI in Chrome/Edge desktop or a screen-capture supported browser.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 2, max: 5 },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenShare();
        };
      }

      screenStreamRef.current = stream;
      isScreenSharingRef.current = true;
      isScreenPausedRef.current = false;
      setIsScreenSharing(true);
      setIsScreenPaused(false);

      window.setTimeout(() => {
        if (screenVideoRef.current && screenStreamRef.current === stream) {
          screenVideoRef.current.srcObject = stream;
          screenVideoRef.current.play().catch(() => {});
        }
        if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
          liveWsRef.current.send(JSON.stringify({ type: 'screenContext', active: true }));
        }
        window.setTimeout(() => captureAndSendScreenFrame(), 400);
      }, 80);

      const intervalMs = Math.max(
        1000,
        Math.min(4000, voiceAdminConfig.screenShareConfig.frameIntervalMs || 1600)
      );
      if (screenIntervalRef.current) clearInterval(screenIntervalRef.current);
      screenIntervalRef.current = setInterval(() => {
        captureAndSendScreenFrame();
      }, intervalMs);

      // Plus plan: standard 5-minute session cap; Pro plan: Unlimited HD Priority
      if (screenCapTimeoutRef.current) {
        window.clearTimeout(screenCapTimeoutRef.current);
        screenCapTimeoutRef.current = null;
      }
      if (screenShareAccess.maxSessionMinutes && screenShareAccess.maxSessionMinutes > 0) {
        screenCapTimeoutRef.current = window.setTimeout(() => {
          stopScreenShare();
          setScreenError(
            `Plus ${screenShareAccess.maxSessionMinutes}-minute screen share session completed. Start again or upgrade to Pro (₹99) for Unlimited HD Live Screen Sharing.`
          );
        }, screenShareAccess.maxSessionMinutes * 60 * 1000);
      }
    } catch (err: any) {
      stopScreenShare();
      if (err?.name !== 'NotAllowedError' && err?.name !== 'AbortError') {
        setScreenError('Could not start screen sharing. Please allow screen capture permission and retry.');
      }
    }
  }, [voiceAdminConfig.screenShareConfig, screenShareAccess.maxSessionMinutes, captureAndSendScreenFrame, stopScreenShare]);

  const togglePauseScreenShare = useCallback(() => {
    if (!isScreenSharingRef.current) return;
    const nextPaused = !isScreenPausedRef.current;
    isScreenPausedRef.current = nextPaused;
    setIsScreenPaused(nextPaused);
    if (!nextPaused) {
      window.setTimeout(() => captureAndSendScreenFrame(), 150);
    }
  }, [captureAndSendScreenFrame]);

  const requestStartScreenShare = useCallback(() => {
    setScreenError(null);
    if (!voiceAdminConfig.screenShareConfig.enabled) {
      setScreenError('Live Screen Sharing is currently disabled by Admin.');
      return;
    }
    if (!screenShareAccess.allowed) {
      setShowVideoUpgradePrompt(true);
      setScreenError(screenShareAccess.upgradeMessage);
      return;
    }
    if (isScreenSharingRef.current) {
      if (screenCapTimeoutRef.current) {
        window.clearTimeout(screenCapTimeoutRef.current);
        screenCapTimeoutRef.current = null;
      }
      stopScreenShare();
      return;
    }
    if (voiceAdminConfig.screenShareConfig.requireExplicitConsent) {
      setShowScreenConsentModal(true);
    } else {
      void startScreenShare();
    }
  }, [voiceAdminConfig.screenShareConfig, screenShareAccess, startScreenShare, stopScreenShare]);

  useEffect(() => {
    if (isScreenSharing && screenVideoRef.current && screenStreamRef.current) {
      if (screenVideoRef.current.srcObject !== screenStreamRef.current) {
        screenVideoRef.current.srcObject = screenStreamRef.current;
        screenVideoRef.current.play().catch(() => {});
      }
    }
  }, [isScreenSharing, isLive]);

  const captureAndSendVideoFrame = useCallback(() => {
    const ws = liveWsRef.current;
    const video = videoRef.current;
    // Pause camera frames while screen sharing is actively streaming so Gemini focuses cleanly on the screen
    if (isScreenSharingRef.current && !isScreenPausedRef.current) return;
    if (!ws || ws.readyState !== WebSocket.OPEN || !video || !isCameraOnRef.current) return;
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;
    if (ws.bufferedAmount > 120_000) return;

    try {
      let canvas = captureCanvasRef.current;
      if (!canvas) {
        canvas = document.createElement('canvas');
        captureCanvasRef.current = canvas;
      }
      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.max(160, Math.round(video.videoWidth * scale));
      const h = Math.max(120, Math.round(video.videoHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);

      // Compute lightweight motion score across sampled grid for silent hand gesture triggers
      try {
        const imgData = ctx.getImageData(0, 0, w, h).data;
        const step = Math.max(12, Math.floor(Math.min(w, h) / 16));
        const cols = Math.floor(w / step);
        const rows = Math.floor(h / step);
        const luma = new Uint8Array(cols * rows);
        let idx = 0;
        for (let y = 0; y < rows; y++) {
          const py = y * step;
          for (let x = 0; x < cols; x++) {
            const p = (py * w + x * step) * 4;
            luma[idx++] = (imgData[p] * 77 + imgData[p + 1] * 150 + imgData[p + 2] * 29) >> 8;
          }
        }
        const prevLuma = prevMotionLumaRef.current;
        if (prevLuma && prevLuma.length === luma.length && luma.length > 0) {
          let diffSum = 0;
          for (let i = 0; i < luma.length; i++) {
            diffSum += Math.abs(luma[i] - prevLuma[i]);
          }
          lastMotionScoreRef.current = diffSum / (luma.length * 255);
        }
        prevMotionLumaRef.current = luma;
      } catch {
        // non-fatal motion estimate
      }

      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      const base64Jpeg = dataUrl.split(',')[1];
      if (base64Jpeg) {
        olderVideoFrameRef.current = prevVideoFrameRef.current;
        prevVideoFrameRef.current = latestVideoFrameRef.current;
        latestVideoFrameRef.current = base64Jpeg;
        ws.send(JSON.stringify({ video: base64Jpeg }));
      }
    } catch {
      // Ignore single-frame capture failures
    }
  }, []);

  const startCamera = useCallback(
    async (facing: 'user' | 'environment') => {
      if (!canUseLiveVideoCall) {
        setShowVideoUpgradePrompt(true);
        setCameraError('Live Video Call camera is only for Plus & Pro members. Free users can use Live Voice Call.');
        return;
      }
      setCameraError(null);
      if (videoIntervalRef.current) {
        clearInterval(videoIntervalRef.current);
        videoIntervalRef.current = null;
      }
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((tr) => tr.stop());
        cameraStreamRef.current = null;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facing },
              width: { ideal: 640 },
              height: { ideal: 480 },
            },
            audio: false,
          });
        } catch {
          // Fallback to default camera if specific facingMode is unsupported on desktop
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          });
        }

        cameraStreamRef.current = stream;
        cameraFacingRef.current = facing;
        setCameraFacing(facing);
        isCameraOnRef.current = true;
        setIsCameraOn(true);

        // Attach stream once video element mounts/updates
        window.setTimeout(() => {
          if (videoRef.current && cameraStreamRef.current === stream) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
          // Send first frame shortly after video starts playing
          window.setTimeout(() => captureAndSendVideoFrame(), 450);
        }, 80);

        // Stream 1 FPS JPEG frames to Gemini Live API (per Live API spec)
        videoIntervalRef.current = setInterval(() => {
          captureAndSendVideoFrame();
        }, 1000);
      } catch {
        isCameraOnRef.current = false;
        setIsCameraOn(false);
        setCameraError('Camera access denied or unavailable on this device.');
      }
    },
    [captureAndSendVideoFrame, canUseLiveVideoCall]
  );

  // Automatically turn off camera if membership tier drops below Plus/Pro
  useEffect(() => {
    if (!canUseLiveVideoCall && isCameraOnRef.current) {
      stopCamera();
    }
  }, [canUseLiveVideoCall, stopCamera]);

  // Re-attach camera stream whenever videoRef mounts
  useEffect(() => {
    if (isCameraOn && videoRef.current && cameraStreamRef.current) {
      if (videoRef.current.srcObject !== cameraStreamRef.current) {
        videoRef.current.srcObject = cameraStreamRef.current;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [isCameraOn, isLive, cameraFacing]);

  const handleAddCustomGesture = useCallback(() => {
    const name = newCustomName.trim();
    const description = newCustomDesc.trim();
    const replyHi = newCustomReplyHi.trim();
    const replyEn = newCustomReplyEn.trim();
    if (!name || !description || (!replyHi && !replyEn)) return;

    const created: CustomGestureDefinition = {
      id: `cg_${Date.now().toString(36)}`,
      name: name.slice(0, 50),
      description: description.slice(0, 180),
      replyHi: (replyHi || replyEn).slice(0, 150),
      replyEn: (replyEn || replyHi).slice(0, 150),
      createdAt: Date.now(),
    };
    setCustomGestures((prev) => {
      const next = [created, ...prev].slice(0, 20);
      saveCustomGestures(next);
      return next;
    });
    setNewCustomName('');
    setNewCustomDesc('');
    setNewCustomReplyHi('');
    setNewCustomReplyEn('');
  }, [newCustomName, newCustomDesc, newCustomReplyHi, newCustomReplyEn]);

  const handleDeleteCustomGesture = useCallback((id: string) => {
    setCustomGestures((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveCustomGestures(next);
      return next;
    });
  }, []);

  const handleClearGestureHistory = useCallback(() => {
    setGestureHistory([]);
    saveGestureHistory([]);
  }, []);

  // Real-Time Multimodal Vision Watcher (Hand Gestures, Facial Expressions, Eye Gestures, Body Language, Custom & Multi-Signal)
  useEffect(() => {
    if (!isLive || !isCameraOn || isScreenSharing) return;

    const timer = setInterval(() => {
      const ws = liveWsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (gestureCheckInFlightRef.current) return;
      if (isAiPausedRef.current) return;

      const latestFrame = latestVideoFrameRef.current;
      if (!latestFrame) return;

      const now = performance.now();
      const aiTalking = isAiPlaybackActiveRef.current;

      // While AI is silent & user isn't speaking -> monitor all visual reactions in real time
      const canCheckSilentReaction =
        !aiTalking &&
        now - lastUserSpokeAtRef.current >= 1000 &&
        now - lastAiFinishedAtRef.current >= 1800;

      // While AI is speaking -> watch for clear Stop Palm gesture to pause immediately
      const canCheckStopGesture = aiTalking && lastMotionScoreRef.current > 0.03;

      if (!canCheckSilentReaction && !canCheckStopGesture) return;

      gestureCheckInFlightRef.current = true;
      const previousFrame = prevVideoFrameRef.current;
      const olderFrame = olderVideoFrameRef.current;

      fetch('/api/gemini/detect-gesture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: latestFrame,
          previousImage: previousFrame || undefined,
          olderImage: olderFrame || undefined,
          isAiSpeaking: aiTalking,
          language: activeLanguage,
          lastExpression: lastTrackedExpressionRef.current,
          customGestures: customGesturesRef.current,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) return;

          const currentExpr =
            typeof data.expression === 'string' && data.expression.trim()
              ? data.expression.trim().toLowerCase()
              : 'neutral';
          lastTrackedExpressionRef.current = currentExpr;
          if (currentExpr === 'neutral') {
            lastRespondedExpressionRef.current = 'neutral';
          }

          if (!data.shouldRespond || !data.gesture || data.gesture === 'none') return;

          const gesture = String(data.gesture).trim().toLowerCase();
          const category = (
            typeof data.category === 'string' ? data.category.trim().toLowerCase() : 'hand'
          ) as VisualReactionCategory;
          const confidence = Number(data.confidence || 0);

          const minConf =
            gesture === 'stop_hand'
              ? 0.8
              : category === 'unclear'
                ? 0.62
                : category === 'face' || category === 'eye'
                  ? 0.76
                  : 0.72;
          if (confidence < minConf) return;

          if (category === 'face' && gesture === lastRespondedExpressionRef.current) {
            return;
          }

          const sentAt = performance.now();
          const last = lastGestureSentRef.current;
          if (sentAt - last.at < 3800) return;
          if (last.gesture === gesture && sentAt - last.at < 9000) return;

          lastGestureSentRef.current = { gesture, at: sentAt };
          if (category === 'face') {
            lastRespondedExpressionRef.current = gesture;
          }

          const detectedSignals: string[] = Array.isArray(data.detectedSignals)
            ? data.detectedSignals.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
            : [gesture];

          const useHindi = /hindi|hinglish|marathi|nepali|bhojpuri/i.test(activeLanguage);
          const catalogMatch = GESTURE_REACTION_MAP[gesture];
          const customMatch =
            category === 'custom' && typeof data.customGestureId === 'string'
              ? customGesturesRef.current.find((c) => c.id === data.customGestureId)
              : undefined;

          const emoji =
            category === 'custom'
              ? '✨'
              : category === 'unclear'
                ? '❓'
                : catalogMatch?.emoji || '✨';

          const labelHi =
            customMatch?.name ||
            (typeof data.labelHi === 'string' && data.labelHi.trim()) ||
            catalogMatch?.labelHi ||
            gesture;
          const labelEn =
            customMatch?.name ||
            (typeof data.labelEn === 'string' && data.labelEn.trim()) ||
            catalogMatch?.labelEn ||
            gesture;
          const displayLabel = useHindi ? labelHi : labelEn;

          const backendReplyHi = typeof data.replyHi === 'string' ? data.replyHi.trim() : '';
          const backendReplyEn = typeof data.replyEn === 'string' ? data.replyEn.trim() : '';

          const resolvedReplyHi =
            customMatch?.replyHi ||
            (detectedSignals.length > 1 && backendReplyHi ? backendReplyHi : '') ||
            catalogMatch?.replyHi ||
            backendReplyHi ||
            'मैं देख रहा हूँ!';
          const resolvedReplyEn =
            customMatch?.replyEn ||
            (detectedSignals.length > 1 && backendReplyEn ? backendReplyEn : '') ||
            catalogMatch?.replyEn ||
            backendReplyEn ||
            'I see you!';
          const replyText = useHindi ? resolvedReplyHi : resolvedReplyEn;

          if (gesture === 'stop_hand') {
            stopLiveAudio();
            isAiPausedRef.current = true;
            setIsAiPaused(true);
          }

          const historyEntry: GestureHistoryRecord = {
            id: `gh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            category,
            signalId: gesture,
            signals: detectedSignals,
            emoji,
            labelHi,
            labelEn,
            replyText,
            confidence: Math.round(confidence * 100) / 100,
            timestamp: Date.now(),
          };
          setGestureHistory((prev) => {
            const next = [historyEntry, ...prev].slice(0, 40);
            saveGestureHistory(next);
            return next;
          });

          if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
            liveWsRef.current.send(
              JSON.stringify({
                type: 'gestureDetected',
                gesture,
                category,
                detectedSignals,
                label: displayLabel,
                replyText,
              })
            );
          }
        })
        .catch(() => {
          // non-fatal vision check error
        })
        .finally(() => {
          gestureCheckInFlightRef.current = false;
        });
    }, 2000);

    return () => {
      clearInterval(timer);
    };
  }, [isLive, isCameraOn, isScreenSharing, activeLanguage]);

  const toggleCamera = async () => {
    if (isCameraOn) {
      stopCamera();
    } else {
      if (!canUseLiveVideoCall) {
        setShowVideoUpgradePrompt(true);
        return;
      }
      await startCamera(cameraFacingRef.current);
    }
  };

  const switchCameraFacing = async () => {
    if (!canUseLiveVideoCall) {
      setShowVideoUpgradePrompt(true);
      return;
    }
    const nextFacing = cameraFacingRef.current === 'user' ? 'environment' : 'user';
    setCameraFacing(nextFacing);
    cameraFacingRef.current = nextFacing;
    if (isCameraOnRef.current) {
      await startCamera(nextFacing);
    }
  };

  useEffect(() => {
    return () => {
      stopScreenShare();
      stopCamera();
      stopLiveSession(true);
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
  }, []);

  useEffect(() => {
    const checkPermission = async () => {
      try {
        const result = await navigator.permissions.query({ name: 'microphone' as any });
        setPermissionStatus(result.state);
        result.onchange = () => setPermissionStatus(result.state);
      } catch {}
    };
    checkPermission();
  }, []);

  const requestPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setPermissionStatus('granted');
      return true;
    } catch {
      setPermissionStatus('denied');
      return false;
    }
  };

  useEffect(() => {
    if (messages.length === 1 && messages[0].role === 'ai') {
      setMessages([{ role: 'ai', text: getInitialMessage() }]);
    }
  }, [activeLanguage, getInitialMessage]);

  const clearHistory = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setConfirmClear(false);
    setMessages([{ role: 'ai', text: getInitialMessage() }]);
    try {
      sessionStorage.removeItem(sessionStorageKey);
    } catch {}
  };

  const downsampleTo16kPcm = (inputArr: Float32Array, inputSampleRate: number): Int16Array => {
    const targetRate = 16000;
    if (inputSampleRate === targetRate) {
      const pcm = new Int16Array(inputArr.length);
      for (let i = 0; i < inputArr.length; i++) {
        const clamped = Math.max(-1, Math.min(1, inputArr[i]));
        pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      }
      return pcm;
    }
    const ratio = inputSampleRate / targetRate;
    const outputLength = Math.max(1, Math.floor(inputArr.length / ratio));
    const pcm = new Int16Array(outputLength);
    for (let i = 0; i < outputLength; i++) {
      const exactIdx = i * ratio;
      const idx0 = Math.floor(exactIdx);
      const idx1 = Math.min(idx0 + 1, inputArr.length - 1);
      const frac = exactIdx - idx0;
      const sample = inputArr[idx0] * (1 - frac) + inputArr[idx1] * frac;
      const clamped = Math.max(-1, Math.min(1, sample));
      pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return pcm;
  };

  const uint8ToBase64 = (bytes: Uint8Array): string => {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const sub = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...sub);
    }
    return btoa(binary);
  };

  // Silently save spoken Live turns into long-term AI Memory WITHOUT cluttering the live screen with text history
  const flushLiveTurnToMemorySilently = async () => {
    const uText = liveUserTurnRef.current.trim();
    const aText = liveAiTurnRef.current.trim();
    liveUserTurnRef.current = '';
    liveAiTurnRef.current = '';

    if (!uText && !aText) return;

    void logUserActivity({
      category: 'voice_talk',
      title: (uText || 'Live Voice Q&A').slice(0, 80),
      prompt: uText || '(Spoken Live Voice)',
      response: aText || '(Live Audio Reply)',
      meta: `Live Voice · ${activeLanguage}`,
    });

    if (uText && aText) {
      saveAiChatMemoryExchange({
        user,
        source: 'live_ai',
        userText: uText,
        aiText: aText,
        language: activeLanguage,
      })
        .then((saved) => {
          if (saved) {
            longMemoriesRef.current = getLocalAiChatMemories(user);
            setMemoryCount(longMemoriesRef.current.length);
          }
        })
        .catch(() => {});
    }

    // Track recent spoken live turns for contextual developer corrections/updates
    const recentLiveContext = [
      ...messagesRef.current.slice(-4),
      ...liveRecentTurnsRef.current.slice(-6),
    ].slice(-6);
    if (uText) {
      liveRecentTurnsRef.current = [
        ...liveRecentTurnsRef.current,
        { role: 'user' as const, text: uText },
        ...(aText ? [{ role: 'ai' as const, text: aText }] : []),
      ].slice(-8);
    }

    // Detect explicit Personal Voice activation command ("मेरी आवाज़ में बात करो" / "speak in my voice")
    if (uText && /(मेरी\s*आवा[जज़]\s*में\s*बात|meri\s*aa?wa[jz]\s*mein|speak\s+in\s+my\s+voice|use\s+my\s+personal\s+voice)/i.test(uText)) {
      const res = activatePersonalVoiceByCommand();
      setLiveKnowledgeToast(res.message);
      setTimeout(() => setLiveKnowledgeToast(null), 5500);
    }

    // Developer-only (nirajkannaujiya920@gmail.com) live knowledge save/update interceptor
    if (uText) {
      try {
        const teachRes = await handlePossibleTeachCommand(uText, recentLiveContext);
        if (teachRes.handled && teachRes.savedTopic && teachRes.savedAnswer) {
          setLiveKnowledgeToast(
            `${teachRes.wasUpdate ? 'Updated' : 'Saved'} in System: ${teachRes.savedTopic}`
          );
          setTimeout(() => setLiveKnowledgeToast(null), 5000);
          if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
            liveWsRef.current.send(
              JSON.stringify({
                type: 'knowledgeUpdated',
                topic: teachRes.savedTopic,
                answer: teachRes.savedAnswer,
              })
            );
          }
        }
      } catch {
        // non-fatal
      }
    }
  };

  const startOutputAnalyserLoop = () => {
    if (analyserRafRef.current) cancelAnimationFrame(analyserRafRef.current);
    const dataArray = new Uint8Array(64);
    let lastPaint = 0;

    const tick = (now: number) => {
      if (!liveOutputAnalyserRef.current) {
        setAiAudioLevel(0);
        return;
      }
      if (now - lastPaint >= 50) {
        lastPaint = now;
        if (isAiPlaybackActiveRef.current) {
          liveOutputAnalyserRef.current.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          setAiAudioLevel(Math.min(1, rms * 4.2));
        } else {
          setAiAudioLevel((prev) => (prev > 0.02 ? prev * 0.65 : 0));
        }
      }
      analyserRafRef.current = requestAnimationFrame(tick);
    };
    analyserRafRef.current = requestAnimationFrame(tick);
  };

  const stopLiveSession = (isManual = true) => {
    if (isManual) {
      manualLiveStopRef.current = true;
      liveReconnectAttemptsRef.current = 0;
      pendingStartWithCameraRef.current = false;
      pendingStartWithScreenRef.current = false;
      stopScreenShare();
      stopCamera();
    }
    if (liveReconnectTimerRef.current) {
      clearTimeout(liveReconnectTimerRef.current);
      liveReconnectTimerRef.current = null;
    }
    if (livePingTimerRef.current) {
      clearInterval(livePingTimerRef.current);
      livePingTimerRef.current = null;
    }
    if (analyserRafRef.current) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = 0;
    }
    void flushLiveTurnToMemorySilently();
    stopLiveAudio();
    if (liveWsRef.current) {
      const ws = liveWsRef.current;
      liveWsRef.current = null;
      ws.onclose = null;
      ws.onerror = null;
      ws.onmessage = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close(1000, 'Client ended session');
      }
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect();
      } catch {}
      silentGainRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    if (liveInputContextRef.current) {
      liveInputContextRef.current.close().catch(() => {});
      liveInputContextRef.current = null;
    }
    if (duckRestoreTimerRef.current) {
      clearTimeout(duckRestoreTimerRef.current);
      duckRestoreTimerRef.current = null;
    }
    liveOutputAnalyserRef.current = null;
    liveOutputGainRef.current = null;
    if (liveOutputContextRef.current) {
      liveOutputContextRef.current.close().catch(() => {});
      liveOutputContextRef.current = null;
    }
    nextPlayTimeRef.current = 0;
    isAiPlaybackActiveRef.current = false;
    isAiPausedRef.current = false;
    speechHoldUntilRef.current = 0;
    bargeInSpeechStartRef.current = 0;
    setIsAiPaused(false);
    setAiAudioLevel(0);
    setUserAudioLevel(0);
    setIsMicMuted(false);
    isMicMutedRef.current = false;
    setIsSpeaking(false);
    setIsLive(false);
    setIsLiveConnecting(false);
  };

  const scheduleLiveReconnect = (reasonMessage?: string) => {
    if (manualLiveStopRef.current) return;
    if (liveReconnectAttemptsRef.current >= 2) {
      setLiveError(reasonMessage || 'Live Voice connection dropped. Please tap the mic to reconnect.');
      stopLiveSession(true);
      return;
    }
    liveReconnectAttemptsRef.current += 1;
    const delayMs = liveReconnectAttemptsRef.current * 1200;
    const keepCamera = isCameraOnRef.current;
    stopLiveSession(false);
    pendingStartWithCameraRef.current = keepCamera;
    setIsLiveConnecting(true);
    setLiveError('Reconnecting Live AI...');
    liveReconnectTimerRef.current = setTimeout(() => {
      if (!manualLiveStopRef.current) {
        startLiveSession(true, keepCamera);
      }
    }, delayMs);
  };

  const startLiveSession = async (isReconnect = false, withCamera = false) => {
    if (isLiveConnecting && !isReconnect) return;
    const allowCamera = withCamera && canUseLiveVideoCall;
    manualLiveStopRef.current = false;
    pendingStartWithCameraRef.current = allowCamera;
    if (!isReconnect) {
      liveReconnectAttemptsRef.current = 0;
      setLiveError(null);
      setCameraError(null);
    }
    setIsLiveConnecting(true);

    try {
      if (permissionStatus !== 'granted') {
        const granted = await requestPermission();
        if (!granted) {
          setIsLiveConnecting(false);
          setLiveError('Microphone access is required for Live AI talk.');
          return;
        }
      }

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const outCtx = new AudioCtx();
      if (outCtx.state === 'suspended') {
        await outCtx.resume().catch(() => {});
      }
      const analyser = outCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.6;
      const outGain = outCtx.createGain();
      outGain.gain.value = 1.0;
      analyser.connect(outGain);
      outGain.connect(outCtx.destination);
      liveOutputAnalyserRef.current = analyser;
      liveOutputGainRef.current = outGain;
      liveOutputContextRef.current = outCtx;
      nextPlayTimeRef.current = 0;
      isAiPausedRef.current = false;
      setIsAiPaused(false);

      const currentSessionTurns = messagesRef.current
        .slice(1)
        .slice(-4)
        .map((m) => `${m.role === 'user' ? 'Student' : 'NIRAJ AI'}: ${m.text.slice(0, 120)}`)
        .join('\n');

      const longTermDigest = buildLongTermMemoryContext(
        longMemoriesRef.current,
        'yesterday kal past conversation remember name class',
        1750
      );

      const combinedContext = [longTermDigest, currentSessionTurns]
        .filter(Boolean)
        .join('\n\nCurrent session:\n')
        .slice(0, 2350);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        language: activeLanguage,
        voiceName: effectivePlaybackVoice.geminiVoiceName || 'Puck',
        voiceId: effectivePlaybackVoice.id || 'niraj_founder_voice',
      });
      if (effectivePlaybackVoice.ttsStyle) {
        params.set('voicePersona', effectivePlaybackVoice.ttsStyle.slice(0, 160));
      }
      if (combinedContext) params.set('context', combinedContext);

      let liveIdToken: string | null = null;
      if (auth.currentUser) {
        try {
          liveIdToken = await auth.currentUser.getIdToken();
          if (liveIdToken) params.set('auth', '1');
        } catch {
          liveIdToken = null;
        }
      }

      const wsUrl = `${protocol}//${window.location.host}/api/live?${params.toString()}`;
      const ws = new WebSocket(wsUrl);
      liveWsRef.current = ws;

      ws.onopen = () => {
        if (liveIdToken && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'auth', idToken: liveIdToken }));
        }
      };

      let hadServerError = false;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ready') {
            liveReconnectAttemptsRef.current = 0;
            setIsLive(true);
            setIsLiveConnecting(false);
            setLiveError(null);
            recordDailyActivity(user).catch(() => {});
            startAudioCapture();
            startOutputAnalyserLoop();

            if (canUseLiveVideoCall && (pendingStartWithCameraRef.current || isCameraOnRef.current)) {
              pendingStartWithCameraRef.current = false;
              void startCamera(cameraFacingRef.current);
            } else {
              pendingStartWithCameraRef.current = false;
            }

            if (pendingStartWithScreenRef.current) {
              pendingStartWithScreenRef.current = false;
              requestStartScreenShare();
            } else if (isScreenSharingRef.current && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'screenContext', active: true }));
            }

            if (livePingTimerRef.current) clearInterval(livePingTimerRef.current);
            livePingTimerRef.current = setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'ping' }));
              }
            }, 15_000);
          } else if (msg.type === 'audio' && msg.data) {
            if (!isAiPausedRef.current) {
              playLiveAudio(msg.data);
            }
          } else if (msg.type === 'userTranscript' && typeof msg.text === 'string') {
            // Buffer silently for long-term memory ONLY (not displayed on live screen)
            liveUserTurnRef.current = `${liveUserTurnRef.current} ${msg.text}`.trim();
          } else if (msg.type === 'aiTranscript' && typeof msg.text === 'string') {
            // Buffer silently for long-term memory ONLY (not displayed on live screen)
            if (!isAiPausedRef.current) {
              liveAiTurnRef.current = `${liveAiTurnRef.current} ${msg.text}`.trim();
            }
          } else if (msg.type === 'paused') {
            stopLiveAudio();
            isAiPausedRef.current = true;
            setIsAiPaused(true);
          } else if (msg.type === 'resumed') {
            isAiPausedRef.current = false;
            setIsAiPaused(false);
          } else if (msg.type === 'interrupted') {
            stopLiveAudio();
          } else if (msg.type === 'turnComplete') {
            void flushLiveTurnToMemorySilently();
          } else if (msg.type === 'pong') {
            // keep-alive
          } else if (msg.type === 'closed') {
            hadServerError = true;
            const reasonText = String(msg.reason || '');
            if (/quota|billing|resource_exhausted|429/i.test(reasonText)) {
              setLiveError('Sorry, the server is busy right now. Please try again in a moment.');
              stopLiveSession(true);
            } else {
              scheduleLiveReconnect(reasonText || 'Live AI session closed. Reconnecting...');
            }
          } else if (msg.type === 'error') {
            hadServerError = true;
            const rawErr = String(msg.message || '');
            setLiveError(
              /quota|billing|api.?key|resource_exhausted|settings\s*>\s*secrets|429/i.test(rawErr) || !rawErr
                ? 'Sorry, the server is busy right now. Please try again in a moment.'
                : rawErr
            );
            stopLiveSession(true);
          }
        } catch (err) {
          console.warn('Failed to parse Live API message:', err);
        }
      };

      ws.onclose = () => {
        if (!manualLiveStopRef.current && !hadServerError) {
          scheduleLiveReconnect();
        } else if (!hadServerError) {
          stopLiveSession(true);
        }
      };

      ws.onerror = () => {
        if (!manualLiveStopRef.current && !hadServerError) {
          hadServerError = true;
          scheduleLiveReconnect('Could not connect to Live AI. Please try again in a moment.');
        }
      };
    } catch {
      setLiveError('Could not start Live AI session. Please try again.');
      stopLiveSession(true);
    }
  };

  const startAudioCapture = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new AudioCtx();
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume().catch(() => {});
      }
      liveInputContextRef.current = inputCtx;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(2048, 1, 1);

      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;
      silentGainRef.current = silentGain;

      processor.onaudioprocess = (e) => {
        const ws = liveWsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        if (ws.bufferedAmount > 65_536) return;

        const inputData = e.inputBuffer.getChannelData(0);
        if (isMicMutedRef.current) {
          const now = performance.now();
          if (now - lastUserLevelUpdateRef.current > 100) {
            lastUserLevelUpdateRef.current = now;
            setUserAudioLevel(0);
          }
          const silentPcm = new Int16Array(
            Math.max(1, Math.floor(inputData.length / (inputCtx.sampleRate / 16000)))
          );
          ws.send(JSON.stringify({ audio: uint8ToBase64(new Uint8Array(silentPcm.buffer)) }));
          return;
        }

        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sum / inputData.length);
        // Keep mid-speech threshold gentle so browser-AEC-filtered user voice ("रुको / stop") is always heard cleanly
        const activeThreshold = isAiPlaybackActiveRef.current
          ? Math.max(thresholdRef.current, 0.016)
          : thresholdRef.current;

        const now = performance.now();
        if (rms >= activeThreshold) {
          speechHoldUntilRef.current = now + 450;
          lastUserSpokeAtRef.current = now;
        }
        const isSpeechOpen = rms >= activeThreshold || now < speechHoldUntilRef.current;

        // Soft-duck AI playback briefly if user speaks strongly over AI so user's interrupt command is crystal clear
        if (isAiPlaybackActiveRef.current && !isAiPausedRef.current) {
          const bargeInThreshold = Math.max(thresholdRef.current, 0.024);
          if (rms >= bargeInThreshold) {
            if (bargeInSpeechStartRef.current === 0) {
              bargeInSpeechStartRef.current = now;
            } else if (
              now - bargeInSpeechStartRef.current >= 220 &&
              liveOutputGainRef.current &&
              liveOutputContextRef.current
            ) {
              try {
                liveOutputGainRef.current.gain.setTargetAtTime(
                  0.28,
                  liveOutputContextRef.current.currentTime,
                  0.04
                );
                if (duckRestoreTimerRef.current) clearTimeout(duckRestoreTimerRef.current);
                duckRestoreTimerRef.current = setTimeout(() => {
                  if (
                    liveOutputGainRef.current &&
                    liveOutputContextRef.current &&
                    !isAiPausedRef.current
                  ) {
                    try {
                      liveOutputGainRef.current.gain.setTargetAtTime(
                        1.0,
                        liveOutputContextRef.current.currentTime,
                        0.08
                      );
                    } catch {}
                  }
                }, 650);
              } catch {}
            }
          } else {
            bargeInSpeechStartRef.current = 0;
          }
        } else {
          bargeInSpeechStartRef.current = 0;
        }

        if (now - lastUserLevelUpdateRef.current > 75) {
          lastUserLevelUpdateRef.current = now;
          setUserAudioLevel(isSpeechOpen ? Math.min(1, rms * 8) : 0);
        }

        const pcmData = !isSpeechOpen
          ? new Int16Array(Math.max(1, Math.floor(inputData.length / (inputCtx.sampleRate / 16000))))
          : downsampleTo16kPcm(inputData, inputCtx.sampleRate);

        const base64Data = uint8ToBase64(new Uint8Array(pcmData.buffer));
        ws.send(JSON.stringify({ audio: base64Data }));
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);
      processorRef.current = processor;
    } catch {
      setLiveError('Microphone capture failed. Please check mic permissions.');
      stopLiveSession(true);
    }
  };

  const playLiveAudio = (base64Data: string) => {
    if (isAiPausedRef.current) return;
    const outputCtx = liveOutputContextRef.current;
    if (!outputCtx) return;

    if (outputCtx.state === 'suspended') {
      outputCtx.resume().catch(() => {});
    }
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {}
      audioSourceRef.current = null;
    }

    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);

    const numSamples = Math.floor(bytes.byteLength / 2);
    if (numSamples === 0) return;

    const pcmData = new Int16Array(bytes.buffer, 0, numSamples);
    const float32Data = new Float32Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      float32Data[i] = pcmData[i] / 32768.0;
    }

    const now = outputCtx.currentTime;
    const isFreshStart = nextPlayTimeRef.current <= now + 0.012;
    if (isFreshStart) {
      if (liveOutputGainRef.current) {
        try {
          liveOutputGainRef.current.gain.setTargetAtTime(1.0, now, 0.03);
        } catch {}
      }
      const fadeSamples = Math.min(48, numSamples);
      for (let i = 0; i < fadeSamples; i++) {
        float32Data[i] *= i / fadeSamples;
      }
      nextPlayTimeRef.current = now + 0.14;
    }

    const buffer = outputCtx.createBuffer(1, numSamples, 24000);
    buffer.getChannelData(0).set(float32Data);

    const source = outputCtx.createBufferSource();
    source.buffer = buffer;
    if (liveOutputAnalyserRef.current) {
      source.connect(liveOutputAnalyserRef.current);
    } else {
      source.connect(outputCtx.destination);
    }

    isAiPlaybackActiveRef.current = true;
    setIsSpeaking(true);

    source.onended = () => {
      liveAudioSourcesRef.current = liveAudioSourcesRef.current.filter((s) => s !== source);
      if (liveAudioSourcesRef.current.length === 0) {
        isAiPlaybackActiveRef.current = false;
        lastAiFinishedAtRef.current = performance.now();
        setIsSpeaking(false);
      }
    };

    const startTime = nextPlayTimeRef.current;
    source.start(startTime);
    nextPlayTimeRef.current = startTime + buffer.duration;
    liveAudioSourcesRef.current.push(source);
  };

  const stopLiveAudio = () => {
    liveAudioSourcesRef.current.forEach((source) => {
      try {
        source.onended = null;
        source.stop();
      } catch {}
    });
    liveAudioSourcesRef.current = [];
    nextPlayTimeRef.current = 0;
    isAiPlaybackActiveRef.current = false;
    bargeInSpeechStartRef.current = 0;
    lastAiFinishedAtRef.current = performance.now();
    if (liveOutputGainRef.current && liveOutputContextRef.current) {
      try {
        liveOutputGainRef.current.gain.setTargetAtTime(
          1.0,
          liveOutputContextRef.current.currentTime,
          0.03
        );
      } catch {}
    }
    setIsSpeaking(false);
  };

  const toggleLivePause = useCallback(() => {
    const nextPaused = !isAiPausedRef.current;
    isAiPausedRef.current = nextPaused;
    setIsAiPaused(nextPaused);
    if (nextPaused) {
      stopLiveAudio();
    }
    if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
      try {
        liveWsRef.current.send(JSON.stringify({ type: 'pauseControl', paused: nextPaused }));
      } catch {}
    }
  }, []);

  const toggleListening = async (withCamera = false) => {
    if (isLive || isLiveConnecting) {
      stopLiveSession(true);
    } else {
      if (withCamera && !canUseLiveVideoCall) {
        setShowVideoUpgradePrompt(true);
        return;
      }
      await startLiveSession(false, withCamera);
    }
  };

  const speak = async (text?: string, preGeneratedAudio?: string) => {
    const safeText = typeof text === 'string' ? text.trim() : '';
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {}
      audioSourceRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    if (!safeText && !preGeneratedAudio) {
      setIsSpeaking(false);
      return;
    }

    if (!preGeneratedAudio && safeText) {
      await studioSpeakText(safeText, {
        language: activeLanguage,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
      return;
    }

    setIsSpeaking(true);
    try {
      const voice = effectivePlaybackVoice.geminiVoiceName || 'Puck';
      const base64Audio =
        typeof preGeneratedAudio === 'string' && preGeneratedAudio.trim()
          ? preGeneratedAudio
          : safeText
            ? await generateSpeech(safeText, voice, effectivePlaybackVoice.ttsStyle, {
                voiceId: effectivePlaybackVoice.id,
                gender: effectivePlaybackVoice.gender,
              })
            : null;

      if (!base64Audio || typeof base64Audio !== 'string') {
        if (!safeText || typeof window === 'undefined' || !('speechSynthesis' in window)) {
          setIsSpeaking(false);
          return;
        }
        const speechLang = getSpeechCodeForLanguage(activeLanguage);
        const isHindiSpeech = speechLang.startsWith('hi') || /[\u0900-\u097F]/.test(safeText);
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
        utterance.lang = speechLang;
        utterance.rate = 1.0;
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
        return;
      }

      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const audioContext = audioContextRef.current;
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      const sanitizedBase64 = base64Audio.replace(/^data:audio\/[\w.+-]+;base64,/, '').replace(/\s/g, '');
      const binaryString = window.atob(sanitizedBase64);
      const audioData = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) audioData[i] = binaryString.charCodeAt(i);

      let audioBuffer: AudioBuffer;
      try {
        audioBuffer = await audioContext.decodeAudioData(audioData.buffer.slice(0));
      } catch {
        const buffer = audioData.buffer;
        const numSamples = Math.floor(buffer.byteLength / 2);
        const pcm16 = new Int16Array(buffer, 0, numSamples);
        audioBuffer = audioContext.createBuffer(1, numSamples, 24000);
        const channelData = audioBuffer.getChannelData(0);
        for (let i = 0; i < numSamples; i++) {
          channelData[i] = pcm16[i] / 32768;
        }
      }

      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      source.onended = () => {
        setIsSpeaking(false);
        audioSourceRef.current = null;
      };
      audioSourceRef.current = source;
      source.start(0);
    } catch {
      setIsSpeaking(false);
    }
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || loading) return;

    const userMsg: VoiceMessage = { role: 'user', text };
    const snapshot = messagesRef.current.slice(-14);
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      if (/(मेरी\s*आवा[जज़]\s*में\s*बात|meri\s*aa?wa[jz]\s*mein|speak\s+in\s+my\s+voice|use\s+my\s+personal\s+voice)/i.test(text)) {
        const res = activatePersonalVoiceByCommand();
        setMessages((prev) => [...prev, { role: 'ai', text: res.message }]);
        setLoading(false);
        void speak(res.message);
        return;
      }

      const teachResult = await handlePossibleTeachCommand(text, snapshot);
      if (teachResult.handled && teachResult.reply) {
        setMessages((prev) => [...prev, { role: 'ai', text: teachResult.reply! }]);
        setLoading(false);
        saveAiChatMemoryExchange({
          user,
          source: 'live_ai',
          userText: text,
          aiText: teachResult.reply.trim(),
          language: activeLanguage,
        })
          .then((saved) => {
            if (saved) {
              longMemoriesRef.current = getLocalAiChatMemories(user);
              setMemoryCount(longMemoriesRef.current.length);
            }
          })
          .catch(() => {});
        speak(teachResult.reply);
        return;
      }

      const historyPayload: ChatTurnPayload[] = snapshot.map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        text: m.text.slice(0, 1200),
      }));

      const memoryContext = buildLongTermMemoryContext(longMemoriesRef.current, text, 3000);

      const rawReply = await askVoiceAssistant(
        text,
        historyPayload,
        activeLanguage,
        memoryContext || undefined
      );
      const aiText =
        typeof rawReply === 'string' && rawReply.trim()
          ? rawReply
          : 'Maaf kijiye, abhi jawab nahi mil paaya. Kripya dobara try karein.';
      setMessages((prev) => [...prev, { role: 'ai', text: aiText }]);
      setLoading(false);
      recordDailyActivity(user).catch(() => {});

      if (typeof rawReply === 'string' && rawReply.trim()) {
        saveAiChatMemoryExchange({
          user,
          source: 'live_ai',
          userText: text,
          aiText: rawReply.trim(),
          language: activeLanguage,
        })
          .then((saved) => {
            if (saved) {
              longMemoriesRef.current = getLocalAiChatMemories(user);
              setMemoryCount(longMemoriesRef.current.length);
            }
          })
          .catch(() => {});
      }

      speak(aiText);
    } catch (err: any) {
      const errText =
        typeof err?.message === 'string' && err.message.trim() ? err.message : t('errorOccurred');
      setMessages((prev) => [...prev, { role: 'ai', text: errText }]);
      setLoading(false);
    }
  };

  // Lifelike reaction state for the Human Live Avatar
  const liveMoodState = isLiveConnecting
    ? {
        label: 'Connecting live with NIRAJ AI...',
        ringColor: 'rgba(56, 189, 248, 0.55)',
      }
    : isAiPaused
      ? {
          label: "Paused · कहें 'आगे चलो' या 'अब बोलो'",
          ringColor: 'rgba(245, 158, 11, 0.65)',
        }
      : isSpeaking
        ? {
            label: "NIRAJ AI बोल रहा है · रोकने के लिए कहें 'रुको'",
            ringColor: 'rgba(250, 204, 21, 0.78)',
          }
        : isMicMuted
          ? {
              label: 'Mic muted · Tap mic to speak',
              ringColor: 'rgba(148, 163, 184, 0.4)',
            }
          : userAudioLevel > 0.14
            ? {
                label: isCameraOn ? 'Seeing you & listening closely...' : 'Listening closely to you...',
                ringColor: 'rgba(52, 211, 153, 0.78)',
              }
            : isCameraOn
              ? {
                  label: 'Camera active · Listening',
                  ringColor: 'rgba(99, 102, 241, 0.65)',
                }
              : {
                  label: 'Ready & listening · Speak naturally',
                  ringColor: 'rgba(59, 130, 246, 0.6)',
                };

  // Dynamic scale & gentle lifelike head motion synchronized to voice energy
  const avatarScale = isSpeaking
    ? 1.02 + aiAudioLevel * 0.055
    : userAudioLevel > 0.14
      ? 1.025 + userAudioLevel * 0.025
      : 1.0;

  return (
    <div className="flex flex-col h-[calc(100vh-165px)] sm:h-[calc(100vh-180px)] max-w-4xl mx-auto">
      {/* Clean, Clutter-Free Top Bar (No 739/800 badge!) */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => {
              if (isLive || isLiveConnecting) stopLiveSession(true);
              setMessages(createFreshMessages());
              try {
                sessionStorage.removeItem(sessionStorageKey);
              } catch {}
              navigate('/');
            }}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black flex items-center gap-1.5 truncate">
              <Zap size={17} className="text-amber-500 shrink-0" />
              <span className="truncate">NIRAJ Live AI</span>
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
              Human-Like Voice &amp; Camera Friend
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              studioStopSpeaking();
              navigate('/voice-studio');
            }}
            className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold border border-sky-200 dark:border-sky-800/70"
            title="Change AI Voice in Voice Studio"
          >
            <AudioLines size={14} />
            <span data-no-translate="true" translate="no" className="notranslate hidden md:inline max-w-[110px] truncate">
              {voicePrefs.usePersonalVoiceWhenActive && voicePrefs.personalVoice.enabled
                ? voicePrefs.personalVoice.displayName
                : selectedVoice.personalityName}
            </span>
          </button>

          {isVerifiedOwnerUser(user) && (
            <button
              onClick={() => navigate('/notes?tab=memory')}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold border border-blue-200 dark:border-blue-800/70"
              title="View Saved AI Memory"
            >
              <History size={14} />
              <span className="hidden sm:inline">Memory</span>
              {memoryCount > 0 && <span className="tabular-nums">({memoryCount})</span>}
            </button>
          )}

          <button
            onClick={() => setShowLangModal(true)}
            className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold"
            title="Live AI Reply Language"
          >
            <Globe2 size={14} />
            <span className="max-w-[68px] truncate">{activeLanguage}</span>
          </button>

          {!isLive && !isLiveConnecting && (
            <button
              onClick={clearHistory}
              className={`px-2 py-2 rounded-xl text-xs font-bold flex items-center gap-1 ${
                confirmClear
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-red-500'
              }`}
              title="Clear Chat Screen"
            >
              <Trash2 size={16} />
              {confirmClear && <span>Clear?</span>}
            </button>
          )}

          <button
            onClick={() => {
              setShowReactionDrawer((v) => !v);
              setShowSettings(false);
            }}
            className={`p-2 rounded-xl transition-all ${
              showReactionDrawer
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-indigo-500'
            }`}
            title="Reaction History & Custom"
            aria-label="Reaction History and Custom"
          >
            <Activity size={17} />
          </button>

          <button
            onClick={() => {
              setShowSettings(!showSettings);
              setShowReactionDrawer(false);
            }}
            className={`p-2 rounded-xl transition-all ${
              showSettings
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-blue-500'
            }`}
            title="Voice Sensitivity"
          >
            <Sliders size={17} />
          </button>
        </div>
      </div>

      {/* Reaction History & Custom Gestures Drawer (Hidden until tapped) */}
      <AnimatePresence>
        {showReactionDrawer && (
          <motion.div
            key="reaction-history-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-3"
          >
            <div className="p-3.5 bg-slate-50 dark:bg-slate-900/90 rounded-2xl border border-indigo-200/70 dark:border-indigo-800/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReactionDrawerTab('history')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      reactionDrawerTab === 'history'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    History ({gestureHistory.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReactionDrawerTab('custom')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      reactionDrawerTab === 'custom'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Custom ({customGestures.length})
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  {reactionDrawerTab === 'history' && gestureHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearGestureHistory}
                      className="text-[11px] font-bold text-rose-500 hover:underline px-1.5 py-0.5"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowReactionDrawer(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label="Close panel"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {reactionDrawerTab === 'history' ? (
                gestureHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                    No records yet.
                  </p>
                ) : (
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {gestureHistory.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {item.emoji} {item.labelHi}{' '}
                            <span className="text-[10px] font-normal text-slate-400">
                              ({item.category})
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                            {item.replyText}
                          </p>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                          {new Date(item.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newCustomName}
                      onChange={(e) => setNewCustomName(e.target.value)}
                      placeholder="Name (e.g. Two-Hand Wave)"
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none"
                    />
                    <input
                      type="text"
                      value={newCustomDesc}
                      onChange={(e) => setNewCustomDesc(e.target.value)}
                      placeholder="How it looks on camera..."
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none"
                    />
                    <input
                      type="text"
                      value={newCustomReplyHi}
                      onChange={(e) => setNewCustomReplyHi(e.target.value)}
                      placeholder="Hindi AI Reply"
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newCustomReplyEn}
                        onChange={(e) => setNewCustomReplyEn(e.target.value)}
                        placeholder="English AI Reply"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomGesture}
                        disabled={
                          !newCustomName.trim() ||
                          !newCustomDesc.trim() ||
                          (!newCustomReplyHi.trim() && !newCustomReplyEn.trim())
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                      >
                        <Plus size={13} />
                        Add
                      </button>
                    </div>
                  </div>
                  {customGestures.length > 0 && (
                    <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                      {customGestures.map((cg) => (
                        <div
                          key={cg.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              ✨ {cg.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {cg.description} → {cg.replyHi}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomGesture(cg.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-500 shrink-0"
                            aria-label="Delete custom item"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mic Sensitivity Drawer */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            key="voice-settings-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-3"
          >
            <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/30 rounded-2xl border border-blue-200/70 dark:border-blue-800/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles size={15} className="text-blue-600 dark:text-blue-400" />
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                      Voice Sensitivity
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Filter background noise during live call
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold font-mono bg-white dark:bg-gray-900 px-2 py-0.5 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 tabular-nums">
                  {noiseThreshold}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={noiseThreshold}
                onChange={(e) => setNoiseThreshold(parseInt(e.target.value, 10))}
                className="w-full h-1.5 bg-blue-200 dark:bg-blue-900/50 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIVE FACE-TO-FACE HUMAN AVATAR CALL STAGE (Zero Text Transcript Clutter on Screen!) */}
      {isLive || isLiveConnecting ? (
        <div className="flex-1 flex flex-col justify-between rounded-3xl overflow-hidden bg-gradient-to-b from-[#090d16] via-[#0e1526] to-[#070a12] border border-slate-800 shadow-2xl relative p-4 sm:p-6">
          {/* Top Call Bar inside Stage */}
          <div className="flex flex-wrap items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span>NIRAJ AI · Live Face-to-Face</span>
              <span
                data-no-translate="true"
                translate="no"
                className="notranslate hidden sm:inline px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/30 text-sky-200 text-[10px]"
              >
                {selectedVoice.personalityName}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {isScreenSharing && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/25 border border-sky-400/60 text-sky-100 text-[11px] font-bold">
                  <span className={`w-2 h-2 rounded-full ${isScreenPaused ? 'bg-amber-400' : 'bg-sky-300 animate-pulse'}`} />
                  <span>{isScreenPaused ? 'Screen Paused' : 'Screen Sharing Active'}</span>
                  <button
                    type="button"
                    onClick={togglePauseScreenShare}
                    className="ml-1 px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[10px]"
                    title={isScreenPaused ? 'Resume Screen Sharing' : 'Pause Screen Sharing'}
                  >
                    {isScreenPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={stopScreenShare}
                    className="px-1.5 py-0.5 rounded bg-rose-500/80 hover:bg-rose-500 text-white text-[10px]"
                  >
                    Stop
                  </button>
                </div>
              )}
              {isCameraOn && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                  <Eye size={13} />
                  <span>{cameraFacing === 'user' ? 'Front Vision ON' : 'Back Vision ON'}</span>
                </div>
              )}
            </div>
          </div>

          {/* Picture-in-Picture Live Shared Screen Preview */}
          {isScreenSharing && (
            <div className="absolute top-14 left-4 z-30 w-40 h-28 sm:w-52 sm:h-32 rounded-2xl overflow-hidden border-2 border-sky-400/80 bg-slate-950 shadow-2xl">
              <video
                ref={screenVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedData={() => captureAndSendScreenFrame()}
                className={`w-full h-full object-contain bg-black ${isScreenPaused ? 'opacity-40' : ''}`}
              />
              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-sky-600/90 text-[9px] font-bold text-white uppercase">
                {isScreenPaused ? 'Paused' : 'Live Screen'}
              </span>
              <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={togglePauseScreenShare}
                  title={isScreenPaused ? 'Resume' : 'Pause'}
                  className="p-1 rounded-full bg-black/75 text-white hover:bg-black"
                >
                  {isScreenPaused ? <Play size={12} /> : <Pause size={12} />}
                </button>
                <button
                  type="button"
                  onClick={stopScreenShare}
                  title="Stop Screen Sharing"
                  className="p-1 rounded-full bg-rose-600 text-white hover:bg-rose-500"
                >
                  <MonitorOff size={12} />
                </button>
              </div>
            </div>
          )}

          {/* Developer System Knowledge Updated Toast */}
          {liveKnowledgeToast && (
            <div className="absolute top-14 left-4 right-4 sm:right-auto z-40 max-w-md px-3.5 py-2 rounded-xl bg-emerald-600/95 border border-emerald-300/50 text-white text-xs font-bold shadow-lg flex items-center gap-2">
              <ShieldCheck size={15} className="shrink-0 text-emerald-100" />
              <span className="truncate">{liveKnowledgeToast}</span>
            </div>
          )}

          {/* Picture-in-Picture Live User Camera Preview (Front / Back) */}
          {isCameraOn && (
            <div className="absolute top-14 right-4 z-30 w-28 h-40 sm:w-36 sm:h-48 rounded-2xl overflow-hidden border-2 border-emerald-400/70 bg-black shadow-2xl">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedData={() => captureAndSendVideoFrame()}
                className={`w-full h-full object-cover ${cameraFacing === 'user' ? 'scale-x-[-1]' : ''}`}
              />
              <button
                type="button"
                onClick={switchCameraFacing}
                title="Switch Front / Back Camera"
                className="absolute bottom-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black/90 transition-colors"
              >
                <SwitchCamera size={15} />
              </button>
              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[9px] font-bold text-emerald-300 uppercase">
                {cameraFacing === 'user' ? 'Front' : 'Back'}
              </span>
            </div>
          )}

          {/* Center Lifelike Human Avatar Portrait */}
          <div className="flex-1 flex flex-col items-center justify-center relative my-2">
            {/* Ambient Voice Aura */}
            <motion.div
              animate={{
                scale: isSpeaking ? 1.08 + aiAudioLevel * 0.24 : userAudioLevel > 0.14 ? 1.06 + userAudioLevel * 0.12 : [1, 1.04, 1],
                opacity: isSpeaking ? 0.55 + aiAudioLevel * 0.4 : 0.32,
              }}
              transition={{ duration: isSpeaking ? 0.1 : 2.8, repeat: isSpeaking ? 0 : Infinity, ease: 'easeInOut' }}
              style={{
                background: `radial-gradient(circle, ${liveMoodState.ringColor} 0%, rgba(15,23,42,0) 70%)`,
              }}
              className="absolute w-72 h-72 sm:w-88 sm:h-88 rounded-full pointer-events-none"
            />

            {/* Human Portrait Frame with Subtle Organic Breathing & Voice Energy */}
            <motion.div
              animate={{
                scale: avatarScale,
                y: isSpeaking ? [-1.5, 1.5, -1] : [0, -3.5, 0],
                rotate: isSpeaking ? [-0.6, 0.6, -0.4] : userAudioLevel > 0.14 ? 0.8 : 0,
              }}
              transition={{
                scale: { duration: 0.12, ease: 'easeOut' },
                y: { duration: isSpeaking ? 0.55 : 3.6, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: isSpeaking ? 0.8 : 2.4, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="relative w-52 h-52 sm:w-64 sm:h-64 rounded-full p-1.5 shadow-[0_0_55px_rgba(250,204,21,0.28)]"
              style={{
                background: isSpeaking
                  ? 'linear-gradient(135deg, #facc15, #f59e0b, #38bdf8)'
                  : userAudioLevel > 0.14
                    ? 'linear-gradient(135deg, #34d399, #10b981, #38bdf8)'
                    : 'linear-gradient(135deg, #eab308, #ca8a04, #334155)',
              }}
            >
              <div className="w-full h-full rounded-full overflow-hidden bg-slate-950 relative">
                {!avatarLoadFailed ? (
                  <img
                    src={LIVE_HUMAN_AVATAR_URL}
                    alt="NIRAJ AI Live Human Companion"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarLoadFailed(true)}
                    className="w-full h-full object-cover object-center scale-105 transition-transform duration-150"
                    style={{
                      filter: isSpeaking
                        ? `brightness(${1.04 + aiAudioLevel * 0.1}) contrast(1.04)`
                        : 'brightness(1.01) contrast(1.02)',
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-indigo-950 text-amber-300 font-black text-4xl">
                    N
                  </div>
                )}

                {/* Subtle Eye-Contact Cinematic Vignette */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
              </div>
            </motion.div>

            {/* Real-time Organic Voice Waveform Bars */}
            <div className="flex items-center justify-center gap-1.5 h-8 mt-5">
              {[0.5, 0.85, 1, 0.75, 1, 0.85, 0.5].map((weight, i) => {
                const activeEnergy = isSpeaking
                  ? Math.max(0.18, aiAudioLevel * weight)
                  : userAudioLevel > 0.1
                    ? Math.max(0.14, userAudioLevel * weight)
                    : 0.14;
                return (
                  <motion.div
                    key={i}
                    animate={{
                      height: Math.round(6 + activeEnergy * 26),
                    }}
                    transition={{ duration: 0.09, ease: 'easeOut' }}
                    className={`w-1.5 rounded-full ${
                      isSpeaking
                        ? 'bg-amber-400'
                        : userAudioLevel > 0.14
                          ? 'bg-emerald-400'
                          : 'bg-slate-600'
                    }`}
                  />
                );
              })}
            </div>

            {/* Clean Status Caption (No Transcript History!) */}
            <div className="text-center mt-2 space-y-1 px-4">
              <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                NIRAJ AI
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-300">
                {liveMoodState.label}
              </p>
              {cameraError && (
                <p className="text-xs text-rose-400 font-semibold pt-1">{cameraError}</p>
              )}
              {screenError && (
                <p className="text-xs text-sky-300 font-semibold pt-1 max-w-md mx-auto">{screenError}</p>
              )}
              {liveError && (
                <p className="text-xs text-amber-300 font-semibold pt-1">{liveError}</p>
              )}
            </div>
          </div>

          {/* Bottom Video/Voice Call Action Controls (48px+ touch targets) */}
          <div className="z-20 flex flex-col items-center gap-2.5 pt-2">
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              {/* Toggle Mic Mute */}
              <button
                type="button"
                onClick={() => setIsMicMuted((m) => !m)}
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                  isMicMuted
                    ? 'bg-amber-500 text-slate-950 shadow-lg'
                    : 'bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700'
                }`}
                title={isMicMuted ? 'Unmute Mic' : 'Mute Mic'}
                aria-label={isMicMuted ? 'Unmute Mic' : 'Mute Mic'}
              >
                {isMicMuted ? <MicOff size={22} /> : <Mic size={22} />}
              </button>

              {/* Pause / Continue AI Voice */}
              <button
                type="button"
                onClick={toggleLivePause}
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                  isAiPaused
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/30'
                    : isSpeaking
                      ? 'bg-amber-500/90 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/25'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700'
                }`}
                title={isAiPaused ? 'Continue AI Speaking (आगे चलो)' : 'Pause AI Speaking (रुको)'}
                aria-label={isAiPaused ? 'Continue AI Speaking' : 'Pause AI Speaking'}
              >
                {isAiPaused ? <Play size={22} /> : <Pause size={22} />}
              </button>

              {/* Toggle Live Camera Vision ON/OFF (Plus & Pro Only) */}
              <button
                type="button"
                onClick={() => void toggleCamera()}
                className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                  !canUseLiveVideoCall
                    ? 'bg-slate-800/70 text-slate-400 border border-amber-500/40 hover:border-amber-400'
                    : isCameraOn
                      ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700'
                }`}
                title={
                  !canUseLiveVideoCall
                    ? 'Live Video Camera (Plus & Pro Membership Only)'
                    : isCameraOn
                      ? 'Turn Camera Off'
                      : 'Turn Camera On (Show Face, Hands, Objects)'
                }
                aria-label={!canUseLiveVideoCall ? 'Live Video Camera Locked for Plus and Pro' : isCameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
              >
                {isCameraOn ? <Video size={22} /> : <VideoOff size={22} />}
                {!canUseLiveVideoCall && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow">
                    <Lock size={11} />
                  </span>
                )}
              </button>

              {/* Switch Front / Back Camera */}
              <button
                type="button"
                onClick={() => void switchCameraFacing()}
                disabled={!canUseLiveVideoCall || !isCameraOn}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 text-white border border-slate-700 transition-all active:scale-95"
                title="Switch Front / Back Camera"
                aria-label="Switch Front or Back Camera"
              >
                <SwitchCamera size={22} />
              </button>

              {/* Toggle Live Screen Sharing (Start / Stop) */}
              {voiceAdminConfig.screenShareConfig.enabled && (
                <button
                  type="button"
                  onClick={requestStartScreenShare}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                    isScreenSharing
                      ? 'bg-sky-400 text-slate-950 shadow-lg shadow-sky-400/30'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700'
                  }`}
                  title={isScreenSharing ? 'Stop Screen Sharing' : 'Share My Screen with NIRAJ AI'}
                  aria-label={isScreenSharing ? 'Stop Screen Sharing' : 'Share My Screen'}
                >
                  {isScreenSharing ? <MonitorOff size={22} /> : <MonitorUp size={22} />}
                </button>
              )}

              {/* End Live Call */}
              <button
                type="button"
                onClick={() => stopLiveSession(true)}
                className="w-14 h-14 sm:w-16 sm:h-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg shadow-rose-600/30 transition-all active:scale-95"
                title="End Live Call"
                aria-label="End Live Call"
              >
                <PhoneOff size={22} />
              </button>
            </div>
            <p className="text-[11px] text-slate-400 text-center">
              {isAiPaused
                ? 'AI रुका हुआ है · कहें "आगे चलो", "continue" या "अब बोलो", या ▶ बटन दबाएं'
                : isScreenSharing
                  ? isScreenPaused
                    ? 'Screen Sharing paused · Tap Resume or Stop anytime'
                    : 'Screen Sharing Active · Ask "AI, मेरी स्क्रीन पर क्या दिखाई दे रहा है?" or "इस सवाल को हल करो"'
                  : !canUseLiveVideoCall
                    ? 'बोलते समय "रुको / Stop" कहें तो AI तुरंत रुक जाएगा · "आगे चलो" कहने पर जारी रखेगा'
                    : 'बोलते समय "रुको" कहकर रोकें और "आगे चलो / अब बोलो" कहकर जारी रखें'}
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Normal Text Chat Mode (when Live Call is OFF) */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto space-y-3 mb-3 p-3.5 bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-inner relative"
          >
            {/* Quick Face-to-Face Live Call Invite Card */}
            <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-3.5 border border-indigo-500/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={LIVE_HUMAN_AVATAR_URL}
                  alt="NIRAJ AI"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border-2 border-amber-400 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-black truncate">
                    Talk Face-to-Face with NIRAJ AI
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {canUseLiveVideoCall
                      ? 'Human Voice + Front & Back Live Video Camera'
                      : 'Free Live Voice Call · Video Camera for Plus & Pro'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleListening(false)}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Mic size={14} />
                  <span>Voice</span>
                </button>
                {voiceAdminConfig.screenShareConfig.enabled && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!screenShareAccess.allowed) {
                        setShowVideoUpgradePrompt(true);
                        return;
                      }
                      pendingStartWithScreenRef.current = true;
                      void toggleListening(false);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      screenShareAccess.allowed
                        ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40'
                    }`}
                    title={
                      screenShareAccess.allowed
                        ? `Start Live Voice Call & Share Screen (${screenShareAccess.tierLabel})`
                        : 'Live Screen Sharing requires Plus (₹49) or Pro (₹99) membership'
                    }
                  >
                    {screenShareAccess.allowed ? <MonitorUp size={14} /> : <Lock size={13} />}
                    <span>Share Screen</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void toggleListening(true)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    canUseLiveVideoCall
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
                  }`}
                  title={canUseLiveVideoCall ? 'Start Live Video Call' : 'Live Video Call requires Plus or Pro membership'}
                >
                  {canUseLiveVideoCall ? <Video size={14} /> : <Lock size={13} />}
                  <span>Video</span>
                </button>
              </div>
            </div>

            {messages.map((msg, idx) => (
                <motion.div
                  key={`va-msg-${idx}-${msg.role}-${msg.text.length}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] p-3 rounded-xl flex gap-2.5 ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-tl-none border border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {msg.role === 'user' ? (
                        <User size={15} />
                      ) : (
                        <img
                          src={LIVE_HUMAN_AVATAR_URL}
                          alt="NIRAJ AI"
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full object-cover border border-amber-400/70"
                        />
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <p data-no-translate="true" className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                      {msg.role === 'ai' && idx > 0 && (
                        <div className="flex items-center gap-2 mt-1 pt-2 border-t border-gray-200 dark:border-gray-700">
                          <button
                            onClick={() => speak(msg.text)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                              isSpeaking
                                ? 'bg-blue-100 text-blue-600'
                                : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:text-blue-500'
                            }`}
                          >
                            <Volume2 size={12} />
                            {isSpeaking ? 'Speaking...' : 'Listen'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 dark:bg-gray-800 p-3.5 rounded-2xl rounded-tl-none flex items-center gap-2">
                  <RefreshCw size={15} className="animate-spin text-blue-500" />
                  <span className="text-xs font-bold text-gray-500 dark:text-gray-400">{t('aiThinking')}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-3">
            {liveError && (
              <div className="w-full px-4 py-2.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-center justify-between gap-2 text-xs text-red-600 dark:text-red-400 font-semibold">
                <span>{liveError}</span>
                <button
                  onClick={() => setLiveError(null)}
                  className="p-1 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {permissionStatus === 'denied' && (
              <div className="bg-white dark:bg-[#1e1e1e] border border-blue-200 dark:border-blue-900/40 p-3 rounded-2xl shadow-sm flex flex-col items-center text-center gap-2 w-full">
                <div className="flex items-center gap-3 w-full px-1">
                  <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/30 text-blue-600 rounded-lg flex items-center justify-center shrink-0">
                    <ShieldCheck size={18} />
                  </div>
                  <div className="text-left">
                    <h4 className="font-bold text-xs">{t('micAccessRequired')}</h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">{t('enableMic')}</p>
                  </div>
                </div>
                <div className="flex gap-2 w-full">
                  <button
                    onClick={requestPermission}
                    className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-bold text-xs hover:bg-blue-700"
                  >
                    {t('grantAccess')}
                  </button>
                  <button
                    onClick={() => setShowPermissionManager(true)}
                    className="flex-1 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg font-bold text-xs"
                  >
                    {t('howToFix')}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 w-full">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend(input)}
                  placeholder={t('askAnything')}
                  className="w-full px-4 py-3 bg-white dark:bg-[#1e1e1e] border-2 border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm text-sm"
                />
              </div>
              <button
                onClick={() => handleSend(input)}
                disabled={!input.trim() || loading}
                className="p-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 active:scale-95"
                aria-label="Send message"
              >
                <Send size={20} />
              </button>
              <button
                onClick={() => void toggleListening(true)}
                className={`relative p-3 rounded-xl shadow-sm transition-all active:scale-95 ${
                  canUseLiveVideoCall
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-amber-600 dark:text-amber-400 border border-amber-500/40'
                }`}
                title={canUseLiveVideoCall ? 'Start Live Video Call with Camera' : 'Live Video Call (Plus & Pro Only)'}
                aria-label={canUseLiveVideoCall ? 'Start Live Video Call' : 'Live Video Call Locked for Plus and Pro'}
              >
                <Video size={20} />
                {!canUseLiveVideoCall && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center">
                    <Lock size={9} />
                  </span>
                )}
              </button>
              <button
                onClick={() => void toggleListening(false)}
                className="p-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-95"
                title="Start Live Voice Call"
                aria-label="Start Live Voice Call"
              >
                <Mic size={20} />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Plus / Pro Membership Modal for Live Video Call Camera */}
      <AnimatePresence>
        {showVideoUpgradePrompt && (
          <div key="voice-video-upgrade-modal" className="fixed inset-0 z-[75] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowVideoUpgradePrompt(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="relative z-10 w-full max-w-sm bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 border border-amber-500/30 flex items-center justify-center mx-auto">
                <Crown size={24} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Live Video &amp; Screen Share · Plus &amp; Pro
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Live Camera Video Call and Live Screen Sharing unlock on{' '}
                  <strong>Plus (₹49)</strong> (Standard 5-min Screen Share) and{' '}
                  <strong>Pro (₹99)</strong> (Unlimited HD Priority Screen Share). Free users can continue enjoying{' '}
                  <strong>Live Voice Call</strong> anytime!
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowVideoUpgradePrompt(false);
                    if (isLive || isLiveConnecting) stopLiveSession(true);
                    navigate('/plans');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Crown size={14} />
                  <span>Upgrade to Plus or Pro</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowVideoUpgradePrompt(false);
                    if (!isLive && !isLiveConnecting) {
                      void toggleListening(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                >
                  {isLive ? 'Continue Voice Call' : 'Start Free Voice Call Instead'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPermissionManager && (
          <div key="voice-permission-modal" className="fixed inset-0 z-[60] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPermissionManager(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white dark:bg-[#1e1e1e] w-full max-w-md rounded-[32px] p-6 shadow-2xl relative z-10"
            >
              <PermissionManager onClose={() => setShowPermissionManager(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Explicit Live Screen Sharing Consent Modal */}
      <AnimatePresence>
        {showScreenConsentModal && (
          <div key="screen-share-consent-modal" className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowScreenConsentModal(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="relative z-10 w-full max-w-md bg-white dark:bg-[#161922] border border-sky-200 dark:border-sky-800 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <MonitorUp size={22} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Share My Screen with NIRAJ AI?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Privacy-first real-time screen help
                  </p>
                </div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
                <p>
                  NIRAJ AI will view frames of the screen or tab you choose so it can read questions, PDFs, code, diagrams, or forms and explain them aloud.
                </p>
                <p className="font-semibold text-sky-700 dark:text-sky-300">
                  • Nothing is recorded without your permission.<br />
                  • A persistent &ldquo;Screen Sharing Active&rdquo; indicator stays visible.<br />
                  • You can Pause or Stop sharing anytime, and it stops automatically when the call ends.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowScreenConsentModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowScreenConsentModal(false);
                    void startScreenShare();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <MonitorUp size={14} />
                  <span>Allow &amp; Share Screen</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LanguageSelectorModal
        isOpen={showLangModal}
        onClose={() => setShowLangModal(false)}
        mode="tool"
        value={liveLanguage}
        onSelect={(lang) => {
          setLiveLanguage(lang);
          try {
            localStorage.setItem('niraj_live_ai_lang', lang);
          } catch {}
        }}
        title="Live AI Speaking Language"
      />
    </div>
  );
};
