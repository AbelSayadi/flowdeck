import { describe, expect, it } from "vitest";
import { evaluateArithmetic, formatArithmeticResult } from "@/lib/mathParser";

describe("safe arithmetic parser", () => {
  it("evaluates standard expressions and operator precedence", () => {
    expect(evaluateArithmetic("1920 * 0.75")).toBe(1440);
    expect(evaluateArithmetic("2 + 3 * 4")).toBe(14);
    expect(evaluateArithmetic("(2 + 3) * 4")).toBe(20);
    expect(evaluateArithmetic("10 % 3")).toBe(1);
    expect(evaluateArithmetic("1,000 + 250")).toBe(1250);
  });

  it("handles unary signs and right-associative exponentiation", () => {
    expect(evaluateArithmetic("2^3^2")).toBe(512);
    expect(evaluateArithmetic("-2^2")).toBe(-4);
    expect(evaluateArithmetic("(-2)^2")).toBe(4);
    expect(evaluateArithmetic("--5 + +3")).toBe(8);
  });

  it("rejects division by zero, invalid syntax, code injection, and extreme inputs", () => {
    expect(evaluateArithmetic("10 / 0")).toBeNull();
    expect(evaluateArithmetic("10 % 0")).toBeNull();
    expect(evaluateArithmetic("2 + * 3")).toBeNull();
    expect(evaluateArithmetic("(1 + 2")).toBeNull();
    expect(evaluateArithmetic("alert(1)")).toBeNull();
    expect(evaluateArithmetic("1+".repeat(120) + "1")).toBeNull();
    expect(evaluateArithmetic("(".repeat(40) + "1" + ")".repeat(40))).toBeNull();
    expect(evaluateArithmetic("10^400")).toBeNull();
    expect(formatArithmeticResult("1 / 3")).toBe("0.333333");
  });
});
