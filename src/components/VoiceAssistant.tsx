import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { askVoiceAssistantWithSources, ChatTurnPayload, generateSpeech, type LiveSearchSource } from '../lib/gemini';
import { PermissionManager } from './PermissionManager';
import { VivaSimulatorModal } from './VivaSimulatorModal';
import { useLanguage } from '../lib/LanguageContext';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import {
  type AvatarGestureCommand,
  type AvatarGestureType,
  type AvatarPoseCommand,
  type AvatarReactionMood,
  type UserLookTarget,
} from './TalkingAvatarCanvas';
import { LiveGlassAvatar } from './LiveGlassAvatar';
import {
  ClassroomSmartBoard,
  type WhiteboardLessonData,
  type WhiteboardSlide,
  type WhiteboardSlideCommand,
} from './ClassroomSmartBoard';
import { VoiceAvatarCircle } from './VoiceAvatarCircle';
import { FOUNDER_VOICE_ID, getVoiceDisplayName } from '../lib/voiceCatalog';
import { AVATAR_GESTURE_META } from './avatarGestureLayer';
import { LiveVoiceWaveCanvas } from './LiveVoiceWaveCanvas';
import { LiveAvatarHaloCanvas } from './LiveAvatarHaloCanvas';
import { resolveEffectivePlanTier } from '../lib/planTierAccess';
import { getOrCreateGuestIdentity } from '../lib/guestIdentity';
import { recordDailyActivity, saveStudyNote } from '../lib/studyUtils';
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
import { detectLanguageSwitch, nativeBrain, safetyCheck, thinkBeforeAnswer } from '../nativeBrain';
import { getChapter1WhiteboardLesson } from '../knowledge/bookBrain';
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
  Phone,
  PhoneOff,
  Eye,
  Lock,
  Crown,
  Pause,
  Play,
  AudioLines,
  Activity,
  Plus,
  Presentation,
  Maximize2,
  ExternalLink,
  GraduationCap,
} from 'lucide-react';

interface VoiceMessage {
  role: 'user' | 'ai';
  text: string;
  sources?: LiveSearchSource[];
  isLiveGrounded?: boolean;
}

function detectClearBoardCommand(text: string): boolean {
  return /(बोर्ड\s*(साफ|साफ़|मिटा|हटा|क्लियर|खाली)|वाइट\s*बोर्ड\s*(साफ|साफ़|मिटा|हटा|खाली)|व्हाइट\s*बोर्ड\s*(साफ|साफ़|मिटा|हटा|खाली)|स्मार्ट\s*बोर्ड\s*(साफ|साफ़|मिटा|हटा|खाली)|सब\s*मिटा\s*दो|नया\s*पेज|clear\s*(the\s*)?(white|smart)?\s*board|erase\s*(all|the\s*board)?|clean\s*(the\s*)?(white|smart)?\s*board|wipe\s*(the\s*)?board|whit[e]?r?\s*board\s*(saaf|saf|clean|clear|mita|hata|khali)|smart\s*board\s*(saaf|saf|clean|clear|mita|hata|khali)|board\s*(saaf|saf|clean|clear|mita|hata|khali)|sab\s*mita|naya\s*page)/i.test(
    text
  );
}

