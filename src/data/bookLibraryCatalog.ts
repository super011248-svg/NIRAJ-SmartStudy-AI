import {
  NCERT_CLASS_1_12_BANK,
  type NcertClassBand,
  type NcertParibhashaItem,
} from './ncertClass1to12Bank';
import {
  CLASS_12_DRIVE_PDFS,
  type Class12DrivePdf,
} from './class12DrivePdfs';
import { buildClass6PoorviChapters } from './class6PoorviEnglish';
import { buildClass12FlamingoChapters } from './class12FlamingoEnglish';

import {
  getSubBooksFor as getNcertSubBooksFor,
  type SubBookMeta,
} from './ncertLibraryStructure';
import { getOfflinePhysicsCh1Mcqs } from '../knowledge/bookBrain';

export type { SubBookMeta };
export type LibraryClassId = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12';
export type QuizClassId = '1-5' | LibraryClassId;
export type LibraryMedium = 'hindi' | 'english';
export type LibraryStream = 'general' | 'science_pcm' | 'science_pcb' | 'commerce' | 'arts';

export interface LibraryClassMeta {
  id: LibraryClassId;
  label: string;
  labelHi: string;
  stage: string;
  stageHi: string;
  boardHint: string;
  boardHintHi: string;
  ncertBand: NcertClassBand;
  accent: string;
  hasStreams: boolean;
}

export interface QuizClassMeta {
  id: QuizClassId;
  label: string;
  labelHi: string;
  stage: string;
  stageHi: string;
  ncertBand: NcertClassBand;
  isLibraryBacked: boolean;
}

export interface LibraryMcq {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject: string;
  chapter: string;
  paribhasha?: string;
  keyPoints?: string[];
  formulaOrRule?: string;
  example?: string;
  examTip?: string;
}

export interface LibraryChapter {
  id: string;
  chapterNo: number;
  title: string;
  titleHi: string;
  bookNotes: string;
  bookNotesHi: string;
  solutionTitle: string;
  solutionTitleHi: string;
  solutionBody: string;
  solutionBodyHi: string;
  keyPoints: string[];
  keyPointsHi: string[];
  formulaOrRule?: string;
  example?: string;
  exampleHi?: string;
  examTip?: string;
  examTipHi?: string;
  mcqs: LibraryMcq[];
  isCustom?: boolean;
  customEntryId?: string;
}

export interface LibraryBook {
  id: string;
  classId: LibraryClassId;
  medium: LibraryMedium;
  stream: LibraryStream;
  subjectKey: string;
  subject: string;
  subjectHi: string;
  bookTitle: string;
  bookTitleHi: string;
  board: string;
  accent: string;
  chapters: LibraryChapter[];
  pdfResources: Class12DrivePdf[];
  contentStatus: 'populated' | 'ready';
}

export interface CustomLibraryEntry {
  id: string;
  classId: LibraryClassId;
  medium: LibraryMedium;
  subjectKey: string;
  chapterNo: number;
  title: string;
  bookNotes: string;
  solutionBody: string;
  keyPointsText?: string;
  createdAt: string;
}

export interface LastReadInfo {
  classId: LibraryClassId;
  medium: LibraryMedium;
  subjectKey: string;
  chapterId?: string;
  bookTitle: string;
  chapterTitle: string;
  updatedAt: string;
}

