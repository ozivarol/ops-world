import { describe, expect, it } from "vitest";
import { matchesSearch } from "./search";

describe("matchesSearch", () => {
  it("ignores case and Turkish letters in both directions", () => {
    expect(matchesSearch("Ödeme", "odeme")).toBe(true);
    expect(matchesSearch("İnsan Kaynakları", "insan kaynaklari")).toBe(true);
    expect(matchesSearch("IoT", "iot")).toBe(true);
  });

  it("needs every word, in any order", () => {
    expect(matchesSearch("POST /orders/{id}/cancel", "cancel post")).toBe(true);
    expect(matchesSearch("POST /orders", "orders get")).toBe(false);
  });

  it("matches everything for an empty query", () => {
    expect(matchesSearch("Kimlik", " ")).toBe(true);
  });
});
