import { describe, expect, it } from "vitest";
import { checkNumbers } from "./check-numbers";

describe("checkNumbers", () => {
  it("passes text whose only number is an allowed total", () => {
    expect(checkNumbers("Total emissions were 1.18275 tCO2e.", [1.18275])).toEqual({ ok: true });
  });

  it("flags a number that is not in the allowed totals", () => {
    expect(checkNumbers("Total emissions were 1.18275 tCO2e, up 12 from last year.", [1.18275])).toEqual({
      ok: false,
      violations: ["12"],
    });
  });

  it("tolerates formatting: thousands separators and trailing zeros match the same value", () => {
    expect(checkNumbers("Electricity: 1,234.5 tCO2e.", [1234.5])).toEqual({ ok: true });
    expect(checkNumbers("Electricity: 1234.50 tCO2e.", [1234.5])).toEqual({ ok: true });
    expect(checkNumbers("Diesel: 1,000 L.", [1000])).toEqual({ ok: true });
  });

  it("ends a sentence on a number without reading the full stop as a decimal point", () => {
    expect(checkNumbers("Scope 2 emissions were 0.53025.", [2, 0.53025])).toEqual({ ok: true });
  });

  it("flags a mis-rounded figure: 1.18 is not 1.18275", () => {
    expect(checkNumbers("Total emissions were 1.18 tCO2e.", [1.18275])).toEqual({
      ok: false,
      violations: ["1.18"],
    });
  });

  it("does not treat the 2 in tCO2e or CO2 as a figure", () => {
    expect(checkNumbers("Emissions of CO2 were 3 tCO2e.", [3])).toEqual({ ok: true });
  });

  it("flags every invented figure, in order, including repeats of allowed ones", () => {
    expect(checkNumbers("A 5 and a 1,500.25 and a 5 again, plus 7.", [7])).toEqual({
      ok: false,
      violations: ["5", "1,500.25", "5"],
    });
  });

  it("flags numbers written as words", () => {
    expect(checkNumbers("Emissions fell by twelve percent.", [1.18275])).toEqual({
      ok: false,
      violations: ["twelve"],
    });
    expect(checkNumbers("About two hundred tonnes.", [1.18275])).toEqual({
      ok: false,
      violations: ["two", "hundred"],
    });
  });

  it("flags an invented figure written directly against its unit", () => {
    expect(checkNumbers("Diesel use was 25kg and 5t overall.", [1.18275])).toEqual({
      ok: false,
      violations: ["25", "5"],
    });
    expect(checkNumbers("Diesel use was 25kg.", [25])).toEqual({ ok: true });
  });

  it("reads a leading-decimal figure as its value: .5 is 0.5, not 5", () => {
    expect(checkNumbers("About .5 tCO2e.", [5])).toEqual({ ok: false, violations: [".5"] });
    expect(checkNumbers("About .5 tCO2e.", [0.5])).toEqual({ ok: true });
  });

  it("ignores floating-point noise in the allowed totals", () => {
    expect(checkNumbers("Total 0.3 tCO2e.", [0.1 + 0.2])).toEqual({ ok: true });
  });

  it("flags figures with grouping the check cannot read, instead of reading only their first digit", () => {
    expect(checkNumbers("Emissions of 1,25,000 tCO2e.", [1])).toEqual({ ok: false, violations: ["1,25,000"] });
    expect(checkNumbers("About 1,99 tCO2e.", [1])).toEqual({ ok: false, violations: ["1,99"] });
    expect(checkNumbers("Sites 3,4,5.", [3])).toEqual({ ok: false, violations: ["3,4,5"] });
  });

  it("flags quantity words that imply arithmetic: half, quarter, double, twice, dozen", () => {
    expect(checkNumbers("Scope 1 is roughly half of the total.", [1, 1.18275])).toEqual({
      ok: false,
      violations: ["half"],
    });
    expect(checkNumbers("A dozen sites, twice the load, a quarter saved.", [])).toEqual({
      ok: false,
      violations: ["dozen", "twice", "quarter"],
    });
  });

  it("does not let figures hide against letters: FY2024, Q3, LKR1500000, 1.18275e3", () => {
    expect(checkNumbers("FY2024 saved LKR1500000.", [])).toEqual({ ok: false, violations: ["2024", "1500000"] });
    expect(checkNumbers("Q3 was high.", [])).toEqual({ ok: false, violations: ["3"] });
    expect(checkNumbers("About 1.18275e3 tCO2e.", [1.18275])).toEqual({ ok: false, violations: ["3"] });
  });

  it("treats CO2 unit spellings as units, not figures", () => {
    expect(checkNumbers("3tCO2e, 5 kgCO2e and CO2 and tCO2eq.", [3, 5])).toEqual({ ok: true });
  });

  it("flags digits from other numeral systems instead of ignoring them", () => {
    expect(checkNumbers("Emissions of \u0661\u0662\u0660 t.", [120])).toEqual({
      ok: false,
      violations: ["\u0661\u0662\u0660"],
    });
  });

  it("allows a number word whose value is an allowed number", () => {
    expect(checkNumbers("Across two sites.", [2])).toEqual({ ok: true });
  });
});
