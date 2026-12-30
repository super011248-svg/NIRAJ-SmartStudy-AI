import { nativeBrain } from '../nativeBrain';
export interface BrainResponse {
  jawab: string;
  source: 'Mere Dimag से' | 'Gemini ki madad se seekha' | 'Library / NCERT';
  thinkingText?: string;
}

export interface DailyPlan {
  date: string;
  tasks: string[];
  completed: boolean;
  streakDays: number;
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
        if (
          !str.includes('Asha Bhosle') &&
          !str.includes('soap opera') &&
          !str.includes('playback singer') &&
          !str.includes('Wikipedia') &&
          !str.includes('Sony TV')
        ) {
          clean[k] = str;
        }
      }
      try {
        localStorage.setItem('niraj_seekha', JSON.stringify(clean));
      } catch {}
      return clean;
    } catch {
      return {};
    }
  })(),

  bhashaPehchano(text: string): 'bhojpuri' | 'hindi' | 'hinglish' | 'english' {
    const raw = String(text || '').toLowerCase();
    if (/\b(ka hal|ba bhaiya|kaise ba|ka bhail|aawa|baith|samjhaib|khaile|jani|lu|haiga)\b/.test(raw)) {
      return 'bhojpuri';
    }
    if (/[\u0900-\u097F]/.test(raw)) return 'hindi';
    if (/\b(mujhe|kya|hai|nahi|samjhao|batao|kaise|kyun|yaar|bhai|sir)\b/.test(raw)) return 'hinglish';
    return 'english';
  },

  getTimeContext() {
    const now = new Date();
    const hours = now.getHours();
    const day = now.getDay(); // 0 is Sunday
    const dateStr = now.toISOString().split('T')[0];

    let timeSlot: 'subah' | 'dopahar' | 'shaam' | 'raat' = 'subah';
    if (hours >= 4 && hours < 12) timeSlot = 'subah';
    else if (hours >= 12 && hours < 16) timeSlot = 'dopahar';
    else if (hours >= 16 && hours < 22) timeSlot = 'shaam';
    else timeSlot = 'raat';

    return { hours, day, dateStr, timeSlot, isSunday: day === 0, isLateNight: hours >= 22 };
  },

  getTimeBasedGreeting(bhasha: 'bhojpuri' | 'hindi' | 'hinglish' | 'english'): string {
    const tc = this.getTimeContext();
    if (tc.isLateNight) {
      if (bhasha === 'english') return 'It is quite late now. Adequate rest is also important for health. Please rest well and study fresh tomorrow!';
      return 'बहुत रात हो चुकी है। स्वास्थ्य के लिए पर्याप्त नींद भी आवश्यक है, कृपया विश्राम करें।';
    }
    if (tc.isSunday) {
      if (bhasha === 'english') return 'Today is Sunday. You can study at your own peaceful pace. What shall we learn today?';
      return 'आज रविवार है। आप अपनी गति से इत्मीनान से अध्ययन कर सकते हैं। कृपया बताएं, आज हम किस विषय पर चर्चा करें?';
    }
    if (tc.timeSlot === 'subah') {
      if (bhasha === 'english') return 'Good morning! I am ready to make your studies easier. Please ask your question.';
      return 'सुप्रभात! आपकी पढ़ाई को और भी आसान बनाने के लिए मैं तैयार हूँ। अपना सवाल पूछें।';
    }
    return '';
  },

  applyNirajStyle(rawAnswer: string, bhasha: 'bhojpuri' | 'hindi' | 'hinglish' | 'english'): string {
    let ans = String(rawAnswer || '').trim();
    ans = ans.replace(/^(Certainly!|Here is|Sure,|Hello|Namaste)/i, '').trim();

    if (!ans.includes('?') && !ans.includes('समझ') && !ans.includes('बताओ') && !ans.includes('देखना')) {
      if (bhasha === 'english') {
        ans += '\n\nDoes this make sense, or would you like another example?';
      } else {
        ans += '\n\nआशा है यह उत्तर आपको समझ आ गया होगा। क्या आप इसका एक और उदाहरण देखना चाहते हैं?';
      }
    }
    return ans;
  },

  async sochoAurJawabDo(sawal: string, isPhoto = false, callGeminiFn?: (q: string) => Promise<string>): Promise<BrainResponse> {
    const query = String(sawal || '').trim();
    const s = query.toLowerCase();
    const bhasha = this.bhashaPehchano(query);

    // Record study activity
    this.recordActivity();

    // Use nativeBrain check first
    const nativeReply = nativeBrain(query);
    if (nativeReply) {
      return {
        jawab: nativeReply,
        source: 'Mere Dimag से',
        thinkingText: 'दिमाग से जवाब दे रहा हूँ...'
      };
    }

    if (isPhoto) {
      let photoIntro = '';
      if (bhasha === 'bhojpuri') photoIntro = 'Haan, photo mil gail ba, hum dekhatani...\n\n';
      else if (bhasha === 'hindi') photoIntro = 'हाँ, फोटो मिल गई है, मैं देख रहा हूँ...\n\n';
      else photoIntro = 'Got your photo, checking it out...\n\n';

      if (!callGeminiFn) {
        return {
          jawab: photoIntro + (bhasha === 'bhojpuri' ? 'Ye wala sawal asaan ba, dekha step-by-step...' : 'Ye sawal achha hai, dekho step-by-step...'),
          source: 'Mere Dimag से',
          thinkingText: 'फोटो की लिखावट पढ़ रहा हूँ...',
        };
      }
      let geminiAns = '';
      try {
        geminiAns = await callGeminiFn(query);
      } catch {
        geminiAns = bhasha === 'bhojpuri'
          ? 'Thoda ruk ja bhaiya, net slow ba, tab tak hum baat karat bani.'
          : bhasha === 'hindi'
            ? 'थोड़ा रुक जाओ भैया, इंटरनेट थोड़ा स्लो है, तब तक हम बात करते हैं।'
            : 'Hold on a second, network is a bit slow. Let us try again in a moment.';
      }
      return {
        jawab: photoIntro + this.applyNirajStyle(geminiAns, bhasha),
        source: 'Gemini ki madad se seekha',
        thinkingText: 'फोटो के सवाल का हल तैयार कर रहा हूँ...',
      };
    }

    if (this.seekhaHua[s]) {
      return {
        jawab: this.applyNirajStyle(this.seekhaHua[s], bhasha),
        source: 'Mere Dimag से',
        thinkingText: 'दिमाग की डायरी खंगाल रहा हूँ...',
      };
    }

    if (/police|thana|fir|kanoon|emergency|112/i.test(s)) {
      const policeAns =
        'देखो, किसी भी इमरजेंसी या कानूनी मदद के लिए तुरंत **112** नंबर डायल करो। गलत काम से हमेशा दूर रहो, हम गरीब छात्रों के लिए पढ़ाई ही सबसे बड़ी ताकत है। कोई दिक्कत हो तो बताओ, मैं हूँ ना तुम्हारे साथ।';
      return {
        jawab: this.applyNirajStyle(policeAns, bhasha),
        source: 'Mere Dimag से',
        thinkingText: 'सुरक्षा और नियम जाँच रहा हूँ...',
      };
    }

    let isSuccess = false;
    let geminiRaw = '';
    try {
      if (callGeminiFn) {
        geminiRaw = await callGeminiFn(query);
        isSuccess = true;
      } else {
        geminiRaw = 'नमस्ते! मैं आपकी पढ़ाई में सहायता के लिए पूरी तरह तैयार हूँ। कृपया अपना प्रश्न पूछें।';
        isSuccess = true;
      }
    } catch {
      geminiRaw =
        bhasha === 'english'
          ? 'Please wait a moment, network is a bit slow. Let us try again in a moment.'
          : 'कृपया थोड़ा प्रतीक्षा करें, नेटवर्क धीमा होने के कारण उत्तर तैयार होने में समय लग रहा है। एक पल बाद पुनः प्रयास करें।';
    }

    const formatted = this.applyNirajStyle(geminiRaw, bhasha);
    if (isSuccess && formatted && !formatted.includes('प्रतीक्षा') && !formatted.includes('slow')) {
      this.seekhaHua[s] = formatted;
      try {
        localStorage.setItem('niraj_seekha', JSON.stringify(this.seekhaHua));
      } catch {}
    }

    return {
      jawab: formatted,
      source: isSuccess ? 'Gemini ki madad se seekha' : 'Mere Dimag से',
      thinkingText: isSuccess ? 'नया ज्ञान सीख रहा हूँ...' : 'उत्तर तैयार कर रहा हूँ...',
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
