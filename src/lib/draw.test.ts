import { describe, expect, it } from "vitest";
import { drawNames } from "./draw";

describe("drawNames", () => {
  it("throws with fewer than 3 participants", () => {
    expect(() => drawNames(["a", "b"])).toThrow();
    expect(() => drawNames(["a"])).toThrow();
    expect(() => drawNames([])).toThrow();
  });

  it("assigns every participant exactly one recipient, none to themselves", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const assignment = drawNames(ids);

    expect(Object.keys(assignment).sort()).toEqual([...ids].sort());

    for (const giver of ids) {
      expect(assignment[giver]).not.toBe(giver);
    }

    const recipients = Object.values(assignment).sort();
    expect(recipients).toEqual([...ids].sort());
  });

  it("works with the minimum of 3 participants", () => {
    const ids = ["a", "b", "c"];
    const assignment = drawNames(ids);
    for (const giver of ids) {
      expect(assignment[giver]).not.toBe(giver);
    }
  });

  it("produces varied assignments across runs", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const results = new Set<string>();
    for (let i = 0; i < 30; i++) {
      results.add(JSON.stringify(drawNames(ids)));
    }
    expect(results.size).toBeGreaterThan(1);
  });
});