export const LIBRARY_CLASSES: LibraryClassMeta[] = [
  {
    id: '1',
    label: 'Class 1',
    labelHi: 'कक्षा 1',
    stage: 'Primary Foundation',
    stageHi: 'प्राथमिक स्तर',
    boardHint: 'NCERT · Hindi, English, Maths',
    boardHintHi: 'NCERT · हिंदी, अंग्रेज़ी, गणित',
    ncertBand: '1-2',
    accent: 'from-pink-500 to-rose-500',
    hasStreams: false,
  },
  {
    id: '2',
    label: 'Class 2',
    labelHi: 'कक्षा 2',
    stage: 'Primary Foundation',
    stageHi: 'प्राथमिक स्तर',
    boardHint: 'NCERT · Hindi, English, Maths',
    boardHintHi: 'NCERT · हिंदी, अंग्रेज़ी, गणित',
    ncertBand: '1-2',
    accent: 'from-fuchsia-500 to-pink-600',
    hasStreams: false,
  },
  {
    id: '3',
    label: 'Class 3',
    labelHi: 'कक्षा 3',
    stage: 'Primary Stage',
    stageHi: 'प्राथमिक कक्षा',
    boardHint: 'NCERT · Hindi, English, Maths, EVS',
    boardHintHi: 'NCERT · हिंदी, अंग्रेज़ी, गणित, EVS',
    ncertBand: '3-5',
    accent: 'from-emerald-500 to-green-600',
    hasStreams: false,
  },
  {
    id: '4',
    label: 'Class 4',
    labelHi: 'कक्षा 4',
    stage: 'Primary Stage',
    stageHi: 'प्राथमिक कक्षा',
    boardHint: 'NCERT · Hindi, English, Maths, EVS',
    boardHintHi: 'NCERT · हिंदी, अंग्रेज़ी, गणित, EVS',
    ncertBand: '3-5',
    accent: 'from-lime-500 to-emerald-600',
    hasStreams: false,
  },
  {
    id: '5',
    label: 'Class 5',
    labelHi: 'कक्षा 5',
    stage: 'Primary Stage',
    stageHi: 'प्राथमिक बोर्ड आधार',
    boardHint: 'NCERT · Hindi, English, Maths, EVS',
    boardHintHi: 'NCERT · हिंदी, अंग्रेज़ी, गणित, EVS',
    ncertBand: '3-5',
    accent: 'from-orange-400 to-amber-600',
    hasStreams: false,
  },
  {
    id: '6',
    label: 'Class 6',
    labelHi: 'कक्षा 6',
    stage: 'Middle Foundation',
    stageHi: 'जूनियर आधार',
    boardHint: 'NCERT · Hindi & English',
    boardHintHi: 'NCERT · हिंदी व अंग्रेज़ी',
    ncertBand: '6-8',
    accent: 'from-sky-500 to-blue-600',
    hasStreams: false,
  },
  {
    id: '7',
    label: 'Class 7',
    labelHi: 'कक्षा 7',
    stage: 'Middle Foundation',
    stageHi: 'जूनियर माध्यमिक',
    boardHint: 'NCERT · Hindi & English',
    boardHintHi: 'NCERT · हिंदी व अंग्रेज़ी',
    ncertBand: '6-8',
    accent: 'from-cyan-500 to-teal-600',
    hasStreams: false,
  },
  {
    id: '8',
    label: 'Class 8',
    labelHi: 'कक्षा 8',
    stage: 'Middle Board Prep',
    stageHi: 'माध्यमिक तैयारी',
    boardHint: 'NCERT · Hindi & English',
    boardHintHi: 'NCERT · हिंदी व अंग्रेज़ी',
    ncertBand: '6-8',
    accent: 'from-teal-500 to-emerald-600',
    hasStreams: false,
  },
  {
    id: '9',
    label: 'Class 9',
    labelHi: 'कक्षा 9',
    stage: 'High School Base',
    stageHi: 'हाई स्कूल आधार',
    boardHint: 'NCERT / UP Board Base',
    boardHintHi: 'NCERT / UP बोर्ड आधार',
    ncertBand: '9-10',
    accent: 'from-indigo-500 to-blue-700',
    hasStreams: false,
  },
  {
    id: '10',
    label: 'Class 10',
    labelHi: 'कक्षा 10',
    stage: 'Board Exam',
    stageHi: 'बोर्ड परीक्षा',
    boardHint: 'NCERT / UP / CBSE Board',
    boardHintHi: 'NCERT / UP / CBSE बोर्ड',
    ncertBand: '9-10',
    accent: 'from-violet-500 to-indigo-600',
    hasStreams: false,
  },
  {
    id: '11',
    label: 'Class 11',
    labelHi: 'कक्षा 11',
    stage: 'Senior Secondary',
    stageHi: 'इंटरमीडिएट प्रथम वर्ष',
    boardHint: 'PCM · PCB · Commerce · Arts',
    boardHintHi: 'PCM · PCB · कॉमर्स · कला',
    ncertBand: '11-12',
    accent: 'from-amber-500 to-orange-600',
    hasStreams: true,
  },
  {
    id: '12',
    label: 'Class 12',
    labelHi: 'कक्षा 12',
    stage: 'Senior Board + PDFs',
    stageHi: 'बोर्ड + 42 PDF बैंक',
    boardHint: 'UP Board 2027 PDFs · NCERT',
    boardHintHi: 'UP बोर्ड 2027 PDF · NCERT',
    ncertBand: '11-12',
    accent: 'from-rose-500 to-red-600',
    hasStreams: true,
  },
];

