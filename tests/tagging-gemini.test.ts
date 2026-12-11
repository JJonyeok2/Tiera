/* ---------------------------------------------------------------------------
 * Header: Gemini 클라이언트 — 응답 읽기, 키 취급, 재시도·타임아웃. SPEC 27.5, 27.8.
 *
 * 실제 API는 부르지 않는다. fetchImpl을 가짜로 바꾸고 sleep은 기록만 해서
 * 재시도 간격과 횟수를 시간 없이 확인한다.
 * ------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_MODEL, generateTags } from "@/lib/tagging/gemini";

const KEY = "TEST_KEY_not_real";

interface Call {
  url: string;
  init: RequestInit;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

const OK_BODY = {
  candidates: [
    {
      content: { parts: [{ text: '{"purpose":' }, { text: '"CHAT"}' }] },
      groundingMetadata: {
        groundingChunks: [
          { web: { uri: "https://a.example" } },
          { web: { uri: "https://b.example" } },
          { web: { uri: "https://a.example" } },
        ],
      },
    },
  ],
  usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 34 },
};

/** 응답 목록을 차례로 돌려주는 가짜 fetch. 함수면 호출 시점에 실행한다. */
function fakeFetch(seq: (Response | Error | ((init: RequestInit) => Promise<Response>))[]) {
  const calls: Call[] = [];
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = seq.shift();
    if (!next) throw new Error("예상보다 많이 불렸다");
    if (next instanceof Error) throw next;
    if (typeof next === "function") return next(init ?? {});
    return next;
  }) as typeof fetch;
  return { impl, calls };
}

function recorder() {
  const waits: number[] = [];
  return { waits, sleep: async (ms: number) => void waits.push(ms) };
}

const base = { apiKey: KEY, model: "gemini-test", search: true };

