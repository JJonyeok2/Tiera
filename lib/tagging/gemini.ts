/* ---------------------------------------------------------------------------
 * Header: Gemini REST 클라이언트 — 프롬프트 한 장을 보내고 텍스트·출처·토큰을 받는다. SPEC 27.3, 27.5.
 *
 * SDK를 들이지 않고 fetch로 직접 부른다. 의존성을 늘리지 않으려는 것도 있지만,
 * 테스트에서 fetchImpl만 갈아 끼우면 재시도·타임아웃을 실제 API 없이 확인할 수 있어서다(27.8).
 *
 * 키는 x-goog-api-key 헤더로만 보낸다. ?key= 쿼리로 보내면 URL이 에러 메시지나
 * 프록시 로그에 그대로 찍혀 키가 새기 쉽다. 같은 이유로 에러 메시지에도 키를 넣지 않는다.
 *
 * responseSchema / responseMimeType은 일부러 안 쓴다. google_search grounding과 JSON 모드를
 * 같이 켜면 모델·버전에 따라 거절되거나 결과가 들쭉날쭉하다. 응답 해석은 parse.ts가 맡는다.
 * ------------------------------------------------------------------------- */

export const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_RETRIES = 3;
/** 백오프 시작값. 1s → 2s → 4s (+ 지터) */
const BASE_DELAY_MS = 1_000;
/** Retry-After가 터무니없이 길게 와도 CLI가 멈춘 것처럼 보이지 않게 상한을 둔다. */
const MAX_DELAY_MS = 60_000;
const SNIPPET_MAX = 300;

export interface GenerateOptions {
  apiKey: string;
  model: string;
  search: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface GenerateResult {
  text: string;
  sources: string[];
  inputTokens: number | null;
  outputTokens: number | null;
}

/** 재시도해도 되는 실패. 429·5xx·네트워크·타임아웃. */
class RetryableError extends Error {
  constructor(
    message: string,
    readonly retryAfterMs: number | null = null,
  ) {
    super(message);
  }
}

// Gemini 응답 중 우리가 읽는 부분만 적는다. 나머지 필드는 무시한다.
interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: unknown }[] };
    finishReason?: string;
    groundingMetadata?: { groundingChunks?: { web?: { uri?: unknown } }[] };
  }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: unknown; candidatesTokenCount?: unknown };
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 에러 본문 앞부분만 남긴다. 혹시 본문에 키가 되울려 와도 지운다. */
function snippet(body: string, apiKey: string): string {
  let s = body.replace(/\s+/g, " ").trim();
  if (apiKey) s = s.split(apiKey).join("[REDACTED]");
  return s.length > SNIPPET_MAX ? `${s.slice(0, SNIPPET_MAX)}…` : s;
}

/** Retry-After는 초 단위 숫자만 받는다. HTTP 날짜 형식은 Gemini가 쓰지 않아 무시한다. */
function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const sec = Number(value.trim());
  if (!Number.isFinite(sec) || sec < 0) return null;
  return Math.min(sec * 1000, MAX_DELAY_MS);
}

function backoffMs(attempt: number): number {
  // 지터를 섞는 이유: --concurrency 2 이상에서 동시에 429를 맞은 요청들이
  // 같은 순간에 다시 몰려가 또 429를 맞는 걸 피하려고.
  const base = BASE_DELAY_MS * 2 ** attempt;
  return Math.min(base + Math.floor(Math.random() * base * 0.5), MAX_DELAY_MS);
}

