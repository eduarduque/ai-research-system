import { describe, expect, it } from "vitest";
import { createSearch, unpack } from "../demo/search";
import type { DemoData } from "../demo/types";

const pack = (v: number[][]) => Buffer.from(new Float32Array(v.flat()).buffer).toString("base64");

const data: DemoData = {
  model: "test",
  dims: 2,
  defaultWeight: 0.25,
  docs: [{ id: "a", title: "Apples" }, { id: "b", title: "Boats" }],
  chunks: [
    { id: "a#0", source_id: "a", title: "Apples", text: "Orchard harvest" },
    { id: "a#1", source_id: "a", title: "Apples", text: "Orchard cider" },
    { id: "b#0", source_id: "b", title: "Boats", text: "Harbour ferry" },
  ],
  questions: [
    { q: "orchard", sources: ["a"], kind: "lexical" },
    { q: "ferry", sources: ["a"], kind: "lexical" }, // deliberately mislabelled, so it must count as a miss
  ],
  chunkVectors: pack([[1, 0], [0.9, 0.1], [0, 1]]),
  questionVectors: pack([[1, 0], [0, 1]]),
};

describe("browser demo search", () => {
  it("round-trips packed vectors", () => {
    const [, second] = unpack(data.chunkVectors, 2);
    expect(second[0]).toBeCloseTo(0.9);
    expect(second[1]).toBeCloseTo(0.1);
  });

  it("returns each article once", () => {
    const { search } = createSearch(data);
    expect(search("orchard", [1, 0], "hybrid", 0.25).map((h) => h.source_id)).toEqual(["a"]);
  });

  it("falls back to keywords when there is no query vector", () => {
    expect(createSearch(data).search("ferry", null, "vector", 0.25)[0].source_id).toBe("b");
  });

  it("reports the questions whose first article is wrong", () => {
    expect(createSearch(data).misses("hybrid", 0.25)).toEqual(["ferry"]);
  });
});