describe("generateTags", () => {
  it("기본 모델 상수", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-flash-latest");
  });

  it("text를 이어 붙이고 출처는 중복 없이, 토큰을 읽는다", async () => {
    const { impl } = fakeFetch([json(OK_BODY)]);
    const r = await generateTags("p", { ...base, fetchImpl: impl, sleep: recorder().sleep });
    expect(r).toEqual({
      text: '{"purpose":"CHAT"}',
      sources: ["https://a.example", "https://b.example"],
      inputTokens: 120,
      outputTokens: 34,
    });
  });

  it("usageMetadata가 없으면 토큰은 null, grounding이 없으면 출처는 빈 배열", async () => {
    const { impl } = fakeFetch([json({ candidates: [{ content: { parts: [{ text: "x" }] } }] })]);
    const r = await generateTags("p", { ...base, fetchImpl: impl });
    expect(r).toEqual({ text: "x", sources: [], inputTokens: null, outputTokens: null });
  });

  it("키는 헤더로만 가고 URL에는 없다", async () => {
    const { impl, calls } = fakeFetch([json(OK_BODY)]);
    await generateTags("p", { ...base, model: "models/gemini x", fetchImpl: impl });
    const { url, init } = calls[0];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini%20x:generateContent",
    );
    expect(url).not.toContain(KEY);
    expect(url).not.toContain("key=");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    expect(init.method).toBe("POST");
  });

  it("search일 때만 google_search 도구를 넣고, JSON 모드는 켜지 않는다", async () => {
    const on = fakeFetch([json(OK_BODY)]);
    await generateTags("hello", { ...base, search: true, fetchImpl: on.impl });
    const bodyOn = JSON.parse(String(on.calls[0].init.body));
    expect(bodyOn.tools).toEqual([{ google_search: {} }]);
    expect(bodyOn.contents).toEqual([{ role: "user", parts: [{ text: "hello" }] }]);
    expect(bodyOn.generationConfig).toEqual({ temperature: 0 });

    const off = fakeFetch([json(OK_BODY)]);
    await generateTags("hello", { ...base, search: false, fetchImpl: off.impl });
    const bodyOff = JSON.parse(String(off.calls[0].init.body));
    expect(bodyOff).not.toHaveProperty("tools");
    expect(bodyOff.generationConfig).not.toHaveProperty("responseMimeType");
    expect(bodyOff.generationConfig).not.toHaveProperty("responseSchema");
  });

  it("429 다음 성공이면 한 번 쉬고 결과를 낸다", async () => {
    const { impl, calls } = fakeFetch([json({ error: "rate" }, 429), json(OK_BODY)]);
    const rec = recorder();
    const r = await generateTags("p", { ...base, fetchImpl: impl, sleep: rec.sleep });
    expect(r.text).toBe('{"purpose":"CHAT"}');
    expect(calls).toHaveLength(2);
    expect(rec.waits).toHaveLength(1);
    // 첫 백오프는 1s + 지터(최대 50%)
    expect(rec.waits[0]).toBeGreaterThanOrEqual(1000);
    expect(rec.waits[0]).toBeLessThan(1500);
  });

  it("Retry-After(초)가 있으면 그 시간만큼 쉰다", async () => {
    const { impl } = fakeFetch([json({}, 503, { "retry-after": "7" }), json(OK_BODY)]);
    const rec = recorder();
    await generateTags("p", { ...base, fetchImpl: impl, sleep: rec.sleep });
    expect(rec.waits).toEqual([7000]);
  });

  it("400은 재시도하지 않고, 에러에 상태와 본문 일부가 있되 키는 없다", async () => {
    const longBody = { error: { message: `API key ${KEY} not valid. ${"x".repeat(1000)}` } };
    const { impl, calls } = fakeFetch([json(longBody, 400)]);
    const rec = recorder();
    const err = await generateTags("p", { ...base, fetchImpl: impl, sleep: rec.sleep }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    const msg = (err as Error).message;
    expect(msg).toContain("400");
    expect(msg).toContain("not valid");
    expect(msg).not.toContain(KEY);
    expect(msg.length).toBeLessThan(400);
    expect(calls).toHaveLength(1);
    expect(rec.waits).toHaveLength(0);
  });

  it("5xx가 계속되면 maxRetries만큼 재시도 후 실패한다", async () => {
    const { impl, calls } = fakeFetch([json({}, 500), json({}, 502), json({}, 500)]);
    const rec = recorder();
    await expect(generateTags("p", { ...base, maxRetries: 2, fetchImpl: impl, sleep: rec.sleep })).rejects.toThrow(
      /HTTP 500/,
    );
    expect(calls).toHaveLength(3);
    expect(rec.waits).toHaveLength(2);
  });

  it("타임아웃은 abort로 끊고 재시도한 뒤 결국 실패한다", async () => {
    // signal이 abort될 때까지 끝나지 않는 요청
    const hang = (init: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const { impl, calls } = fakeFetch([hang, hang]);
    const rec = recorder();
    await expect(
      generateTags("p", { ...base, timeoutMs: 10, maxRetries: 1, fetchImpl: impl, sleep: rec.sleep }),
    ).rejects.toThrow(/10ms/);
    expect(calls).toHaveLength(2);
    expect(rec.waits).toHaveLength(1);
  });

  it("네트워크 오류도 재시도한다", async () => {
    const { impl, calls } = fakeFetch([new TypeError("fetch failed"), json(OK_BODY)]);
    const r = await generateTags("p", { ...base, fetchImpl: impl, sleep: recorder().sleep });
    expect(r.sources).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  it("candidates가 비었거나 차단되면 분명한 에러를 낸다", async () => {
    const empty = fakeFetch([json({ candidates: [] })]);
    await expect(generateTags("p", { ...base, fetchImpl: empty.impl })).rejects.toThrow(/candidates/);

    const blocked = fakeFetch([json({ promptFeedback: { blockReason: "SAFETY" } })]);
    await expect(generateTags("p", { ...base, fetchImpl: blocked.impl })).rejects.toThrow(/SAFETY/);

    const noText = fakeFetch([json({ candidates: [{ finishReason: "SAFETY" }] })]);
    await expect(generateTags("p", { ...base, fetchImpl: noText.impl })).rejects.toThrow(/SAFETY/);
  });
});
/* Footer: tests/tagging-gemini.test.ts */
