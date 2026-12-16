export type VisualReactionCategory = 'hand' | 'face' | 'eye' | 'body' | 'custom' | 'unclear' | 'none';

export interface GestureReactionSpec {
  id: string;
  category: Exclude<VisualReactionCategory, 'custom' | 'unclear' | 'none'>;
  emoji: string;
  labelEn: string;
  labelHi: string;
  replyHi: string;
  replyEn: string;
  pausesAi?: boolean;
  silentTrackOnly?: boolean;
}

export interface CustomGestureDefinition {
  id: string;
  name: string;
  description: string;
  replyHi: string;
  replyEn: string;
  createdAt: number;
}

export interface GestureHistoryRecord {
  id: string;
  category: VisualReactionCategory;
  signalId: string;
  signals: string[];
  emoji: string;
  labelHi: string;
  labelEn: string;
  replyText: string;
  confidence: number;
  timestamp: number;
}

export const GESTURE_REACTION_CATALOG: GestureReactionSpec[] = [
  // 1. Hand Gestures (Single & Two-Hand)
  {
    id: 'wave_hello',
    category: 'hand',
    emoji: '👋',
    labelEn: 'Wave Hello',
    labelHi: 'हाथ हिलाना',
    replyHi: 'Hello! कैसे हैं आप?',
    replyEn: 'Hello! How are you?',
  },
  {
    id: 'namaste',
    category: 'hand',
    emoji: '🙏',
    labelEn: 'Namaste',
    labelHi: 'दोनों हाथ जोड़ना',
    replyHi: 'नमस्ते! आपका स्वागत है।',
    replyEn: 'Namaste! Welcome!',
  },
  {
    id: 'v_sign',
    category: 'hand',
    emoji: '✌️',
    labelEn: 'V Sign (Peace)',
    labelHi: 'V साइन',
    replyHi: 'Peace! शानदार!',
    replyEn: 'Peace! Awesome!',
  },
  {
    id: 'thumbs_up',
    category: 'hand',
    emoji: '👍',
    labelEn: 'Thumbs Up',
    labelHi: 'अंगूठा ऊपर',
    replyHi: 'बहुत बढ़िया!',
    replyEn: 'Great! Very good!',
  },
  {
    id: 'thumbs_down',
    category: 'hand',
    emoji: '👎',
    labelEn: 'Thumbs Down',
    labelHi: 'अंगूठा नीचे',
    replyHi: 'क्या पसंद नहीं आया? बताइए, मैं सुधारता हूँ।',
    replyEn: 'Not good? Tell me what to improve.',
  },
  {
    id: 'ok_sign',
    category: 'hand',
    emoji: '👌',
    labelEn: 'OK Sign',
    labelHi: 'OK साइन',
    replyHi: 'सब ठीक है!',
    replyEn: 'Everything is OK!',
  },
  {
    id: 'stop_hand',
    category: 'hand',
    emoji: '✋',
    labelEn: 'Stop Palm',
    labelHi: 'खुली हथेली (रुकिए)',
    replyHi: 'ठीक है, मैं रुकता हूँ।',
    replyEn: 'Okay, I will stop.',
    pausesAi: true,
  },
  {
    id: 'pointing',
    category: 'hand',
    emoji: '👉',
    labelEn: 'Pointing',
    labelHi: 'उँगली से इशारा',
    replyHi: 'जी, मैं देख रहा हूँ — बताइए क्या दिखाना है?',
    replyEn: 'Yes, I see you pointing — what would you like to show?',
  },
  {
    id: 'rock_sign',
    category: 'hand',
    emoji: '🤘',
    labelEn: 'Rock On',
    labelHi: 'रॉक साइन',
    replyHi: 'रॉक ऑन! फुल जोश लग रहा है!',
    replyEn: 'Rock on! Love that energy!',
  },
  {
    id: 'shaka_sign',
    category: 'hand',
    emoji: '🤙',
    labelEn: 'Call Me (Shaka)',
    labelHi: 'कॉल मी साइन',
    replyHi: 'बिलकुल दोस्त! जब चाहें बात करो।',
    replyEn: 'Call me anytime, friend!',
  },
  {
    id: 'ily_sign',
    category: 'hand',
    emoji: '🤟',
    labelEn: 'I Love You Sign',
    labelHi: 'प्यार का संकेत',
    replyHi: 'बहुत प्यारा संकेत! ❤️',
    replyEn: 'Love and respect right back! ❤️',
  },
  {
    id: 'finger_heart',
    category: 'hand',
    emoji: '🫰',
    labelEn: 'Finger Heart',
    labelHi: 'छोटा हार्ट साइन',
    replyHi: 'बहुत प्यारा छोटा हार्ट साइन! ❤️',
    replyEn: 'Cute finger heart! ❤️',
  },
  {
    id: 'point_up',
    category: 'hand',
    emoji: '👆',
    labelEn: 'Point Up',
    labelHi: 'ऊपर की ओर इशारा',
    replyHi: 'ऊपर की ओर इशारा — कोई खास पॉइंट है?',
    replyEn: 'Pointing up — got a key point?',
  },
  {
    id: 'point_down',
    category: 'hand',
    emoji: '👇',
    labelEn: 'Point Down',
    labelHi: 'नीचे की ओर इशारा',
    replyHi: 'नीचे की ओर इशारा — चलिए आगे देखते हैं।',
    replyEn: 'Pointing down — let us check below.',
  },
  {
    id: 'fist_power',
    category: 'hand',
    emoji: '✊',
    labelEn: 'Power Fist',
    labelHi: 'मुट्ठी बंद (पावर)',
    replyHi: 'फुल पावर! आप बिल्कुल तैयार हैं!',
    replyEn: 'Full power! Totally ready!',
  },
  {
    id: 'open_five',
    category: 'hand',
    emoji: '🖐️',
    labelEn: 'Open Five',
    labelHi: 'पाँचों उँगलियाँ',
    replyHi: 'पाँचों उँगलियाँ दिख रही हैं — हाई फाइव!',
    replyEn: 'All five fingers — high five!',
  },
  {
    id: 'pinched_fingers',
    category: 'hand',
    emoji: '🤌',
    labelEn: 'Pinched Fingers',
    labelHi: 'विशेष हाथ का संकेत',
    replyHi: 'एकदम सटीक और शानदार अंदाज़!',
    replyEn: 'Spot on! Chef’s kiss!',
  },
  {
    id: 'two_hand_heart',
    category: 'hand',
    emoji: '🫶',
    labelEn: 'Two-Hand Heart',
    labelHi: 'दोनों हाथों से हार्ट',
    replyHi: 'बहुत प्यारा इशारा! ❤️',
    replyEn: 'Such a lovely heart gesture! ❤️',
  },
  {
    id: 'salute',
    category: 'hand',
    emoji: '🫡',
    labelEn: 'Salute',
    labelHi: 'सैल्यूट',
    replyHi: 'यस सर! सैल्यूट दोस्त!',
    replyEn: 'Yes sir! Salute!',
  },

  // 2. Facial Expressions
  {
    id: 'happy',
    category: 'face',
    emoji: '😊',
    labelEn: 'Happy',
    labelHi: 'खुश होना',
    replyHi: 'आपको खुश देखकर मुझे भी बहुत अच्छा लग रहा है!',
    replyEn: 'So happy to see you smiling!',
  },
  {
    id: 'smiling',
    category: 'face',
    emoji: '😁',
    labelEn: 'Smiling',
    labelHi: 'मुस्कुराना',
    replyHi: 'आपकी मुस्कान अच्छी है!',
    replyEn: 'You have a wonderful smile!',
  },
  {
    id: 'sad',
    category: 'face',
    emoji: '😢',
    labelEn: 'Sad',
    labelHi: 'उदास होना',
    replyHi: 'सब ठीक है? मैं आपकी मदद कर सकता हूँ।',
    replyEn: 'Is everything okay? I am here to help you.',
  },
  {
    id: 'angry',
    category: 'face',
    emoji: '😠',
    labelEn: 'Angry',
    labelHi: 'गुस्सा होना',
    replyHi: 'क्या कोई परेशानी है?',
    replyEn: 'Is something bothering you?',
  },
  {
    id: 'surprised',
    category: 'face',
    emoji: '😮',
    labelEn: 'Surprised',
    labelHi: 'हैरान होना',
    replyHi: 'अरे वाह! क्या हुआ?',
    replyEn: 'Whoa! What happened?',
  },
  {
    id: 'wink',
    category: 'face',
    emoji: '😉',
    labelEn: 'Wink',
    labelHi: 'एक आँख मारना',
    replyHi: 'समझ गया! 😉',
    replyEn: 'Got it! 😉',
  },
  {
    id: 'thinking',
    category: 'face',
    emoji: '🤔',
    labelEn: 'Thinking',
    labelHi: 'सोचने का भाव',
    replyHi: 'क्या सोच रहे हैं?',
    replyEn: 'What are you thinking about?',
  },
  {
    id: 'scared',
    category: 'face',
    emoji: '😨',
    labelEn: 'Scared',
    labelHi: 'डर का भाव',
    replyHi: 'घबराइए मत, मैं आपके साथ हूँ — बताइए क्या हुआ?',
    replyEn: 'Don’t worry, I am right here — what happened?',
  },
  {
    id: 'neutral',
    category: 'face',
    emoji: '😐',
    labelEn: 'Neutral',
    labelHi: 'सामान्य चेहरा',
    replyHi: '',
    replyEn: '',
    silentTrackOnly: true,
  },
  {
    id: 'confused',
    category: 'face',
    emoji: '😕',
    labelEn: 'Confused',
    labelHi: 'उलझन में होना',
    replyHi: 'क्या मैं आपकी मदद करूँ?',
    replyEn: 'Can I help clarify anything for you?',
  },
  {
    id: 'sleepy',
    category: 'face',
    emoji: '😴',
    labelEn: 'Sleepy',
    labelHi: 'नींद या थकान',
    replyHi: 'लगता है आपको थोड़ा आराम चाहिए — थोड़ा ब्रेक ले लें?',
    replyEn: 'You look a bit tired — want to take a short break?',
  },
  {
    id: 'smirk',
    category: 'face',
    emoji: '😏',
    labelEn: 'Smirk',
    labelHi: 'हल्की शरारती मुस्कान',
    replyHi: 'ओहो, दिमाग में कोई स्मार्ट आइडिया चल रहा है!',
    replyEn: 'Aha, looks like you have a clever idea!',
  },
  {
    id: 'nervous',
    category: 'face',
    emoji: '😬',
    labelEn: 'Nervous',
    labelHi: 'घबराहट का भाव',
    replyHi: 'रिलैक्स हो जाइए दोस्त, सब आराम से हो जाएगा!',
    replyEn: 'Take a deep breath, friend — everything will go smoothly!',
  },
  {
    id: 'yawning',
    category: 'face',
    emoji: '🥱',
    labelEn: 'Yawning',
    labelHi: 'जम्हाई लेना',
    replyHi: 'नींद आ रही है क्या? थोड़ा पानी पी लीजिए और फ्रेश हो जाइए!',
    replyEn: 'Feeling sleepy? Drink some water and freshen up!',
  },
  {
    id: 'cool',
    category: 'face',
    emoji: '😎',
    labelEn: 'Cool / Confident',
    labelHi: 'आत्मविश्वास वाला भाव',
    replyHi: 'वाह! एकदम कूल और कॉन्फिडेंट लग रहे हैं!',
    replyEn: 'Looking super cool and confident!',
  },

  // 3. Eye Gestures
  {
    id: 'look_left',
    category: 'eye',
    emoji: '👀',
    labelEn: 'Look Left',
    labelHi: 'बाईं ओर देखना',
    replyHi: 'बाईं तरफ क्या देख रहे हैं? कुछ खास है वहाँ?',
    replyEn: 'Looking to the left — see something interesting?',
  },
  {
    id: 'look_right',
    category: 'eye',
    emoji: '👀',
    labelEn: 'Look Right',
    labelHi: 'दाईं ओर देखना',
    replyHi: 'दाईं तरफ क्या देख रहे हैं?',
    replyEn: 'Looking to the right — what caught your eye?',
  },
  {
    id: 'look_up',
    category: 'eye',
    emoji: '🙄',
    labelEn: 'Look Up',
    labelHi: 'ऊपर देखना',
    replyHi: 'ऊपर देखकर कुछ याद कर रहे हैं क्या?',
    replyEn: 'Looking up — trying to recall something?',
  },
  {
    id: 'look_down',
    category: 'eye',
    emoji: '⬇️',
    labelEn: 'Look Down',
    labelHi: 'नीचे देखना',
    replyHi: 'नोट्स या कुछ पढ़ रहे हैं नीचे?',
    replyEn: 'Reading notes or looking down at something?',
  },
  {
    id: 'eye_blink',
    category: 'eye',
    emoji: '👁️',
    labelEn: 'Eye Blink',
    labelHi: 'पलक झपकाना',
    replyHi: '',
    replyEn: '',
    silentTrackOnly: true,
  },
  {
    id: 'double_blink',
    category: 'eye',
    emoji: '✨',
    labelEn: 'Double Blink',
    labelHi: 'दो बार पलक झपकाना',
    replyHi: 'डबल ब्लिंक देख लिया मैंने — जी बोलिए!',
    replyEn: 'Caught your double blink — I am right here!',
  },
  {
    id: 'both_eyes_closed',
    category: 'eye',
    emoji: '😌',
    labelEn: 'Both Eyes Closed',
    labelHi: 'दोनों आँखें बंद करना',
    replyHi: 'आँखें बंद करके रिलैक्स कर रहे हैं क्या?',
    replyEn: 'Closing your eyes to relax for a moment?',
  },
  {
    id: 'eye_movement',
    category: 'eye',
    emoji: '👀',
    labelEn: 'Eye Movement',
    labelHi: 'आँखों की गतिविधि',
    replyHi: 'आपकी नज़रें इधर-उधर जा रही हैं — कुछ ढूँढ रहे हैं?',
    replyEn: 'Your eyes are scanning around — looking for something?',
  },

  // 4. Body Language
  {
    id: 'crossed_arms',
    category: 'body',
    emoji: '💪',
    labelEn: 'Crossed Arms',
    labelHi: 'हाथ बाँधकर खड़ा होना',
    replyHi: 'हाथ बाँधकर एकदम सीरियस मूड में लग रहे हैं — क्या बात है?',
    replyEn: 'Arms crossed — looking focused! What is on your mind?',
  },
  {
    id: 'hands_on_hips',
    category: 'body',
    emoji: '🧍',
    labelEn: 'Hands on Hips',
    labelHi: 'दोनों हाथ कमर पर',
    replyHi: 'कमर पर हाथ रखकर एकदम कॉन्फिडेंट अंदाज़ लग रहा है!',
    replyEn: 'Hands on hips — very confident posture!',
  },
  {
    id: 'folded_hands_standing',
    category: 'body',
    emoji: '🙏',
    labelEn: 'Folded Hands Standing',
    labelHi: 'हाथ जोड़कर खड़ा होना',
    replyHi: 'नमस्ते! आपका स्वागत है।',
    replyEn: 'Namaste! Welcome!',
  },
  {
    id: 'raise_hand',
    category: 'body',
    emoji: '🙋',
    labelEn: 'Raise Hand',
    labelHi: 'हाथ ऊपर उठाना',
    replyHi: 'जी बोलिए, क्या सवाल पूछना है?',
    replyEn: 'Yes, go ahead! What is your question?',
  },
  {
    id: 'pointing_direction',
    category: 'body',
    emoji: '👉',
    labelEn: 'Pointing Direction',
    labelHi: 'दिशा में इशारा करना',
    replyHi: 'आप उस तरफ इशारा कर रहे हैं — वहाँ क्या दिखाना है?',
    replyEn: 'You are pointing over there — what would you like me to check?',
  },
  {
    id: 'head_nod',
    category: 'body',
    emoji: '🙂',
    labelEn: 'Head Nod',
    labelHi: 'सिर हिलाना',
    replyHi: 'बढ़िया, मैं समझ गया — चलिए आगे बढ़ते हैं!',
    replyEn: 'Got your nod — let us keep going!',
  },
  {
    id: 'head_bow',
    category: 'body',
    emoji: '🙇',
    labelEn: 'Head Bow',
    labelHi: 'सिर झुकाना',
    replyHi: 'क्या सब ठीक है? थोड़े शांत लग रहे हैं।',
    replyEn: 'Head bowed — is everything okay?',
  },
  {
    id: 'beckon_come_here',
    category: 'body',
    emoji: '🫳',
    labelEn: 'Come Here',
    labelHi: 'हाथ से बुलाना',
    replyHi: 'जी दोस्त, मैं यहीं हूँ — बताइए क्या बात है!',
    replyEn: 'Right here! Tell me what you need.',
  },
  {
    id: 'clapping',
    category: 'body',
    emoji: '👏',
    labelEn: 'Clapping',
    labelHi: 'ताली बजाना',
    replyHi: 'वाह! तालियाँ! बहुत शानदार!',
    replyEn: 'Bravo! Great applause!',
  },
  {
    id: 'body_heart',
    category: 'body',
    emoji: '🫶',
    labelEn: 'Heart Gesture',
    labelHi: 'हाथों से दिल बनाना',
    replyHi: 'बहुत प्यारा इशारा! ❤️',
    replyEn: 'Such a lovely heart gesture! ❤️',
  },
];

export const GESTURE_REACTION_MAP: Record<string, GestureReactionSpec> = Object.fromEntries(
  GESTURE_REACTION_CATALOG.map((item) => [item.id, item])
);

const CUSTOM_GESTURES_KEY = 'niraj_custom_gestures_v1';
const GESTURE_HISTORY_KEY = 'niraj_gesture_history_v1';

export function loadCustomGestures(): CustomGestureDefinition[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_GESTURES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomGestures(list: CustomGestureDefinition[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_GESTURES_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // ignore quota limits
  }
}

export function loadGestureHistory(): GestureHistoryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GESTURE_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGestureHistory(list: GestureHistoryRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GESTURE_HISTORY_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // ignore quota limits
  }
}
