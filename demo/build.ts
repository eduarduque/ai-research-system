/**
 * Builds the static retrieval demo into demo/dist (npm run demo:build).
 *
 * The page bundles the app's own src/lib/retrieval.ts, not a copy of it, and the
 * vectors come from the same local model the app uses. No server and no API key.
 */
import fs from "fs";
import path from "path";
import { build } from "esbuild";
import { chunkText } from "../src/lib/chunk";
import { DEFAULT_KEYWORD_WEIGHT } from "../src/lib/retrieval";
import type { DemoChunk, DemoData, DemoQuestion } from "./types";

process.env.EMBEDDING_PROVIDER = "local";

type Doc = { id: string; title: string; content: string };
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(__dirname, "../evals/dataset", file), "utf8"));
const pack = (vectors: number[][]) => Buffer.from(new Float32Array(vectors.flat()).buffer).toString("base64");

async function main() {
  const { embedText, embedTexts } = await import("../src/lib/embeddings");
  const docs = [...read<Doc[]>("corpus.json"), ...read<Doc[]>("distractors.json")];
  const questions = read<DemoQuestion[]>("questions-heldout.json");

  const chunks: DemoChunk[] = docs.flatMap((d) =>
    chunkText(d.content).map((c) => ({ id: `${d.id}#${c.index}`, source_id: d.id, title: d.title, text: c.text }))
  );
  // Same inputs and same batches as the app: chunks per article (indexSource), one question at a time.
  // The quantised model's output shifts slightly with batch contents, enough to flip a close ranking.
  const chunkVectors: number[][] = [];
  let model = "";
  for (const d of docs) {
    const res = await embedTexts(chunks.filter((c) => c.source_id === d.id).map((c) => `${c.title}\n\n${c.text}`));
    chunkVectors.push(...res.vectors);
    model = res.model;
  }
  const questionVectors: number[][] = [];
  for (const q of questions) questionVectors.push((await embedText(q.q)).vector);

  const data: DemoData = {
    model: model.replace(/^local:/, ""),
    dims: chunkVectors[0].length,
    defaultWeight: DEFAULT_KEYWORD_WEIGHT,
    docs: docs.map(({ id, title }) => ({ id, title })),
    chunks,
    questions: questions.map(({ q, sources, kind }) => ({ q, sources, kind })),
    chunkVectors: pack(chunkVectors),
    questionVectors: pack(questionVectors),
  };

  const dist = path.join(__dirname, "dist");
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, "data.json"), JSON.stringify(data));
  for (const f of ["index.html", "style.css"]) fs.copyFileSync(path.join(__dirname, f), path.join(dist, f));
  await build({
    entryPoints: [path.join(__dirname, "main.ts")],
    outfile: path.join(dist, "main.js"),
    bundle: true,
    minify: true,
    format: "esm",
    target: "es2022",
    external: ["https://*"],
    define: { "process.env.HYBRID_KEYWORD_WEIGHT": "undefined" },
  });
  console.log(`Built demo/dist: ${docs.length} articles, ${chunks.length} chunks, ${questions.length} questions`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
