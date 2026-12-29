export interface MathSolveResult {
  solved: boolean;
  explanation: string;
}

// Safe recursive-descent arithmetic evaluator (NO eval / NO new Function!)
// Supports: +, -, *, /, ×, ÷, ^ (right-associative, bounded exponent), unary +/-, parentheses, decimals.
class SafeArithmeticParser {
  private readonly src: string;
  private pos = 0;

  constructor(expr: string) {
    this.src = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  }

  private peek(): string {
    return this.src[this.pos] ?? '';
  }

  private consume(): string {
    return this.src[this.pos++] ?? '';
  }

  parse(): number {
    if (!this.src) throw new Error('Empty expression');
    const value = this.parseExpression();
    if (this.pos !== this.src.length) {
      throw new Error(`Unexpected token at ${this.pos}`);
    }
    if (!Number.isFinite(value)) {
      throw new Error('Result is not finite');
    }
    return value;
  }

  private parseExpression(): number {
    let left = this.parseTerm();
    while (this.peek() === '+' || this.peek() === '-') {
      const op = this.consume();
      const right = this.parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private parseTerm(): number {
    let left = this.parsePower();
    while (this.peek() === '*' || this.peek() === '/') {
      const op = this.consume();
      const right = this.parsePower();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  }

  private parsePower(): number {
    const base = this.parseUnary();
    if (this.peek() === '^') {
      this.consume();
      const exp = this.parsePower(); // right-associative
      if (Math.abs(exp) > 100) throw new Error('Exponent out of safe range');
      const res = Math.pow(base, exp);
      if (!Number.isFinite(res)) throw new Error('Power overflow');
      return res;
    }
    return base;
  }

  private parseUnary(): number {
    if (this.peek() === '+') {
      this.consume();
      return this.parseUnary();
    }
    if (this.peek() === '-') {
      this.consume();
      return -this.parseUnary();
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    if (this.peek() === '(') {
      this.consume();
      const inner = this.parseExpression();
      if (this.peek() !== ')') throw new Error('Missing closing parenthesis');
      this.consume();
      return inner;
    }
    const start = this.pos;
    let hasDot = false;
    while (/[0-9.]/.test(this.peek())) {
      if (this.peek() === '.') {
        if (hasDot) throw new Error('Invalid number');
        hasDot = true;
      }
      this.consume();
    }
    if (this.pos === start) throw new Error('Expected number');
    const num = Number(this.src.slice(start, this.pos));
    if (!Number.isFinite(num)) throw new Error('Invalid numeric value');
    return num;
  }
}

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(6)).toString();
}

export function solveMathDeterministically(query: string): MathSolveResult {
  const q = query.trim();

  // 1. Simple percentage calculation (e.g. "What is 25% of 200?" or "15% of 80")
  const percentMatch = q.match(/(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)/i);
  if (percentMatch) {
    const val = parseFloat(percentMatch[1]);
    const total = parseFloat(percentMatch[2]);
    const res = (val / 100) * total;
    return {
      solved: true,
      explanation: `Deterministic Calculation: ${val}% of ${total} = (${val} / 100) × ${total} = ${formatNumber(res)}`,
    };
  }

  // 2. Square root calculation (e.g. "sqrt(144)" or "square root of 81")
  const sqrtMatch = q.match(/^(?:what\s+is\s+)?(?:sqrt|square\s+root\s+of)\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?\s*\??$/i);
  if (sqrtMatch) {
    const n = parseFloat(sqrtMatch[1]);
    if (n >= 0 && Number.isFinite(n)) {
      return {
        solved: true,
        explanation: `Deterministic Calculation: √${n} = ${formatNumber(Math.sqrt(n))}`,
      };
    }
  }

  // 3. Safe arithmetic expression evaluation (supports trailing '=' or '?', optional natural prefix)
  const stripped = q
    .replace(/^(?:what\s+is|calculate|compute|evaluate|solve)\s+/i, '')
    .replace(/[=?]+$/g, '')
    .trim();

  if (
    stripped.length > 0 &&
    stripped.length <= 120 &&
    /^[\d\s+\-*/×÷^().]+$/.test(stripped) &&
    /[0-9]/.test(stripped) &&
    /[+\-*/×÷^]/.test(stripped)
  ) {
    try {
      const parser = new SafeArithmeticParser(stripped);
      const result = parser.parse();
      return {
        solved: true,
        explanation: `Calculated exact result: ${stripped} = ${formatNumber(result)}`,
      };
    } catch {
      return { solved: false, explanation: 'Could not compute arithmetic expression safely.' };
    }
  }

  return { solved: false, explanation: 'Requires symbolic or step-by-step calculus reasoning.' };
}
