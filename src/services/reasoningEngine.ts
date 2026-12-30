/**
 * NIRAJ SMARTSTUDY AI
 * ADVANCED HYBRID INTELLIGENCE SYSTEM
 * SMART REASONING ENGINE v1.0
 *
 * Purpose:
 * Understand → Plan → Solve → Verify → Teach
 *
 * Connect this engine to your existing Gemini/native AI adapter.
 */

export type ReasoningResult = {
  understoodQuestion: string;
  subject: string;
  method: string;
  solution: string;
  finalAnswer: string;
  verification: string;
  confidence: number;
  needsClarification: boolean;
};

export type AIProvider = (
  systemPrompt: string,
  userPrompt: string
) => Promise<string>;

export const NIRAJ_REASONING_PROMPT = `You are NIRAJ SMART AI, an advanced educational reasoning engine.
Your job is not to behave like a normal chatbot.
Your job is to help students understand and solve problems.

Follow this workflow:

1. UNDERSTAND
   Identify the actual question and user intent.

2. CLASSIFY
   Identify subject, topic, class level and question type.

3. PLAN
   Select the appropriate mathematical, scientific,
   logical or language-solving method.

4. SOLVE
   Solve the problem carefully using valid rules,
   formulas, facts and calculations.

5. VERIFY
   Independently check the result.
   Check units, calculations, assumptions and consistency.

6. TEACH
   Explain the important solution steps in simple
   language suitable for the student's class level.

7. FINAL ANSWER
   Give a clear and direct answer.

IMPORTANT RULES:
- Never invent facts, formulas or references.
- Never pretend that an unverified answer is verified.
- If information is missing, ask for clarification.
- For mathematics, show formulas and calculations.
- For science, explain the underlying concepts.
- For coding, check logic and possible errors.
- For languages, respect grammar and context.
- Explain mistakes politely.
- Do not expose private internal reasoning.
- Provide a concise, student-friendly solution outline.

Return valid JSON only:
{
  "understoodQuestion": "",
  "subject": "",
  "method": "",
  "solution": "",
  "finalAnswer": "",
  "verification": "",
  "confidence": 0,
  "needsClarification": false
}`;

function extractJsonObject(rawResponse: string): string {
  const cleaned = String(rawResponse || "")
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  if (cleaned.startsWith("{") && cleaned.endsWith("}")) {
    return cleaned;
  }

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return cleaned.slice(start, end + 1);
  }

  return cleaned;
}

export async function nirajReasoningEngine(
  question: string,
  classLevel: string,
  language: string,
  generateAI: AIProvider
): Promise<ReasoningResult> {
  const trimmedQuestion = String(question || "").trim();
  if (!trimmedQuestion) {
    throw new Error("Question cannot be empty.");
  }

  const safeClassLevel = String(classLevel || "Not specified").trim();
  const safeLanguage = String(language || "Hindi").trim();

  const userPrompt = `STUDENT QUESTION:
${trimmedQuestion}

STUDENT CLASS:
${safeClassLevel}

RESPONSE LANGUAGE:
${safeLanguage}

Solve this educational problem using the
NIRAJ SMART AI reasoning workflow.
Adapt the explanation to the student's level.
Verify the final answer before responding.`;

  const rawResponse = await generateAI(NIRAJ_REASONING_PROMPT, userPrompt);

  // Safely parse the AI response
  const jsonText = extractJsonObject(rawResponse);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid AI response: unable to parse JSON output.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid AI response: expected a JSON object.");
  }

  const result = parsed as ReasoningResult;

  // Validate important output fields
  const requiredFields = [
    "understoodQuestion",
    "subject",
    "method",
    "solution",
    "finalAnswer",
    "verification",
  ] as const;

  for (const field of requiredFields) {
    if (typeof result[field] !== "string") {
      throw new Error(`Invalid AI response: ${field}`);
    }
  }

  if (
    typeof result.confidence !== "number" ||
    !Number.isFinite(result.confidence) ||
    result.confidence < 0 ||
    result.confidence > 100
  ) {
    throw new Error("Invalid confidence score.");
  }

  if (typeof result.needsClarification !== "boolean") {
    throw new Error("Invalid clarification status.");
  }

  return result;
}
