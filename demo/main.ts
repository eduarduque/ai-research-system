import type { RetrievalMode } from "../src/lib/retrieval";
import { createSearch, type Hit } from "./search";
import type { DemoData } from "./types";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
const MODES: RetrievalMode[] = ["keyword", "vector", "hybrid"];

// A mix on purpose: easy ones, ones where a single method fails, and ones the shipped setting still gets wrong.
const FEATURED = [
  "Which recycling method loses the lithium?",
  "What European law makes shredding old batteries profitable?",
  "Which company bills for each job its software finishes and not by the seat?",
  "LFP 410 Wh/kg ceramic separator",
  "Did two-legged machines work out on the vehicle assembly line?",
];

type Extractor = (text: string, opts: { pooling: "mean"; normalize: boolean }) => Promise<{ data: Float32Array }>;
let extractor: Promise<Extractor> | null = null;

function loadModel(model: string): Promise<Extractor> {
  extractor ??= (async () => {
    const { pipeline } = await import(TRANSFORMERS);
    return (await pipeline("feature-extraction", model, { dtype: "q8" })) as Extractor;
  })().catch((err) => {
    extractor = null; // allow a retry
    throw err;
  });
  return extractor;
}

function renderHits(mode: RetrievalMode, hits: Hit[], expected: string[] | null) {
  const list = $(`hits-${mode}`);
  list.replaceChildren(
    ...hits.slice(0, 3).map((h) => {
      const li = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = h.title;
      const text = document.createElement("p");
      text.textContent = h.text.length > 150 ? `${h.text.slice(0, 150).trimEnd()}…` : h.text;
      li.append(title, text);
      if (expected?.includes(h.source_id)) {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = "Correct article";
        li.prepend(tag);
      }
      return li;
    })
  );
  if (!hits.length) {
    const li = document.createElement("li");
    li.textContent = "Nothing matched.";
    list.replaceChildren(li);
  }
  const verdict = $(`verdict-${mode}`);
  const right = expected?.includes(hits[0]?.source_id);
  verdict.textContent = expected ? (right ? "Right" : "Wrong") : "";
  verdict.className = `verdict ${expected ? (right ? "ok" : "bad") : ""}`;
}

async function main() {
  const res = await fetch("data.json");
  if (!res.ok) throw new Error(`data.json: HTTP ${res.status}`);
  const data: DemoData = await res.json();
  const { search, misses, questionVectors } = createSearch(data);

  const input = $<HTMLInputElement>("query");
  const slider = $<HTMLInputElement>("weight");
  const status = $("status");
  let current = { query: FEATURED[0], vector: null as ArrayLike<number> | null, expected: null as string[] | null };
  let request = 0;

  const total = data.questions.length;
  const score = (wrong: string[]) => `${total - wrong.length} of ${total}`;
  $("score-keyword").textContent = score(misses("keyword", 1));
  $("score-vector").textContent = score(misses("vector", 1));

  function render() {
    const w = Number(slider.value);
    $("weight-value").textContent = w.toFixed(2);
    for (const mode of MODES) renderHits(mode, search(current.query, current.vector, mode, w), current.expected);
  }

  function renderScore() {
    const wrong = misses("hybrid", Number(slider.value));
    $("score-hybrid").textContent = score(wrong);
    $("misses").replaceChildren(
      ...wrong.map((q) => {
        const li = document.createElement("li");
        li.append(questionButton(q));
        return li;
      })
    );
  }

  function questionButton(q: string) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = q;
    b.addEventListener("click", () => {
      input.value = q;
      void run(q);
      $("search").scrollIntoView({ block: "nearest" });
    });
    return b;
  }

  async function run(query: string) {
    const id = ++request;
    const known = data.questions.findIndex((q) => q.q.toLowerCase() === query.toLowerCase());
    if (known >= 0) {
      current = { query, vector: questionVectors[known], expected: data.questions[known].sources };
      status.textContent = "";
      return render();
    }
    status.textContent = extractor ? "Searching…" : "Loading the embedding model (about 23 MB, first time only)…";
    try {
      const embed = await loadModel(data.model);
      const out = await embed(query, { pooling: "mean", normalize: true });
      if (id !== request) return; // a newer search replaced this one
      current = { query, vector: out.data, expected: null };
      status.textContent = "";
    } catch (err) {
      if (id !== request) return;
      console.error(err);
      current = { query, vector: null, expected: null };
      status.textContent = "The model didn't load, so all three columns show keyword search only. Try again, or pick a question above.";
    }
    render();
  }

  $("examples").replaceChildren(...FEATURED.map(questionButton));
  $("articles").replaceChildren(
    ...data.docs.map((d) => {
      const li = document.createElement("li");
      li.textContent = d.title;
      return li;
    })
  );
  $("search").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) void run(q);
  });
  slider.value = String(data.defaultWeight);
  slider.addEventListener("input", () => {
    render();
    renderScore();
  });

  input.value = FEATURED[0];
  renderScore();
  await run(FEATURED[0]);
}

main().catch((err) => {
  console.error(err);
  $("status").textContent = "The demo data didn't load. Refresh the page to try again.";
});