export const QUIZ_CLASS_OPTIONS: QuizClassMeta[] = [
  {
    id: '1-5',
    label: 'Class 1–5',
    labelHi: 'कक्षा 1–5',
    stage: 'Primary Foundation',
    stageHi: 'प्राथमिक स्तर',
    ncertBand: '3-5',
    isLibraryBacked: false,
  },
  ...LIBRARY_CLASSES.map((c) => ({
    id: c.id as QuizClassId,
    label: c.label,
    labelHi: c.labelHi,
    stage: c.stage,
    stageHi: c.stageHi,
    ncertBand: c.ncertBand,
    isLibraryBacked: true,
  })),
];

export const LIBRARY_STREAMS: Array<{
  id: LibraryStream | 'all';
  label: string;
  labelHi: string;
}> = [
  { id: 'all', label: 'All Streams', labelHi: 'सभी स्ट्रीम' },
  { id: 'science_pcm', label: 'Science (PCM)', labelHi: 'विज्ञान (PCM)' },
  { id: 'science_pcb', label: 'Science (PCB)', labelHi: 'विज्ञान (PCB)' },
  { id: 'commerce', label: 'Commerce', labelHi: 'कॉमर्स (वाणिज्य)' },
  { id: 'arts', label: 'Arts / Humanities', labelHi: 'कला / मानविकी' },
];

export const PRIMARY_CLASS_1_5_SUBJECTS: Array<{
  subjectKey: string;
  subject: string;
  subjectHi: string;
}> = [
  { subjectKey: 'math', subject: 'Mathematics', subjectHi: 'गणित' },
  { subjectKey: 'evs', subject: 'EVS (Our Surroundings)', subjectHi: 'पर्यावरण अध्ययन (EVS)' },
  { subjectKey: 'hindi', subject: 'Hindi', subjectHi: 'हिंदी' },
  { subjectKey: 'english', subject: 'English', subjectHi: 'अंग्रेज़ी' },
  { subjectKey: 'gk', subject: 'General Knowledge', subjectHi: 'सामान्य ज्ञान (GK)' },
];

interface SubjectTemplate {
  subjectKey: string;
  subject: string;
  subjectHi: string;
  bookTitle: string;
  bookTitleHi: string;
  stream: LibraryStream;
  accent: string;
  ncertMatchers: string[];
  pdfSubject?: Class12DrivePdf['subject'];
}

const PRIMARY_SUBJECTS: SubjectTemplate[] = [
  {
    subjectKey: 'hindi',
    subject: 'Hindi',
    subjectHi: 'हिंदी',
    bookTitle: 'Sarangi / Rimjhim Hindi',
    bookTitleHi: 'सारंगी / रिमझिम हिंदी',
    stream: 'general',
    accent: 'from-amber-400 to-yellow-500',
    ncertMatchers: ['hindi'],
  },
  {
    subjectKey: 'english',
    subject: 'English',
    subjectHi: 'English',
    bookTitle: 'Mridang / Santoor / Marigold',
    bookTitleHi: 'अंग्रेज़ी पाठ्यपुस्तक',
    stream: 'general',
    accent: 'from-sky-400 to-blue-600',
    ncertMatchers: ['english'],
  },
  {
    subjectKey: 'math',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    bookTitle: 'Joyful Mathematics / Maths Mela',
    bookTitleHi: 'आनंदमय गणित / गणित मेला',
    stream: 'general',
    accent: 'from-indigo-500 to-violet-600',
    ncertMatchers: ['math'],
  },
  {
    subjectKey: 'evs',
    subject: 'EVS (Our Wondrous World)',
    subjectHi: 'पर्यावरण अध्ययन (EVS)',
    bookTitle: 'Our Wondrous World / Looking Around',
    bookTitleHi: 'हमारा अद्भुत संसार / आसपास',
    stream: 'general',
    accent: 'from-emerald-500 to-teal-600',
    ncertMatchers: ['evs', 'science', 'environment'],
  },
];

