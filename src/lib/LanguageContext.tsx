import React, { createContext, useContext, useEffect, useState } from 'react';
import { Language, translations } from './translations';
import {
  ALL_TRANSLATION_LANGUAGES,
  FULL_UI_LANGUAGE_NAMES,
  getLanguageMeta,
  TranslationLanguage,
} from './translationLanguages';
import { GlobalUiTranslator } from '../components/GlobalUiTranslator';

// Extended core UI dictionaries for additional major Indian & Global languages
const EXTENDED_UI_PACKS: Record<string, Partial<Record<string, string>>> = {
  Hinglish: {
    settings: 'Settings',
    preferences: 'Preferences',
    notifications: 'Notifications',
    autoSpeak: 'Auto-Speak AI Jawab',
    language: 'Bhasha',
    appPermissions: 'App Permissions',
    support: 'Support & Madad',
    rateUs: 'Feedback (Sujhav Dein)',
    aboutApp: 'App Ke Baare Mein',
    privacyPolicy: 'Privacy Policy',
    signOut: 'Sign Out',
    home: 'Home',
    ask: 'Puchho',
    scan: 'Scan',
    notes: 'Notes',
    smartQuiz: 'Smart Quiz',
    welcomeBack: 'Wapas Swagat Hai,',
    readyToStudy: 'Aaj padhai ke liye taiyaar?',
  },
  Punjabi: {
    settings: 'ਸੈਟਿੰਗਾਂ',
    preferences: 'ਤਰਜੀਹਾਂ',
    notifications: 'ਸੂਚਨਾਵਾਂ',
    autoSpeak: 'ਆਟੋ-ਸਪੀਕ AI ਜਵਾਬ',
    language: 'ਭਾਸ਼ਾ',
    appPermissions: 'ਐਪ ਇਜਾਜ਼ਤਾਂ',
    support: 'ਸਹਾਇਤਾ',
    rateUs: 'ਫੀਡਬੈਕ (ਸੁਝਾਅ ਦਿਓ)',
    aboutApp: 'ਐਪ ਬਾਰੇ',
    privacyPolicy: 'ਪਰਦੇਦਾਰੀ ਨੀਤੀ',
    signOut: 'ਸਾਈਨ ਆਉਟ',
    home: 'ਹੋਮ',
    ask: 'ਪੁੱਛੋ',
    scan: 'ਸਕੈਨ',
    welcomeBack: 'ਵਾਪਸ ਜੀ ਆਇਆਂ ਨੂੰ,',
    readyToStudy: 'ਅੱਜ ਪੜ੍ਹਾਈ ਲਈ ਤਿਆਰ ਹੋ?',
  },
  Kannada: {
    settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    preferences: 'ಆದ್ಯತೆಗಳು',
    notifications: 'ಅಧಿಸೂಚನೆಗಳು',
    autoSpeak: 'ಆಟೋ-ಸ್ಪೀಕ್ AI ಉತ್ತರಗಳು',
    language: 'ಭಾಷೆ',
    appPermissions: 'ಆ್ಯಪ್ ಅನುಮತಿಗಳು',
    support: 'ಬೆಂಬಲ',
    rateUs: 'ಫೀಡ್‌ಬ್ಯಾಕ್ (ಸಲಹೆ ನೀಡಿ)',
    aboutApp: 'ಆ್ಯಪ್ ಬಗ್ಗೆ',
    privacyPolicy: 'ಗೌಪ್ಯತಾ ನೀತಿ',
    signOut: 'ಸೈನ್ ಔಟ್',
    home: 'ಮುಖಪುಟ',
    ask: 'ಕೇಳಿ',
    scan: 'ಸ್ಕ್ಯಾನ್',
    welcomeBack: 'ಮತ್ತೆ ಸ್ವಾಗತ,',
    readyToStudy: 'ಇಂದು ಅಧ್ಯಯನಕ್ಕೆ ಸಿದ್ಧರೇ?',
  },
  Malayalam: {
    settings: 'ക്രമീകരണങ്ങൾ',
    preferences: 'മുൻഗണനകൾ',
    notifications: 'അറിയിപ്പുകൾ',
    autoSpeak: 'ഓട്ടോ-സ്പീക്ക് AI മറുപടികൾ',
    language: 'ഭാഷ',
    appPermissions: 'ആപ്പ് അനുമതികൾ',
    support: 'പിന്തുണ',
    rateUs: 'ഫീഡ്‌ബാക്ക് (നിർദ്ദേശങ്ങൾ)',
    aboutApp: 'ആപ്പിനെക്കുറിച്ച്',
    privacyPolicy: 'സ്വകാര്യതാ നയം',
    signOut: 'സൈൻ ഔട്ട്',
    home: 'ഹോം',
    ask: 'ചോദിക്കുക',
    scan: 'സ്കാൻ',
    welcomeBack: 'വീണ്ടും സ്വാഗതം,',
    readyToStudy: 'ഇന്ന് പഠിക്കാൻ തയ്യാറാണോ?',
  },
  Odia: {
    settings: 'ସେଟିଂସ୍',
    preferences: 'ପସନ୍ଦ',
    notifications: 'ବିଜ୍ଞପ୍ତି',
    language: 'ଭାଷା',
    appPermissions: 'ଆପ୍ ଅନୁମତି',
    support: 'ସହାୟତା',
    rateUs: 'ଫିଡବ୍ୟାକ୍ (ପରାମର୍ଶ ଦିଅନ୍ତୁ)',
    aboutApp: 'ଆପ୍ ବିଷୟରେ',
    privacyPolicy: 'ଗୋପନୀୟତା ନୀତି',
    signOut: 'ସାଇନ୍ ଆଉଟ୍',
    home: 'ହୋମ୍',
    ask: 'ପଚାରନ୍ତୁ',
    scan: 'ସ୍କ୍ୟାନ୍',
    welcomeBack: 'ପୁନର୍ବାର ସ୍ୱାଗତ,',
    readyToStudy: 'ଆଜି ପାଠ ପଢ଼ିବାକୁ ପ୍ରସ୍ତୁତ କି?',
  },
  Assamese: {
    settings: 'ছেটিংছ',
    preferences: 'পছন্দসমূহ',
    notifications: 'জাননীসমূহ',
    language: 'ভাষা',
    support: 'সহায়তা',
    aboutApp: 'এপ্পৰ বিষয়ে',
    privacyPolicy: 'গোপনীয়তা নীতি',
    signOut: 'ছাইন আউট',
    home: 'হোম',
    ask: 'সোধক',
    scan: 'স্কেন',
    welcomeBack: 'পুনৰ স্বাগতম,',
  },
  Nepali: {
    settings: 'सेटिङहरू',
    preferences: 'प्राथमिकताहरू',
    notifications: 'सूचनाहरू',
    language: 'भाषा',
    support: 'सहयोग',
    aboutApp: 'एपको बारेमा',
    privacyPolicy: 'गोपनीयता नीति',
    signOut: 'साइन आउट',
    home: 'गृहपृष्ठ',
    ask: 'सोध्नुहोस्',
    scan: 'स्क्यान',
    welcomeBack: 'फेरि स्वागत छ,',
  },
  Sanskrit: {
    settings: 'विन्यासाः',
    preferences: 'प्राथमिकताः',
    notifications: 'सूचनाः',
    language: 'भाषा',
    support: 'सहायता',
    aboutApp: 'अनुप्रयोगस्य विषये',
    privacyPolicy: 'गोपनीयतानीतिः',
    signOut: 'निर्गमः',
    home: 'मुख्यपृष्ठम्',
    ask: 'पृच्छतु',
    welcomeBack: 'पुनः स्वागतम्,',
  },
  Spanish: {
    settings: 'Configuración',
    preferences: 'Preferencias',
    notifications: 'Notificaciones',
    autoSpeak: 'Voz automática de IA',
    language: 'Idioma',
    appPermissions: 'Permisos de la app',
    support: 'Soporte',
    rateUs: 'Comentarios (Feedback)',
    aboutApp: 'Acerca de la app',
    privacyPolicy: 'Política de privacidad',
    signOut: 'Cerrar sesión',
    home: 'Inicio',
    ask: 'Preguntar',
    scan: 'Escanear',
    welcomeBack: 'Bienvenido de nuevo,',
    readyToStudy: '¿Listo para estudiar hoy?',
  },
  French: {
    settings: 'Paramètres',
    preferences: 'Préférences',
    notifications: 'Notifications',
    autoSpeak: 'Lecture vocale IA auto',
    language: 'Langue',
    appPermissions: 'Autorisations',
    support: 'Assistance',
    rateUs: 'Commentaires (Feedback)',
    aboutApp: 'À propos',
    privacyPolicy: 'Confidentialité',
    signOut: 'Déconnexion',
    home: 'Accueil',
    ask: 'Demander',
    scan: 'Scanner',
    welcomeBack: 'Bon retour,',
    readyToStudy: 'Prêt à étudier aujourd’hui ?',
  },
  German: {
    settings: 'Einstellungen',
    preferences: 'Präferenzen',
    notifications: 'Benachrichtigungen',
    autoSpeak: 'KI-Antworten vorlesen',
    language: 'Sprache',
    appPermissions: 'App-Berechtigungen',
    support: 'Support',
    rateUs: 'Feedback',
    aboutApp: 'Über die App',
    privacyPolicy: 'Datenschutz',
    signOut: 'Abmelden',
    home: 'Startseite',
    ask: 'Fragen',
    scan: 'Scannen',
    welcomeBack: 'Willkommen zurück,',
    readyToStudy: 'Bereit zum Lernen heute?',
  },
  Arabic: {
    settings: 'الإعدادات',
    preferences: 'التفضيلات',
    notifications: 'الإشعارات',
    autoSpeak: 'نطق ردود الذكاء الاصطناعي',
    language: 'اللغة',
    appPermissions: 'أذونات التطبيق',
    support: 'الدعم',
    rateUs: 'ملاحظات (Feedback)',
    aboutApp: 'حول التطبيق',
    privacyPolicy: 'سياسة الخصوصية',
    signOut: 'تسجيل الخروج',
    home: 'الرئيسية',
    ask: 'اسأل',
    scan: 'مسح',
    welcomeBack: 'مرحباً بعودتك،',
    readyToStudy: 'هل أنت مستعد للدراسة اليوم؟',
  },
  'Chinese (Simplified)': {
    settings: '设置',
    preferences: '偏好设置',
    notifications: '通知',
    autoSpeak: '自动朗读AI回复',
    language: '语言',
    appPermissions: '应用权限',
    support: '支持',
    rateUs: '反馈 (Feedback)',
    aboutApp: '关于应用',
    privacyPolicy: '隐私政策',
    signOut: '退出登录',
    home: '首页',
    ask: '提问',
    scan: '扫描',
    welcomeBack: '欢迎回来，',
    readyToStudy: '准备好今天学习了吗？',
  },
  Japanese: {
    settings: '設定',
    preferences: '環境設定',
    notifications: '通知',
    autoSpeak: 'AI回答の自動読み上げ',
    language: '言語',
    appPermissions: 'アプリの権限',
    support: 'サポート',
    rateUs: 'フィードバック',
    aboutApp: 'アプリについて',
    privacyPolicy: 'プライバシーポリシー',
    signOut: 'サインアウト',
    home: 'ホーム',
    ask: '質問',
    scan: 'スキャン',
    welcomeBack: 'おかえりなさい、',
    readyToStudy: '今日も勉強を始めましょう！',
  },
  Korean: {
    settings: '설정',
    preferences: '환경설정',
    notifications: '알림',
    autoSpeak: 'AI 응답 자동 읽기',
    language: '언어',
    appPermissions: '앱 권한',
    support: '지원',
    rateUs: '피드백',
    aboutApp: '앱 정보',
    privacyPolicy: '개인정보 처리방침',
    signOut: '로그아웃',
    home: '홈',
    ask: '질문',
    scan: '스캔',
    welcomeBack: '다시 오신 것을 환영합니다,',
    readyToStudy: '오늘 공부할 준비 되셨나요?',
  },
  Portuguese: {
    settings: 'Configurações',
    preferences: 'Preferências',
    notifications: 'Notificações',
    language: 'Idioma',
    support: 'Suporte',
    aboutApp: 'Sobre o app',
    privacyPolicy: 'Privacidade',
    signOut: 'Sair',
    home: 'Início',
    ask: 'Perguntar',
    scan: 'Escanear',
    welcomeBack: 'Bem-vindo de volta,',
  },
  Russian: {
    settings: 'Настройки',
    preferences: 'Предпочтения',
    notifications: 'Уведомления',
    language: 'Язык',
    support: 'Поддержка',
    aboutApp: 'О приложении',
    privacyPolicy: 'Политика конфиденциальности',
    signOut: 'Выйти',
    home: 'Главная',
    ask: 'Спросить',
    scan: 'Сканировать',
    welcomeBack: 'С возвращением,',
  },
  Indonesian: {
    settings: 'Pengaturan',
    preferences: 'Preferensi',
    notifications: 'Notifikasi',
    language: 'Bahasa',
    support: 'Dukungan',
    aboutApp: 'Tentang Aplikasi',
    privacyPolicy: 'Kebijakan Privasi',
    signOut: 'Keluar',
    home: 'Beranda',
    ask: 'Tanya',
    scan: 'Pindai',
    welcomeBack: 'Selamat datang kembali,',
  },
  Turkish: {
    settings: 'Ayarlar',
    preferences: 'Tercihler',
    notifications: 'Bildirimler',
    language: 'Dil',
    support: 'Destek',
    aboutApp: 'Uygulama Hakkında',
    privacyPolicy: 'Gizlilik Politikası',
    signOut: 'Çıkış Yap',
    home: 'Ana Sayfa',
    ask: 'Sor',
    scan: 'Tara',
    welcomeBack: 'Tekrar hoş geldiniz,',
  },
  Italian: {
    settings: 'Impostazioni',
    preferences: 'Preferenze',
    notifications: 'Notifiche',
    language: 'Lingua',
    support: 'Supporto',
    aboutApp: 'Informazioni',
    privacyPolicy: 'Privacy',
    signOut: 'Esci',
    home: 'Home',
    ask: 'Chiedi',
    scan: 'Scansiona',
    welcomeBack: 'Bentornato,',
  },
};

