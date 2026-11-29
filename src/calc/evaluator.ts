/**
 * Safe recursive-descent arithmetic expression evaluator.
 * Evaluates numeric expressions without eval(), Function(), or dynamic code execution.
 */

export interface EvaluationResult {
  value: number;
  normalized: string;
}

type Token =
  | { type: "number"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "%" | "^" }
  | { type: "paren"; value: "(" | ")" }
  | { type: "comma" };

const MAX_EXPRESSION_LENGTH = 512;
const MAX_RECURSION_DEPTH = 64;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: (x) => {
    if (x < 0) throw new Error("sqrt() requires a non-negative argument");
    return Math.sqrt(x);
  },
  abs: (x) => Math.abs(x),
  round: (x) => Math.round(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
};

const FUNCTION_ARITY: Record<string, { min: number; max: number }> = {
  sqrt: { min: 1, max: 1 },
  abs: { min: 1, max: 1 },
  round: { min: 1, max: 1 },
  floor: { min: 1, max: 1 },
  ceil: { min: 1, max: 1 },
  min: { min: 1, max: 32 },
  max: { min: 1, max: 32 },
};

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let end = i;
      let sawDot = false;
      while (end < input.length && (/[0-9]/.test(input[end]) || (input[end] === "." && !sawDot))) {
        if (input[end] === ".") sawDot = true;
        end++;
      }
      if (end < input.length && (input[end] === "e" || input[end] === "E")) {
        let expEnd = end + 1;
        if (expEnd < input.length && (input[expEnd] === "+" || input[expEnd] === "-")) {
          expEnd++;
        }
        const expDigitsStart = expEnd;
        while (expEnd < input.length && /[0-9]/.test(input[expEnd])) {
          expEnd++;
        }
        if (expEnd === expDigitsStart) {
          throw new Error(`Invalid exponent in number near position ${end}`);
        }
        end = expEnd;
      }

      const raw = input.slice(i, end);
      const value = Number(raw);
      if (!Number.isFinite(value) || raw === ".") {
        throw new Error(`Invalid number literal "${raw}"`);
      }
      tokens.push({ type: "number", value });
      i = end;
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let end = i + 1;
      while (end < input.length && /[a-zA-Z0-9_]/.test(input[end])) {
        end++;
      }
      tokens.push({ type: "ident", value: input.slice(i, end).toLowerCase() });
      i = end;
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "%" || ch === "^") {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i++;
      continue;
    }

    if (ch === ",") {
      tokens.push({ type: "comma" });
      i++;
      continue;
    }

    throw new Error(`Unexpected character "${ch}" at position ${i}`);
  }

  return tokens;
}

