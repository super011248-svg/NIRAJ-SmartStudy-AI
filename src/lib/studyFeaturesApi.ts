export interface StudySourceLink {
  title: string;
  url: string;
}

export interface StudyMcqItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface WeakAreaCoachSegment {
  id: string;
  stage: string;
  title: string;
  bulletSummary: string;
  spokenScript: string;
  estimatedSec: number;
}

export interface WeakAreaCoachResult {
  topic: string;
  subject: string;
  language: string;
  headline: string;
  totalEstimatedSec: number;
  segments: WeakAreaCoachSegment[];
  retryQuiz: StudyMcqItem[];
  flashcardHint: {
    front: string;
    frontHi: string;
    back: string;
    backHi: string;
    example: string;
  };
}

export interface SnapDiagramNode {
  id: string;
  label: string;
  note: string;
  level: 0 | 1 | 2;
  parentId?: string;
}

export interface SnapTranslatedTerm {
  term: string;
  translated: string;
  meaning: string;
}

export interface SnapToStudyResult {
  title: string;
  subject: string;
  language: string;
  targetLanguage: string;
  summary: string;
  keyPoints: string[];
  diagramTitle: string;
  diagramNodes: SnapDiagramNode[];
  translatedTerms: SnapTranslatedTerm[];
  quickQuiz: StudyMcqItem[];
}

export interface DailyBriefSegment {
  id: string;
  category: string;
  title: string;
  bulletSummary: string;
  spokenScript: string;
}

export interface DailyAudioBriefResult {
  dateKey: string;
  dateDisplay: string;
  language: string;
  headline: string;
  segments: DailyBriefSegment[];
  sources: StudySourceLink[];
  mcqs: StudyMcqItem[];
  isLiveGrounded: boolean;
  quotaFallback: boolean;
  fallbackNotice?: string;
  volatile: true;
  fetchedAt: string;
}

export interface MindMapNode {
  id: string;
  label: string;
  labelHi: string;
  level: 0 | 1 | 2;
  parentId?: string;
  summary: string;
  summaryHi: string;
  realWorldExample: string;
  formula?: string;
}

export interface MindMapEdge {
  from: string;
  to: string;
  relationLabel: string;
}

export interface MindMapResult {
  title: string;
  subject: string;
  language: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
}

export interface GeneratedFlashcardDraft {
  front: string;
  frontHi: string;
  back: string;
  backHi: string;
  definition: string;
  definitionHi: string;
  example: string;
  hint: string;
  subject: string;
}

export interface VivaTurnInput {
  role: 'examiner' | 'student';
  text: string;
}

export interface VivaRubricScorecard {
  overallScore: number;
  levelLabel: 'Strong' | 'Developing' | 'Needs Practice';
  criteria: Array<{
    key: 'clarity' | 'accuracy' | 'vocabulary' | 'confidence';
    label: string;
    score: number;
    level: 'Strong' | 'Developing' | 'Needs Practice';
    feedback: string;
  }>;
  strengths: string[];
  improvements: string[];
  weakTopics: string[];
  recapScript: string;
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status}).`);
  }
  return data as T;
}

export function fetchWeakAreaCoach(params: {
  topic: string;
  subject: string;
  missedQuestions: Array<{ question: string; studentAnswer?: string; correctAnswer: string; explanation?: string }>;
  language?: string;
}): Promise<WeakAreaCoachResult> {
  return postJson<WeakAreaCoachResult>('/api/study/weak-area-coach', params);
}

export function fetchSnapToStudy(params: {
  imageDataUrl: string;
  language?: string;
  targetLanguage?: string;
}): Promise<SnapToStudyResult> {
  return postJson<SnapToStudyResult>('/api/study/snap-solve', params);
}

export function fetchDailyAudioBrief(params: { language?: string }): Promise<DailyAudioBriefResult> {
  return postJson<DailyAudioBriefResult>('/api/study/daily-brief', params);
}

export function fetchInteractiveMindMap(params: {
  sourceText: string;
  topic?: string;
  language?: string;
}): Promise<MindMapResult> {
  return postJson<MindMapResult>('/api/study/mind-map', params);
}

export function fetchAutoFlashcards(params: {
  sourceText: string;
  subject?: string;
  sourceType?: string;
  volatile?: boolean;
  count?: number;
}): Promise<{ cards: GeneratedFlashcardDraft[]; blockedVolatile: boolean; reason?: string }> {
  return postJson('/api/study/generate-flashcards', params);
}

export function fetchVivaTurn(params: {
  mode: 'viva' | 'interview' | 'speaking';
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  language: string;
  withHints: boolean;
  history: VivaTurnInput[];
  studentAnswer?: string;
}): Promise<{
  examinerReply: string;
  instantFeedback: string;
  translatedHint: string;
  questionNumber: number;
}> {
  return postJson('/api/study/viva-turn', params);
}

export function fetchVivaScorecard(params: {
  mode: 'viva' | 'interview' | 'speaking';
  topic: string;
  difficulty: string;
  language: string;
  transcript: VivaTurnInput[];
}): Promise<VivaRubricScorecard> {
  return postJson<VivaRubricScorecard>('/api/study/viva-scorecard', params);
}
