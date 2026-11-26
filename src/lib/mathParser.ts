/**
 * Safe recursive-descent arithmetic parser & evaluator (no eval / no Function).
 *
 * Grammar (lowest to highest precedence):
 *   expr   := term (('+' | '-') term)*
 *   term   := unary (('*' | '/' | '%') unary)*
 *   unary  := ('+' | '-') unary | power
 *   power  := primary ('^' unary)?       // right-associative, e.g. 2^3^2 = 512, -2^2 = -(2^2) = -4
 *   primary := NUMBER | '(' expr ')'
 */

const MAX_EXPR_LENGTH = 200;
const MAX_PAREN_DEPTH = 32;

type Token =
  | { type: "number"; value: number }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "%" | "^" }
  | { type: "lparen" }
  | { type: "rparen" };

function tokenize(input: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "lparen" });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rparen" });
      i++;
      continue;
    }
    if (
      ch === "+" ||
      ch === "-" ||
      ch === "*" ||
      ch === "/" ||
      ch === "%" ||
      ch === "^"
    ) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    if ((ch >= "0" && ch <= "9") || ch === ".") {
      const start = i;
      let dots = 0;
      while (i < len && ((input[i] >= "0" && input[i] <= "9") || input[i] === ".")) {
        if (input[i] === ".") dots++;
        if (dots > 1) return null;
        i++;
      }
      const raw = input.slice(start, i);
      if (raw === ".") return null;
      const num = Number(raw);
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: "number", value: num });
      continue;
    }
    return null;
  }
  return tokens;
}

export function evaluateArithmetic(expr: string): number | null {
  const cleaned = expr.trim().replace(/,/g, "");
  if (!cleaned || cleaned.length > MAX_EXPR_LENGTH) return null;

  const tokens = tokenize(cleaned);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  let depth = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      const tok = peek();
      if (tok?.type === "op" && (tok.value === "+" || tok.value === "-")) {
        consume();
        const right = parseTerm();
        if (right === null) return null;
        left = tok.value === "+" ? left + right : left - right;
        if (!Number.isFinite(left)) return null;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parseUnary();
    if (left === null) return null;
    while (true) {
      const tok = peek();
      if (
        tok?.type === "op" &&
        (tok.value === "*" || tok.value === "/" || tok.value === "%")
      ) {
        consume();
        const right = parseUnary();
        if (right === null) return null;
        if ((tok.value === "/" || tok.value === "%") && right === 0) {
          return null;
        }
        left =
          tok.value === "*"
            ? left * right
            : tok.value === "/"
              ? left / right
              : left % right;
        if (!Number.isFinite(left)) return null;
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): number | null => {
    const tok = peek();
    if (tok?.type === "op" && (tok.value === "+" || tok.value === "-")) {
      consume();
      const val = parseUnary();
      if (val === null) return null;
      return tok.value === "-" ? -val : val;
    }
    return parsePower();
  };

  const parsePower = (): number | null => {
    const base = parsePrimary();
    if (base === null) return null;
    const tok = peek();
    if (tok?.type === "op" && tok.value === "^") {
      consume();
      const exp = parseUnary();
      if (exp === null) return null;
      const val = Math.pow(base, exp);
      if (!Number.isFinite(val)) return null;
      return val;
    }
    return base;
  };

  const parsePrimary = (): number | null => {
    const tok = peek();
    if (!tok) return null;
    if (tok.type === "number") {
      consume();
      return tok.value;
    }
    if (tok.type === "lparen") {
      depth++;
      if (depth > MAX_PAREN_DEPTH) return null;
      consume();
      const val = parseExpr();
      if (val === null) return null;
      const closing = peek();
      if (closing?.type !== "rparen") return null;
      consume();
      depth--;
      return val;
    }
    return null;
  };

  const result = parseExpr();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export function formatArithmeticResult(expr: string): string | null {
  const val = evaluateArithmetic(expr);
  if (val === null) return null;
  return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(6)));
}