class Parser {
  private pos = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): number {
    if (this.tokens.length === 0) {
      throw new Error("Expression cannot be empty");
    }
    const result = this.parseExpression(0);
    if (this.pos < this.tokens.length) {
      throw new Error(`Unexpected token at index ${this.pos}`);
    }
    if (!Number.isFinite(result)) {
      throw new Error("Expression resulted in a non-finite number");
    }
    return result;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    const token = this.tokens[this.pos];
    if (!token) {
      throw new Error("Unexpected end of expression");
    }
    this.pos++;
    return token;
  }

  private checkDepth(depth: number): void {
    if (depth > MAX_RECURSION_DEPTH) {
      throw new Error("Expression nesting exceeds maximum allowed depth");
    }
  }

  private parseExpression(depth: number): number {
    this.checkDepth(depth);
    let left = this.parseTerm(depth + 1);

    while (true) {
      const next = this.peek();
      if (next?.type === "op" && (next.value === "+" || next.value === "-")) {
        this.consume();
        const right = this.parseTerm(depth + 1);
        left = next.value === "+" ? left + right : left - right;
      } else {
        break;
      }
    }

    return left;
  }

  private parseTerm(depth: number): number {
    this.checkDepth(depth);
    let left = this.parsePower(depth + 1);

    while (true) {
      const next = this.peek();
      if (next?.type === "op" && (next.value === "*" || next.value === "/" || next.value === "%")) {
        this.consume();
        const right = this.parsePower(depth + 1);
        if (next.value === "*") {
          left = left * right;
        } else if (next.value === "/") {
          if (right === 0) throw new Error("Division by zero");
          left = left / right;
        } else {
          if (right === 0) throw new Error("Modulo by zero");
          left = left % right;
        }
      } else {
        break;
      }
    }

    return left;
  }

  private parsePower(depth: number): number {
    this.checkDepth(depth);
    const base = this.parseUnary(depth + 1);
    const next = this.peek();
    if (next?.type === "op" && next.value === "^") {
      this.consume();
      // Exponentiation is right-associative: 2^3^2 == 2^(3^2)
      const exponent = this.parsePower(depth + 1);
      return Math.pow(base, exponent);
    }
    return base;
  }

  private parseUnary(depth: number): number {
    this.checkDepth(depth);
    const next = this.peek();
    if (next?.type === "op" && (next.value === "+" || next.value === "-")) {
      this.consume();
      const val = this.parseUnary(depth + 1);
      return next.value === "-" ? -val : val;
    }
    return this.parsePrimary(depth + 1);
  }

  private parsePrimary(depth: number): number {
    this.checkDepth(depth);
    const token = this.peek();
    if (!token) {
      throw new Error("Unexpected end of expression");
    }

    if (token.type === "number") {
      this.consume();
      return token.value;
    }

    if (token.type === "ident") {
      this.consume();
      const next = this.peek();
      if (next?.type === "paren" && next.value === "(") {
        const fn = FUNCTIONS[token.value];
        const arity = FUNCTION_ARITY[token.value];
        if (!fn || !arity) {
          throw new Error(`Unknown function "${token.value}"`);
        }
        this.consume(); // "("
        const args: number[] = [];
        if (this.peek()?.type === "paren" && (this.peek() as { type: "paren"; value: string }).value === ")") {
          this.consume();
        } else {
          while (true) {
            args.push(this.parseExpression(depth + 1));
            const sep = this.peek();
            if (sep?.type === "comma") {
              this.consume();
              continue;
            }
            if (sep?.type === "paren" && sep.value === ")") {
              this.consume();
              break;
            }
            throw new Error(`Expected "," or ")" in call to ${token.value}()`);
          }
        }
        if (args.length < arity.min || args.length > arity.max) {
          throw new Error(
            `${token.value}() expects between ${arity.min} and ${arity.max} argument(s), got ${args.length}`,
          );
        }
        return fn(...args);
      }

      if (token.value in CONSTANTS) {
        return CONSTANTS[token.value];
      }
      throw new Error(`Unknown identifier "${token.value}"`);
    }

    if (token.type === "paren" && token.value === "(") {
      this.consume();
      const value = this.parseExpression(depth + 1);
      const closing = this.peek();
      if (closing?.type !== "paren" || closing.value !== ")") {
        throw new Error('Expected closing ")"');
      }
      this.consume();
      return value;
    }

    throw new Error(`Unexpected token "${token.type}"`);
  }
}

/**
 * Safely evaluates an arithmetic expression string and returns the numeric value.
 */
export function evaluateExpression(expression: string): EvaluationResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    throw new Error("Expression cannot be empty");
  }
  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    throw new Error(`Expression exceeds maximum length of ${MAX_EXPRESSION_LENGTH} characters`);
  }

  const tokens = tokenize(trimmed);
  const value = new Parser(tokens).parse();
  // Clean floating point artifacts like 0.1 + 0.2 -> 0.30000000000000004? Keep exact JS float or format?
  // Preserve exact IEEE-754 numeric result unless non-finite.
  if (!Number.isFinite(value)) {
    throw new Error("Result is not a finite number");
  }
  return {
    value,
    normalized: trimmed,
  };
}
