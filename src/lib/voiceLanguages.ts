export type VoiceLanguageGroup = 'india' | 'international';

export interface VoiceLanguageOption {
  id: string;
  label: string;
  nativeLabel: string;
  bcp47: string;
  group: VoiceLanguageGroup;
  sampleIntro: string;
  sampleKid: string;
  sampleCartoon: string;
  sampleTeacher: string;
}

export const VOICE_STUDIO_LANGUAGES: VoiceLanguageOption[] = [
  // Indian Regional Languages
  {
    id: 'Hindi',
    label: 'Hindi',
    nativeLabel: 'हिंदी',
    bcp47: 'hi-IN',
    group: 'india',
    sampleIntro: 'नमस्ते दोस्त! मेरा नाम {name} है। मैं नीरज स्मार्ट स्टडी ए आई में आपकी पढ़ाई को आसान और मज़ेदार बनाने के लिए तैयार हूँ।',
    sampleKid: 'हाय दोस्त! मेरा नाम {name} है! चलो आज मज़ेदार तरीके से खेल-खेल में पढ़ाई करते हैं!',
    sampleCartoon: 'हुर्रे दोस्त! मेरा नाम {name} है! आओ मेरे साथ हँसते-हँसते नया पाठ सीखते हैं!',
    sampleTeacher: 'नमस्ते विद्यार्थियों! मेरा नाम {name} है। आज हम हर विषय को आसान उदाहरणों के साथ समझेंगे।',
  },
  {
    id: 'Hinglish',
    label: 'Hinglish',
    nativeLabel: 'Hinglish',
    bcp47: 'hi-IN',
    group: 'india',
    sampleIntro: 'Namaste dost! Mera naam {name} hai. Chalo aaj smart tarike se padhai aur revision karte hain!',
    sampleKid: 'Hi dost! Mera naam {name} hai! Chalo aaj mazedar quiz aur kahani ke saath seekhte hain!',
    sampleCartoon: 'Yay dost! Mera naam {name} hai! Aaj hum full energy ke saath padhai karenge!',
    sampleTeacher: 'Hello students! Mera naam {name} hai. Aaj hum har concept ko step by step samjhenge.',
  },
  {
    id: 'Tamil',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    bcp47: 'ta-IN',
    group: 'india',
    sampleIntro: 'வணக்கம் நண்பரே! என் பெயர் {name}. இன்று நாம் எளிமையாகப் படிப்போம்!',
    sampleKid: 'ஹாய் நண்பா! என் பெயர் {name}! வாருங்கள் இன்று விளையாடி கொண்டே படிக்கலாம்!',
    sampleCartoon: 'சூப்பர் நண்பா! என் பெயர் {name}! ஜாலியாக புதிய பாடத்தைக் கற்போம்!',
    sampleTeacher: 'வணக்கம் மாணவர்களே! என் பெயர் {name}. இன்று பாடத்தை எளிதான முறையில் கற்றுக்கொள்வோம்.',
  },
  {
    id: 'Telugu',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    bcp47: 'te-IN',
    group: 'india',
    sampleIntro: 'నమస్కారం మిత్రమా! నా పేరు {name}. ఈరోజు మనం సులభంగా చదువుకుందాం!',
    sampleKid: 'హాయ్ ఫ్రెండ్! నా పేరు {name}! రండి ఈరోజు సరదాగా చదువుకుందాం!',
    sampleCartoon: 'యూహూ మిత్రమా! నా పేరు {name}! ఆడుతూ పాడుతూ కొత్త విషయాలు నేర్చుకుందాం!',
    sampleTeacher: 'నమస్కారం విద్యార్థులారా! నా పేరు {name}. ఈరోజు పాఠాన్ని స్పష్టంగా నేర్చుకుందాం.',
  },
  {
    id: 'Bengali',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    bcp47: 'bn-IN',
    group: 'india',
    sampleIntro: 'নমস্কার বন্ধু! আমার নাম {name}। আজ আমরা খুব সহজভাবে পড়াশোনা করব!',
    sampleKid: 'হাই বন্ধু! আমার নাম {name}! চলো আজ মজার করে পড়ি!',
    sampleCartoon: 'হুররে বন্ধু! আমার নাম {name}! হাসতে হাসতে নতুন কিছু শিখব আজ!',
    sampleTeacher: 'নমস্কার ছাত্রছাত্রীরা! আমার নাম {name}। আজকের পাঠটি আমরা খুব সুন্দরভাবে বুঝব।',
  },
  {
    id: 'Marathi',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    bcp47: 'mr-IN',
    group: 'india',
    sampleIntro: 'नमस्कार मित्रांनो! माझे नाव {name} आहे. आज आपण सोप्या पद्धतीने अभ्यास करूया!',
    sampleKid: 'हाय मित्रा! माझं नाव {name} आहे! चल आज मजेशीर पद्धतीने शिकूया!',
    sampleCartoon: 'हुर्रे मित्रा! माझं नाव {name} आहे! हसत खेळत नवीन धडा शिकूया!',
    sampleTeacher: 'नमस्कार विद्यार्थ्यांनो! माझे नाव {name} आहे. आज आपण विषय सोप्या उदाहरणांनी समजून घेऊ.',
  },
  {
    id: 'Gujarati',
    label: 'Gujarati',
    nativeLabel: 'ગુજરાતી',
    bcp47: 'gu-IN',
    group: 'india',
    sampleIntro: 'નમસ્તે મિત્ર! મારું નામ {name} છે. ચાલો આજે સરળતાથી અભ્યાસ કરીએ!',
    sampleKid: 'હાય દોસ્ત! મારું નામ {name} છે! ચાલો આજે મજાથી ભણીએ!',
    sampleCartoon: 'વાહ દોસ્ત! મારું નામ {name} છે! આજે આપણે હસતા હસતા નવું શીખીએ!',
    sampleTeacher: 'નમસ્તે વિદ્યાર્થીઓ! મારું નામ {name} છે. આજે આપણે દરેક મુદ્દો સરળ રીતે સમજીશું.',
  },
  {
    id: 'Kannada',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    bcp47: 'kn-IN',
    group: 'india',
    sampleIntro: 'ನಮಸ್ಕಾರ ಸ್ನೇಹಿತರೆ! ನನ್ನ ಹೆಸರು {name}. ಇಂದು ನಾವು ಸುಲಭವಾಗಿ ಓದೋಣ!',
    sampleKid: 'ಹಾಯ್ ಗೆಳೆಯ! ನನ್ನ ಹೆಸರು {name}! ಬನ್ನಿ ಇಂದು ಸಂತೋಷದಿಂದ ಕಲಿಯೋಣ!',
    sampleCartoon: 'ಯೇಯ್ ಗೆಳೆಯ! ನನ್ನ ಹೆಸರು {name}! ಆಟವಾಡುತ್ತಾ ಹೊಸ ಪಾಠ ಕಲಿಯೋಣ!',
    sampleTeacher: 'ನಮಸ್ಕಾರ ವಿದ್ಯಾರ್ಥಿಗಳೇ! ನನ್ನ ಹೆಸರು {name}. ಇಂದಿನ ಪಾಠವನ್ನು ಸರಳವಾಗಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳೋಣ.',
  },
  {
    id: 'Malayalam',
    label: 'Malayalam',
    nativeLabel: 'മലയാളം',
    bcp47: 'ml-IN',
    group: 'india',
    sampleIntro: 'നമസ്കാരം സുഹൃത്തേ! എന്റെ പേര് {name}. ഇന്ന് നമുക്ക് എളുപ്പത്തിൽ പഠിക്കാം!',
    sampleKid: 'ഹായ് കൂട്ടുകാരാ! എന്റെ പേര് {name}! വാ, ഇന്ന് രസകരമായി പഠിക്കാം!',
    sampleCartoon: 'യേയ് കൂട്ടുകാരാ! എന്റെ പേര് {name}! സന്തോഷത്തോടെ പുതിയ പാഠം പഠിക്കാം!',
    sampleTeacher: 'നമസ്കാരം വിദ്യാർത്ഥികളേ! എന്റെ പേര് {name}. ഇന്നത്തെ പാഠം ലളിതമായി മനസ്സിലാക്കാം.',
  },
  {
    id: 'Urdu',
    label: 'Urdu',
    nativeLabel: 'اردو',
    bcp47: 'ur-IN',
    group: 'india',
    sampleIntro: 'السلام علیکم دوست! میرا نام {name} ہے۔ آج ہم آسان انداز میں پڑھائی کریں گے!',
    sampleKid: 'ہائے دوست! میرا نام {name} ہے! چلو آج مزے مزے سے پڑھتے ہیں!',
    sampleCartoon: 'واہ دوست! میرا نام {name} ہے! آؤ آج ہنستے کھیلتے نیا سبق سیکھیں!',
    sampleTeacher: 'السلام علیکم طلبہ! میرا نام {name} ہے۔ آج ہم ہر موضوع کو آسان مثالوں کے ساتھ سمجھیں گے۔',
  },
  {
    id: 'Punjabi',
    label: 'Punjabi',
    nativeLabel: 'ਪੰਜਾਬੀ',
    bcp47: 'pa-IN',
    group: 'india',
    sampleIntro: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਦੋਸਤ! ਮੇਰਾ ਨਾਮ {name} ਹੈ। ਅੱਜ ਅਸੀਂ ਆਸਾਨ ਤਰੀਕੇ ਨਾਲ ਪੜ੍ਹਾਈ ਕਰਾਂਗੇ!',
    sampleKid: 'ਹਾਏ ਦੋਸਤ! ਮੇਰਾ ਨਾਮ {name} ਹੈ! ਚੱਲੋ ਅੱਜ ਮਜ਼ੇ ਨਾਲ ਪੜ੍ਹਦੇ ਹਾਂ!',
    sampleCartoon: 'ਵਾਹ ਦੋਸਤ! ਮੇਰਾ ਨਾਮ {name} ਹੈ! ਆਓ ਹੱਸਦੇ ਖੇਡਦੇ ਨਵਾਂ ਸਬਕ ਸਿੱਖੀਏ!',
    sampleTeacher: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਵਿਦਿਆਰਥੀਓ! ਮੇਰਾ ਨਾਮ {name} ਹੈ। ਅੱਜ ਆਪਾਂ ਹਰ ਵਿਸ਼ੇ ਨੂੰ ਆਸਾਨੀ ਨਾਲ ਸਮਝਾਂਗੇ।',
  },
  {
    id: 'Odia',
    label: 'Odia',
    nativeLabel: 'ଓଡ଼ିଆ',
    bcp47: 'or-IN',
    group: 'india',
    sampleIntro: 'ନମସ୍କାର ବନ୍ଧୁ! ମୋ ନାଁ {name}। ଆଜି ଆମେ ସହଜରେ ପାଠ ପଢ଼ିବା!',
    sampleKid: 'ହାଏ ସାଙ୍ଗ! ମୋ ନାଁ {name}! ଚାଲ ଆଜି ମଜାରେ ପଢ଼ିବା!',
    sampleCartoon: 'ହୁରେ ସାଙ୍ଗ! ମୋ ନାଁ {name}! ହସି ହସି ନୂଆ ପାଠ ଶିଖିବା!',
    sampleTeacher: 'ନମସ୍କାର ଛାତ୍ରଛାତ୍ରୀମାନେ! ମୋ ନାଁ {name}। ଆଜିର ବିଷୟ ଆମେ ସହଜରେ ବୁଝିବା।',
  },

  // International Languages
  {
    id: 'English',
    label: 'English (India)',
    nativeLabel: 'English (IN)',
    bcp47: 'en-IN',
    group: 'international',
    sampleIntro: 'Hello friend! My name is {name}. I am here to make your learning simple, clear, and enjoyable.',
    sampleKid: 'Hi friend! My name is {name}! Let us learn new things in a super fun way today!',
    sampleCartoon: 'Woohoo friend! My name is {name}! Ready for an awesome learning adventure?',
    sampleTeacher: 'Hello students! My name is {name}. Today we will master every concept step by step.',
  },
  {
    id: 'English (US)',
    label: 'English (US)',
    nativeLabel: 'English (US)',
    bcp47: 'en-US',
    group: 'international',
    sampleIntro: 'Hey there! My name is {name}. Let us study smart and master every topic together.',
    sampleKid: 'Hi buddy! My name is {name}! Let us play and learn something awesome today!',
    sampleCartoon: 'Yahoo! My name is {name}! Buckle up for a fun study mission!',
    sampleTeacher: 'Welcome class! My name is {name}. Let us break down today’s lesson clearly.',
  },
  {
    id: 'English (UK)',
    label: 'English (UK)',
    nativeLabel: 'English (UK)',
    bcp47: 'en-GB',
    group: 'international',
    sampleIntro: 'Hello! My name is {name}. Let us explore today’s lesson with clarity and confidence.',
    sampleKid: 'Hello friend! My name is {name}! Shall we learn something brilliant today?',
    sampleCartoon: 'Brilliant! My name is {name}! Off we go on a clever learning adventure!',
    sampleTeacher: 'Good day, students! My name is {name}. Let us examine this topic thoughtfully.',
  },
  {
    id: 'Spanish',
    label: 'Spanish',
    nativeLabel: 'Español',
    bcp47: 'es-ES',
    group: 'international',
    sampleIntro: '¡Hola amigo! Mi nombre es {name}. Hoy vamos a aprender de forma fácil y clara.',
    sampleKid: '¡Hola! Me llamo {name}. ¡Vamos a aprender jugando hoy!',
    sampleCartoon: '¡Yupii! Soy {name}. ¡Prepárate para una aventura divertida!',
    sampleTeacher: '¡Hola estudiantes! Mi nombre es {name}. Hoy explicaremos el tema paso a paso.',
  },
  {
    id: 'French',
    label: 'French',
    nativeLabel: 'Français',
    bcp47: 'fr-FR',
    group: 'international',
    sampleIntro: 'Bonjour mon ami ! Je m’appelle {name}. Aujourd’hui, nous allons apprendre facilement.',
    sampleKid: 'Salut ! Je m’appelle {name} ! On apprend en s’amusant aujourd’hui ?',
    sampleCartoon: 'Youpi ! Je suis {name} ! En route pour une super aventure !',
    sampleTeacher: 'Bonjour les élèves ! Je m’appelle {name}. Aujourd’hui, étudions ce sujet ensemble.',
  },
  {
    id: 'German',
    label: 'German',
    nativeLabel: 'Deutsch',
    bcp47: 'de-DE',
    group: 'international',
    sampleIntro: 'Hallo Freund! Mein Name ist {name}. Heute lernen wir einfach und klar.',
    sampleKid: 'Hallo! Ich heiße {name}! Lass uns heute mit Spaß lernen!',
    sampleCartoon: 'Hurra! Ich bin {name}! Auf geht’s zu einem tollen Lernabenteuer!',
    sampleTeacher: 'Hallo Schüler! Mein Name ist {name}. Heute erklären wir dieses Thema Schritt für Schritt.',
  },
  {
    id: 'Arabic',
    label: 'Arabic',
    nativeLabel: 'العربية',
    bcp47: 'ar-SA',
    group: 'international',
    sampleIntro: 'مرحبًا يا صديقي! اسمي {name}. اليوم سنتعلم بطريقة سهلة وواضحة.',
    sampleKid: 'أهلاً! اسمي {name}! هيا نتعلم اليوم بمرح!',
    sampleCartoon: 'يا هلا! أنا {name}! مستعد لمغامرة ممتعة في التعلم؟',
    sampleTeacher: 'مرحبًا أيها الطلاب! اسمي {name}. اليوم سنشرح الدرس خطوة بخطوة.',
  },
  {
    id: 'Japanese',
    label: 'Japanese',
    nativeLabel: '日本語',
    bcp47: 'ja-JP',
    group: 'international',
    sampleIntro: 'こんにちは！私の名前は{name}です。今日も分かりやすく楽しく勉強しましょう。',
    sampleKid: 'やあ！ぼくの名前は{name}だよ！今日も楽しく学ぼうね！',
    sampleCartoon: 'わーい！{name}だよ！ワクワクする勉強の冒険に出発だ！',
    sampleTeacher: '皆さんこんにちは！私は{name}です。今日の授業を分かりやすく説明します。',
  },
  {
    id: 'Korean',
    label: 'Korean',
    nativeLabel: '한국어',
    bcp47: 'ko-KR',
    group: 'international',
    sampleIntro: '안녕하세요! 제 이름은 {name}입니다. 오늘도 쉽고 재미있게 공부해요.',
    sampleKid: '안녕 친구야! 내 이름은 {name}야! 오늘 신나게 공부하자!',
    sampleCartoon: '야호! 나는 {name}야! 재미있는 학습 모험을 떠나볼까?',
    sampleTeacher: '안녕하세요 학생 여러분! 제 이름은 {name}입니다. 오늘 주제를 차근차근 설명할게요.',
  },
  {
    id: 'Chinese',
    label: 'Chinese',
    nativeLabel: '中文',
    bcp47: 'zh-CN',
    group: 'international',
    sampleIntro: '你好朋友！我的名字是{name}。今天我们一起轻松学习吧。',
    sampleKid: '嗨！我叫{name}！今天我们开心地一起学吧！',
    sampleCartoon: '耶！我是{name}！准备好开始有趣的冒险了吗？',
    sampleTeacher: '同学们好！我是{name}。今天我们一步一步来理解这个知识点。',
  },
];

export function getVoiceLanguageOption(langId?: string): VoiceLanguageOption {
  const lower = String(langId || 'Hindi').trim().toLowerCase();
  return (
    VOICE_STUDIO_LANGUAGES.find(
      (l) => l.id.toLowerCase() === lower || l.label.toLowerCase() === lower
    ) || VOICE_STUDIO_LANGUAGES[0]
  );
}

export function buildVoicePreviewText(params: {
  languageId: string;
  personalityName: string;
  isKid?: boolean;
  isCartoon?: boolean;
  category?: string;
}): string {
  const opt = getVoiceLanguageOption(params.languageId);
  const template = params.isCartoon
    ? opt.sampleCartoon
    : params.isKid
      ? opt.sampleKid
      : params.category === 'teachers'
        ? opt.sampleTeacher
        : opt.sampleIntro;
  return template.replace('{name}', params.personalityName);
}
