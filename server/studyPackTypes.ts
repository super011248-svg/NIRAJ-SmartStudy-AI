import type {
  BookPdfDiagram,
  BookPdfMcq,
  BookPdfMindMap,
} from "./bookPdfLibrary.ts";

export interface CuratedChapterPack {
  classId: string;
  subjectKey: string;
  part?: number;
  chapterNumber: number;
  title: string;
  titleHi: string;
  topic: string;
  topicHi: string;
  subBook?: string;
  keywords: string[];
  krutidevHints?: string[];
  aiSummary: string;
  mindMap: BookPdfMindMap;
  diagrams: BookPdfDiagram[];
  mcqs: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    topic?: string;
  }>;
}

export function buildMindMap(
  centerTitle: string,
  subtitle: string,
  branches: Array<{ title: string; color: string; points: string[] }>
): BookPdfMindMap {
  return { centerTitle, subtitle, branches };
}

export function buildConceptDiagram(
  title: string,
  caption: string,
  centerLabel: string,
  nodes: [string, string, string, string]
): BookPdfDiagram {
  return {
    title,
    caption,
    width: 600,
    height: 360,
    shapes: [
      { type: "rect", x: 195, y: 145, width: 210, height: 64, fill: "#dbeafe", stroke: "#2563eb", strokeWidth: 2 },
      { type: "label", x: 300, y: 182, text: centerLabel.slice(0, 34), fill: "#0f172a", fontSize: 13 },

      { type: "rect", x: 30, y: 28, width: 200, height: 54, fill: "#dcfce7", stroke: "#059669", strokeWidth: 2 },
      { type: "label", x: 130, y: 60, text: nodes[0].slice(0, 32), fill: "#064e3b", fontSize: 12 },
      { type: "arrow", x1: 210, y1: 145, x2: 145, y2: 86, stroke: "#059669", strokeWidth: 2 },

      { type: "rect", x: 370, y: 28, width: 200, height: 54, fill: "#fef3c7", stroke: "#d97706", strokeWidth: 2 },
      { type: "label", x: 470, y: 60, text: nodes[1].slice(0, 32), fill: "#78350f", fontSize: 12 },
      { type: "arrow", x1: 390, y1: 145, x2: 455, y2: 86, stroke: "#d97706", strokeWidth: 2 },

      { type: "rect", x: 30, y: 274, width: 200, height: 54, fill: "#ede9fe", stroke: "#7c3aed", strokeWidth: 2 },
      { type: "label", x: 130, y: 306, text: nodes[2].slice(0, 32), fill: "#4c1d95", fontSize: 12 },
      { type: "arrow", x1: 210, y1: 209, x2: 145, y2: 270, stroke: "#7c3aed", strokeWidth: 2 },

      { type: "rect", x: 370, y: 274, width: 200, height: 54, fill: "#cffafe", stroke: "#0891b2", strokeWidth: 2 },
      { type: "label", x: 470, y: 306, text: nodes[3].slice(0, 32), fill: "#164e63", fontSize: 12 },
      { type: "arrow", x1: 390, y1: 209, x2: 455, y2: 270, stroke: "#0891b2", strokeWidth: 2 },
    ],
  };
}

export function hydrateMcqsFromPack(
  entryId: string,
  subjectKey: string,
  classId: string,
  chapterTitle: string,
  rawMcqs: CuratedChapterPack["mcqs"]
): BookPdfMcq[] {
  return rawMcqs.map((q, idx) => ({
    id: `bkq_${entryId}_${idx + 1}`,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    topic: q.topic || chapterTitle,
    subject: subjectKey,
    chapter: chapterTitle,
    classId,
  }));
}