function toCount(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function readResult(json: GeminiResponse): GenerateResult {
  const cand = json.candidates?.[0];
  if (!cand) {
    const reason = json.promptFeedback?.blockReason;
    throw new Error(
      reason ? `Gemini가 프롬프트를 차단했다(blockReason: ${reason})` : "Gemini 응답에 candidates가 없다",
    );
  }
  const text = (cand.content?.parts ?? [])
    .map((p) => (typeof p.text === "string" ? p.text : ""))
    .join("");
  if (!text.trim()) {
    // SAFETY 등으로 막히면 candidates는 있는데 parts가 비어 온다.
    throw new Error(`Gemini 응답 텍스트가 비었다(finishReason: ${cand.finishReason ?? "없음"})`);
  }
  const sources: string[] = [];
  for (const chunk of cand.groundingMetadata?.groundingChunks ?? []) {
    const uri = chunk.web?.uri;
    if (typeof uri === "string" && uri && !sources.includes(uri)) sources.push(uri);
  }
  return {
    text,
    sources,
    inputTokens: toCount(json.usageMetadata?.promptTokenCount),
    outputTokens: toCount(json.usageMetadata?.candidatesTokenCount),
  };
}

async function attemptOnce(
  url: string,
  body: string,
  opts: Required<Pick<GenerateOptions, "apiKey" | "timeoutMs">> & { fetchImpl: typeof fetch },
): Promise<GenerateResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs);
  // 타이머는 본문을 다 읽을 때까지 유지한다. 헤더만 오고 본문이 멈추는 경우에도
  // 풀의 작업자 하나가 영원히 묶이지 않게 하려는 것이다.
  try {
    let res: Response;
    try {
      res = await opts.fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": opts.apiKey },
        body,
        signal: ctrl.signal,
      });
    } catch (e) {
      throw networkOrTimeout(e, ctrl, opts);
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const msg = `Gemini HTTP ${res.status}: ${snippet(text, opts.apiKey)}`;
      if (res.status === 429 || res.status >= 500) {
        throw new RetryableError(msg, parseRetryAfter(res.headers.get("retry-after")));
      }
      // 400·401·403·404는 다시 보내도 같다(키 오류, 모델 이름 오타 등). 바로 실패시킨다.
      throw new Error(msg);
    }

    let raw: string;
    try {
      raw = await res.text();
    } catch (e) {
      throw networkOrTimeout(e, ctrl, opts);
    }
    let json: GeminiResponse;
    try {
      json = JSON.parse(raw) as GeminiResponse;
    } catch {
      throw new Error("Gemini 응답이 JSON이 아니다");
    }
    return readResult(json);
  } finally {
    clearTimeout(timer);
  }
}

/** 네트워크 오류와 타임아웃(abort)은 일시적일 수 있으니 재시도 대상으로 돌린다. */
function networkOrTimeout(
  e: unknown,
  ctrl: AbortController,
  opts: { apiKey: string; timeoutMs: number },
): RetryableError {
  const msg = ctrl.signal.aborted
    ? `Gemini 요청이 ${opts.timeoutMs}ms 안에 끝나지 않았다`
    : `Gemini 네트워크 오류: ${snippet(e instanceof Error ? e.message : String(e), opts.apiKey)}`;
  return new RetryableError(msg);
}

export async function generateTags(prompt: string, opts: GenerateOptions): Promise<GenerateResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? defaultSleep;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;

  // "models/gemini-x"처럼 접두어가 붙어 와도 같은 모델로 본다(run.ts의 캐시 키와 같은 규칙).
  const modelId = opts.model.replace(/^models\//, "");
  const url = `${API_BASE}/${encodeURIComponent(modelId)}:generateContent`;
  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    // 같은 입력이면 같은 답이 나오게 해야 캐시·재실행 비교가 의미 있다.
    generationConfig: { temperature: 0 },
    ...(opts.search ? { tools: [{ google_search: {} }] } : {}),
  });

  for (let attempt = 0; ; attempt++) {
    try {
      return await attemptOnce(url, body, { apiKey: opts.apiKey, timeoutMs, fetchImpl });
    } catch (e) {
      if (!(e instanceof RetryableError) || attempt >= maxRetries) {
        if (e instanceof RetryableError) {
          throw new Error(`${e.message} (재시도 ${maxRetries}회 후 포기)`);
        }
        throw e;
      }
      // Retry-After: 0처럼 너무 짧은 값이 와도 백오프보다 빨리 다시 치지 않는다.
      await sleep(Math.max(e.retryAfterMs ?? 0, backoffMs(attempt)));
    }
  }
}
/* Footer: lib/tagging/gemini.ts */