const MIDDLE_SUBJECTS: SubjectTemplate[] = [
  {
    subjectKey: 'hindi',
    subject: 'Hindi',
    subjectHi: 'हिंदी',
    bookTitle: 'Hindi Textbook & Grammar',
    bookTitleHi: 'हिंदी पाठ्यपुस्तक एवं व्याकरण',
    stream: 'general',
    accent: 'from-amber-400 to-yellow-500',
    ncertMatchers: ['hindi'],
  },
  {
    subjectKey: 'english',
    subject: 'English',
    subjectHi: 'English',
    bookTitle: 'English Reader & Grammar',
    bookTitleHi: 'अंग्रेज़ी रीडर एवं ग्रामर',
    stream: 'general',
    accent: 'from-emerald-400 to-teal-500',
    ncertMatchers: ['english'],
  },
  {
    subjectKey: 'mathematics',
    subject: 'Mathematics',
    subjectHi: 'गणित (Mathematics)',
    bookTitle: 'Mathematics Textbook',
    bookTitleHi: 'गणित पाठ्यपुस्तक',
    stream: 'general',
    accent: 'from-blue-500 to-indigo-600',
    ncertMatchers: ['math', 'mathematics'],
  },
  {
    subjectKey: 'science',
    subject: 'Science',
    subjectHi: 'विज्ञान (Science)',
    bookTitle: 'Science Textbook',
    bookTitleHi: 'विज्ञान पाठ्यपुस्तक',
    stream: 'general',
    accent: 'from-teal-500 to-emerald-600',
    ncertMatchers: ['science'],
  },
  {
    subjectKey: 'social_science',
    subject: 'Social Science (SST)',
    subjectHi: 'सामाजिक विज्ञान (SST)',
    bookTitle: 'History, Geography & Polity',
    bookTitleHi: 'इतिहास, भूगोल व नागरिक शास्त्र',
    stream: 'general',
    accent: 'from-emerald-500 to-green-600',
    ncertMatchers: ['social science', 'history', 'geography', 'polity'],
  },
  {
    subjectKey: 'sanskrit',
    subject: 'Sanskrit',
    subjectHi: 'संस्कृत',
    bookTitle: 'Sanskrit Reader & Vyakaran',
    bookTitleHi: 'संस्कृत पाठ्यपुस्तक एवं व्याकरण',
    stream: 'general',
    accent: 'from-purple-500 to-fuchsia-600',
    ncertMatchers: ['sanskrit'],
  },
  {
    subjectKey: 'computer',
    subject: 'Computer',
    subjectHi: 'कंप्यूटर (Computer)',
    bookTitle: 'Computer Basics & IT',
    bookTitleHi: 'कंप्यूटर एवं सूचना तकनीक',
    stream: 'general',
    accent: 'from-amber-400 to-orange-500',
    ncertMatchers: ['computer'],
  },
  {
    subjectKey: 'physical_education',
    subject: 'Physical Education (PE)',
    subjectHi: 'शारीरिक शिक्षा (PE)',
    bookTitle: 'Health & Physical Education',
    bookTitleHi: 'स्वास्थ्य एवं शारीरिक शिक्षा',
    stream: 'general',
    accent: 'from-sky-500 to-blue-600',
    ncertMatchers: ['physical education'],
  },
];

const HIGH_SCHOOL_SUBJECTS: SubjectTemplate[] = [
  {
    subjectKey: 'mathematics',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    bookTitle: 'Board Mathematics',
    bookTitleHi: 'बोर्ड गणित पाठ्यपुस्तक',
    stream: 'general',
    accent: 'from-blue-500 to-indigo-600',
    ncertMatchers: ['math', 'mathematics'],
  },
  {
    subjectKey: 'science',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    bookTitle: 'Physics, Chemistry & Biology',
    bookTitleHi: 'भौतिक, रसायन एवं जीव विज्ञान',
    stream: 'general',
    accent: 'from-emerald-500 to-teal-600',
    ncertMatchers: ['science', 'physics', 'chemistry', 'biology'],
  },
  {
    subjectKey: 'social_science',
    subject: 'Social Science',
    subjectHi: 'सामाजिक विज्ञान',
    bookTitle: 'History, Civics, Geography & Eco',
    bookTitleHi: 'इतिहास, भूगोल, नागरिक शास्त्र व अर्थशास्त्र',
    stream: 'general',
    accent: 'from-amber-500 to-orange-600',
    ncertMatchers: ['social science', 'history', 'geography', 'polity', 'economics'],
  },
  {
    subjectKey: 'hindi',
    subject: 'Hindi',
    subjectHi: 'हिंदी',
    bookTitle: 'Hindi Sahitya & Vyakaran',
    bookTitleHi: 'हिंदी साहित्य एवं व्याकरण',
    stream: 'general',
    accent: 'from-rose-500 to-pink-600',
    ncertMatchers: ['hindi'],
  },
  {
    subjectKey: 'english',
    subject: 'English',
    subjectHi: 'अंग्रेज़ी',
    bookTitle: 'English Literature & Grammar',
    bookTitleHi: 'अंग्रेज़ी साहित्य एवं व्याकरण',
    stream: 'general',
    accent: 'from-sky-500 to-cyan-600',
    ncertMatchers: ['english'],
  },
  {
    subjectKey: 'computer',
    subject: 'Computer Science',
    subjectHi: 'कंप्यूटर विज्ञान',
    bookTitle: 'Computer Applications',
    bookTitleHi: 'कंप्यूटर अनुप्रयोग',
    stream: 'general',
    accent: 'from-slate-600 to-slate-800',
    ncertMatchers: ['computer'],
  },
];