// Devanagari / Hindi-family Indian languages fall back naturally to Hindi UI strings before English
const HINDI_SCRIPT_FALLBACK_SET = new Set([
  'Angika',
  'Awadhi',
  'Bagheli',
  'Bagri',
  'Bajjika',
  'Bhili',
  'Bhojpuri',
  'Bodo',
  'Braj Bhasha',
  'Bundeli',
  'Chhattisgarhi',
  'Dhundhari',
  'Dogri',
  'Garhwali',
  'Gondi',
  'Hadoti',
  'Halbi',
  'Haryanvi',
  'Kangri',
  'Khortha',
  'Konkani',
  'Kumaoni',
  'Kurukh (Oraon)',
  'Magahi',
  'Maithili',
  'Malvi',
  'Marwari',
  'Mewari',
  'Mewati',
  'Mundari',
  'Nagpuri (Sadri)',
  'Nepali',
  'Nimadi',
  'Pahari',
  'Pali',
  'Prakrit',
  'Rajasthani',
  'Sanskrit',
  'Shekhawati',
  'Surgujia',
  'Wagdi',
]);

const RTL_LANGUAGE_PREFIXES = ['Arabic', 'Urdu', 'Persian', 'Pashto', 'Hebrew', 'Sindhi', 'Kashmiri', 'Uyghur', 'Yiddish', 'Dari', 'Deccani', 'Balochi', 'Kurdish (Sorani)', 'Saraiki', 'Dhivehi'];

