export interface CoTParsedResponse {
  thoughts: string[];
  answer: string;
  rawText: string;
}

export function parseCoTResponse(rawText: string): CoTParsedResponse {
  const text = String(rawText || '').trim();
  const thoughts: string[] = [];
  
  // Extract all <thought>...</thought> or <thinking>...</thinking> blocks
  const thoughtRegex = /<(?:thought|thinking)>([\s\S]*?)<\/(?:thought|thinking)>/gi;
  let match: RegExpExecArray | null;
  while ((match = thoughtRegex.exec(text)) !== null) {
    if (match[1] && match[1].trim()) {
      thoughts.push(match[1].trim());
    }
  }

  // Extract <answer>...</answer> block if present
  let answer = text;
  const answerMatch = /<answer>([\s\S]*?)<\/answer>/i.exec(text);
  if (answerMatch && answerMatch[1]) {
    answer = answerMatch[1].trim();
  } else {
    // Fallback: strip out thought tags if answer tag wasn't explicitly closed
    answer = text.replace(thoughtRegex, '').replace(/<\/?(?:answer|thought|thinking)>/gi, '').trim();
  }

  // If no thoughts extracted via tags, split by logical reasoning markers if present
  if (thoughts.length === 0) {
    if (text.includes('Step 1') || text.includes('1.') || text.includes('Reasoning:')) {
      const lines = text.split('\n');
      const stepLines: string[] = [];
      const finalLines: string[] = [];
      for (const line of lines) {
        if (/^(step\s*\d|reasoning|analysis|\d+\.)/i.test(line.trim())) {
          stepLines.push(line.trim());
        } else {
          finalLines.push(line);
        }
      }
      if (stepLines.length > 0) {
        thoughts.push(stepLines.join(' '));
        if (finalLines.length > 0) {
          answer = finalLines.join('\n').trim();
        }
      }
    }
  }

  return {
    thoughts,
    answer: answer || text,
    rawText: text,
  };
}

export function buildCoTPrompt(question: string, language = 'Hindi'): string {
  return [
    `You are NIRAJ SmartStudy AI, an expert educational tutor.`,
    `When answering the student's question, you must first reason step-by-step inside <thought>...</thought> XML tags, and then provide your final concise, student-friendly response inside <answer>...</answer> XML tags.`,
    `Language: ${language}.`,
    ``,
    `Question: ${question}`,
    ``,
    `<thought>`,
    `1. Analyze the core concept or formula required.`,
    `2. Break down the explanation into logical steps.`,
    `3. Verify clarity and simplicity for students.`,
    `</thought>`,
    `<answer>`,
    `[Provide clear, polite student-friendly explanation here]`,
    `</answer>`,
  ].join('\n');
}