function extractCleanBoardTopic(raw: string): string {
  return raw
    .replace(/\b(mera|meri|mere|my)\s*(naam|name)\s*(hai|is)?\s*[^\.,!?;\n]{0,36}/gi, ' ')
    .replace(/(मेरा\s*नाम\s*[^\s,।!?]+(\s+[^\s,।!?]+){0,2}\s*(है)?)/gi, ' ')
    .replace(/\b(smart\s*board|white\s*board|whitr\s*board|board)\s*(par|pe|per|mein|me|on|hi)?/gi, ' ')
    .replace(/(स्मार्ट\s*बोर्ड|व्हाइट\s*बोर्ड|वाइट\s*बोर्ड|बोर्ड)\s*(पर|में|पे|ही)?/gi, ' ')
    .replace(/\b(mind\s*map|chapter|chitra|diagram|figure|aakriti|photo|image|paribhasha|paribhasa|definition|define)\s*(banao|bana\s*do|banana|banakar|taiyar|tayar|dikhao|likh\s*do|likhkar|likho|do|de|draw|make|generate)?/gi, ' ')
    .replace(/(माइंड\s*मैप|अध्याय|चैप्टर|चित्र|डायग्राम|आकृति|फिगर|परिभाषा)\s*(बनाओ|बना\s*दो|बनाकर|तैयार|दिखाओ|बनाइए|लिखकर|लिख\s*दो|लिखो|कर|दो|दें)?/gi, ' ')
    .replace(/\b(samjhao|samjha\s*do|samjhaiye|batao|bata\s*do|bataiye|likh\s*do|likhkar|likho|padhao|padha\s*do|please|kripya|zara|yahi\s*se|maine\s*bola|exam\s*ke\s*liye|vishay|topic|ki|ka|ke|kya|hai|iska|iski|iske|usse|uske|iske\s*baare\s*mein|uske\s*baare\s*mein)\b/gi, ' ')
    .replace(/(समझाओ|समझा\s*दो|समझाइए|बताओ|बता\s*दो|बताइए|लिखकर|लिख\s*दो|लिखो|पढ़ाओ|पढ़ा\s*दो|कृपया|विषय|एग्जाम\s*के\s*लिए|परीक्षा\s*के\s*लिए|इसके\s*बारे\s*में|उसके\s*बारे\s*में|का|की|के|है|दो|दें)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectSaveBoardCommand(text: string): boolean {
  return /(notes?\s*(ko\s*)?(save|सेव)|page\s*(ko\s*)?(save|सेव)|board\s*(ko\s*)?(save|सेव)|is\s*page\s*ko\s*save|ise\s*save|save\s*(this\s*)?(page|notes?|board|diagram)|सेव\s*कर\s*(लो|दो|दें)|सुरक्षित\s*कर\s*(लो|दो))/i.test(
    text
  );
}

function detectDownloadDiagramCommand(text: string): boolean {
  return /(chitra\s*(ko\s*)?download|diagram\s*(ko\s*)?download|photo\s*(ko\s*)?download|image\s*(ko\s*)?download|download\s*(the\s*)?(diagram|image|chart|board|notes?)|चित्र\s*(को\s*)?डाउनलोड|डायग्राम\s*(को\s*)?डाउनलोड|डाउनलोड\s*कर\s*(लो|दो|सकूँ|दें))/i.test(
    text
  );
}

function detectPdfDownloadCommand(text: string): boolean {
  return /(pdf\s*(me|mein|ke\s*roop|download|banao|bana\s*do|nikalo)|download\s*(all\s*)?(slides?|pdf)|slides?\s*(ko\s*)?(pdf|download)|पीडीएफ\s*(में|डाउनलोड|बनाओ|बना\s*दो)|सभी\s*स्लाइड\s*(डाउनलोड|पीडीएफ)|सारे\s*स्लाइड\s*(डाउनलोड|पीडीएफ))/i.test(
    text
  );
}

function detectOpenBoardCommand(text: string): boolean {
  return /((smart\s*board|white\s*board|whitr\s*board|स्मार्ट\s*बोर्ड|व्हाइट\s*बोर्ड|वाइट\s*बोर्ड|बोर्ड)\s*(ko\s*)?(chalu|on|open|khol|kholo|dikha|dikhao|samne\s*la|la\s*do|lao|start|show|पर\s*पढ़ा|पर\s*लाओ|चालू|खोल|खोलो|दिखा|दिखाओ|सामने\s*ला)|open\s*(the\s*)?(smart|white)?\s*board|show\s*(the\s*)?(smart|white)?\s*board|turn\s*on\s*(the\s*)?(smart|white)?\s*board|smart\s*board\s*par\s*padha)/i.test(
    text
  );
}

function detectCloseBoardCommand(text: string): boolean {
  return /((smart\s*board|white\s*board|स्मार्ट\s*बोर्ड|व्हाइट\s*बोर्ड|वाइट\s*बोर्ड|बोर्ड)\s*(ko\s*)?(band|close|hide|hata|hatao|off|बंद|हटा|हटाओ|छुपा)|close\s*(the\s*)?(smart|white)?\s*board|hide\s*(the\s*)?(smart|white)?\s*board)/i.test(
    text
  );
}

function detectBoardLanguageCommand(text: string): 'Hindi' | 'English' | 'Hinglish' | 'Bhojpuri' | null {
  if (/(भोजपुरी\s*में\s*(करो|लिखो|लिख|बदलो|समझाओ|पढ़ाओ|बनाओ|दिखाओ|बोलो)|bhojpuri\s*(mein|me)\s*(karo|likho|likh|badlo|samjhao|padhao|banao|dikhao|bolo|convert|karde|kar\s*do)|in\s*bhojpuri|switch\s*to\s*bhojpuri)/i.test(text)) {
    return 'Bhojpuri';
  }
  if (/(हिंदी\s*में\s*(करो|लिखो|लिख|बदलो|समझाओ|पढ़ाओ|बनाओ|दिखाओ)|हिन्दी\s*में\s*(करो|लिखो|लिख|बदलो|समझाओ|पढ़ाओ)|hindi\s*(mein|me)\s*(karo|likho|likh|badlo|samjhao|padhao|banao|dikhao|convert|karde|kar\s*do)|in\s*hindi|switch\s*to\s*hindi)/i.test(text)) {
    return 'Hindi';
  }
  if (/(अंग्रेजी\s*में\s*(करो|लिखो|लिख|बदलो|समझाओ|पढ़ाओ)|इंग्लिश\s*में\s*(करो|लिखो|लिख|बदलो|समझाओ|पढ़ाओ)|english\s*(mein|me)\s*(karo|likho|likh|badlo|samjhao|padhao|convert|karde|kar\s*do)|in\s*english|switch\s*to\s*english)/i.test(text)) {
    return 'English';
  }
  if (/(हिंग्लिश\s*में\s*(करो|लिखो|बदलो|समझाओ)|hinglish\s*(mein|me)\s*(karo|likho|badlo|samjhao)|in\s*hinglish)/i.test(text)) {
    return 'Hinglish';
  }
  return null;
}

function detectSlideNavCommand(
  text: string
): { action: 'next' | 'prev' | 'new' | 'goto'; index?: number } | null {
  const gotoMatch = text.match(/(?:slide|स्लाइड)\s*(?:number|num|no\.?|नंबर)?\s*(\d{1,2})/i);
  if (gotoMatch?.[1]) {
    const n = parseInt(gotoMatch[1], 10);
    if (n >= 1 && n <= 25) return { action: 'goto', index: n };
  }
  if (/(pehli|pehle|first|पहली|पहले)\s*(slide|स्लाइड)/i.test(text)) {
    return { action: 'goto', index: 1 };
  }
  if (/(dusri|doosri|dusre|second|दूसरी|दूसरे)\s*(slide|स्लाइड)\s*(par|pe|per|dikhao|kholo|jao|chalo|पर|दिखाओ|खोलो|जाओ|चलो)/i.test(text)) {
    return { action: 'goto', index: 2 };
  }
  if (/(tisri|teesri|third|तीसरी|तीसरे)\s*(slide|स्लाइड)/i.test(text)) {
    return { action: 'goto', index: 3 };
  }
  if (/(nayi|naya|new|add)\s*(slide|स्लाइड)|(नई|नया)\s*स्लाइड|slide\s*(jodo|add|banao)/i.test(text)) {
    return { action: 'new' };
  }
  if (/(agli|agla|agle|next)\s*(slide|स्लाइड)|(अगली|अगला|अगले)\s*स्लाइड/i.test(text)) {
    return { action: 'next' };
  }
  if (/(pichli|pichla|pichle|prev|previous|back)\s*(slide|स्लाइड)|(पिछली|पिछला|पिछले)\s*स्लाइड/i.test(text)) {
    return { action: 'prev' };
  }
  return null;
}

function detectTeacherWalkCommand(text: string): 'left' | 'center' | 'right' | null {
  if (/(बाएं\s*(आओ|जाओ|चलो|हटो)|left\s*(side|move|walk|step)|baaye|bayein|baye\s*side)/i.test(text)) {
    return 'left';
  }
  if (/(दाएं\s*(आओ|जाओ|चलो|हटो)|right\s*(side|move|walk|step)|daaye|dayein|daye\s*side)/i.test(text)) {
    return 'right';
  }
  if (/(बीच\s*में\s*(आओ|आ जाओ|खड़े|रहो)|center\s*(mein|me)?|middle\s*(mein|me)?|beech\s*me)/i.test(text)) {
    return 'center';
  }
  return null;
}

function detectWhiteboardRequest(
  text: string,
  lastTopic = ''
): { topic: string; mode: 'notes' | 'solve' | 'diagram' | 'definition' | 'mindmap' } | null {
  const cleaned = text.trim();
  if (cleaned.length < 4) return null;
  if (
    /^(mera|my)\s*(naam|name)|^मेरा\s*नाम/i.test(cleaned) &&
    !/(mind\s*map|माइंड\s*मैप|diagram|डायग्राम|चित्र|board|बोर्ड|solve|हल|paribhasha|परिभाषा|definition)/i.test(cleaned)
  ) {
    return null;
  }
  const pureTopic = extractCleanBoardTopic(cleaned);
  const resolvedTopic = pureTopic.length >= 2 ? pureTopic : lastTopic.trim();
  if (/(mind\s*map|माइंड\s*मैप)/i.test(cleaned)) {
    if (resolvedTopic.length < 2) return null;
    return { topic: resolvedTopic, mode: 'mindmap' };
  }
  if (/(paribhasha|paribhasa|definition|define|परिभाषा)/i.test(cleaned)) {
    if (resolvedTopic.length < 2) return null;
    return { topic: resolvedTopic, mode: 'definition' };
  }
  if (/(diagram|डायग्राम|चित्र|आकृति|फिगर|figure|draw\s)/i.test(cleaned)) {
    if (resolvedTopic.length < 2) return null;
    return { topic: resolvedTopic, mode: 'diagram' };
  }
  const mentionsBoard = /(बोर्ड|व्हाइट\s*बोर्ड|वाइट\s*बोर्ड|स्मार्ट\s*बोर्ड|whit[e]?r?\s*board|smart\s*board|board\s*(par|pe|per|mein|me|on)|on\s*(the\s*)?board)/i.test(cleaned);
  if (mentionsBoard && /(solve|हल|सवाल|समीकरण|equation|calculate|formula|सूत्र|math|गणित)/i.test(cleaned)) {
    if (resolvedTopic.length < 2) return null;
    return { topic: resolvedTopic, mode: 'solve' };
  }
  if (mentionsBoard && /(लिख|समझा|बता|पढ़ा|बना|दिखा|write|explain|teach|show|solve|draw)/i.test(cleaned)) {
    if (resolvedTopic.length < 2) return null;
    return { topic: resolvedTopic, mode: 'notes' };
  }
  return null;
}

function formatCallDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function detectVoicePoseCommand(text: string): AvatarPoseCommand['direction'] | null {
  const s = text.trim();
  if (!s) return null;
  if (/(samne|सामने|sidh[ae]|seedh[ae]|straight|center|centre|front|idhar\s*dekho|meri\s*taraf|सीधा|सीधे)/i.test(s)) {
    return 'center';
  }
  if (/(right|दायें|दाएँ|दाहिने|dahin[ae]|daye|daayein|राइट|उधर\s*देखो)/i.test(s)) {
    return 'right';
  }
  if (/(left|बायें|बाएँ|baye|baayein|bayen|लेफ्ट)/i.test(s)) {
    return 'left';
  }
  if (/(look\s*up|upar\s*dekho|sir\s*upar|ऊपर)/i.test(s)) {
    return 'up';
  }
  if (/(look\s*down|niche\s*dekho|neeche\s*dekho|नीचे)/i.test(s)) {
    return 'down';
  }
  if (/(smile|muskurao|hanso|हंसो|मुस्कुराओ)/i.test(s)) {
    return 'smile';
  }
  if (/(nod|sir\s*hilao|haan\s*hilao)/i.test(s)) {
    return 'nod';
  }
  return null;
}

function detectVoiceGestureCommand(
  text: string
): Exclude<AvatarGestureType, 'none'> | null {
  const s = text.trim();
  if (!s) return null;
  if (/(namast[ae]|namaskar|prana+m|charan\s*sparsh|ram\s*ram|jai\s*shri\s*ram|ha?th\s*jod|join\s*(karo|kare|karna|hands?|ha?th)|ज्वाइन\s*करो|fold\s*hands?|जोड़ो|जोड़\s*कर|हाथ\s*जोड़|नमस्ते|नमस्कार|प्रणाम|राम\s*राम|चरण\s*स्पर्श)/i.test(s)) {
    return 'namaste';
  }
  if (/(salute|salam|salaam|jai\s*hind|सैल्यूट|सलूट|सलाम|जय\s*हिंद)/i.test(s)) {
    return 'salute';
  }
  if (/(dono\s*ha?th|both\s*hands?|दोनों\s*हाथ)/i.test(s)) {
    return 'explain_both';
  }
  if (/(ek\s*ha?th|one\s*hand|single\s*hand|एक\s*हाथ)/i.test(s)) {
    return 'explain_one';
  }
  if (/(\bhello\b|\bhi\b|\bhey\b|\bbye\b|goodbye|\btata\b|\bwave\b|ha?th\s*hila|हेलो|हाय|हाई|बाय|अलविदा|टाटा|हाथ\s*हिला)/i.test(s)) {
    return 'wave';
  }
  if (/(thumbs?\s*up|good\s*job|shabash|shaabash|awesome|badhiya|badiya|bahut\s*ach+ha|शाबाश|बढ़िया|बहुत\s*अच्छा|लाइक)/i.test(s)) {
    return 'thumbs_up';
  }
  if (/(victory|peace|\bjeet\b|v[\s-]*sign|जीत|पीस|विक्ट्री)/i.test(s)) {
    return 'v_sign';
  }
  if (/(\bok\b|\bokay\b|perfect|theek\s*hai|thik\s*hai|superb|\bmast\b|ठीक\s*है|सही\s*है|मस्त|परफेक्ट)/i.test(s)) {
    return 'ok_sign';
  }
  if (/(smile|muskur+a|hanso|हंसो|मुस्कुरा|प्यारी\s*स्माइल)/i.test(s)) {
    return 'smile';
  }
  return null;
}

function mapCameraGestureToAvatar(
  cameraGesture: string
): Exclude<AvatarGestureType, 'none'> | null {
  const g = cameraGesture.trim().toLowerCase();
  if (/namaste|pray|folded|pranam/.test(g)) return 'namaste';
  if (/salute|salam/.test(g)) return 'salute';
  if (/wave|hello|hi|bye|open_palm|hand_raise/.test(g)) return 'wave';
  if (/thumb/.test(g)) return 'thumbs_up';
  if (/victory|peace|v_sign|two_finger/.test(g)) return 'v_sign';
  if (/ok_sign|\bok\b|super/.test(g)) return 'ok_sign';
  if (/smile|happy|heart|laugh/.test(g)) return 'smile';
  return null;
}

export const VoiceAssistant: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, language, aiLanguage } = useLanguage();
  const { user, displayName: authDisplayName, photoURL: authPhotoURL } = useAuth();
  const { activePlan } = useMembership();
  const effectivePlan = resolveEffectivePlanTier(activePlan, user);
  const {
    selectedVoice,
    effectivePlaybackVoice,
    preferences: voicePrefs,
    speakText: studioSpeakText,
    stopSpeaking: studioStopSpeaking,
    activatePersonalVoiceByCommand,
    activeAnalyserNode: studioAnalyserNode,
  } = useVoiceStudio();
  const canUseLiveVideoCall = effectivePlan === 'plus' || effectivePlan === 'pro';
  const canUseSmartWhiteboard = effectivePlan === 'pro';
  const [showVideoUpgradePrompt, setShowVideoUpgradePrompt] = useState(false);
  const [showWhiteboardUpgradePrompt, setShowWhiteboardUpgradePrompt] = useState(false);
  const [vivaOpen, setVivaOpen] = useState<boolean>(() => searchParams.get('mode') === 'viva');

  useEffect(() => {
    if (searchParams.get('mode') === 'viva') {
      setVivaOpen(true);
    }
  }, [searchParams]);

  const closeVivaModal = () => {
    setVivaOpen(false);
    if (searchParams.get('mode') === 'viva') {
      const next = new URLSearchParams(searchParams);
      next.delete('mode');
      setSearchParams(next, { replace: true });
    }
  };

  const isFounderVoice =
    effectivePlaybackVoice.id === FOUNDER_VOICE_ID &&
    Boolean(effectivePlaybackVoice.isFounderDefault);
  const activeLiveSpeakerName = getVoiceDisplayName(effectivePlaybackVoice);

  // User identity for Camera-Off PiP tile (strictly the signed-in user's own photo or initials — never developer photo)
  const [userAvatarImgFailed, setUserAvatarImgFailed] = useState(false);
  const userProfileName = (authDisplayName || user?.displayName || '').trim() || 'You';
  const userProfilePhotoUrl = (authPhotoURL || user?.photoURL || '').trim();
  const userInitials = (() => {
    const cleaned = userProfileName.replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  })();

  useEffect(() => {
    setUserAvatarImgFailed(false);
  }, [userProfilePhotoUrl]);

  // Fullscreen Video Call & Smart Whiteboard Classroom state
  const videoStageRef = useRef<HTMLDivElement | null>(null);
  const [isVideoCallMode, setIsVideoCallMode] = useState(false);
  const isVideoCallModeRef = useRef(false);
  useEffect(() => {
    isVideoCallModeRef.current = isVideoCallMode;
  }, [isVideoCallMode]);
  const [mainStageView, setMainStageView] = useState<'ai' | 'board'>('ai');
  const [isClassroomOpen, setIsClassroomOpen] = useState(false);
  const isClassroomOpenRef = useRef(false);
  useEffect(() => {
    isClassroomOpenRef.current = isClassroomOpen;
  }, [isClassroomOpen]);
  const [boardLesson, setBoardLesson] = useState<WhiteboardLessonData | null>(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardClearing, setBoardClearing] = useState(false);
  const [boardClearSignal, setBoardClearSignal] = useState(0);
  const [boardSaveSignal, setBoardSaveSignal] = useState(0);
  const [boardDownloadSignal, setBoardDownloadSignal] = useState(0);
  const [boardPdfSignal, setBoardPdfSignal] = useState(0);
  const [boardSlideCommand, setBoardSlideCommand] = useState<WhiteboardSlideCommand | null>(null);
  const boardSlideSeqRef = useRef(0);
  const boardRequestSeqRef = useRef(0);
  const lastBoardTopicRef = useRef<string>('');
  const lastBoardModeRef = useRef<'notes' | 'solve' | 'diagram' | 'definition' | 'mindmap'>('notes');
  const underlinedBoardTextRef = useRef<string>('');
  const aiControlBufRef = useRef<string>('');
  const [teacherWalkPos, setTeacherWalkPos] = useState<'left' | 'center' | 'right'>('right');
  const [teacherPointingBoard, setTeacherPointingBoard] = useState(false);
  const lastBoardVoiceTriggerAtRef = useRef<number>(0);
  const lastUserVoiceGestureRef = useRef<{ gesture: string; at: number }>({ gesture: '', at: 0 });

  // Per-voice AI Portrait-to-Video state (Video Call mode ONLY)
  const [aiAvatarVideoUrl, setAiAvatarVideoUrl] = useState<string | null>(null);
  const [isGeneratingAvatarVideo, setIsGeneratingAvatarVideo] = useState(false);
  const [avatarVideoError, setAvatarVideoError] = useState<string | null>(null);

  useEffect(() => {
    if (!isVideoCallMode && !isClassroomOpen) {
      setAiAvatarVideoUrl(null);
      setAvatarVideoError(null);
      return;
    }
    let cancelled = false;
    setAvatarVideoError(null);
    const voiceId = effectivePlaybackVoice.id;
    fetch(`/api/avatar/video-status?voiceId=${encodeURIComponent(voiceId)}`)
      .then((r) => (r.ok ? r.json() : { exists: false, videoUrl: null }))
      .then((data: { exists?: boolean; videoUrl?: string | null }) => {
        if (!cancelled) {
          setAiAvatarVideoUrl(data.exists && data.videoUrl ? data.videoUrl : null);
        }
      })
      .catch(() => {
        if (!cancelled) setAiAvatarVideoUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [effectivePlaybackVoice.id, isVideoCallMode, isClassroomOpen]);

  const handleGenerateAiAvatarVideo = useCallback(async () => {
    if (isGeneratingAvatarVideo) return;
    setIsGeneratingAvatarVideo(true);
    setAvatarVideoError(null);
    try {
      const res = await fetch('/api/avatar/animate-portrait', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: effectivePlaybackVoice.id,
          avatarUrl: effectivePlaybackVoice.avatarUrl,
          speakerName: activeLiveSpeakerName,
          gender: effectivePlaybackVoice.gender,
          isKid: Boolean(effectivePlaybackVoice.isKid),
          isCartoon: Boolean(effectivePlaybackVoice.isCartoon),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.videoUrl) {
        throw new Error(data?.error || 'Could not generate AI talking video right now.');
      }
      setAiAvatarVideoUrl(`${data.videoUrl}?v=${Date.now()}`);
    } catch (err: any) {
      setAvatarVideoError(err?.message || 'AI talking video generation failed.');
    } finally {
      setIsGeneratingAvatarVideo(false);
    }
  }, [activeLiveSpeakerName, effectivePlaybackVoice, isGeneratingAvatarVideo]);

  const toggleSmartBoard = useCallback(() => {
    if (!canUseSmartWhiteboard) {
      setShowWhiteboardUpgradePrompt(true);
      return;
    }
    setIsClassroomOpen((open) => {
      const next = !open;
      if (!next) {
        setMainStageView('ai');
      }
      return next;
    });
  }, [canUseSmartWhiteboard]);

  const clearWhiteboard = useCallback((notifyLive = true) => {
    underlinedBoardTextRef.current = '';
    setBoardClearing(true);
    setBoardClearSignal((n) => n + 1);
    if (notifyLive && liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
      try {
        liveWsRef.current.send(JSON.stringify({ type: 'boardContext', cleared: true }));
      } catch {}
    }
    window.setTimeout(() => {
      setBoardLesson(null);
      setBoardClearing(false);
    }, 520);
  }, []);

  // Independent reply language for Live AI (does NOT overwrite App UI language)
  const [liveLanguage, setLiveLanguage] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('niraj_live_ai_lang');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || language || 'Hindi';
  });
  const activeLanguage = liveLanguage;

  const liveLanguageRef = useRef<string>(liveLanguage);
  useEffect(() => {
    liveLanguageRef.current = liveLanguage;
  }, [liveLanguage]);

  const applyBoardLanguageLock = useCallback((nextLang: string) => {
    const clean = String(nextLang || '').trim();
    if (!clean) return;
    liveLanguageRef.current = clean;
    setLiveLanguage(clean);
    try {
      localStorage.setItem('niraj_live_ai_lang', clean);
    } catch {}
  }, []);

  const issueBoardSlideCommand = useCallback(
    (action: 'next' | 'prev' | 'new' | 'goto', index?: number) => {
      boardSlideSeqRef.current += 1;
      setIsClassroomOpen(true);
      setMainStageView('board');
      setBoardSlideCommand({ seq: boardSlideSeqRef.current, action, index });
    },
    []
  );

  const handleBoardSlideChange = useCallback(
    (slide: WhiteboardSlide, slideNumber: number, totalSlides: number) => {
      if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
        try {
          liveWsRef.current.send(
            JSON.stringify({
              type: 'boardContext',
              cleared: false,
              mode: slide.mode || 'notes',
              boardLanguage: slide.language || liveLanguageRef.current,
              slideIndex: slideNumber,
              totalSlides,
              title: slide.title,
              formula: slide.formula || '',
              diagramTitle: slide.diagramTitle || '',
              lines: slide.lines || [],
            })
          );
        } catch {}
      }
    },
    []
  );

  const handleSaveWhiteboardToNotes = useCallback(
    async (lesson: WhiteboardLessonData, allSlides?: WhiteboardSlide[]): Promise<boolean> => {
      try {
        const deck = allSlides && allSlides.length > 0 ? allSlides : [lesson];
        const bodySections = deck.map((s, sIdx) => {
          const mindMapLines =
            s.mindMap && Array.isArray(s.mindMap.branches)
              ? s.mindMap.branches.flatMap((b) => [
                  `\n## ${b.title}`,
                  ...(b.points || []).map((pt) => `- ${pt}`),
                ])
              : [];
          const parts = [
            ...(deck.length > 1 ? [`\n### Slide ${sIdx + 1}/${deck.length}`] : []),
            ...(s.lines || []).map((l, idx) => `${idx + 1}. ${l}`),
            ...mindMapLines,
            ...(s.formula ? [`\nFormula: ${s.formula}`] : []),
            ...(s.summary ? [`\nSummary: ${s.summary}`] : []),
          ];
          return parts.join('\n');
        });
        const firstImg = deck.find((s) => s.imageUrl)?.imageUrl;
        const firstSvg = deck.find((s) => typeof s.diagramSvg === 'string' && s.diagramSvg.includes('<svg'))?.diagramSvg;
        const svgDataUri = firstSvg
          ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(firstSvg)}`
          : undefined;
        await saveStudyNote({
          user,
          title: lesson.title || 'Smart Whiteboard Notes',
          content: bodySections.join('\n\n') || lesson.title,
          subject: lesson.subject || 'Smart Whiteboard',
          summary: lesson.summary,
          imageUrl: firstImg || svgDataUri,
          tags: ['smart-whiteboard', lesson.mode || 'notes', ...(deck.length > 1 ? ['multi-slide'] : [])],
        });
        return true;
      } catch (err) {
        console.warn('Could not save whiteboard note:', err);
        return false;
      }
    },
    [user]
  );

  const requestWhiteboardLesson = useCallback(
    async (
      topic: string,
      mode: 'notes' | 'solve' | 'diagram' | 'definition' | 'mindmap' = 'notes',
      source: 'voice' | 'manual' = 'manual',
      options?: { languageOverride?: string; appendAsNewSlide?: boolean }
    ) => {
      if (!canUseSmartWhiteboard) {
        setShowWhiteboardUpgradePrompt(true);
        return;
      }
      const cleanedRaw = source === 'voice' ? extractCleanBoardTopic(topic) : topic.trim();
      const cleaned = cleanedRaw || lastBoardTopicRef.current.trim();
      if (!cleaned) {
        // Even with no topic, open Smart Board fullscreen if requested
        setIsClassroomOpen(true);
        setMainStageView('board');
        return;
      }
      if (!/^(smart\s*white\s*board|white\s*board|स्मार्ट\s*व्हाइटबोर्ड|व्हाइटबोर्ड)$/i.test(cleaned)) {
        lastBoardTopicRef.current = cleaned;
        lastBoardModeRef.current = mode;
      }

      // Smart language lock: Devanagari script or explicit language command always locks Hindi so it NEVER flips back to English!
      const detectedLangCmd = detectBoardLanguageCommand(topic);
      const hasDevanagari = /[\u0900-\u097F]/.test(topic) || /[\u0900-\u097F]/.test(cleaned);
      const effectiveLang =
        options?.languageOverride ||
        detectedLangCmd ||
        (source === 'voice' && hasDevanagari ? 'Hindi' : liveLanguageRef.current || activeLanguage || 'Hindi');
      if (options?.languageOverride || detectedLangCmd || (source === 'voice' && hasDevanagari && liveLanguageRef.current !== 'English')) {
        applyBoardLanguageLock(effectiveLang);
      }

      const mySeq = ++boardRequestSeqRef.current;
      underlinedBoardTextRef.current = '';
      setIsClassroomOpen(true);
      setMainStageView('board');
      setBoardLoading(true);
      setTeacherWalkPos('right');
      setTeacherPointingBoard(true);
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          const offlineBookLesson = getChapter1WhiteboardLesson(cleaned, mode, effectiveLang);
          if (offlineBookLesson) {
            if (mySeq !== boardRequestSeqRef.current) return;
            setBoardLesson({
              ...offlineBookLesson,
              appendAsNewSlide: Boolean(options?.appendAsNewSlide),
              updatedAt: Date.now(),
            });
            return;
          }
        }
        const res = await fetch('/api/gemini/whiteboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: cleaned,
            language: effectiveLang,
            mode,
            speakerName: activeLiveSpeakerName,
            source,
          }),
        });
        if (!res.ok) throw new Error('Failed to update Smart Whiteboard.');
        const data = (await res.json()) as Partial<WhiteboardLessonData>;
        // Drop stale responses so an earlier request NEVER overwrites a newer Hindi/slide update!
        if (mySeq !== boardRequestSeqRef.current) return;

        const resolvedLang =
          typeof data.language === 'string' && data.language.trim() ? data.language.trim() : effectiveLang;
        const nextTitle =
          typeof data.title === 'string' && data.title.trim()
            ? data.title.trim()
            : source === 'voice'
              ? resolvedLang === 'English'
                ? 'Smart Whiteboard Lesson'
                : 'स्मार्ट व्हाइटबोर्ड पाठ'
              : cleaned;
        const nextLines =
          Array.isArray(data.lines) && data.lines.length > 0
            ? data.lines
            : source === 'voice'
              ? [
                  resolvedLang === 'English'
                    ? 'Let us study this concept step by step.'
                    : 'आइए इस विषय को आसान चरणों में समझते हैं।',
                ]
              : [cleaned];
        const nextLesson: WhiteboardLessonData = {
          title: nextTitle,
          subject: typeof data.subject === 'string' ? data.subject.trim() : 'Study',
          language: resolvedLang,
          lines: nextLines,
          formula: typeof data.formula === 'string' ? data.formula : undefined,
          summary: typeof data.summary === 'string' ? data.summary : undefined,
          diagramTitle: typeof data.diagramTitle === 'string' ? data.diagramTitle : undefined,
          diagramShapes: Array.isArray(data.diagramShapes) ? data.diagramShapes : undefined,
          diagramSvg: typeof data.diagramSvg === 'string' ? data.diagramSvg : undefined,
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
          mindMap:
            data.mindMap && Array.isArray(data.mindMap.branches) ? data.mindMap : undefined,
          mode,
          appendAsNewSlide: Boolean(options?.appendAsNewSlide),
          updatedAt: Date.now(),
        };
        setBoardLesson(nextLesson);
        // Sync exact board state to Live AI Teacher so it SEES and teaches directly from what's on the board
        if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
          try {
            liveWsRef.current.send(
              JSON.stringify({
                type: 'boardContext',
                cleared: false,
                mode,
                boardLanguage: resolvedLang,
                slideIndex: 1,
                totalSlides: Math.max(1, Math.ceil(nextLesson.lines.length / 5)),
                title: nextLesson.title,
                formula: nextLesson.formula || '',
                diagramTitle: nextLesson.diagramTitle || '',
                lines: nextLesson.lines,
              })
            );
          } catch {}
        }
      } catch {
        if (mySeq !== boardRequestSeqRef.current) return;
        const offlineBookLesson = getChapter1WhiteboardLesson(cleaned, mode, effectiveLang);
        if (offlineBookLesson) {
          setBoardLesson({
            ...offlineBookLesson,
            appendAsNewSlide: Boolean(options?.appendAsNewSlide),
            updatedAt: Date.now(),
          });
          return;
        }
        setBoardLesson({
          title:
            source === 'voice'
              ? effectiveLang === 'English'
                ? 'Smart Whiteboard'
                : 'स्मार्ट व्हाइटबोर्ड'
              : cleaned.slice(0, 60),
          subject: mode === 'solve' ? 'Math' : 'Study',
          language: effectiveLang,
          lines:
            source === 'voice'
              ? [
                  effectiveLang === 'English'
                    ? 'Please repeat the topic clearly or type it on the board.'
                    : 'कृपया विषय दोबारा स्पष्ट बोलें या बोर्ड पर टाइप करें।',
                ]
              : [
                  cleaned,
                  effectiveLang === 'English'
                    ? 'Let us break this concept down step by step together.'
                    : 'आइए इस विषय को आसान चरणों में मिलकर समझते हैं।',
                ],
          mode,
          appendAsNewSlide: Boolean(options?.appendAsNewSlide),
          updatedAt: Date.now(),
        });
      } finally {
        if (mySeq === boardRequestSeqRef.current) {
          setBoardLoading(false);
          window.setTimeout(() => setTeacherPointingBoard(false), 3200);
        }
      }
    },
    [activeLanguage, activeLiveSpeakerName, canUseSmartWhiteboard, applyBoardLanguageLock]
  );

  const handleInspectWhiteboardDrawing = useCallback(
    (base64Jpeg: string, noteText?: string, underlinedText?: string) => {
      if (!canUseSmartWhiteboard) {
        setShowWhiteboardUpgradePrompt(true);
        return;
      }
      const ws = liveWsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        setLiveError(
          activeLanguage === 'English'
            ? 'Start the Live Call first so I can check your whiteboard writing.'
            : 'पहले लाइव कॉल चालू करें ताकि मैं आपके बोर्ड पर लिखा हुआ देखकर समझा सकूँ।'
        );
        return;
      }
      const resolvedUnderline = (underlinedText || underlinedBoardTextRef.current || '').trim();
      if (!base64Jpeg && !resolvedUnderline) return;
      setLiveError(null);
      setTeacherWalkPos('right');
      setTeacherPointingBoard(true);
      try {
        ws.send(
          JSON.stringify({
            type: 'whiteboardDrawing',
            image: base64Jpeg || '',
            note: noteText || '',
            underlinedText: resolvedUnderline,
            boardTitle: boardLesson?.title || lastBoardTopicRef.current || '',
          })
        );
      } catch {
        setLiveError('Could not send your whiteboard drawing. Please try again.');
      }
      window.setTimeout(() => setTeacherPointingBoard(false), 3200);
    },
    [activeLanguage, boardLesson?.title, canUseSmartWhiteboard]
  );

  const canUseVideoNow = useCallback((): boolean => canUseLiveVideoCall, [canUseLiveVideoCall]);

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
    const savedV2 = localStorage.getItem('voice_noise_threshold_v2');
    if (savedV2 !== null) {
      const parsed = parseInt(savedV2, 10);
      return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 78;
    }
    return 78;
  });
  const [farFieldBoost, setFarFieldBoost] = useState(() => {
    try {
      return localStorage.getItem('voice_far_field_boost') !== 'false';
    } catch {
      return true;
    }
  });
  const farFieldBoostRef = useRef(farFieldBoost);

  // Live Camera (Front & Back) + Lifelike Avatar Voice Reactivity
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [aiAudioLevel, setAiAudioLevel] = useState(0);
  const [userAudioLevel, setUserAudioLevel] = useState(0);
  const [liveOutputAnalyserState, setLiveOutputAnalyserState] = useState<AnalyserNode | null>(null);
  const [userLookTarget, setUserLookTarget] = useState<UserLookTarget>({
    x: 0,
    y: 0,
    active: false,
  });
  const [userTrackedExpr, setUserTrackedExpr] = useState<string>('neutral');
  const [callElapsedSec, setCallElapsedSec] = useState(0);
  const [poseCommand, setPoseCommand] = useState<AvatarPoseCommand | null>(null);
  const poseSeqRef = useRef(0);
  const lastPoseTriggerRef = useRef<{ dir: string; at: number }>({ dir: '', at: 0 });
  const [gestureCommand, setGestureCommand] = useState<AvatarGestureCommand | null>(null);
  const gestureSeqRef = useRef(0);
  const lastGestureTriggerRef = useRef<{ gesture: string; at: number }>({ gesture: '', at: 0 });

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
    farFieldBoostRef.current = farFieldBoost;
    try {
      localStorage.setItem('voice_far_field_boost', String(farFieldBoost));
    } catch {}
  }, [farFieldBoost]);

  useEffect(() => {
    // High-sensitivity far-field threshold curve: 0% -> 0.0075 (noisy room), 78% -> 0.0023, 100% -> 0.0008 (max distance)
    const scaled = 0.0075 - (noiseThreshold / 100) * 0.0067;
    thresholdRef.current = scaled;
    try {
      localStorage.setItem('voice_noise_threshold_v2', noiseThreshold.toString());
    } catch {}
  }, [noiseThreshold]);

  // Real-time Phone / Video Call Duration Timer (00:00 -> MM:SS)
  useEffect(() => {
    if (!isLive) {
      setCallElapsedSec(0);
      setPoseCommand(null);
      setGestureCommand(null);
      if (gestureClearTimerRef.current !== null) {
        window.clearTimeout(gestureClearTimerRef.current);
        gestureClearTimerRef.current = null;
      }
      return;
    }
    setCallElapsedSec(0);
    const timerId = window.setInterval(() => {
      setCallElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => {
      window.clearInterval(timerId);
    };
  }, [isLive]);

  const triggerAvatarPose = useCallback((direction: AvatarPoseCommand['direction'], holdMs = 8000) => {
    const now = Date.now();
    if (
      lastPoseTriggerRef.current.dir === direction &&
      now - lastPoseTriggerRef.current.at < 750
    ) {
      return;
    }
    lastPoseTriggerRef.current = { dir: direction, at: now };
    poseSeqRef.current += 1;
    setPoseCommand({
      direction,
      until: now + (direction === 'center' ? 1800 : holdMs),
      seq: poseSeqRef.current,
    });
  }, []);

  const gestureClearTimerRef = useRef<number | null>(null);

  const triggerAvatarGesture = useCallback(
    (gesture: Exclude<AvatarGestureType, 'none'>, holdMs = 3400) => {
      const now = Date.now();
      if (
        lastGestureTriggerRef.current.gesture === gesture &&
        now - lastGestureTriggerRef.current.at < 1600
      ) {
        return;
      }
      lastGestureTriggerRef.current = { gesture, at: now };
      gestureSeqRef.current += 1;
      const nextSeq = gestureSeqRef.current;
      setGestureCommand({
        gesture,
        until: now + holdMs,
        seq: nextSeq,
      });
      if (gestureClearTimerRef.current !== null) {
        window.clearTimeout(gestureClearTimerRef.current);
      }
      gestureClearTimerRef.current = window.setTimeout(() => {
        setGestureCommand((prev) => (prev && prev.seq === nextSeq ? null : prev));
        gestureClearTimerRef.current = null;
      }, holdMs + 60);
    },
    []
  );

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
    const hiName = isFounderVoice ? 'नीरज AI' : activeLiveSpeakerName;
    if (!isFounderVoice) {
      if (effectivePlaybackVoice.isKid) {
        return activeLanguage === 'English'
          ? `Hi friend! I am ${activeLiveSpeakerName}! Tap mic or camera below and let us learn and have fun together!`
          : `हेल्लो दोस्त! मैं ${activeLiveSpeakerName} हूँ! चलो नीचे माइक या कैमरा दबाकर खेल-खेल में मज़ेदार पढ़ाई करते हैं!`;
      }
      if (effectivePlaybackVoice.isCartoon) {
        return activeLanguage === 'English'
          ? `Woohoo! I am ${activeLiveSpeakerName}! Tap mic or camera and let us start a super fun study session!`
          : `अरे वाह! मैं ${activeLiveSpeakerName} हूँ! चलो माइक या कैमरा चालू करो, आज पढ़ाई में पूरा धमाल मचाएंगे!`;
      }
      return activeLanguage === 'English'
        ? `Hello! I am ${activeLiveSpeakerName} in NIRAJ SmartStudy AI. Tap mic or video below to join our live classroom with Smart Whiteboard!`
        : `नमस्ते! मैं ${activeLiveSpeakerName} हूँ — NIRAJ SmartStudy AI में। नीचे माइक या वीडियो दबाकर स्मार्ट व्हाइटबोर्ड के साथ लाइव पढ़िए!`;
    }
    switch (activeLanguage) {
      case 'Bhojpuri':
        return `प्रणाम! हम ${hiName} बानी — NIRAJ SmartStudy AI में रउआ शिक्षक आ पढ़ाई के साथी। नीचे माइक या कैमरा दबा के सीधे बातचीत करीं!`;
      case 'Hindi':
        return `नमस्ते! मैं ${hiName} हूँ — NIRAJ SmartStudy AI में आपका शैक्षणिक AI शिक्षक और अध्ययन साथी। नीचे माइक या कैमरा दबाकर मुझसे आसानी से लाइव बातचीत करें!`;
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
  }, [activeLanguage, activeLiveSpeakerName, isFounderVoice, effectivePlaybackVoice.isKid, effectivePlaybackVoice.isCartoon]);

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
  const micHighpassRef = useRef<BiquadFilterNode | null>(null);
  const micPreampRef = useRef<GainNode | null>(null);
  const micCompressorRef = useRef<DynamicsCompressorNode | null>(null);
  const lastPreampAdjustAtRef = useRef<number>(0);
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

  const captureAndSendVideoFrame = useCallback(() => {
    const ws = liveWsRef.current;
    const video = videoRef.current;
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

      const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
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
        setIsVideoCallMode(true);

        // Attach stream once video element mounts/updates
        window.setTimeout(() => {
          if (videoRef.current && cameraStreamRef.current === stream) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
          // Send first frame shortly after video starts playing
          window.setTimeout(() => captureAndSendVideoFrame(), 450);
        }, 80);

        // Stream ~0.45 FPS JPEG frames to avoid mid-call rate/token exhaustion while keeping vision sharp
        videoIntervalRef.current = setInterval(() => {
          captureAndSendVideoFrame();
        }, 2200);
      } catch {
        isCameraOnRef.current = false;
        setIsCameraOn(false);
        setCameraError('Camera access denied or unavailable on this device.');
      }
    },
    [canUseLiveVideoCall, captureAndSendVideoFrame]
  );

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
    if (!isVerifiedOwnerUser(user)) return;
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
  }, [user, newCustomName, newCustomDesc, newCustomReplyHi, newCustomReplyEn]);

  const handleDeleteCustomGesture = useCallback(
    (id: string) => {
      if (!isVerifiedOwnerUser(user)) return;
      setCustomGestures((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveCustomGestures(next);
        return next;
      });
    },
    [user]
  );

  const handleClearGestureHistory = useCallback(() => {
    if (!isVerifiedOwnerUser(user)) return;
    setGestureHistory([]);
    saveGestureHistory([]);
  }, [user]);

  // Real-Time Multimodal Vision Watcher (Hand Gestures, Facial Expressions, Eye Gestures, Body Language, Custom & Multi-Signal)
  useEffect(() => {
    if (!isLive || !isCameraOn) return;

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
          setUserTrackedExpr(currentExpr);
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
          } else {
            const mirroredAvatarGesture = mapCameraGestureToAvatar(gesture);
            if (mirroredAvatarGesture) {
              triggerAvatarGesture(
                mirroredAvatarGesture,
                mirroredAvatarGesture === 'namaste' ? 3600 : 3200
              );
            }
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
  }, [isLive, isCameraOn, activeLanguage]);

  const ensureLiveAudioContextsRunning = useCallback(() => {
    const inCtx = liveInputContextRef.current;
    if (inCtx && inCtx.state === 'suspended') {
      inCtx.resume().catch(() => {});
    }
    const outCtx = liveOutputContextRef.current;
    if (outCtx && outCtx.state === 'suspended') {
      outCtx.resume().catch(() => {});
    }
  }, []);

  const switchToVideoCall = useCallback(async () => {
    if (!canUseLiveVideoCall) {
      setShowVideoUpgradePrompt(true);
      return;
    }
    setCameraError(null);
    setIsVideoCallMode(true);
    ensureLiveAudioContextsRunning();
    if (!isCameraOnRef.current) {
      await startCamera(cameraFacingRef.current);
    }
    ensureLiveAudioContextsRunning();
  }, [canUseLiveVideoCall, ensureLiveAudioContextsRunning, startCamera]);

  const switchToVoiceCall = useCallback(() => {
    stopCamera();
    setCameraError(null);
    setIsClassroomOpen(false);
    setMainStageView('ai');
    setIsVideoCallMode(false);
    ensureLiveAudioContextsRunning();
  }, [ensureLiveAudioContextsRunning, stopCamera]);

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
    ensureLiveAudioContextsRunning();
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

  // On-Device ~10fps Camera Face & Gaze Tracker so 3D NIRAJ AI turns his head & eyes to track you (Eye-to-Eye Contact)
  useEffect(() => {
    if (!isLive || !isCameraOn) {
      setUserLookTarget({ x: 0, y: 0, active: false });
      return;
    }

    let cancelled = false;
    let busy = false;
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 48;
    sampleCanvas.height = 36;
    const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

    const FaceDetectorCtor =
      typeof window !== 'undefined' ? (window as any).FaceDetector : undefined;
    let faceDetector: any = null;
    if (FaceDetectorCtor) {
      try {
        faceDetector = new FaceDetectorCtor({ fastMode: true, maxDetectedFaces: 1 });
      } catch {
        faceDetector = null;
      }
    }

    const track = async () => {
      if (cancelled || busy) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }
      busy = true;
      try {
        const isMirrored = cameraFacingRef.current === 'user';
        if (faceDetector) {
          try {
            const faces = await faceDetector.detect(video);
            if (!cancelled && Array.isArray(faces) && faces.length > 0 && faces[0].boundingBox) {
              const box = faces[0].boundingBox;
              const cx = (box.x + box.width * 0.5) / video.videoWidth;
              const cy = (box.y + box.height * 0.42) / video.videoHeight;
              const normX = Math.max(-1, Math.min(1, ((isMirrored ? 1 - cx : cx) - 0.5) * 2.4));
              const normY = Math.max(-1, Math.min(1, (0.5 - cy) * 2.2));
              setUserLookTarget({ x: normX, y: normY, active: true });
              busy = false;
              return;
            }
          } catch {
            faceDetector = null;
          }
        }

        // Fast universal YCbCr skin-centroid fallback across any mobile/desktop browser
        if (sCtx && !cancelled) {
          sCtx.drawImage(video, 0, 0, 48, 36);
          const pixels = sCtx.getImageData(0, 0, 48, 36).data;
          let sumX = 0;
          let sumY = 0;
          let weightSum = 0;
          for (let py = 2; py < 30; py++) {
            for (let px = 4; px < 44; px++) {
              const idx = (py * 48 + px) * 4;
              const r = pixels[idx];
              const g = pixels[idx + 1];
              const b = pixels[idx + 2];
              const y = 0.299 * r + 0.587 * g + 0.114 * b;
              const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
              const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
              if (y > 70 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
                sumX += px;
                sumY += py;
                weightSum += 1;
              }
            }
          }
          if (weightSum >= 24) {
            const cx = sumX / weightSum / 48;
            const cy = sumY / weightSum / 36;
            const normX = Math.max(-1, Math.min(1, ((isMirrored ? 1 - cx : cx) - 0.5) * 2.4));
            const normY = Math.max(-1, Math.min(1, (0.45 - cy) * 2.2));
            setUserLookTarget({ x: normX, y: normY, active: true });
          } else {
            setUserLookTarget((prev) => (prev.active ? { x: 0, y: 0, active: false } : prev));
          }
        }
      } catch {
        // non-fatal tracker frame drop
      } finally {
        busy = false;
      }
    };

    const interval = window.setInterval(() => {
      void track();
    }, 100);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      setUserLookTarget({ x: 0, y: 0, active: false });
    };
  }, [isLive, isCameraOn]);

  useEffect(() => {
    return () => {
      stopCamera();
      stopLiveSession(true);
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
        } catch {}
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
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
      if (now - lastPaint >= 30) {
        lastPaint = now;
        if (isAiPlaybackActiveRef.current) {
          liveOutputAnalyserRef.current.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          const scaled = Math.min(1, rms * 4.8);
          setAiAudioLevel(scaled < 0.018 ? 0 : scaled);
        } else {
          setAiAudioLevel(0);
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
      setIsClassroomOpen(false);
      setIsVideoCallMode(false);
      setMainStageView('ai');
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
      ws.onopen = null;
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
    if (micCompressorRef.current) {
      try {
        micCompressorRef.current.disconnect();
      } catch {}
      micCompressorRef.current = null;
    }
    if (micPreampRef.current) {
      try {
        micPreampRef.current.disconnect();
      } catch {}
      micPreampRef.current = null;
    }
    if (micHighpassRef.current) {
      try {
        micHighpassRef.current.disconnect();
      } catch {}
      micHighpassRef.current = null;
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
    setLiveOutputAnalyserState(null);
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
    const allowCamera = withCamera && canUseVideoNow();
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
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.45;
      const deHarsh = outCtx.createBiquadFilter();
      deHarsh.type = 'lowpass';
      deHarsh.frequency.value = 11000;
      const outGain = outCtx.createGain();
      outGain.gain.value = 0.78;
      const outLimiter = outCtx.createDynamicsCompressor();
      outLimiter.threshold.value = -6;
      outLimiter.knee.value = 12;
      outLimiter.ratio.value = 8;
      outLimiter.attack.value = 0.003;
      outLimiter.release.value = 0.12;
      analyser.connect(deHarsh);
      deHarsh.connect(outGain);
      outGain.connect(outLimiter);
      outLimiter.connect(outCtx.destination);
      liveOutputAnalyserRef.current = analyser;
      setLiveOutputAnalyserState(analyser);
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

      let liveIdToken: string | null = null;
      if (auth.currentUser) {
        try {
          liveIdToken = await auth.currentUser.getIdToken();
        } catch {
          liveIdToken = null;
        }
      }

      const wsUrl = `${protocol}//${window.location.host}/api/live?init=1`;
      const ws = new WebSocket(wsUrl);
      liveWsRef.current = ws;

      let hadServerError = false;
      let isReady = false;
      const readyTimeoutId = window.setTimeout(() => {
        if (liveWsRef.current !== ws) return;
        if (!isReady && !hadServerError && !manualLiveStopRef.current) {
          hadServerError = true;
          try {
            ws.close();
          } catch {}
          scheduleLiveReconnect('Could not connect to Live AI. Please try again in a moment.');
        }
      }, 12_000);

      ws.onopen = () => {
        if (liveWsRef.current !== ws) return;
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'init',
              language: activeLanguage,
              voiceName: effectivePlaybackVoice.geminiVoiceName || 'Puck',
              voiceId: effectivePlaybackVoice.id || 'niraj_founder_voice',
              gender: effectivePlaybackVoice.gender || 'Male',
              voiceDisplayName: activeLiveSpeakerName,
              voiceTitle: effectivePlaybackVoice.voiceTitle || '',
              isFounderVoice,
              isKid: Boolean(effectivePlaybackVoice.isKid),
              isCartoon: Boolean(effectivePlaybackVoice.isCartoon),
              voicePersona: effectivePlaybackVoice.ttsStyle
                ? effectivePlaybackVoice.ttsStyle.slice(0, 160)
                : '',
              context: combinedContext,
              idToken: liveIdToken,
            })
          );
        }
      };

      ws.onmessage = (event) => {
        if (liveWsRef.current !== ws) return;
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ready') {
            isReady = true;
            window.clearTimeout(readyTimeoutId);
            liveReconnectAttemptsRef.current = 0;
            setIsLive(true);
            setIsLiveConnecting(false);
            setLiveError(null);
            recordDailyActivity(user).catch(() => {});
            startAudioCapture();
            startOutputAnalyserLoop();

            if (canUseVideoNow() && (pendingStartWithCameraRef.current || isCameraOnRef.current)) {
              pendingStartWithCameraRef.current = false;
              void startCamera(cameraFacingRef.current);
            } else {
              pendingStartWithCameraRef.current = false;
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
            // Buffer silently for long-term memory ONLY (not displayed on live screen or whiteboard)
            liveUserTurnRef.current = `${liveUserTurnRef.current} ${msg.text}`.trim();
            // Pose, walk & Smart Whiteboard triggers run ONLY inside Video Call / Classroom mode (never during pure Voice Call)
            const inVideoOrClassroom =
              isVideoCallModeRef.current || isCameraOnRef.current || isClassroomOpenRef.current;
            if (inVideoOrClassroom) {
              const recentSnippet = liveUserTurnRef.current.slice(-84);
              const detectedPose = detectVoicePoseCommand(recentSnippet);
              if (detectedPose) {
                triggerAvatarPose(detectedPose);
              }
              const explicitUserGesture = detectVoiceGestureCommand(msg.text.length >= 6 ? msg.text : liveUserTurnRef.current.slice(-48));
              if (explicitUserGesture) {
                const nowG = Date.now();
                if (
                  explicitUserGesture !== lastUserVoiceGestureRef.current.gesture ||
                  nowG - lastUserVoiceGestureRef.current.at > 6500
                ) {
                  lastUserVoiceGestureRef.current = { gesture: explicitUserGesture, at: nowG };
                  triggerAvatarGesture(
                    explicitUserGesture,
                    explicitUserGesture === 'namaste' ? 4500 : 4000
                  );
                }
              }
              const nowMs = Date.now();
              const langCmd = detectBoardLanguageCommand(recentSnippet);
              const slideNavCmd = detectSlideNavCommand(recentSnippet);
              if (detectCloseBoardCommand(recentSnippet)) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 1800) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  setIsClassroomOpen(false);
                  setMainStageView('ai');
                }
              } else if (detectOpenBoardCommand(recentSnippet)) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 1600) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  if (canUseSmartWhiteboard) {
                    setIsClassroomOpen(true);
                    setMainStageView('board');
                    const wbReqOpen = detectWhiteboardRequest(recentSnippet, lastBoardTopicRef.current);
                    if (wbReqOpen) {
                      void requestWhiteboardLesson(wbReqOpen.topic, wbReqOpen.mode, 'voice');
                    }
                  } else {
                    setShowWhiteboardUpgradePrompt(true);
                  }
                }
              } else if (langCmd) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 2000) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  applyBoardLanguageLock(langCmd);
                  if (canUseSmartWhiteboard && lastBoardTopicRef.current) {
                    void requestWhiteboardLesson(
                      lastBoardTopicRef.current,
                      lastBoardModeRef.current,
                      'voice',
                      { languageOverride: langCmd }
                    );
                  }
                }
              } else if (slideNavCmd && canUseSmartWhiteboard) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 1500) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  issueBoardSlideCommand(slideNavCmd.action, slideNavCmd.index);
                }
              } else if (detectPdfDownloadCommand(recentSnippet) && canUseSmartWhiteboard) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 2400) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  setBoardPdfSignal((n) => n + 1);
                }
              } else if (detectClearBoardCommand(recentSnippet)) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 1800) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  clearWhiteboard(true);
                }
              } else if (detectSaveBoardCommand(recentSnippet)) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 2400) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  setBoardSaveSignal((n) => n + 1);
                }
              } else if (detectDownloadDiagramCommand(recentSnippet)) {
                if (nowMs - lastBoardVoiceTriggerAtRef.current > 2400) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  setBoardDownloadSignal((n) => n + 1);
                }
              } else if (
                underlinedBoardTextRef.current &&
                /(underline|अंडरलाइन|under\s*line|net\s*line|iske\s*baare|ye\s*kya\s*hai|isko\s*samjhao|इसके\s*बारे|इसे\s*समझाओ|ये\s*क्या\s*है)/i.test(
                  recentSnippet
                )
              ) {
                if (
                  nowMs - lastBoardVoiceTriggerAtRef.current > 3000 &&
                  liveWsRef.current &&
                  liveWsRef.current.readyState === WebSocket.OPEN
                ) {
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  try {
                    liveWsRef.current.send(
                      JSON.stringify({
                        type: 'whiteboardDrawing',
                        image: '',
                        note: recentSnippet,
                        underlinedText: underlinedBoardTextRef.current,
                        boardTitle: lastBoardTopicRef.current || '',
                      })
                    );
                  } catch {}
                }
              } else {
                const walkCmd = detectTeacherWalkCommand(recentSnippet);
                if (walkCmd) setTeacherWalkPos(walkCmd);
                if (
                  canUseSmartWhiteboard &&
                  nowMs - lastBoardVoiceTriggerAtRef.current > 4000
                ) {
                  const wbReq = detectWhiteboardRequest(recentSnippet, lastBoardTopicRef.current);
                  if (wbReq) {
                    lastBoardVoiceTriggerAtRef.current = nowMs;
                    const appendSlide = /(dusre\s*slide|doosre\s*slide|agle\s*slide|new\s*slide|nayi\s*slide|अगली\s*स्लाइड|दूसरे\s*स्लाइड|नई\s*स्लाइड)/i.test(recentSnippet);
                    void requestWhiteboardLesson(wbReq.topic, wbReq.mode, 'voice', {
                      appendAsNewSlide: appendSlide,
                    });
                  }
                }
              }
            }
          } else if (msg.type === 'aiTranscript' && typeof msg.text === 'string') {
            // Parse silent Live AI Smart Whiteboard control tags across chunk boundaries & strip them before storing in memory
            const rawChunk = msg.text;
            const scanText = `${aiControlBufRef.current}${rawChunk}`.slice(-280);
            const inVideoOrClassroom =
              isVideoCallModeRef.current || isCameraOnRef.current || isClassroomOpenRef.current;
            let matchedTag = false;
            if (inVideoOrClassroom && canUseSmartWhiteboard) {
              const nowMs = Date.now();
              const langTagMatch = scanText.match(/\[WB_LANG:\s*(hi|hindi|en|english|hinglish)\]/i);
              const gotoTagMatch = scanText.match(/\[WB_SLIDE_GOTO:\s*(\d{1,2})\]/i);
              if (/\[WB_OPEN\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                setIsClassroomOpen(true);
                setMainStageView('board');
              } else if (/\[WB_CLOSE\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                setIsClassroomOpen(false);
                setMainStageView('ai');
              } else if (langTagMatch?.[1]) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                const rawCode = langTagMatch[1].toLowerCase();
                const mappedLang = rawCode.startsWith('en')
                  ? 'English'
                  : rawCode === 'hinglish'
                    ? 'Hinglish'
                    : 'Hindi';
                applyBoardLanguageLock(mappedLang);
                if (lastBoardTopicRef.current) {
                  void requestWhiteboardLesson(
                    lastBoardTopicRef.current,
                    lastBoardModeRef.current,
                    'voice',
                    { languageOverride: mappedLang }
                  );
                }
              } else if (/\[WB_CLEAR\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                clearWhiteboard(false);
              } else if (/\[WB_NEW_SLIDE\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                issueBoardSlideCommand('new');
              } else if (/\[WB_SLIDE_NEXT\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                issueBoardSlideCommand('next');
              } else if (/\[WB_SLIDE_PREV\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                issueBoardSlideCommand('prev');
              } else if (gotoTagMatch?.[1]) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                issueBoardSlideCommand('goto', parseInt(gotoTagMatch[1], 10));
              } else if (/\[WB_PDF\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                setBoardPdfSignal((n) => n + 1);
              } else if (/\[WB_SAVE\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                setBoardSaveSignal((n) => n + 1);
              } else if (/\[WB_DOWNLOAD\]/i.test(scanText)) {
                matchedTag = true;
                lastBoardVoiceTriggerAtRef.current = nowMs;
                setBoardDownloadSignal((n) => n + 1);
              } else if (nowMs - lastBoardVoiceTriggerAtRef.current > 3200) {
                const appNotesMatch = scanText.match(/\[WB_APPEND_NOTES:\s*([^\]]{2,140})\]/i);
                const appDefMatch = scanText.match(/\[WB_APPEND_DEF:\s*([^\]]{2,140})\]/i);
                const appSolveMatch = scanText.match(/\[WB_APPEND_SOLVE:\s*([^\]]{2,140})\]/i);
                const mmMatch = scanText.match(/\[WB_MINDMAP:\s*([^\]]{2,140})\]/i);
                const diagMatch = scanText.match(/\[WB_DIAGRAM:\s*([^\]]{2,140})\]/i);
                const defMatch = scanText.match(/\[WB_DEF:\s*([^\]]{2,140})\]/i);
                const solveMatch = scanText.match(/\[WB_SOLVE:\s*([^\]]{2,140})\]/i);
                const notesMatch = scanText.match(/\[WB_NOTES:\s*([^\]]{2,140})\]/i);
                if (appNotesMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(appNotesMatch[1].trim(), 'notes', 'voice', { appendAsNewSlide: true });
                } else if (appDefMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(appDefMatch[1].trim(), 'definition', 'voice', { appendAsNewSlide: true });
                } else if (appSolveMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(appSolveMatch[1].trim(), 'solve', 'voice', { appendAsNewSlide: true });
                } else if (mmMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(mmMatch[1].trim(), 'mindmap', 'voice');
                } else if (diagMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(diagMatch[1].trim(), 'diagram', 'voice');
                } else if (defMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(defMatch[1].trim(), 'definition', 'voice');
                } else if (solveMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(solveMatch[1].trim(), 'solve', 'voice');
                } else if (notesMatch?.[1]) {
                  matchedTag = true;
                  lastBoardVoiceTriggerAtRef.current = nowMs;
                  void requestWhiteboardLesson(notesMatch[1].trim(), 'notes', 'voice');
                }
              }
            }
            aiControlBufRef.current = matchedTag ? '' : scanText.includes('[WB_') ? scanText : rawChunk.slice(-48);
            const cleanAiChunk = rawChunk.replace(/\[WB_[A-Z_]+(?::[^\]]*)?\]/gi, '').trim();
            if (!isAiPausedRef.current && cleanAiChunk) {
              // NOTE: Never trigger avatar hand gestures from AI transcript — hands only appear on explicit user commands.
              liveAiTurnRef.current = `${liveAiTurnRef.current} ${cleanAiChunk}`.trim();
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
            window.clearTimeout(readyTimeoutId);
            hadServerError = true;
            const reasonText = String(msg.reason || '');
            if (/quota|billing|resource_exhausted|429/i.test(reasonText)) {
              setLiveError('Live AI server is temporarily busy. Please wait a few seconds and tap the call button to retry.');
              stopLiveSession(true);
            } else {
              scheduleLiveReconnect(reasonText || 'Live AI session closed. Reconnecting...');
            }
          } else if (msg.type === 'error') {
            window.clearTimeout(readyTimeoutId);
            hadServerError = true;
            const rawErr = String(msg.message || '');
            setLiveError(
              /quota|billing|api.?key|resource_exhausted|settings\s*>\s*secrets|429/i.test(rawErr) || !rawErr
                ? 'Live AI server is temporarily busy. Please wait a few seconds and tap the call button to retry.'
                : rawErr
            );
            stopLiveSession(true);
          }
        } catch (err) {
          console.warn('Failed to parse Live API message:', err);
        }
      };

      ws.onclose = () => {
        window.clearTimeout(readyTimeoutId);
        if (liveWsRef.current !== ws) return;
        if (!manualLiveStopRef.current && !hadServerError) {
          scheduleLiveReconnect();
        } else if (!hadServerError) {
          stopLiveSession(true);
        }
      };

      ws.onerror = () => {
        window.clearTimeout(readyTimeoutId);
        if (liveWsRef.current !== ws) return;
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
          sampleRate: { ideal: 16000 },
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new AudioCtx();
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume().catch(() => {});
      }
      inputCtx.onstatechange = () => {
        if (inputCtx.state === 'suspended' && liveInputContextRef.current === inputCtx && !manualLiveStopRef.current) {
          inputCtx.resume().catch(() => {});
        }
      };
      liveInputContextRef.current = inputCtx;

      const source = inputCtx.createMediaStreamSource(stream);

      // Strip low-frequency room/fan rumble (<85Hz) so far-field voices come through cleanly
      const highpass = inputCtx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 85;
      highpass.Q.value = 0.7;
      micHighpassRef.current = highpass;

      // Adaptive far-field preamp boosts soft/distant voices automatically
      const preamp = inputCtx.createGain();
      preamp.gain.value = farFieldBoostRef.current ? 1.85 : 1.0;
      micPreampRef.current = preamp;

      // Gentle broadcast compressor levels distant vs close voices without clipping
      const compressor = inputCtx.createDynamicsCompressor();
      compressor.threshold.value = -26;
      compressor.knee.value = 18;
      compressor.ratio.value = 4.5;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.14;
      micCompressorRef.current = compressor;

      // 1024-sample buffer halves client audio capture latency (~21ms at 48kHz)
      const processor = inputCtx.createScriptProcessor(1024, 1, 1);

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
          if (now - lastUserLevelUpdateRef.current > 90) {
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
        const now = performance.now();

        // Smoothly adjust far-field mic gain so distant speakers (2–12 ft) stay clear & loud
        if (now - lastPreampAdjustAtRef.current >= 90 && micPreampRef.current) {
          lastPreampAdjustAtRef.current = now;
          let targetGain = 1.0;
          if (farFieldBoostRef.current) {
            if (isAiPlaybackActiveRef.current) {
              targetGain = 1.0;
            } else if (rms > 0.0028 && rms < 0.04) {
              targetGain = Math.min(2.1, Math.max(1.2, 0.048 / Math.max(rms, 0.003)));
            } else if (rms >= 0.1) {
              targetGain = 0.95;
            } else {
              targetGain = 1.25;
            }
          }
          try {
            micPreampRef.current.gain.setTargetAtTime(targetGain, inputCtx.currentTime, 0.07);
          } catch {}
        }

        // Sensitive threshold: keep barge-in reachable even from a distance while guarding AI speaker echo
        const activeThreshold = isAiPlaybackActiveRef.current
          ? Math.max(thresholdRef.current * 2.4, 0.009)
          : thresholdRef.current;

        if (rms >= activeThreshold) {
          speechHoldUntilRef.current = now + 950;
          lastUserSpokeAtRef.current = now;
        }

        // When Far-Field Boost is ON and AI is silent, stream conditioned audio continuously
        // so Gemini's high-sensitivity VAD catches soft/distant word onsets without any zero-clipping.
        const isSpeechOpen =
          (farFieldBoostRef.current && !isAiPlaybackActiveRef.current) ||
          rms >= activeThreshold ||
          now < speechHoldUntilRef.current;

        // Soft-duck AI playback ONLY on clear sustained user speech (prevents speaker echo from cutting AI voice)
        if (isAiPlaybackActiveRef.current && !isAiPausedRef.current) {
          const bargeInThreshold = Math.max(thresholdRef.current * 4.0, 0.025);
          if (rms >= bargeInThreshold) {
            if (bargeInSpeechStartRef.current === 0) {
              bargeInSpeechStartRef.current = now;
            } else if (
              now - bargeInSpeechStartRef.current >= 260 &&
              liveOutputGainRef.current &&
              liveOutputContextRef.current
            ) {
              try {
                liveOutputGainRef.current.gain.setTargetAtTime(
                  0.45,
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
                        0.78,
                        liveOutputContextRef.current.currentTime,
                        0.08
                      );
                    } catch {}
                  }
                }, 450);
              } catch {}
            }
          } else {
            bargeInSpeechStartRef.current = 0;
          }
        } else {
          bargeInSpeechStartRef.current = 0;
        }

        if (now - lastUserLevelUpdateRef.current > 70) {
          lastUserLevelUpdateRef.current = now;
          const visualThreshold = Math.max(0.0012, thresholdRef.current * 0.75);
          setUserAudioLevel(rms >= visualThreshold ? Math.min(1, rms * 13) : 0);
        }

        const pcmData = !isSpeechOpen
          ? new Int16Array(Math.max(1, Math.floor(inputData.length / (inputCtx.sampleRate / 16000))))
          : downsampleTo16kPcm(inputData, inputCtx.sampleRate);

        const base64Data = uint8ToBase64(new Uint8Array(pcmData.buffer));
        ws.send(JSON.stringify({ audio: base64Data }));
      };

      source.connect(highpass);
      highpass.connect(preamp);
      preamp.connect(compressor);
      compressor.connect(processor);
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

    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {}
      audioSourceRef.current = null;
    }

    let bytes: Uint8Array;
    try {
      const binaryString = atob(base64Data);
      bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    } catch {
      return;
    }

    const numSamples = Math.floor(bytes.byteLength / 2);
    if (numSamples === 0) return;

    const view = new DataView(bytes.buffer, bytes.byteOffset, numSamples * 2);
    const float32Data = new Float32Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      // Clean normalization with gentle soft-knee ceiling to prevent digital crackling ("fatna")
      const s = view.getInt16(i * 2, true) / 32768.0;
      float32Data[i] = s > 0.88 ? 0.88 + (s - 0.88) * 0.25 : s < -0.88 ? -0.88 + (s + 0.88) * 0.25 : s;
    }

    const scheduleBuffer = () => {
      if (isAiPausedRef.current || liveOutputContextRef.current !== outputCtx) return;
      const now = outputCtx.currentTime;
      const isQueueEmpty = liveAudioSourcesRef.current.length === 0;
      const hadGap = nextPlayTimeRef.current <= now + 0.004;
      const isFreshStart = isQueueEmpty || hadGap;

      if (isFreshStart) {
        if (liveOutputGainRef.current) {
          try {
            liveOutputGainRef.current.gain.setTargetAtTime(0.78, now, 0.025);
          } catch {}
        }
        // Smooth fade-in only on genuine start / gap recovery (eliminates clicks without chopping mid-word)
        const fadeIn = Math.min(84, numSamples);
        for (let i = 0; i < fadeIn; i++) {
          float32Data[i] *= i / fadeIn;
        }
        nextPlayTimeRef.current = now + (isQueueEmpty ? 0.09 : 0.045);
      } else {
        // Schedule sample-accurate back-to-back with ZERO artificial gap or mid-stream fade chop!
        nextPlayTimeRef.current = Math.max(nextPlayTimeRef.current, now);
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

    if (outputCtx.state === 'suspended') {
      outputCtx
        .resume()
        .then(() => scheduleBuffer())
        .catch(() => {});
      return;
    }

    scheduleBuffer();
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
          0.78,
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
      const safety = safetyCheck(text);
      if (!safety.safe && safety.reply) {
        setMessages((prev) => [...prev, { role: 'ai', text: safety.reply! }]);
        setLoading(false);
        void speak(safety.reply);
        return;
      }

      const switchedLang = detectLanguageSwitch(text);
      const effectiveSendLang = switchedLang
        ? switchedLang === 'bhojpuri'
          ? 'Bhojpuri'
          : switchedLang === 'english'
            ? 'English'
            : switchedLang === 'hinglish'
              ? 'Hinglish'
              : 'Hindi'
        : activeLanguage;
      if (switchedLang) {
        applyBoardLanguageLock(effectiveSendLang);
      }

      const lastUserText = [...snapshot].reverse().find((m) => m.role === 'user')?.text;
      const thought = !switchedLang
        ? thinkBeforeAnswer(text, {
            preferredLang: effectiveSendLang,
            isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
            previousQuestion: lastUserText,
            channel: 'voice',
          })
        : null;
      if (thought?.seedhaJawab) {
        setMessages((prev) => [...prev, { role: 'ai', text: thought.seedhaJawab! }]);
        setLoading(false);
        void speak(thought.seedhaJawab!);
        return;
      }

      const nativeReply = nativeBrain(text, effectiveSendLang, {
        isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        previousQuestion: lastUserText,
        channel: 'voice',
      });
      if (nativeReply) {
        setMessages((prev) => [...prev, { role: 'ai', text: nativeReply }]);
        setLoading(false);
        void speak(nativeReply);
        return;
      }

      // Instant exact live IST clock reply (never lets AI hallucinate a wrong time)
      const qTrim = text.trim();
      const isStudyTimePhrase =
        /(time\s*(complexity|period|table|management|zone|dilation|travel|series|constant|scale|value)|half[\s-]*life|distance|speed|velocity|formula|equation|question|mcq|quiz|difference|meaning|explain|kaise\s*nikale)/i.test(
          qTrim
        );
      if (qTrim.length <= 90 && !isStudyTimePhrase) {
        const asksTime =
          /(\b(what(?:'s| is)\s+(the\s+)?(current\s+|live\s+|exact\s+)?time|what\s+time\s+is\s+it|current\s+time|live\s+time|time\s+right\s+now|time\s+now|tell\s+me\s+the\s+time|time\s+bata(?:o|iye|do|na)|time\s+kya\s+(?:hai|hua|ho\s+raha)|kya\s+time\s+(?:hai|hua|ho\s+raha)|kitna\s+baj(?:a|e|raha|rhe|rahe)|kitne\s+baj(?:a|e|raha|rhe|rahe)|samay\s+(?:bata(?:o|iye|do)?|kya\s+(?:hai|hua))|abhi\s+kya\s+(?:time|samay)|clock\s+time)\b|समय\s*(बताओ|बताइए|क्या\s*है|क्या\s*हुआ)|कितना\s*बज\s*(रहा|रहे)|कितने\s*बजे|टाइम\s*(बताओ|बताइए|क्या\s*है|क्या\s*हुआ)|अभी\s*कितने\s*बजे)/i.test(
            qTrim
          );
        const asksDate =
          /(\b(what(?:'s| is)\s+today'?s?\s+date|today'?s?\s+date|aaj\s+ki\s+(?:date|tarikh|tareekh|tithi)|date\s+bata(?:o|iye|do)|tarikh\s+bata(?:o|iye|do)|aaj\s+kaun\s+sa\s+din|aaj\s+kya\s+din|what\s+day\s+is\s+(?:it|today))\b|आज\s*की\s*(तारीख|तिथि|डेट)|आज\s*(कौन\s*सा|क्या)\s*दिन|तारीख\s*बताओ)/i.test(
            qTrim
          );
        if (asksTime || asksDate) {
          const now = new Date();
          const tz = 'Asia/Kolkata';
          const parts = new Intl.DateTimeFormat('en-IN', {
            timeZone: tz,
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }).formatToParts(now);
          const hour24 = Number(
            new Intl.DateTimeFormat('en-GB', {
              timeZone: tz,
              hour: '2-digit',
              hour12: false,
            }).format(now)
          );
          const h12 = parts.find((p) => p.type === 'hour')?.value || '12';
          const min = parts.find((p) => p.type === 'minute')?.value || '00';
          const dayPeriod = (parts.find((p) => p.type === 'dayPeriod')?.value || 'AM').toUpperCase();
          const periodHi =
            hour24 >= 4 && hour24 < 12
              ? 'सुबह'
              : hour24 >= 12 && hour24 < 16
                ? 'दोपहर'
                : hour24 >= 16 && hour24 < 20
                  ? 'शाम'
                  : 'रात';
          const dateEn = now.toLocaleDateString('en-IN', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' });
          const dateHi = now.toLocaleDateString('hi-IN', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' });
          const weekdayEn = now.toLocaleDateString('en-IN', { timeZone: tz, weekday: 'long' });
          const weekdayHi = now.toLocaleDateString('hi-IN', { timeZone: tz, weekday: 'long' });
          const isHindiReply =
            activeLanguage.toLowerCase() === 'hindi' ||
            /[\u0900-\u097F]/.test(qTrim) ||
            /(bata|kitn|samay|aaj|tarikh|tareekh|din|baj|hua|kya|abhi)/i.test(qTrim);
          const clockReply =
            asksTime && asksDate
              ? isHindiReply
                ? `अभी ${periodHi} के ${h12}:${min} बज रहे हैं। आज ${weekdayHi}, ${dateHi} है।`
                : `It is ${h12}:${min} ${dayPeriod} right now, and today is ${weekdayEn}, ${dateEn}.`
              : asksTime
                ? isHindiReply
                  ? `अभी ${periodHi} के ${h12}:${min} बज रहे हैं।`
                  : `It is ${h12}:${min} ${dayPeriod} right now.`
                : isHindiReply
                  ? `आज ${weekdayHi}, ${dateHi} है।`
                  : `Today is ${weekdayEn}, ${dateEn}.`;
          setMessages((prev) => [...prev, { role: 'ai', text: clockReply }]);
          setLoading(false);
          void speak(clockReply);
          return;
        }
      }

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

      const grounded = await askVoiceAssistantWithSources(
        text,
        historyPayload,
        activeLanguage,
        memoryContext || undefined
      );
      const aiText =
        typeof grounded.text === 'string' && grounded.text.trim()
          ? grounded.text
          : 'Maaf kijiye, abhi jawab nahi mil paaya. Kripya dobara try karein.';
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: aiText,
          sources: grounded.sources,
          isLiveGrounded: grounded.isLiveGrounded,
        },
      ]);
      setLoading(false);
      recordDailyActivity(user).catch(() => {});

      if (typeof grounded.text === 'string' && grounded.text.trim() && !grounded.isLiveGrounded) {
        saveAiChatMemoryExchange({
          user,
          source: 'live_ai',
          userText: text,
          aiText: grounded.text.trim(),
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
        typeof err?.message === 'string' && err.message.trim() ? err.message : 'कृपया थोड़ा प्रतीक्षा करें, उत्तर तैयार हो रहा है...';
      setMessages((prev) => [...prev, { role: 'ai', text: errText }]);
      setLoading(false);
      speak(errText);
    }
  };

  // Lifelike reaction state for the 3D Human Live Avatar
  const recentGestureId = gestureHistory[0]?.timestamp && Date.now() - gestureHistory[0].timestamp < 8000
    ? gestureHistory[0].signalId
    : '';
  const avatarReactionMood: AvatarReactionMood =
    /happy|smile|wave|thumbs_up|heart|namaste|ok_sign/i.test(userTrackedExpr) ||
    /happy|smile|wave|thumbs_up|heart|namaste|ok_sign/i.test(recentGestureId)
      ? 'warm_smile'
      : /confused|thinking|curious/i.test(userTrackedExpr) ||
          /confused|thinking/i.test(recentGestureId)
        ? 'attentive_tilt'
        : /nod/i.test(recentGestureId)
          ? 'nodding'
          : userAudioLevel > 0.14
            ? 'listening'
            : 'neutral';

  const activeGestureLabel =
    gestureCommand && Date.now() < gestureCommand.until
      ? AVATAR_GESTURE_META[gestureCommand.gesture]?.label || null
      : null;

  const activePoseLabel =
    activeGestureLabel ||
    (poseCommand && Date.now() < poseCommand.until
      ? poseCommand.direction === 'right'
        ? 'Looking right · "Samne dekho" कहें सीधा देखने के लिए'
        : poseCommand.direction === 'left'
          ? 'Looking left · "Samne dekho" कहें सीधा देखने के लिए'
          : poseCommand.direction === 'up'
            ? 'Looking up · Head tracking active'
            : poseCommand.direction === 'down'
              ? 'Looking down · Head tracking active'
              : poseCommand.direction === 'smile'
                ? 'Smiling warmly with you 😊'
                : null
      : null);

  const liveMoodState = isLiveConnecting
    ? {
        label: `Connecting live with ${activeLiveSpeakerName}...`,
        ringColor: 'rgba(56, 189, 248, 0.55)',
      }
    : isAiPaused
      ? {
          label: "Paused · कहें 'आगे चलो' या 'अब बोलो'",
          ringColor: 'rgba(245, 158, 11, 0.65)',
        }
      : activePoseLabel
        ? {
            label: activePoseLabel,
            ringColor: activeGestureLabel
              ? 'rgba(250, 204, 21, 0.85)'
              : 'rgba(56, 189, 248, 0.78)',
          }
        : isCameraOn
        ? {
            label:
              userAudioLevel > 0.14
                ? 'Seeing you & listening · Eye contact active'
                : 'Watching your camera · Eye contact active',
            ringColor: isSpeaking
              ? 'rgba(250, 204, 21, 0.78)'
              : userAudioLevel > 0.14
                ? 'rgba(52, 211, 153, 0.78)'
                : 'rgba(99, 102, 241, 0.65)',
          }
        : isSpeaking
          ? {
              label: `${activeLiveSpeakerName} बोल रहे हैं · रोकने के लिए कहें 'रुको'`,
              ringColor: 'rgba(250, 204, 21, 0.78)',
            }
          : isMicMuted
            ? {
                label: 'Mic muted · Tap mic to speak',
                ringColor: 'rgba(148, 163, 184, 0.4)',
              }
            : userAudioLevel > 0.14
              ? {
                  label: 'Listening closely to you...',
                  ringColor: 'rgba(52, 211, 153, 0.78)',
                }
              : {
                  label: 'Ready & listening · Speak naturally',
                  ringColor: 'rgba(59, 130, 246, 0.6)',
                };

  // Subtle organic scale synchronized to voice energy (no vertical shift so face stays cleanly centered)
  const avatarScale = isSpeaking
    ? 1.0 + aiAudioLevel * 0.025
    : userAudioLevel > 0.14
      ? 1.01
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
            <h2 className="text-sm sm:text-lg font-black flex items-center gap-1 whitespace-nowrap">
              <Zap size={15} className="text-amber-500 shrink-0" />
              <span className="sm:hidden">Live AI</span>
              <span className="hidden sm:inline">NIRAJ Live AI</span>
            </h2>
            <p className="hidden sm:block text-[11px] text-gray-500 dark:text-gray-400 truncate">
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

          {isVerifiedOwnerUser(user) && (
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
              title="Admin Only: Reaction History & Custom Gestures"
              aria-label="Admin Reaction History and Custom"
            >
              <Activity size={17} />
            </button>
          )}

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

      {/* Admin-Only Reaction History & Custom Gestures Drawer */}
      <AnimatePresence>
        {isVerifiedOwnerUser(user) && showReactionDrawer && (
          <motion.div
            key="reaction-history-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-3"
          >
            <div className="p-3.5 bg-slate-50 dark:bg-slate-900/90 rounded-2xl border border-indigo-200/70 dark:border-indigo-800/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
                    <ShieldCheck size={11} />
                    Admin Only
                  </span>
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
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={15} className="text-blue-600 dark:text-blue-400" />
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                      Far-Field Mic Range &amp; Sensitivity
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Boost soft or distant voices clearly during live calls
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
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-blue-200/60 dark:border-blue-800/40">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-900 dark:text-white">
                    Far-Field Voice Boost (दूर की आवाज़)
                  </p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400">
                    Auto-amplifies quieter speech up to 10+ ft with zero cutoff
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={farFieldBoost}
                  onClick={() => setFarFieldBoost((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    farFieldBoost ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      farFieldBoost ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIVE CALL STAGE:
          - Fullscreen Smart Whiteboard Classroom when Video Camera or Smart Board is ON (zero overlap!)
          - Sleek Circular Voice Call matching reference design when in pure Voice mode */}
      {isLive || isLiveConnecting ? (
        isVideoCallMode || isCameraOn || (isClassroomOpen && canUseSmartWhiteboard) ? (
          (() => {
            const boardActive = isClassroomOpen && canUseSmartWhiteboard;
            const effectiveMainStage: 'ai' | 'board' = boardActive && mainStageView === 'board' ? 'board' : 'ai';
            const showUserPipSlot = isVideoCallMode || isCameraOn;
            const isAiBig = effectiveMainStage === 'ai';
            const isBoardBig = effectiveMainStage === 'board';

            return (
              <div
                ref={videoStageRef}
                className="fixed inset-0 z-[70] flex flex-col bg-[radial-gradient(ellipse_at_top,_#0f1c34_0%,_#060b16_55%,_#020409_100%)] text-white p-2.5 sm:p-4 overflow-hidden"
              >
                {/* Top Video Call / Classroom Bar */}
                <div className="flex items-center justify-between gap-2 pb-2 shrink-0 z-20">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isLiveConnecting ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                      }`}
                    />
                    <span
                      data-no-translate="true"
                      translate="no"
                      className="notranslate text-xs sm:text-sm font-bold text-white truncate"
                    >
                      {activeLiveSpeakerName} · {boardActive ? 'Live Classroom' : 'Video Call'}
                    </span>
                    <span
                      data-testid="live-call-timer"
                      className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold tabular-nums shrink-0"
                    >
                      {isLiveConnecting ? 'Connecting...' : formatCallDuration(callElapsedSec)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={switchToVoiceCall}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition"
                      title="Switch seamlessly to Voice Call without hanging up"
                    >
                      <Phone size={13} />
                      <span>Voice Call</span>
                    </button>
                    {!aiAvatarVideoUrl && (
                      <button
                        type="button"
                        onClick={() => void handleGenerateAiAvatarVideo()}
                        disabled={isGeneratingAvatarVideo}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-60 text-sky-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition"
                        title="Turn this speaker's profile photo into an AI talking human video"
                      >
                        {isGeneratingAvatarVideo ? (
                          <RefreshCw size={13} className="animate-spin" />
                        ) : (
                          <Sparkles size={13} />
                        )}
                        <span>{isGeneratingAvatarVideo ? 'Creating...' : 'AI Video'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={toggleSmartBoard}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                        boardActive
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                          : canUseSmartWhiteboard
                            ? 'bg-white/[0.08] border-white/10 text-slate-200 hover:bg-white/[0.14]'
                            : 'bg-amber-500/15 border-amber-400/45 text-amber-200 hover:bg-amber-500/25'
                      }`}
                      title={
                        canUseSmartWhiteboard
                          ? boardActive
                            ? 'Hide Smart Whiteboard'
                            : 'Open Smart Whiteboard'
                          : 'Smart Whiteboard is exclusive to Pro Membership (₹99)'
                      }
                    >
                      {canUseSmartWhiteboard ? <Presentation size={14} /> : <Crown size={13} />}
                      <span>{boardActive ? 'Hide Board' : 'Smart Board'}</span>
                      {!canUseSmartWhiteboard && (
                        <span className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-black leading-tight">
                          PRO
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {liveKnowledgeToast && (
                  <div className="absolute top-14 left-4 right-4 sm:right-auto z-50 max-w-md px-3.5 py-2 rounded-xl bg-emerald-600/95 border border-emerald-300/50 text-white text-xs font-bold shadow-lg flex items-center gap-2">
                    <ShieldCheck size={15} className="shrink-0 text-emerald-100" />
                    <span className="truncate">{liveKnowledgeToast}</span>
                  </div>
                )}

                {/* Tap-to-Swap Zero-Overlap Stage:
                    - Whichever screen (AI Teacher or Smart Whiteboard) you tap expands FULL main stage
                    - The other moves cleanly into the smaller companion card
                    - User Camera PiP NEVER overlaps AI or Whiteboard */}
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2.5 sm:gap-3.5 overflow-hidden">
                  {/* BIG Main Stage Slot */}
                  <div className="flex-1 min-h-[260px] lg:min-h-0 flex flex-col min-w-0">
                    {isAiBig ? (
                      <div className="flex-1 min-h-0 rounded-2xl bg-slate-950/80 border border-white/10 p-3 sm:p-4 flex flex-col items-center justify-center relative overflow-hidden">
                        <motion.div
                          animate={{
                            x: teacherWalkPos === 'left' ? -18 : teacherWalkPos === 'right' ? 18 : 0,
                            scale: avatarScale,
                          }}
                          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
                          className="w-[220px] h-[270px] sm:w-[270px] sm:h-[330px] lg:w-[320px] lg:h-[390px] max-w-[88%] max-h-[80%] rounded-3xl p-[3px] shadow-[0_20px_60px_rgba(0,0,0,0.65)]"
                          style={{
                            background: isSpeaking
                              ? 'linear-gradient(145deg, #38bdf8 0%, #facc15 50%, #38bdf8 100%)'
                              : 'linear-gradient(145deg, #facc15 0%, #38bdf8 55%, #f59e0b 100%)',
                          }}
                        >
                          <LiveGlassAvatar
                            isSpeaking={isSpeaking}
                            audioLevel={aiAudioLevel}
                            userAudioLevel={userAudioLevel}
                            userLookTarget={userLookTarget}
                            reactionMood={avatarReactionMood}
                            poseCommand={poseCommand}
                            gestureCommand={gestureCommand}
                            isFounderVoice={isFounderVoice}
                            speakerName={activeLiveSpeakerName}
                            avatarUrl={effectivePlaybackVoice.avatarUrl}
                            avatarZoom={effectivePlaybackVoice.avatarZoom}
                            gender={effectivePlaybackVoice.gender}
                            category={effectivePlaybackVoice.category}
                            isKid={effectivePlaybackVoice.isKid}
                            isCartoon={effectivePlaybackVoice.isCartoon}
                            shape="classroom"
                            pointingAtBoard={teacherPointingBoard}
                            customVideoUrl={aiAvatarVideoUrl}
                            className="w-full h-full"
                          />
                        </motion.div>
                        <div className="mt-3 text-center min-w-0 max-w-full px-3">
                          <div
                            data-no-translate="true"
                            translate="no"
                            className="notranslate text-sm sm:text-base font-black text-white truncate"
                          >
                            {activeLiveSpeakerName}
                          </div>
                          <div className="text-xs text-slate-300 truncate">{liveMoodState.label}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 min-h-0 flex flex-col min-w-0 relative">
                        <ClassroomSmartBoard
                          lesson={boardLesson}
                          isLoading={boardLoading}
                          isClearing={boardClearing}
                          clearSignal={boardClearSignal}
                          saveSignal={boardSaveSignal}
                          downloadSignal={boardDownloadSignal}
                          pdfDownloadSignal={boardPdfSignal}
                          slideCommand={boardSlideCommand}
                          activeLanguage={activeLanguage}
                          speakerName={activeLiveSpeakerName}
                          onRequestLesson={(topic, mode) => void requestWhiteboardLesson(topic, mode, 'manual')}
                          onInspectDrawing={handleInspectWhiteboardDrawing}
                          onUnderlineHighlight={(txt) => {
                            underlinedBoardTextRef.current = txt;
                          }}
                          onSlideChange={handleBoardSlideChange}
                          onSaveBoard={handleSaveWhiteboardToNotes}
                          onClearBoard={() => clearWhiteboard(true)}
                          onCloseBoard={() => {
                            setIsClassroomOpen(false);
                            setMainStageView('ai');
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Secondary Companion Column (ONLY shown when Smart Whiteboard is open — User Camera floats freely!) */}
                  {boardActive && (
                    <div className="w-full lg:w-[290px] xl:w-[320px] shrink-0 flex flex-row lg:flex-col items-stretch gap-2.5 h-[146px] sm:h-[168px] lg:h-auto lg:min-h-0">
                      {/* Small Swappable Card: Whiteboard (when AI is big) OR AI Teacher (when Board is big) */}
                      {boardActive && isAiBig && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setMainStageView('board')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setMainStageView('board');
                            }
                          }}
                          title="Tap to expand Smart Whiteboard fullscreen"
                          aria-label="Tap to expand Smart Whiteboard fullscreen"
                          className="flex-1 min-w-0 lg:flex-1 lg:min-h-[190px] relative rounded-2xl overflow-hidden cursor-pointer group ring-1 ring-sky-400/40 hover:ring-sky-400 transition"
                        >
                          <div className="w-full h-full pointer-events-none">
                            <ClassroomSmartBoard
                              lesson={boardLesson}
                              isLoading={boardLoading}
                              isClearing={boardClearing}
                              clearSignal={boardClearSignal}
                              activeLanguage={activeLanguage}
                              speakerName={activeLiveSpeakerName}
                              onRequestLesson={(topic, mode) => void requestWhiteboardLesson(topic, mode, 'manual')}
                              onClearBoard={() => clearWhiteboard(true)}
                              compact
                            />
                          </div>
                          <div className="absolute top-1.5 right-1.5 z-20 px-2 py-0.5 rounded-full bg-slate-950/85 border border-sky-400/50 text-sky-200 text-[10px] font-bold flex items-center gap-1 shadow">
                            <Maximize2 size={10} />
                            <span>Tap</span>
                          </div>
                        </div>
                      )}

                      {boardActive && isBoardBig && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setMainStageView('ai')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setMainStageView('ai');
                            }
                          }}
                          title="Tap to expand AI Video fullscreen"
                          aria-label="Tap to expand AI Video fullscreen"
                          className="flex-1 min-w-0 lg:flex-1 lg:min-h-[190px] rounded-2xl bg-slate-950/80 border border-amber-400/40 hover:border-amber-400 p-2 flex flex-col items-center justify-center relative overflow-hidden cursor-pointer transition"
                        >
                          <div className="absolute top-1.5 right-1.5 z-20 px-2 py-0.5 rounded-full bg-slate-950/85 border border-amber-400/50 text-amber-200 text-[10px] font-bold flex items-center gap-1 shadow">
                            <Maximize2 size={10} />
                            <span>Tap</span>
                          </div>
                          <div
                            className="w-[82px] h-[98px] sm:w-[96px] sm:h-[116px] lg:w-[152px] lg:h-[188px] rounded-xl p-[2px] shadow-lg"
                            style={{
                              background: isSpeaking
                                ? 'linear-gradient(145deg, #38bdf8 0%, #facc15 50%, #38bdf8 100%)'
                                : 'linear-gradient(145deg, #facc15 0%, #38bdf8 55%, #f59e0b 100%)',
                            }}
                          >
                            <LiveGlassAvatar
                              isSpeaking={isSpeaking}
                              audioLevel={aiAudioLevel}
                              userAudioLevel={userAudioLevel}
                              userLookTarget={userLookTarget}
                              reactionMood={avatarReactionMood}
                              poseCommand={poseCommand}
                              gestureCommand={gestureCommand}
                              isFounderVoice={isFounderVoice}
                              speakerName={activeLiveSpeakerName}
                              avatarUrl={effectivePlaybackVoice.avatarUrl}
                              avatarZoom={effectivePlaybackVoice.avatarZoom}
                              gender={effectivePlaybackVoice.gender}
                              category={effectivePlaybackVoice.category}
                              isKid={effectivePlaybackVoice.isKid}
                              isCartoon={effectivePlaybackVoice.isCartoon}
                              shape="classroom"
                              pointingAtBoard={teacherPointingBoard}
                              customVideoUrl={aiAvatarVideoUrl}
                              className="w-full h-full"
                            />
                          </div>
                          <span
                            data-no-translate="true"
                            translate="no"
                            className="notranslate mt-1 text-[10px] font-bold text-white truncate max-w-full"
                          >
                            {activeLiveSpeakerName}
                          </span>
                        </div>
                      )}

                    </div>
                  )}
                </div>

                {/* Freely Draggable Floating User Camera PiP (WhatsApp/FaceTime style — drag anywhere!) */}
                {showUserPipSlot && (
                  <motion.div
                    drag
                    dragMomentum={false}
                    dragElastic={0.05}
                    dragConstraints={videoStageRef}
                    whileDrag={{ scale: 1.05, boxShadow: '0 22px 50px rgba(0,0,0,0.65)' }}
                    className="fixed top-14 right-3 sm:top-16 sm:right-5 z-40 w-[92px] h-[122px] sm:w-[120px] sm:h-[160px] rounded-2xl overflow-hidden border border-emerald-400/75 bg-slate-900 shadow-[0_14px_38px_rgba(0,0,0,0.6)] flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none"
                    title="Drag to move your camera anywhere"
                    aria-label="Draggable user camera window"
                  >
                    {/* Subtle drag grip pill */}
                    <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 w-7 h-1 rounded-full bg-white/60 shadow z-20" />
                    {/* SINGLE videoRef kept in DOM during video calls so mobile/desktop streams never drop */}
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      onLoadedData={() => captureAndSendVideoFrame()}
                      className={`w-full h-full object-cover pointer-events-none ${cameraFacing === 'user' ? 'scale-x-[-1]' : ''} ${isCameraOn ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}
                    />
                    {!isCameraOn && (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[radial-gradient(circle_at_top,_#1e293b_0%,_#090f1d_100%)] p-2 text-center pointer-events-none">
                        {userProfilePhotoUrl && !userAvatarImgFailed ? (
                          <img
                            src={userProfilePhotoUrl}
                            alt={userProfileName}
                            referrerPolicy="no-referrer"
                            onError={() => setUserAvatarImgFailed(true)}
                            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover ring-2 ring-emerald-400/60 shadow-lg"
                          />
                        ) : (
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-emerald-500 to-sky-600 ring-2 ring-white/25 flex items-center justify-center text-white text-base font-black shadow-lg">
                            {userInitials}
                          </div>
                        )}
                        <span className="mt-1.5 text-[10px] font-bold text-slate-200 truncate max-w-full">
                          {userProfileName}
                        </span>
                        <span className="text-[8px] font-semibold text-amber-300 uppercase tracking-wider">
                          Camera Off
                        </span>
                      </div>
                    )}
                    <span className="pointer-events-none absolute top-2.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[8px] font-bold text-emerald-300 uppercase z-10">
                      {isCameraOn ? (cameraFacing === 'user' ? 'Front' : 'Back') : 'You'}
                    </span>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => void toggleCamera()}
                      title={isCameraOn ? 'Turn Your Camera Off' : 'Turn Your Camera On'}
                      aria-label={isCameraOn ? 'Turn Your Camera Off' : 'Turn Your Camera On'}
                      className={`absolute bottom-1.5 left-1.5 p-1.5 rounded-full text-white border border-white/15 cursor-pointer z-20 transition ${
                        isCameraOn
                          ? 'bg-black/75 hover:bg-rose-600'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {isCameraOn ? <VideoOff size={12} /> : <Video size={12} />}
                    </button>
                    {isCameraOn && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={switchCameraFacing}
                        title="Switch Front / Back Camera"
                        aria-label="Switch Front or Back Camera"
                        className="absolute bottom-1.5 right-1.5 p-1.5 rounded-full bg-black/75 text-white hover:bg-black border border-white/15 cursor-pointer z-20"
                      >
                        <SwitchCamera size={12} />
                      </button>
                    )}
                  </motion.div>
                )}

            {/* Subtle Voice Wave Strip + Classroom Call Dock */}
            <div className="pt-2 shrink-0 flex flex-col items-center gap-1.5">
              {(cameraError || avatarVideoError || liveError) && (
                <p className="text-[11px] font-semibold text-amber-300 text-center">
                  {cameraError || avatarVideoError || liveError}
                </p>
              )}
              <div className="inline-flex items-center justify-center gap-2 sm:gap-3 px-3 py-2 rounded-full bg-slate-900/85 backdrop-blur-xl border border-white/10 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
                <button
                  type="button"
                  onClick={() => setIsMicMuted((m) => !m)}
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition cursor-pointer ${
                    isMicMuted ? 'bg-amber-500 text-slate-950' : 'bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/10'
                  }`}
                  title={isMicMuted ? 'Unmute Mic' : 'Mute Mic'}
                >
                  {isMicMuted ? <MicOff size={20} /> : <Mic size={20} />}
                </button>
                <button
                  type="button"
                  onClick={toggleLivePause}
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition cursor-pointer ${
                    isAiPaused ? 'bg-emerald-500 text-slate-950' : 'bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/10'
                  }`}
                  title={isAiPaused ? 'Continue' : 'Pause'}
                >
                  {isAiPaused ? <Play size={20} /> : <Pause size={20} />}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleCamera()}
                  className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition cursor-pointer ${
                    isCameraOn ? 'bg-emerald-500 text-slate-950' : 'bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/10'
                  }`}
                  title={isCameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
                >
                  {isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
                </button>
                <button
                  type="button"
                  onClick={() => void switchCameraFacing()}
                  disabled={!isCameraOn}
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-white/[0.08] hover:bg-white/[0.15] disabled:opacity-35 text-white border border-white/10 transition cursor-pointer"
                  title="Switch Camera"
                >
                  <SwitchCamera size={20} />
                </button>
                <button
                  type="button"
                  onClick={switchToVoiceCall}
                  className="px-3 h-11 sm:h-12 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/40 flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                  title="Switch to Voice Call"
                >
                  <Phone size={16} />
                  <span className="hidden sm:inline">Voice</span>
                </button>
                <button
                  type="button"
                  onClick={() => stopLiveSession(true)}
                  className="w-14 h-11 sm:h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-600/35 transition cursor-pointer"
                  title="End Live Classroom"
                >
                  <PhoneOff size={20} />
                </button>
              </div>
            </div>
              </div>
            );
          })()
        ) : (
          /* SLEEK CIRCULAR VOICE CALL STAGE (matching reference video 00:00–00:08) */
          <div className="flex-1 flex flex-col justify-between rounded-3xl overflow-hidden bg-[radial-gradient(ellipse_at_top,_#0d182e_0%,_#060b16_52%,_#020409_100%)] border border-slate-800/90 shadow-[0_24px_70px_rgba(2,6,23,0.75)] relative p-4 sm:p-6">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/45 to-transparent" />

            {/* Top Minimal Call HUD */}
            <div className="flex items-center justify-between gap-2 z-20 shrink-0">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-200 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    isLiveConnecting ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                  }`}
                />
                <span data-no-translate="true" translate="no" className="notranslate tracking-tight truncate">
                  {activeLiveSpeakerName} · Voice Call
                </span>
                <span
                  data-testid="live-call-timer"
                  className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[11px] font-extrabold tabular-nums shrink-0"
                >
                  {isLiveConnecting ? 'Connecting...' : formatCallDuration(callElapsedSec)}
                </span>
              </div>
              {farFieldBoost && !isMicMuted && (
                <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-full bg-white/[0.06] border border-white/10 text-sky-200 text-[10px] font-bold">
                  <AudioLines size={11} className="text-sky-400" />
                  <span>Far-Field Mic</span>
                </div>
              )}
            </div>

            {liveKnowledgeToast && (
              <div className="absolute top-14 left-4 right-4 sm:right-auto z-40 max-w-md px-3.5 py-2 rounded-xl bg-emerald-600/95 border border-emerald-300/50 text-white text-xs font-bold shadow-lg flex items-center gap-2">
                <ShieldCheck size={15} className="shrink-0 text-emerald-100" />
                <span className="truncate">{liveKnowledgeToast}</span>
              </div>
            )}

            {/* Centered Pure Circular Gold-Ringed Portrait + Halo + Rays */}
            <div className="flex-1 flex flex-col items-center justify-center relative min-h-0 my-1">
              <div className="relative flex items-center justify-center">
                <motion.div
                  animate={{
                    scale: isSpeaking ? 1.06 + aiAudioLevel * 0.22 : userAudioLevel > 0.14 ? 1.05 + userAudioLevel * 0.10 : [1, 1.04, 1],
                    opacity: isSpeaking ? 0.50 + aiAudioLevel * 0.35 : 0.26,
                  }}
                  transition={{ duration: isSpeaking ? 0.1 : 2.8, repeat: isSpeaking ? 0 : Infinity, ease: 'easeInOut' }}
                  style={{
                    background: `radial-gradient(circle, ${liveMoodState.ringColor} 0%, rgba(4,7,14,0) 70%)`,
                  }}
                  className="w-80 h-80 sm:w-96 sm:h-96 rounded-full pointer-events-none absolute"
                />

                <LiveAvatarHaloCanvas
                  isSpeaking={isSpeaking}
                  aiAudioLevel={aiAudioLevel}
                  userAudioLevel={userAudioLevel}
                  analyserNode={liveOutputAnalyserState || studioAnalyserNode}
                  className="absolute w-[340px] h-[340px] sm:w-[392px] sm:h-[392px]"
                />

                <motion.div
                  animate={{ scale: avatarScale }}
                  transition={{ scale: { duration: 0.14, ease: 'easeOut' } }}
                  className="relative w-[228px] h-[228px] sm:w-[266px] sm:h-[266px] rounded-full p-[3px] shadow-[0_0_72px_rgba(56,189,248,0.28),0_0_42px_rgba(250,204,21,0.22),0_24px_60px_rgba(0,0,0,0.75)]"
                  style={{
                    background: isSpeaking
                      ? 'linear-gradient(145deg, #38bdf8 0%, #facc15 48%, #38bdf8 100%)'
                      : userAudioLevel > 0.10
                        ? 'linear-gradient(145deg, #34d399 0%, #38bdf8 54%, #facc15 100%)'
                        : 'linear-gradient(145deg, #facc15 0%, #38bdf8 52%, #f59e0b 100%)',
                  }}
                >
                  <div
                    className="w-full h-full rounded-full p-[7px] sm:p-[9px]"
                    style={{
                      background: 'linear-gradient(180deg, #0b111c 0%, #030508 50%, #0a0f18 100%)',
                    }}
                  >
                    {/* PURE VOICE CALL: Static consistent speaker profile icon ONLY — NO video element, NO camera/board functions */}
                    <div className="w-full h-full rounded-full overflow-hidden bg-[#04070c] relative flex items-center justify-center">
                      <img
                        src={isFounderVoice ? '/assets/avatar/niraj_poster.jpg' : (effectivePlaybackVoice.avatarUrl || '/assets/avatar/niraj_poster.jpg')}
                        alt={activeLiveSpeakerName}
                        referrerPolicy="no-referrer"
                        style={!isFounderVoice && effectivePlaybackVoice.avatarZoom && effectivePlaybackVoice.avatarZoom > 1 ? { transform: `scale(${effectivePlaybackVoice.avatarZoom})` } : undefined}
                        className="w-full h-full object-cover object-top pointer-events-none select-none"
                      />
                    </div>
                  </div>
                </motion.div>
              </div>

              <div className="text-center px-4 z-10 mt-6 space-y-0.5">
                <h3
                  data-no-translate="true"
                  translate="no"
                  className="notranslate text-lg sm:text-xl font-black text-white tracking-tight"
                >
                  {activeLiveSpeakerName}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-slate-300">
                  {liveMoodState.label}
                </p>
                {liveError && (
                  <p className="text-xs text-amber-300 font-semibold pt-1">{liveError}</p>
                )}
              </div>

              <div className="mt-2 -mx-4 sm:-mx-6 w-[calc(100%+2rem)] sm:w-[calc(100%+3rem)] flex items-center justify-center">
                <LiveVoiceWaveCanvas
                  isSpeaking={isSpeaking}
                  aiAudioLevel={aiAudioLevel}
                  userAudioLevel={userAudioLevel}
                  analyserNode={liveOutputAnalyserState || studioAnalyserNode}
                />
              </div>
            </div>

            {/* Rounded Floating Voice Call Dock */}
            <div className="z-20 flex flex-col items-center gap-2 pt-1 shrink-0">
              <div className="inline-flex items-center justify-center gap-2.5 sm:gap-3.5 px-3 py-2 rounded-full bg-slate-900/80 backdrop-blur-xl border border-white/10 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
                <button
                  type="button"
                  onClick={() => setIsMicMuted((m) => !m)}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                    isMicMuted ? 'bg-amber-500 text-slate-950' : 'bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/10'
                  }`}
                  title={isMicMuted ? 'Unmute Mic' : 'Mute Mic'}
                >
                  {isMicMuted ? <MicOff size={21} /> : <Mic size={21} />}
                </button>
                <button
                  type="button"
                  onClick={toggleLivePause}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                    isAiPaused ? 'bg-emerald-500 text-slate-950' : 'bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/10'
                  }`}
                  title={isAiPaused ? 'Continue' : 'Pause'}
                >
                  {isAiPaused ? <Play size={21} /> : <Pause size={21} />}
                </button>
                <button
                  type="button"
                  onClick={() => void switchToVideoCall()}
                  className={`px-3.5 h-12 rounded-full flex items-center justify-center gap-1.5 text-xs font-bold transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                    canUseLiveVideoCall
                      ? 'bg-sky-500/25 hover:bg-sky-500/40 text-sky-100 border border-sky-400/50'
                      : 'bg-white/[0.08] hover:bg-white/[0.15] text-amber-300 border border-amber-400/40'
                  }`}
                  title={
                    canUseLiveVideoCall
                      ? 'Switch seamlessly to Video Call'
                      : 'Video Call requires Plus or Pro membership'
                  }
                >
                  {canUseLiveVideoCall ? <Video size={18} /> : <Lock size={15} />}
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => stopLiveSession(true)}
                  className="w-14 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-600/35 transition-all active:scale-95 cursor-pointer"
                  title="End Live Voice Call"
                >
                  <PhoneOff size={21} />
                </button>
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                {isAiPaused
                  ? 'रुका हुआ है · कहें "आगे चलो" या "अब बोलो"'
                  : 'बोलकर बात करें · वीडियो पर शिफ्ट करने के लिए Video दबाएँ · रोकने के लिए "रुको" कहें'}
              </p>
            </div>
          </div>
        )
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
                <VoiceAvatarCircle
                  name={activeLiveSpeakerName}
                  avatarUrl={effectivePlaybackVoice.avatarUrl}
                  avatarZoom={effectivePlaybackVoice.avatarZoom}
                  gender={effectivePlaybackVoice.gender}
                  category={effectivePlaybackVoice.category}
                  isFounder={isFounderVoice}
                  isKid={effectivePlaybackVoice.isKid}
                  isCartoon={effectivePlaybackVoice.isCartoon}
                  size="lg"
                />
                <div className="min-w-0">
                  <p data-no-translate="true" translate="no" className="notranslate text-xs sm:text-sm font-black truncate">
                    Talk Face-to-Face with {activeLiveSpeakerName}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {isSpeaking
                      ? `${activeLiveSpeakerName} bol rahe hain...`
                      : canUseLiveVideoCall
                        ? 'Live Voice Call + Fullscreen Smart Whiteboard Classroom'
                        : 'Free Live Voice Call · Classroom Video Call on Plus / Pro'}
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
                <button
                  type="button"
                  onClick={() => void toggleListening(true)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    canUseLiveVideoCall
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
                  }`}
                  title={
                    canUseLiveVideoCall
                      ? 'Start Live Video Call'
                      : 'Live Camera Video Call requires Plus (₹49) or Pro (₹99) membership'
                  }
                >
                  {canUseLiveVideoCall ? <Video size={14} /> : <Lock size={13} />}
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVivaOpen(true)}
                  className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Start Live Oral Exam & Viva Simulator"
                >
                  <GraduationCap size={14} />
                  <span>Viva</span>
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
                        <VoiceAvatarCircle
                          name={activeLiveSpeakerName}
                          avatarUrl={effectivePlaybackVoice.avatarUrl}
                          avatarZoom={effectivePlaybackVoice.avatarZoom}
                          gender={effectivePlaybackVoice.gender}
                          category={effectivePlaybackVoice.category}
                          isFounder={isFounderVoice}
                          isKid={effectivePlaybackVoice.isKid}
                          isCartoon={effectivePlaybackVoice.isCartoon}
                          size="xs"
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
                className={`relative p-3 rounded-xl shadow-sm transition-all active:scale-95 cursor-pointer ${
                  canUseLiveVideoCall
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
                }`}
                title={
                  canUseLiveVideoCall
                    ? 'Start Live Video Call with Camera'
                    : 'Live Camera Video Call requires Plus (₹49) or Pro (₹99) membership'
                }
                aria-label={
                  canUseLiveVideoCall
                    ? 'Start Live Video Call'
                    : 'Live Video Call (Plus or Pro Membership)'
                }
              >
                <Video size={20} />
                {!canUseLiveVideoCall && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm">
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
                  Live Video Call · Plus &amp; Pro
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Face-to-Face Live Video Call (Front/Back Camera + Camera On/Off showing your profile photo) unlocks on{' '}
                  <strong>Plus (₹49)</strong> and <strong>Pro (₹99)</strong>.{' '}
                  <strong>Pro (₹99)</strong> also unlocks the Interactive Smart Whiteboard where you can write, draw, and get live teacher feedback.{' '}
                  <strong>Live Talking Voice Call with NIRAJ AI</strong> is completely free for all users!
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

      {/* Pro Membership Modal for Exclusive Smart Whiteboard */}
      <AnimatePresence>
        {showWhiteboardUpgradePrompt && (
          <div key="whiteboard-pro-upgrade-modal" className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowWhiteboardUpgradePrompt(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="relative z-10 w-full max-w-sm bg-white dark:bg-[#161922] border border-amber-400/40 rounded-2xl p-6 shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 border border-amber-500/30 flex items-center justify-center mx-auto">
                <Presentation size={24} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Smart Whiteboard · Pro Exclusive
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Live Smart Whiteboard Classroom (Tap-to-Swap AI Screen ↔ Board, Notes, Math Solver, Diagrams, aur bolkar board saaf karne ka feature) sirf{' '}
                  <strong>Pro (₹99)</strong> membership ke liye hai. Free aur Plus users ko Live Voice / Video Call milta rahega!
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowWhiteboardUpgradePrompt(false);
                    if (isLive || isLiveConnecting) stopLiveSession(true);
                    navigate('/plans');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Crown size={14} />
                  <span>Upgrade to Pro (₹99)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowWhiteboardUpgradePrompt(false)}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Continue Call Without Board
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

      <VivaSimulatorModal open={vivaOpen} onClose={closeVivaModal} />
    </div>
  );
};
