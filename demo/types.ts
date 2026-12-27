export type DemoDoc = { id: string; title: string };
export type DemoChunk = { id: string; source_id: string; title: string; text: string };
export type DemoQuestion = { q: string; sources: string[]; kind: string };

/** Everything the page needs, produced by demo/build.ts. Vectors are base64 float32, in the same order as the lists. */
export type DemoData = {
  model: string;
  dims: number;
  defaultWeight: number;
  docs: DemoDoc[];
  chunks: DemoChunk[];
  questions: DemoQuestion[];
  chunkVectors: string;
  questionVectors: string;
};