const SENIOR_SUBJECTS: SubjectTemplate[] = [
  {
    subjectKey: 'physics',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    bookTitle: 'Physics Part I & II',
    bookTitleHi: 'भौतिक विज्ञान भाग 1 व 2',
    stream: 'science_pcm',
    accent: 'from-blue-600 to-indigo-700',
    ncertMatchers: ['physics'],
    pdfSubject: 'Physics',
  },
  {
    subjectKey: 'chemistry',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    bookTitle: 'Chemistry Part I & II',
    bookTitleHi: 'रसायन विज्ञान भाग 1 व 2',
    stream: 'science_pcm',
    accent: 'from-emerald-600 to-teal-700',
    ncertMatchers: ['chemistry'],
    pdfSubject: 'Chemistry',
  },
  {
    subjectKey: 'mathematics',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    bookTitle: 'Mathematics Part I & II',
    bookTitleHi: 'गणित भाग 1 व 2',
    stream: 'science_pcm',
    accent: 'from-indigo-500 to-violet-700',
    ncertMatchers: ['math', 'mathematics'],
    pdfSubject: 'Mathematics',
  },
  {
    subjectKey: 'biology',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    bookTitle: 'Biology Textbook',
    bookTitleHi: 'जीव विज्ञान पाठ्यपुस्तक',
    stream: 'science_pcb',
    accent: 'from-green-600 to-emerald-700',
    ncertMatchers: ['biology'],
    pdfSubject: 'Biology',
  },
  {
    subjectKey: 'hindi',
    subject: 'Hindi',
    subjectHi: 'हिंदी',
    bookTitle: 'Samanya & Sahityik Hindi',
    bookTitleHi: 'सामान्य एवं साहित्यिक हिंदी',
    stream: 'general',
    accent: 'from-rose-500 to-red-600',
    ncertMatchers: ['hindi'],
    pdfSubject: 'Hindi',
  },
  {
    subjectKey: 'english',
    subject: 'English',
    subjectHi: 'अंग्रेज़ी',
    bookTitle: 'Flamingo, Vistas & Grammar',
    bookTitleHi: 'अंग्रेज़ी गद्य, पद्य एवं व्याकरण',
    stream: 'general',
    accent: 'from-sky-500 to-blue-600',
    ncertMatchers: ['english'],
    pdfSubject: 'English',
  },
  {
    subjectKey: 'economics',
    subject: 'Economics',
    subjectHi: 'अर्थशास्त्र',
    bookTitle: 'Micro & Macro Economics',
    bookTitleHi: 'व्यष्टि एवं समष्टि अर्थशास्त्र',
    stream: 'commerce',
    accent: 'from-amber-500 to-orange-600',
    ncertMatchers: ['economics'],
  },
  {
    subjectKey: 'accountancy',
    subject: 'Accountancy',
    subjectHi: 'लेखाशास्त्र',
    bookTitle: 'Accountancy Textbook',
    bookTitleHi: 'लेखाशास्त्र पाठ्यपुस्तक',
    stream: 'commerce',
    accent: 'from-yellow-600 to-amber-700',
    ncertMatchers: ['accountancy'],
  },
  {
    subjectKey: 'business_studies',
    subject: 'Business Studies',
    subjectHi: 'व्यवसाय अध्ययन',
    bookTitle: 'Business Studies',
    bookTitleHi: 'व्यवसाय अध्ययन पाठ्यपुस्तक',
    stream: 'commerce',
    accent: 'from-orange-500 to-amber-600',
    ncertMatchers: ['business'],
  },
  {
    subjectKey: 'history',
    subject: 'History',
    subjectHi: 'इतिहास',
    bookTitle: 'Themes in History',
    bookTitleHi: 'इतिहास के प्रमुख विषय',
    stream: 'arts',
    accent: 'from-stone-600 to-amber-800',
    ncertMatchers: ['history'],
  },
  {
    subjectKey: 'geography',
    subject: 'Geography',
    subjectHi: 'भूगोल',
    bookTitle: 'Physical & Human Geography',
    bookTitleHi: 'भौतिक एवं मानव भूगोल',
    stream: 'arts',
    accent: 'from-teal-600 to-cyan-700',
    ncertMatchers: ['geography'],
  },
  {
    subjectKey: 'political_science',
    subject: 'Political Science',
    subjectHi: 'राजनीति विज्ञान',
    bookTitle: 'Indian Constitution & World Politics',
    bookTitleHi: 'भारतीय संविधान एवं विश्व राजनीति',
    stream: 'arts',
    accent: 'from-purple-600 to-indigo-700',
    ncertMatchers: ['polity', 'political'],
  },
  {
    subjectKey: 'computer_science',
    subject: 'Computer Science',
    subjectHi: 'कंप्यूटर विज्ञान',
    bookTitle: 'Python & Computer Systems',
    bookTitleHi: 'पायथन एवं कंप्यूटर प्रणाली',
    stream: 'science_pcm',
    accent: 'from-slate-600 to-slate-800',
    ncertMatchers: ['computer'],
  },
  {
    subjectKey: 'psychology',
    subject: 'Psychology',
    subjectHi: 'मनोविज्ञान',
    bookTitle: 'NCERT Psychology (Manovigyan)',
    bookTitleHi: 'मनोविज्ञान (NCERT)',
    stream: 'arts',
    accent: 'from-pink-500 to-rose-600',
    ncertMatchers: ['psychology', 'manovigyan'],
  },
  {
    subjectKey: 'sociology',
    subject: 'Sociology',
    subjectHi: 'समाजशास्त्र',
    bookTitle: 'NCERT Sociology (Samajshastra)',
    bookTitleHi: 'समाजशास्त्र (NCERT)',
    stream: 'arts',
    accent: 'from-teal-600 to-cyan-700',
    ncertMatchers: ['sociology', 'samajshastra'],
  },
];

