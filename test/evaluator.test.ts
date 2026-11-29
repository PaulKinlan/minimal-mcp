import { describe, expect, it } from "vitest";
import { evaluateExpression } from "../src/calc/evaluator";

describe("evaluateExpression", () => {
  it("evaluates basic arithmetic with standard operator precedence", () => {
    expect(evaluateExpression("7 + 35").value).toBe(42);
    expect(evaluateExpression("2 + 3 * 4").value).toBe(14);
    expect(evaluateExpression("(2 + 3) * 4").value).toBe(20);
    expect(evaluateExpression("10 - 3 - 2").value).toBe(5);
    expect(evaluateExpression("20 / 4 % 3").value).toBe(2);
  });

  it("handles right-associative exponentiation and unary operators", () => {
    expect(evaluateExpression("2 ^ 3 ^ 2").value).toBe(512);
    expect(evaluateExpression("-5 + +8").value).toBe(3);
    expect(evaluateExpression("-(2 + 3) * 4").value).toBe(-20);
    expect(evaluateExpression("1e3 + 2.5").value).toBe(1002.5);
  });

  it("supports constants and safe math functions", () => {
    expect(evaluateExpression("round(pi * 100) / 100").value).toBe(3.14);
    expect(evaluateExpression("floor(e)").value).toBe(2);
    expect(evaluateExpression("ceil(2.1) + abs(-4) + sqrt(16)").value).toBe(11);
    expect(evaluateExpression("min(10, 4, 7) + max(1, 9, 3)").value).toBe(13);
  });

  it("rejects division/modulo by zero and domain errors", () => {
    expect(() => evaluateExpression("1 / 0")).toThrow(/Division by zero/);
    expect(() => evaluateExpression("10 % 0")).toThrow(/Modulo by zero/);
    expect(() => evaluateExpression("sqrt(-1)")).toThrow(/non-negative/);
  });

  it("rejects unsafe or malformed expressions", () => {
    expect(() => evaluateExpression("")).toThrow(/empty/);
    expect(() => evaluateExpression("process.exit(1)")).toThrow();
    expect(() => evaluateExpression("alert(1)")).toThrow(/Unknown function/);
    expect(() => evaluateExpression("foo + 1")).toThrow(/Unknown identifier/);
    expect(() => evaluateExpression("(1 + 2")).toThrow(/closing "\)"/);
    expect(() => evaluateExpression("1 + ".repeat(200) + "1")).toThrow(/maximum length/);
  });
});
