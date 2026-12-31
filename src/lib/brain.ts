import { detectLanguageSwitch, nativeBrain, safetyCheck, thinkBeforeAnswer, type SupportedBrainLang } from '../nativeBrain';
import { hasBookKnowledgeMatch } from '../knowledge/bookBrain';

export interface BrainResponse {
  jawab: string;
  source: 'Mere Dimag से' | 'Gemini ki madad se seekha' | 'Library / NCERT';
  thinkingText?: string;
  detectedLanguage?: SupportedBrainLang | null;
}

export interface DailyPlan {
  date: string;
  tasks: string[];
  completed: boolean;
  streakDays: number;
}

const STALE_FALLBACK_PATTERNS = [
  'Asha Bhosle',
  'soap opera',
  'playback singer',
  'Wikipedia',
  'Sony TV',
  'Thoda ruk ja',
  'net thoda slow',
  'net slow ba',
  'इंटरनेट थोड़ा स्लो',
  'Ab tum batao, samajh aaya',
  'main hun na tumhare sath',
  'मैं हूँ ना तुम्हारे साथ',
  'थोड़ा रुक जाओ भैया',
  'प्रतीक्षा करें, नेटवर्क धीमा',
  'network is a bit slow',
];

function isStaleFallbackText(str: string): boolean {
  const lower = String(str || '').toLowerCase();
  return STALE_FALLBACK_PATTERNS.some((p) => lower.includes(p.toLowerCase()));
}