const CUSTOM_KEY = 'niraj_book_library_custom_v1';
const BOOKMARKS_KEY = 'niraj_book_library_bookmarks_v1';
const READ_KEY = 'niraj_book_library_read_v1';
const LAST_READ_KEY = 'niraj_book_library_last_read_v1';

export function isLibraryClassId(val: string | null | undefined): val is LibraryClassId {
  return (
    val === '1' ||
    val === '2' ||
    val === '3' ||
    val === '4' ||
    val === '5' ||
    val === '6' ||
    val === '7' ||
    val === '8' ||
    val === '9' ||
    val === '10' ||
    val === '11' ||
    val === '12'
  );
}

export function isQuizClassId(val: string | null | undefined): val is QuizClassId {
  return val === '1-5' || isLibraryClassId(val);
}

export function mapQuizClassToNcertBand(classId: QuizClassId): NcertClassBand {
  if (classId === '1-5') return '3-5';
  const found = LIBRARY_CLASSES.find((c) => c.id === classId);
  return found ? found.ncertBand : '9-10';
}

export function getSubBooksFor(classId: string, subjectKey: string): SubBookMeta[] {
  const direct = getNcertSubBooksFor(classId, subjectKey);
  if (direct.length > 0) return direct;
  const aliasMap: Record<string, string> = {
    math: 'maths',
    mathematics: 'maths',
    maths: 'maths',
    polity: 'pol_science',
    political_science: 'pol_science',
    business_studies: 'business',
    social_science: 'sst',
    computer_science: 'computer',
  };
  const mapped = aliasMap[subjectKey];
  if (mapped) {
    const byAlias = getNcertSubBooksFor(classId, mapped);
    if (byAlias.length > 0) return byAlias;
  }
  return [];
}

function getTemplatesForClass(classId: LibraryClassId): SubjectTemplate[] {
  if (classId === '1' || classId === '2') {
    return PRIMARY_SUBJECTS.filter((s) => s.subjectKey !== 'evs');
  }
  if (classId === '3' || classId === '4' || classId === '5') return PRIMARY_SUBJECTS;
  if (classId === '6' || classId === '7' || classId === '8') return MIDDLE_SUBJECTS;
  if (classId === '9' || classId === '10') return HIGH_SCHOOL_SUBJECTS;
  return SENIOR_SUBJECTS;
}