const VALID_LANGUAGE_NAMES = new Set(ALL_TRANSLATION_LANGUAGES.map((l) => l.name));

interface LanguageContextType {
  /** Active App UI language (supports ALL Indian & Global languages). */
  language: string;
  /** Default AI study/reply language (any Indian or Global language; never overrides App UI). */
  aiLanguage: string;
  /** Metadata for the active AI study language. */
  selectedLanguageMeta: TranslationLanguage;
  /** Metadata for the active App UI language. */
  uiLanguageMeta: TranslationLanguage;
  /** True when the selected AI language has a native full UI translation pack. */
  isFullUiLanguage: boolean;
  /** Sets ONLY the App UI language (supports every Indian & Global language). */
  setLanguage: (lang: string) => void;
  /** Sets ONLY the default AI reply language (does NOT change App UI unless updateAppUi: true). */
  selectAnyLanguage: (langName: string, options?: { updateAppUi?: boolean }) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const UI_LANG_STORAGE_KEY = 'appLanguage';
const AI_LANG_STORAGE_KEY = 'niraj_ai_language_v1';

function safeReadStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore restricted storage / quota errors
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<string>(() => {
    const saved = safeReadStorage(UI_LANG_STORAGE_KEY);
    if (saved && (VALID_LANGUAGE_NAMES.has(saved) || FULL_UI_LANGUAGE_NAMES.has(saved))) {
      return saved;
    }
    return 'English';
  });

