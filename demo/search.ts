import { rankChunks, type RetrievalMode } from "../src/lib/retrieval";
import type { DemoChunk, DemoData } from "./types";

export type Hit = { source_id: string; title: string; text: string };
type Candidate = DemoChunk & { vector: Float32Array };

export function unpack(base64: string, dims: number): Float32Array[] {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const all = new Float32Array(bytes.buffer);
  return Array.from({ length: all.length / dims }, (_, i) => all.subarray(i * dims, (i + 1) * dims));
}

export function createSearch(data: DemoData) {
  const vectors = unpack(data.chunkVectors, data.dims);
  const candidates: Candidate[] = data.chunks.map((c, i) => ({ ...c, vector: vectors[i] }));
  const questionVectors = unpack(data.questionVectors, data.dims);

  /** Best passage per article, using the same ranking and limits as the eval harness. */
  function search(query: string, vector: ArrayLike<number> | null, mode: RetrievalMode, keywordWeight: number): Hit[] {
    const seen = new Set<string>();
    return rankChunks(query, mode === "keyword" ? null : vector, candidates, { mode, k: 10, perSource: 2, keywordWeight }).filter(
      (c) => !seen.has(c.source_id) && seen.add(c.source_id)
    );
  }

  /** Held-out questions whose top article is wrong. */
  function misses(mode: RetrievalMode, keywordWeight: number): string[] {
    return data.questions
      .filter((q, i) => !q.sources.includes(search(q.q, questionVectors[i], mode, keywordWeight)[0]?.source_id))
      .map((q) => q.q);
  }

  return { search, misses, questionVectors };
}
