import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("neutraliza fórmulas e escapa separadores", () => {
    expect(toCsv(["a"], [["=1+1"]])).toContain("'=1+1");
    expect(toCsv(["a"], [['x;"y"']])).toContain('"x;""y"""');
  });
});
