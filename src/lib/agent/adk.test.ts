import { describe, expect, it } from "vitest";
import { asObject } from "./adk";

describe("asObject", () => {
  it("wraps arrays so Gemini receives a JSON object, and leaves objects alone", () => {
    expect(asObject([1, 2])).toEqual({ result: [1, 2] });
    expect(asObject({ a: 1 })).toEqual({ a: 1 });
  });
});