  const [aiLanguage, setAiLanguageState] = useState<string>(() => {
    const savedAi = safeReadStorage(AI_LANG_STORAGE_KEY);
    if (savedAi && savedAi.trim()) return savedAi.trim();
    const savedUi = safeReadStorage(UI_LANG_STORAGE_KEY);
    return savedUi || 'Hindi';
  });

  // Sync document lang & RTL direction cleanly when App UI language changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const meta = getLanguageMeta(language);
    if (meta.speechCode) {
      document.documentElement.lang = meta.speechCode.split('-')[0];
    }
    const isRtl = RTL_LANGUAGE_PREFIXES.some((p) =>
      language.toLowerCase().startsWith(p.toLowerCase())
    );
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [language]);

  // Changes App UI language cleanly for ANY Indian or Global language
  const setLanguage = (lang: string) => {
    const clean = lang.trim();
    if (!clean) return;
    setLanguageState(clean);
    safeWriteStorage(UI_LANG_STORAGE_KEY, clean);
  };

  // Changes AI reply language; NEVER changes App UI language unless explicitly requested
  const selectAnyLanguage = (langName: string, options?: { updateAppUi?: boolean }) => {
    const clean = langName.trim() || 'Hindi';
    setAiLanguageState(clean);
    safeWriteStorage(AI_LANG_STORAGE_KEY, clean);

    if (options?.updateAppUi) {
      setLanguageState(clean);
      safeWriteStorage(UI_LANG_STORAGE_KEY, clean);
    }
  };

  const t = (key: string) => {
    const fullDict = (translations as Record<string, Record<string, string>>)[language as Language];
    if (fullDict && fullDict[key]) return fullDict[key];

    const extendedDict = EXTENDED_UI_PACKS[language];
    if (extendedDict && extendedDict[key]) return extendedDict[key]!;

    if (HINDI_SCRIPT_FALLBACK_SET.has(language) && translations.Hindi?.[key]) {
      return translations.Hindi[key];
    }

    return translations.English[key] || key;
  };

  const selectedLanguageMeta = getLanguageMeta(aiLanguage);
  const uiLanguageMeta = getLanguageMeta(language);
  const isFullUiLanguage = FULL_UI_LANGUAGE_NAMES.has(aiLanguage) || Boolean(EXTENDED_UI_PACKS[aiLanguage]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        aiLanguage,
        selectedLanguageMeta,
        uiLanguageMeta,
        isFullUiLanguage,
        setLanguage,
        selectAnyLanguage,
        t,
      }}
    >
      <GlobalUiTranslator language={language} />
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