function toLibraryMcq(item: NcertParibhashaItem, medium: LibraryMedium): LibraryMcq {
  const isHi = medium === 'hindi';
  return {
    id: item.id,
    question: isHi ? item.questionHi || item.question : item.question,
    options: isHi && item.optionsHi?.length === 4 ? item.optionsHi : item.options,
    correctIndex: item.correctIndex,
    explanation: isHi ? item.explanationHi || item.explanation : item.explanation,
    subject: isHi ? item.subjectHi || item.subject : item.subject,
    chapter: isHi ? item.chapterHi || item.chapter : item.chapter,
    paribhasha: isHi ? item.paribhashaHi || item.paribhasha : item.paribhasha,
    keyPoints: isHi && item.keyPointsHi?.length ? item.keyPointsHi : item.keyPoints,
    formulaOrRule: item.formulaOrRule,
    example: isHi ? item.exampleHi || item.example : item.example,
    examTip: isHi ? item.examTipHi || item.examTip : item.examTip,
  };
}

function buildChaptersFromNcert(
  items: NcertParibhashaItem[],
  medium: LibraryMedium,
  classId: LibraryClassId,
  subjectKey: string
): LibraryChapter[] {
  const byChapter = new Map<string, NcertParibhashaItem[]>();
  for (const item of items) {
    const key = item.chapter.trim().toLowerCase();
    const list = byChapter.get(key) || [];
    list.push(item);
    byChapter.set(key, list);
  }
  const chapters: LibraryChapter[] = [];
  let idx = 1;
  for (const [chapKey, group] of byChapter.entries()) {
    const first = group[0];
    const safeSlug = chapKey.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `ch${idx}`;
    const enBookNotes = group
      .map((g, i) => `${i + 1}. ${g.chapter} — ${g.paribhasha}\n${g.keyPoints.map((k) => `• ${k}`).join('\n')}`)
      .join('\n\n');
    const hiBookNotes = group
      .map((g, i) => `${i + 1}. ${g.chapterHi} — ${g.paribhashaHi}\n${g.keyPointsHi.map((k) => `• ${k}`).join('\n')}`)
      .join('\n\n');
    const enSolutionBody = group
      .map(
        (g, i) =>
          `Q${i + 1}. ${g.question}\nAnswer: ${g.options[g.correctIndex]}\nSolution: ${g.explanation}${
            g.example ? `\nExample: ${g.example}` : ''
          }`
      )
      .join('\n\n');
    const hiSolutionBody = group
      .map(
        (g, i) =>
          `प्रश्न ${i + 1}. ${g.questionHi}\nसही उत्तर: ${g.optionsHi[g.correctIndex]}\nहल: ${g.explanationHi}${
            g.exampleHi ? `\nउदाहरण: ${g.exampleHi}` : ''
          }`
      )
      .join('\n\n');

    chapters.push({
      id: `lib_${classId}_${subjectKey}_${safeSlug}`,
      chapterNo: idx++,
      title: first.chapter,
      titleHi: first.chapterHi || first.chapter,
      bookNotes: enBookNotes,
      bookNotesHi: hiBookNotes,
      solutionTitle: `${first.chapter} — Verified Concept Solution`,
      solutionTitleHi: `${first.chapterHi || first.chapter} — सत्यापित कॉन्सेप्ट हल`,
      solutionBody: enSolutionBody,
      solutionBodyHi: hiSolutionBody,
      keyPoints: first.keyPoints || [],
      keyPointsHi: first.keyPointsHi || first.keyPoints || [],
      formulaOrRule: first.formulaOrRule,
      example: first.example,
      exampleHi: first.exampleHi,
      examTip: first.examTip,
      examTipHi: first.examTipHi,
      mcqs: group.map((g) => toLibraryMcq(g, medium)),
    });
  }
  return chapters;
}

