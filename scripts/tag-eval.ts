/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 평가 CLI — Gemini가 붙인 태그를 SEED_TOOLS 정답으로 채점한다. SPEC 27.
 *   npm run tag:eval
 *   npm run tag:eval -- --limit 5 --no-search
 *   npm run tag:eval -- --only chatgpt,claude --fresh
 *
 * 플래그
 *   --limit N          앞에서 N개만
 *   --only a,b         지정한 slug만
 *   --concurrency N    동시 호출 수(기본 2). 무료 키는 분당 한도가 낮아 크게 잡으면 429만 늘어난다.
 *   --no-search        Google 검색 grounding 끄기(모델이 아는 것만으로 답한다)
 *   --model NAME       기본 GEMINI_MODEL, 없으면 gemini-flash-latest
 *   --fresh            캐시 무시하고 다시 부르기
 *
 * 캐시: .cache/tagging/<모델>/<search|nosearch>/<slug>.json. 프롬프트 해시가 다르면
 * (prompt.ts를 고쳤으면) 캐시를 쓰지 않고 다시 부른다. 중간에 Ctrl-C로 끊으면 리포트는
 * 안 남지만 받은 답은 캐시에 있어서 다시 돌리면 거기서부터 싸게 이어진다.
 *   --out PATH         리포트 저장 위치(기본 data/tagging-report.json)
 *
 * 로컬 전용이다(SPEC 27.2). 키는 .env.local에만 두고, 운영 서버에서 이걸 돌리지 않는다.
 * 도구 하나가 실패해도 전체를 멈추지 않는다. 실패는 리포트의 failed에 남아
 * 분모에서 빠진다 — 조용히 빼면 "몇 개 중 몇 개를 채점했는지"가 거짓말이 된다.
 * ------------------------------------------------------------------------- */
import { config } from "dotenv";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_GEMINI_MODEL, generateTags, type GenerateResult } from "@/lib/tagging/gemini";
import { GROUND_TRUTH, TAG_INPUTS, TOOL_NAMES } from "@/lib/tagging/ground-truth";
import { parseTagResponse } from "@/lib/tagging/parse";
import { buildTagPrompt } from "@/lib/tagging/prompt";
import { buildReport } from "@/lib/tagging/report";
import { cachePath, runPool } from "@/lib/tagging/run";
import { DEFAULT_TAGGING_REPORT_PATH } from "@/lib/tagging/load-report";
import { createHash } from "node:crypto";
import type { TagInput, TagPrediction } from "@/lib/tagging/types";

// .env.local을 먼저 읽는다. 같은 키가 .env에도 있으면 .env.local 값이 이긴다(Next.js와 같은 우선순위).
config({ path: [".env.local", ".env"], quiet: true });

const CACHE_ROOT = path.join(process.cwd(), ".cache", "tagging");
// 쓰는 쪽(여기)과 읽는 쪽(load-report)이 같은 경로를 보도록 상수 하나를 같이 쓴다.
const DEFAULT_OUT = DEFAULT_TAGGING_REPORT_PATH;
/** 무료 키는 분당 한도가 낮아 크게 잡으면 429만 늘어난다. */
const DEFAULT_CONCURRENCY = 2;

interface Args {
  limit: number | null;
  only: string[] | null;
  concurrency: number;
  search: boolean;
  model: string | null;
  fresh: boolean;
  out: string;
}

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

function positiveInt(flag: string, v: string | undefined): number {
  const n = Number(v);
  if (v === undefined || !Number.isInteger(n) || n < 1) fail(`${flag}에는 1 이상의 정수를 줘야 한다: ${v ?? "(없음)"}`);
  return n;
}

function parseArgs(argv: string[]): Args {
  const a: Args = { limit: null, only: null, concurrency: DEFAULT_CONCURRENCY, search: true, model: null, fresh: false, out: DEFAULT_OUT };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) fail(`${flag}에 값이 없다`);
      return v;
    };
    switch (flag) {
      case "--limit":
        a.limit = positiveInt(flag, value());
        break;
      case "--only":
        a.only = value().split(",").map((s) => s.trim()).filter(Boolean);
        if (a.only.length === 0) fail("--only에 slug가 하나도 없다");
        break;
      case "--concurrency":
        a.concurrency = positiveInt(flag, value());
        break;
      case "--no-search":
        a.search = false;
        break;
      case "--model":
        a.model = value().trim();
        break;
      case "--fresh":
        a.fresh = true;
        break;
      case "--out":
        a.out = value();
        break;
      default:
        fail(`모르는 플래그: ${flag} (scripts/tag-eval.ts 머리말 참고)`);
    }
  }
  return a;
}

function selectInputs(args: Args): TagInput[] {
  let inputs = TAG_INPUTS;
  if (args.only) {
    const known = new Set(TAG_INPUTS.map((t) => t.slug));
    const unknown = args.only.filter((s) => !known.has(s));
    if (unknown.length) fail(`없는 slug: ${unknown.join(", ")}`);
    const wanted = new Set(args.only);
    inputs = inputs.filter((t) => wanted.has(t.slug));
  }
  if (args.limit !== null) inputs = inputs.slice(0, args.limit);
  return inputs;
}