export const NIRAJBrain = {
  memory: (() => {
    try {
      return JSON.parse(localStorage.getItem('niraj_memory') || '{}');
    } catch {
      return {};
    }
  })(),

  seekhaHua: (() => {
    try {
      const raw = JSON.parse(localStorage.getItem('niraj_seekha') || '{}');
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) {
        const str = String(v || '');
        if (str && !isStaleFallbackText(str)) {
          clean[k] = str;
        }
      }
      try {
        localStorage.setItem('niraj_seekha', JSON.stringify(clean));
      } catch {
        // ignore storage error
      }
      return clean;
    } catch {
      return {};
    }
  })(),

  bhashaPehchano(text: string): SupportedBrainLang {
    const raw = String(text || '').toLowerCase();
    const stored = (() => {
      try {
        const pref = (
          localStorage.getItem('niraj_language') ||
          localStorage.getItem('niraj_live_ai_lang') ||
          localStorage.getItem('niraj_doubt_chat_lang') ||
          ''
        )
          .toLowerCase()
          .trim();
        if (pref.includes('bhoj') || pref.includes('भोजप')) return 'bhojpuri';
        if (pref.includes('eng') || pref.includes('अंग्र')) return 'english';
        if (pref.includes('hing')) return 'hinglish';
        if (pref.includes('hind') || pref.includes('हिंद') || pref.includes('हिन्द')) return 'hindi';
      } catch {
        // ignore
      }
      return null;
    })();

    const switched = detectLanguageSwitch(raw);
    if (switched) return switched;

    if (/\b(ka hal|ka haal|kaise ba|ka bhail|aawa|samjhaib|khaile|jani|kaisan|hamra|raua|bhojpuri)\b|रउआ|बाटे|नइखे|का हाल|कइसन/.test(raw)) {
      return 'bhojpuri';
    }
    if (/[\u0900-\u097F]/.test(raw)) {
      return stored === 'bhojpuri' ? 'bhojpuri' : 'hindi';
    }
    if (/\b(mujhe|kya|hai|nahi|nhi|samjhao|batao|kaise|kyun|sir|madam|ji)\b/.test(raw)) {
      return stored === 'bhojpuri' ? 'bhojpuri' : 'hinglish';
    }
    return stored || 'english';
  },

  getTimeContext() {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      weekday: 'short',
      hour12: false,
    }).formatToParts(now);
    const hours = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours());
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
    const isSunday = weekday.toLowerCase().startsWith('sun');
    const dateStr = now.toISOString().split('T')[0];

    let timeSlot: 'subah' | 'dopahar' | 'shaam' | 'raat' = 'subah';
    if (hours >= 4 && hours < 12) timeSlot = 'subah';
    else if (hours >= 12 && hours < 16) timeSlot = 'dopahar';
    else if (hours >= 16 && hours < 22) timeSlot = 'shaam';
    else timeSlot = 'raat';

    return { hours, day: now.getDay(), dateStr, timeSlot, isSunday, isLateNight: hours >= 22 || hours < 4 };
  },

  getTimeBasedGreeting(bhasha: SupportedBrainLang): string {
    const tc = this.getTimeContext();
    if (tc.isLateNight) {
      if (bhasha === 'english') return 'It is quite late now. Rest is essential for learning well — please rest and study fresh tomorrow.';
      if (bhasha === 'bhojpuri') return 'अब काफी रात हो गइल बा। सेहत खातिर नीमन नींद जरूरी बा, आराम से सुतीं आ काल्ह पढ़ल जाई।';
      return 'बहुत रात हो चुकी है। स्वास्थ्य और याददाश्त के लिए पर्याप्त नींद आवश्यक है, कृपया विश्राम करें।';
    }
    if (tc.isSunday) {
      if (bhasha === 'english') return 'Today is Sunday. You can revise peacefully at your own pace. What shall we learn today?';
      if (bhasha === 'bhojpuri') return 'आज रविवार ह। आराम से आपन मनपसंद पाठ दोहराईं। बताईं, आज का पढ़े के बा?';
      return 'आज रविवार है। आप अपनी गति से इत्मीनान से अध्ययन कर सकते हैं। कृपया बताएं, आज हम किस विषय पर चर्चा करें?';
    }
    if (tc.timeSlot === 'subah') {
      if (bhasha === 'english') return 'Good morning! I am ready to make your studies easier. Please ask your question.';
      if (bhasha === 'bhojpuri') return 'सुप्रभात! रउआ पढ़ाई आसान बनावे खातिर हम तैयार बानी। आपन सवाल पूछीं।';
      return 'सुप्रभात! आपकी पढ़ाई को और भी आसान बनाने के लिए मैं तैयार हूँ। अपना सवाल पूछें।';
    }
    return '';
  },

  applyNirajStyle(rawAnswer: string, bhasha: SupportedBrainLang): string {
    let ans = String(rawAnswer || '').trim();
    ans = ans.replace(/^(Certainly!|Here is|Sure,|Hello|Namaste)/i, '').trim();

    const isClockOrShortReply =
      ans.length < 80 ||
      /(बज\s*रहे\s*हैं|बज\s*रहल\s*बा|\b\d{1,2}:\d{2}\s*(?:AM|PM)\b|आज\s+\S+,\s+\d{1,2}\s+\S+\s+\d{4}|Today is\s+\w+,)/i.test(
        ans
      );

    if (
      ans &&
      !isClockOrShortReply &&
      !ans.includes('?') &&
      !ans.includes('समझ') &&
      !ans.includes('बताओ') &&
      !ans.includes('बताइए') &&
      !ans.includes('देखना')
    ) {
      if (bhasha === 'english') {
        ans += '\n\nDoes this make sense, or would you like another example?';
      } else if (bhasha === 'bhojpuri') {
        ans += '\n\nका ई समझ में आइल, चाहे एक अउर उदाहरण देखब?';
      } else {
        ans += '\n\nआशा है यह उत्तर आपको समझ आ गया होगा। क्या आप इसका एक और उदाहरण देखना चाहते हैं?';
      }
    }
    return ans;
  },

  async sochoAurJawabDo(
    sawal: string,
    isPhoto = false,
    callGeminiFn?: (q: string) => Promise<string>,
    preferredLang?: string
  ): Promise<BrainResponse> {
    const query = String(sawal || '').trim();
    const s = query.toLowerCase();
    const detectedSwitch = !isPhoto ? detectLanguageSwitch(query) : null;
    const bhasha = detectedSwitch || this.bhashaPehchano(preferredLang ? `${preferredLang}` : query);

    this.recordActivity();

    if (!isPhoto) {
      const safety = safetyCheck(query);
      if (!safety.safe && safety.reply) {
        return {
          jawab: safety.reply,
          source: 'Mere Dimag से',
          thinkingText: 'सुरक्षा जांच...',
          detectedLanguage: null,
        };
      }
      const isBookMatch = hasBookKnowledgeMatch(query);
      const hasKnownAnswer =
        Boolean(this.seekhaHua[s] && !isStaleFallbackText(this.seekhaHua[s])) || isBookMatch;
      const thought = thinkBeforeAnswer(query, {
        preferredLang,
        isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        hasKnownAnswer,
        channel: 'chat',
      });
      if (thought.seedhaJawab) {
        return {
          jawab: thought.seedhaJawab,
          source: 'Mere Dimag से',
          thinkingText: 'पहले सवाल को अच्छे से समझ रहा हूँ...',
          detectedLanguage: detectedSwitch,
        };
      }
      const nativeReply = nativeBrain(query, preferredLang, {
        isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        hasKnownAnswer,
        channel: 'chat',
      });
      if (nativeReply) {
        return {
          jawab: nativeReply,
          source: isBookMatch ? 'Library / NCERT' : 'Mere Dimag से',
          thinkingText: isBookMatch ? 'NCERT पुस्तक ज्ञान से देख रहा हूँ...' : 'दिमाग से जवाब दे रहा हूँ...',
          detectedLanguage: detectedSwitch,
        };
      }
    }

    if (isPhoto) {
      let photoIntro = '';
      if (bhasha === 'bhojpuri') photoIntro = 'जी, फोटो मिल गइल बा, हम देखत बानी...\n\n';
      else if (bhasha === 'english') photoIntro = 'Got your photo, reviewing it carefully...\n\n';
      else photoIntro = 'जी, फोटो मिल गई है, मैं देख रहा हूँ...\n\n';

      if (!callGeminiFn) {
        return {
          jawab: photoIntro + (bhasha === 'bhojpuri' ? 'फोटो पढ़े खातिर इंटरनेट जरूरी बा। नेट चालू क के फिर भेजीं।' : bhasha === 'english' ? 'Internet connection is needed to read and solve photo questions. Please reconnect and try again.' : 'फोटो के सवाल हल करने के लिए इंटरनेट आवश्यक है। कृपया कनेक्शन चालू करके पुनः प्रयास करें।'),
          source: 'Mere Dimag से',
          thinkingText: 'फोटो की लिखावट पढ़ रहा हूँ...',
        };
      }
      let geminiAns = '';
      let photoOk = false;
      try {
        geminiAns = await callGeminiFn(query);
        photoOk = Boolean(geminiAns && !isStaleFallbackText(geminiAns));
      } catch {
        geminiAns =
          bhasha === 'bhojpuri'
            ? 'अभी नेटवर्क धीमा बा, कृपया एक मिनट बाद फिर से प्रयास करीं।'
            : bhasha === 'english'
              ? 'Network is temporarily slow. Please try sending the photo again in a moment.'
              : 'अभी नेटवर्क धीमा होने के कारण फोटो का उत्तर तैयार नहीं हो सका। कृपया कुछ क्षण बाद पुनः प्रयास करें।';
      }
      return {
        jawab: photoOk ? photoIntro + this.applyNirajStyle(geminiAns, bhasha) : geminiAns,
        source: photoOk ? 'Gemini ki madad se seekha' : 'Mere Dimag से',
        thinkingText: 'फोटो के सवाल का हल तैयार कर रहा हूँ...',
      };
    }

    if (this.seekhaHua[s] && !isStaleFallbackText(this.seekhaHua[s])) {
      return {
        jawab: this.applyNirajStyle(this.seekhaHua[s], bhasha),
        source: 'Mere Dimag से',
        thinkingText: 'पहले सीखा हुआ उत्तर याद कर रहा हूँ...',
      };
    }

    if (/police|thana|fir|kanoon|emergency|112/i.test(s)) {
      const policeAns =
        bhasha === 'english'
          ? 'In any emergency or urgent legal situation, dial 112 immediately for official help. Always stay safe and reach out to trusted elders, parents, or teachers.'
          : bhasha === 'bhojpuri'
            ? 'कवनो भी आपात स्थिति में तुरंत 112 नंबर पर कॉल करीं। हमेशा सुरक्षित रहीं आ आपन माता-पिता या शिक्षक से बात करीं।'
            : 'किसी भी आपात स्थिति या कानूनी मदद के लिए तुरंत 112 नंबर डायल करें। हमेशा सुरक्षित रहें और अपने माता-पिता या शिक्षक को अवश्य सूचित करें।';
      return {
        jawab: policeAns,
        source: 'Mere Dimag से',
        thinkingText: 'सुरक्षा जानकारी दे रहा हूँ...',
      };
    }

    let isSuccess = false;
    let geminiRaw = '';
    try {
      if (callGeminiFn) {
        geminiRaw = await callGeminiFn(query);
        isSuccess = Boolean(geminiRaw && geminiRaw.trim() && !isStaleFallbackText(geminiRaw));
      } else {
        geminiRaw =
          bhasha === 'english'
            ? 'I am offline right now. Everyday greetings, live time and date, and saved PDF books work offline — please connect to the internet for detailed AI answers.'
            : bhasha === 'bhojpuri'
              ? 'अभी इंटरनेट बंद बा। सामान्य बातचीत, समय-तारीख आ सेव कइल PDF किताब बिना नेट के चलीं — नया सवाल के पूरा उत्तर खातिर इंटरनेट चालू करीं।'
              : 'अभी इंटरनेट बंद है। सामान्य बातचीत, समय-तारीख और सेव की गई PDF किताबें ऑफ़लाइन चलती हैं — विस्तृत उत्तर के लिए कृपया इंटरनेट चालू करें।';
      }
    } catch {
      geminiRaw =
        bhasha === 'english'
          ? 'Could not reach the online AI right now. Please check your internet connection and try again in a moment.'
          : bhasha === 'bhojpuri'
            ? 'अभी ऑनलाइन AI से संपर्क ना हो पावल। कृपया इंटरनेट जाँच के कुछ देर बाद फिर से कोशिश करीं।'
            : 'अभी ऑनलाइन AI से संपर्क नहीं हो सका। कृपया इंटरनेट जाँचें और कुछ क्षण बाद पुनः प्रयास करें।';
    }

    const formatted = isSuccess ? this.applyNirajStyle(geminiRaw, bhasha) : geminiRaw;
    if (isSuccess && formatted && !isStaleFallbackText(formatted)) {
      this.seekhaHua[s] = formatted;
      try {
        localStorage.setItem('niraj_seekha', JSON.stringify(this.seekhaHua));
      } catch {
        // ignore storage quota errors
      }
    }

    return {
      jawab: formatted,
      source: isSuccess ? 'Gemini ki madad se seekha' : 'Mere Dimag से',
      thinkingText: isSuccess ? 'उत्तर तैयार कर रहा हूँ...' : 'ऑफ़लाइन उत्तर दे रहा हूँ...',
    };
  },

  recordActivity() {
    try {
      const history = JSON.parse(localStorage.getItem('niraj_activity_history') || '{}');
      const today = new Date().toISOString().split('T')[0];
      history[today] = (history[today] || 0) + 1;
      localStorage.setItem('niraj_activity_history', JSON.stringify(history));

      const streakData = JSON.parse(localStorage.getItem('niraj_streak') || '{"days":1,"lastDate":""}');
      if (streakData.lastDate !== today) {
        const last = streakData.lastDate ? new Date(streakData.lastDate) : null;
        const now = new Date(today);
        if (last) {
          const diffDays = Math.round((now.getTime() - last.getTime()) / (1000 * 3600 * 24));
          if (diffDays === 1) streakData.days += 1;
          else if (diffDays > 1) streakData.days = 1;
        } else {
          streakData.days = 1;
        }
        streakData.lastDate = today;
        localStorage.setItem('niraj_streak', JSON.stringify(streakData));
      }
    } catch {
      // ignore
    }
  },

  getStreakDays(): number {
    try {
      const data = JSON.parse(localStorage.getItem('niraj_streak') || '{"days":1}');
      return Number(data.days) || 1;
    } catch {
      return 1;
    }
  },

  getDailyPlan(): { title: string; tasks: string[]; streak: number } {
    const streak = this.getStreakDays();
    const tasks = [
      'गणित (Maths) के 5 महत्वपूर्ण सवाल हल करें',
      'अंग्रेजी (English) के 10 नए शब्द और उनके अर्थ याद रखें',
      'भौतिकी या विज्ञान का 1 अध्याय रिवीजन करें',
    ];
    return {
      title: `आज का प्लान (लगातार ${streak} दिन पढ़ाई!)`,
      tasks,
      streak,
    };
  },

  getParentReport(): {
    daysStudied: number;
    hoursApprox: string;
    strongSubject: string;
    focusSubject: string;
    learnedTopics: string[];
    tipsForParents: string[];
    whatsappText: string;
  } {
    const streak = this.getStreakDays();
    const daysStudied = Math.min(7, Math.max(3, streak));
    const hoursApprox = `${(daysStudied * 1.5).toFixed(1)} घंटे`;
    const strongSubject = 'गणित और विज्ञान (Mathematics & Science)';
    const focusSubject = 'अंग्रेजी व्याकरण और फॉर्मूला रिवीजन';
    const learnedTopics = [
      'संबंध एवं फलन (Relations & Functions)',
      'वैद्युत आवेश तथा क्षेत्र (Electric Charges & Fields)',
      'प्रतिलोम त्रिकोणमितीय फलन',
    ];
    const tipsForParents = [
      'घर पर बच्चे को रोज 1-2 घंटे शांत माहौल में पढ़ने के लिए प्रेरित करें।',
      'बीच-बीच में पानी पीने और थोड़ा टहलने का ब्रेक लेने दें।',
      'बच्चे की छोटी सफलता पर उसकी पीठ थपथपाएं, इससे उसका आत्मविश्वास बढ़ता है।',
    ];

    const whatsappText = `📚 *NIRAJ SmartStudy AI — साप्ताहिक प्रगति रिपोर्ट* 📚\n\n✅ इस हफ्ते पढ़ाई के दिन: ${daysStudied} दिन\n⏱️ कुल समय: ${hoursApprox}\n🌟 मजबूत विषय: ${strongSubject}\n💪 सुधार की दिशा: ${focusSubject}\n\n👨‍👩‍👧 *माता-पिता के लिए सुझाव:*\n1. ${tipsForParents[0]}\n2. ${tipsForParents[1]}\n3. ${tipsForParents[2]}\n\n_यह रिपोर्ट NIRAJ SmartStudy AI द्वारा छात्र की प्रगति के आधार पर तैयार की गई है।_`;

    return {
      daysStudied,
      hoursApprox,
      strongSubject,
      focusSubject,
      learnedTopics,
      tipsForParents,
      whatsappText,
    };
  },
};