export function loadCustomLibraryEntries(): CustomLibraryEntry[] {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomLibraryEntry(
  entry: Omit<CustomLibraryEntry, 'id' | 'createdAt'>
): CustomLibraryEntry {
  const full: CustomLibraryEntry = {
    ...entry,
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const next = [full, ...loadCustomLibraryEntries()];
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return full;
}

export function deleteCustomLibraryEntry(id: string): void {
  const next = loadCustomLibraryEntries().filter((e) => e.id !== id);
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function loadBookmarkedIds(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleBookmarkId(id: string): string[] {
  const current = new Set(loadBookmarkedIds());
  if (current.has(id)) current.delete(id);
  else current.add(id);
  const next = Array.from(current);
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadReadChapterIds(): string[] {
  try {
    const raw = localStorage.getItem(READ_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleReadChapterId(id: string): string[] {
  const current = new Set(loadReadChapterIds());
  if (current.has(id)) current.delete(id);
  else current.add(id);
  const next = Array.from(current);
  try {
    localStorage.setItem(READ_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function saveLastRead(info: Omit<LastReadInfo, 'updatedAt'>): void {
  try {
    const full: LastReadInfo = { ...info, updatedAt: new Date().toISOString() };
    localStorage.setItem(LAST_READ_KEY, JSON.stringify(full));
  } catch {
    // ignore
  }
}

export function loadLastRead(): LastReadInfo | null {
  try {
    const raw = localStorage.getItem(LAST_READ_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastReadInfo;
  } catch {
    return null;
  }
}

export function getBooksForClassAndMedium(
  classId: LibraryClassId,
  medium: LibraryMedium,
  stream?: LibraryStream | 'all'
): LibraryBook[] {
  const meta = LIBRARY_CLASSES.find((c) => c.id === classId) || LIBRARY_CLASSES[0];
  const templates = getTemplatesForClass(classId);

  const books: LibraryBook[] = templates.map((tpl) => ({
    id: `book_${classId}_${medium}_${tpl.subjectKey}`,
    classId,
    medium,
    stream: tpl.stream,
    subjectKey: tpl.subjectKey,
    subject: tpl.subject,
    subjectHi: tpl.subjectHi,
    bookTitle: tpl.bookTitle,
    bookTitleHi: tpl.bookTitleHi,
    board: 'NCERT / UP Board',
    accent: tpl.accent,
    chapters: [],
    pdfResources: [],
    contentStatus: 'ready',
  }));

  if (!meta.hasStreams || !stream || stream === 'all') {
    return books;
  }

  return books.filter((b) => {
    if (b.stream === 'general') return true;
    if (
      stream === 'science_pcb' &&
      (b.subjectKey === 'physics' || b.subjectKey === 'chemistry' || b.subjectKey === 'biology')
    ) {
      return true;
    }
    return b.stream === stream;
  });
}

export function getLibraryStats(classId: LibraryClassId, medium: LibraryMedium): {
  booksCount: number;
  chaptersCount: number;
  pdfsCount: number;
  mcqsCount: number;
} {
  const books = getBooksForClassAndMedium(classId, medium, 'all');
  const mcqsCount = getLibraryMcqs({ classId, medium }).length;
  return {
    booksCount: books.length,
    chaptersCount: 0,
    pdfsCount: 0,
    mcqsCount,
  };
}

export function getLibraryMcqs(params: {
  classId: LibraryClassId;
  medium: LibraryMedium;
  subjectKey?: string;
  subjectName?: string;
  chapterId?: string;
}): LibraryMcq[] {
  const subjectFilterKey = (params.subjectKey || '').trim().toLowerCase();
  const subjectFilterName = (params.subjectName || '').trim().toLowerCase();
  const matchesEnglish =
    (!subjectFilterKey && !subjectFilterName) ||
    subjectFilterKey === 'english' ||
    subjectFilterName.includes('english') ||
    subjectFilterName.includes('अंग्रेज');
  const matchesPhysics =
    (!subjectFilterKey && !subjectFilterName) ||
    subjectFilterKey === 'physics' ||
    subjectFilterName.includes('physics') ||
    subjectFilterName.includes('भौतिक');

  const out: LibraryMcq[] = [];

  if (matchesPhysics && params.classId === '12') {
    const ch1Matched =
      !params.chapterId ||
      params.chapterId === 'all' ||
      params.chapterId === 'book-bhautik-vigyan-12-bhag1-ch-01' ||
      params.chapterId === 'ch-01';
    if (ch1Matched) {
      out.push(...getOfflinePhysicsCh1Mcqs(params.medium));
    }
  }

  if (matchesEnglish) {
    let sourceChapters: LibraryChapter[] = [];
    if (params.classId === '6') {
      sourceChapters = buildClass6PoorviChapters(params.medium);
    } else if (params.classId === '12') {
      sourceChapters = buildClass12FlamingoChapters(params.medium);
    }

    for (const ch of sourceChapters) {
      if (params.chapterId && params.chapterId !== 'all' && ch.id !== params.chapterId) {
        continue;
      }
      out.push(...ch.mcqs);
    }
  }

  return out;
}