/**
 * 캐시 레코드. 프롬프트 해시를 같이 남긴다. prompt.ts를 고친 뒤 예전 답을 조용히
 * 다시 채점하면 "프롬프트를 바꿨더니 정확도가 그대로"라는 잘못된 결론이 나온다.
 */
type CacheRecord = GenerateResult & { promptHash: string };

function promptHash(prompt: string): string {
  return createHash("sha256").update(prompt).digest("hex").slice(0, 16);
}

/** 캐시 파일이 우리 모양인지 확인한다. 손상된 캐시는 없는 것으로 보고 다시 부른다. */
function isCached(v: unknown): v is CacheRecord {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  const tok = (x: unknown) => x === null || typeof x === "number";
  return (
    typeof o.promptHash === "string" &&
    typeof o.text === "string" &&
    Array.isArray(o.sources) &&
    o.sources.every((s) => typeof s === "string") &&
    tok(o.inputTokens) &&
    tok(o.outputTokens)
  );
}

async function readCache(file: string, hash: string): Promise<GenerateResult | null> {
  if (!existsSync(file)) return null;
  try {
    const parsed: unknown = JSON.parse(await readFile(file, "utf8"));
    return isCached(parsed) && parsed.promptHash === hash ? parsed : null;
  } catch {
    return null;
  }
}

function pct(v: number | null): string {
  return v === null ? "-" : `${(v * 100).toFixed(1)}%`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  // 키 확인은 어떤 호출보다 먼저 한다(SPEC 27.5). 키 값 자체는 어디에도 찍지 않는다.
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    fail("GEMINI_API_KEY가 없다. .env.local에 GEMINI_API_KEY=\"...\"를 넣고 다시 실행할 것(키 발급: https://aistudio.google.com/apikey).");
  }
  const model = args.model || process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const inputs = selectInputs(args);
  if (inputs.length === 0) fail("돌릴 도구가 없다");

  console.log(`모델 ${model} · 검색 ${args.search ? "켬" : "끔"} · ${inputs.length}개 · 동시 ${args.concurrency}${args.fresh ? " · 캐시 무시" : ""}`);

  const started = Date.now();
  let done = 0;
  let inputTokens: number | null = 0;
  let outputTokens: number | null = 0;

  const predictions = await runPool<TagInput, TagPrediction>(inputs, args.concurrency, async (input) => {
    let prediction: TagPrediction;
    let via = "";
    try {
      // 경로 만들기도 try 안에 둔다. 도구 하나의 slug가 이상해도 전체 실행이 멈추면 안 된다.
      const file = cachePath(CACHE_ROOT, model, args.search, input.slug);
      const prompt = buildTagPrompt(input, { search: args.search });
      const hash = promptHash(prompt);
      let res = args.fresh ? null : await readCache(file, hash);
      if (res) {
        via = " (cache)";
      } else {
        res = await generateTags(prompt, {
          apiKey,
          model,
          search: args.search,
        });
        // 캐시 저장 실패는 경고만 한다. 이미 받은 답을 도구 실패로 바꾸면 비용만 날린다.
        try {
          await mkdir(path.dirname(file), { recursive: true });
          const record: CacheRecord = { ...res, promptHash: hash };
          await writeFile(file, `${JSON.stringify(record, null, 2)}\n`, "utf8");
        } catch (e) {
          console.warn(`  캐시 저장 실패(${input.slug}): ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      // 캐시에서 읽은 것도 토큰을 더한다. 리포트의 usage는 "이 결과를 얻는 데 든 양"이라서다.
      // 하나라도 모르면 합계도 모른다(null) — 일부만 더한 값은 실제보다 작게 보여 오해를 산다.
      inputTokens = inputTokens === null || res.inputTokens === null ? null : inputTokens + res.inputTokens;
      outputTokens = outputTokens === null || res.outputTokens === null ? null : outputTokens + res.outputTokens;
      prediction = parseTagResponse(input.slug, res.text, res.sources);
    } catch (e) {
      prediction = { slug: input.slug, ok: false, error: e instanceof Error ? e.message : String(e) };
    }
    done++;
    const mark = prediction.ok ? "✓" : `✗ ${prediction.error.slice(0, 120)}`;
    console.log(`[${done}/${inputs.length}] ${input.slug} ${mark}${via}`);
    return prediction;
  });

  const report = buildReport({
    model,
    search: args.search,
    predictions,
    truth: GROUND_TRUTH,
    names: TOOL_NAMES,
    usage: { inputTokens, outputTokens, elapsedMs: Date.now() - started },
  });

  const out = path.resolve(args.out);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  console.log("");
  console.table(
    report.scores.map((s) =>
      s.kind === "single"
        ? { field: s.field, metric: `acc ${pct(s.accuracy)}`, evaluated: s.evaluated }
        : { field: s.field, metric: `exact ${pct(s.exactMatch)} / F1 ${pct(s.f1)}`, evaluated: s.evaluated },
    ),
  );
  console.log(`채점 ${report.succeeded}/${report.total} · 실패 ${report.failed.length} · 틀린 칸 ${report.mismatches.length}`);
  const rel = path.relative(process.cwd(), out);
  console.log(`저장: ${!rel || rel.startsWith("..") ? path.resolve(out) : rel}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
/* Footer: scripts/tag-eval.ts */
