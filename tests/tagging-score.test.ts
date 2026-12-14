/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 채점 테스트. SPEC 27.4, 27.8.
 *
 * 지표는 숫자 하나가 틀려도 화면의 "초안으로 써도 됨" 판정이 뒤집힌다. 그래서 도구
 * 4개짜리 예제를 손으로 계산해 두고 정확히 같은 값이 나오는지 본다. 계산 과정은
 * 각 테스트 위 주석에 적었다(값을 바꿀 때 다시 손으로 셀 수 있게).
 * ------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { findMismatches, scoreAll, scoreField } from "@/lib/tagging/score";
import { buildReport } from "@/lib/tagging/report";
import type {
  MultiLabelScore,
  SingleLabelScore,
  TagPrediction,
  ToolTags,
} from "@/lib/tagging/types";

const TRUTH = new Map<string, ToolTags>([
  ["a", { purpose: "CHAT", alsoFor: ["IMAGE", "RESEARCH"], pricingKind: "FREEMIUM", koreanLevel: "GOOD", platforms: ["IOS", "WEB"], studentFree: false }],
  ["b", { purpose: "IMAGE", alsoFor: [], pricingKind: "TRIAL", koreanLevel: "UNKNOWN", platforms: ["WEB"], studentFree: true }],
  ["c", { purpose: "CODE", alsoFor: ["WEBSITE"], pricingKind: "PAID", koreanLevel: "NONE", platforms: ["DESKTOP"], studentFree: false }],
  ["d", { purpose: "VIDEO", alsoFor: [], pricingKind: "FREE", koreanLevel: "PARTIAL", platforms: ["WEB"], studentFree: false }],
  ["e", { purpose: "AUDIO", alsoFor: [], pricingKind: "FREE", koreanLevel: "GOOD", platforms: ["WEB"], studentFree: false }],
]);

const ok = (slug: string, tags: ToolTags): TagPrediction => ({ slug, ok: true, tags, sources: [] });

const PREDS: TagPrediction[] = [
  ok("a", { purpose: "CHAT", alsoFor: ["IMAGE"], pricingKind: "FREEMIUM", koreanLevel: "GOOD", platforms: ["ANDROID", "IOS", "WEB"], studentFree: false }),
  ok("b", { purpose: "IMAGE", alsoFor: [], pricingKind: "FREEMIUM", koreanLevel: "GOOD", platforms: ["WEB"], studentFree: true }),
  ok("c", { purpose: "CODE", alsoFor: ["WEBSITE"], pricingKind: "PAID", koreanLevel: "UNKNOWN", platforms: ["DESKTOP"], studentFree: true }),
  ok("d", { purpose: "AUDIO", alsoFor: ["CHAT"], pricingKind: "FREE", koreanLevel: "NONE", platforms: ["WEB"], studentFree: false }),
  // e는 실패. 정답과 완전히 다른 값을 넣어도 점수에 영향이 없어야 한다.
  { slug: "e", ok: false, error: "timeout" },
];

const single = (f: Parameters<typeof scoreField>[0], preds = PREDS) =>
  scoreField(f, TRUTH, preds) as SingleLabelScore;
const multi = (f: Parameters<typeof scoreField>[0], preds = PREDS) =>
  scoreField(f, TRUTH, preds) as MultiLabelScore;

describe("단일 라벨", () => {
  // a·b·c 맞음, d(VIDEO→AUDIO) 틀림, e 실패 제외 → 3/4
  it("purpose 정확도와 혼동행렬", () => {
    const s = single("purpose");
    expect(s.kind).toBe("single");
    expect(s.evaluated).toBe(4);
    expect(s.correct).toBe(3);
    expect(s.accuracy).toBe(0.75);
    expect(s.abstained).toBe(0);
    expect(s.confusion).toEqual({
      CHAT: { CHAT: 1 },
      IMAGE: { IMAGE: 1 },
      CODE: { CODE: 1 },
      VIDEO: { AUDIO: 1 },
    });
  });

  // b의 TRIAL→FREEMIUM 하나 틀림 → 3/4
  it("pricingKind: TRIAL을 FREEMIUM으로 답한 것이 혼동행렬에 남는다", () => {
    const s = single("pricingKind");
    expect(s.accuracy).toBe(0.75);
    expect(s.confusion.TRIAL).toEqual({ FREEMIUM: 1 });
  });

  // b는 정답이 UNKNOWN이라 제외. a 맞음, c NONE→UNKNOWN(모른다), d PARTIAL→NONE → 1/3
  it("koreanLevel: 정답 UNKNOWN 제외, 예측 UNKNOWN은 틀림 + abstained", () => {
    const s = single("koreanLevel");
    expect(s.evaluated).toBe(3);
    expect(s.correct).toBe(1);
    expect(s.accuracy).toBeCloseTo(1 / 3, 10);
    expect(s.abstained).toBe(1);
    expect(s.confusion).toEqual({
      GOOD: { GOOD: 1 },
      NONE: { UNKNOWN: 1 },
      PARTIAL: { NONE: 1 },
    });
    expect(s.confusion.UNKNOWN).toBeUndefined();
  });

  // a f/f, b t/t, c f→t, d f/f → 3/4
  it("studentFree: 불리언도 'true'/'false' 키로 혼동행렬을 만든다", () => {
    const s = single("studentFree");
    expect(s.accuracy).toBe(0.75);
    expect(s.confusion).toEqual({
      false: { false: 2, true: 1 },
      true: { true: 1 },
    });
  });
});

describe("다중 라벨", () => {
  // a {IMAGE,RESEARCH} vs {IMAGE}: tp1 / b {} vs {}: 일치 / c {WEBSITE} vs {WEBSITE}: tp1, 일치
  // d {} vs {CHAT}. tp=2, 예측 3, 정답 3 → P=R=F1=2/3, 완전일치 2/4
  it("alsoFor micro P/R/F1과 완전일치(빈 집합끼리 일치)", () => {
    const s = multi("alsoFor");
    expect(s.kind).toBe("multi");
    expect(s.evaluated).toBe(4);
    expect(s.exactMatch).toBe(0.5);
    expect(s.precision).toBeCloseTo(2 / 3, 10);
    expect(s.recall).toBeCloseTo(2 / 3, 10);
    expect(s.f1).toBeCloseTo(2 / 3, 10);
  });

  // tp = 2+1+1+1 = 5, 예측 6, 정답 5 → P=5/6, R=1, F1=10/11, 완전일치 3/4
  it("platforms", () => {
    const s = multi("platforms");
    expect(s.exactMatch).toBe(0.75);
    expect(s.precision).toBeCloseTo(5 / 6, 10);
    expect(s.recall).toBe(1);
    expect(s.f1).toBeCloseTo(10 / 11, 10);
  });

  it("양쪽이 모두 비면 일치 1, P/R/F1은 분모 0이라 null", () => {
    const s = multi("alsoFor", [PREDS[1]]);
    expect(s.evaluated).toBe(1);
    expect(s.exactMatch).toBe(1);
    expect(s.precision).toBeNull();
    expect(s.recall).toBeNull();
    expect(s.f1).toBeNull();
  });

  it("정답이 비고 예측만 있으면 P=0, R=null, 맞힌 게 없으니 F1=0", () => {
    const s = multi("alsoFor", [PREDS[3]]);
    expect(s.precision).toBe(0);
    expect(s.recall).toBeNull();
    expect(s.f1).toBe(0);
    expect(s.exactMatch).toBe(0);
  });
});

describe("모델이 라벨을 하나도 안 낸 경우", () => {
  it("정답에는 있는데 예측이 비면 P=null, R=0, F1=0 (화면에 '—'가 아니라 0%)", () => {
    const s = multi("alsoFor", [
      ok("a", { purpose: "CHAT", alsoFor: [], pricingKind: "FREEMIUM", koreanLevel: "GOOD", platforms: ["IOS", "WEB"], studentFree: false }),
    ]);
    expect(s.precision).toBeNull();
    expect(s.recall).toBe(0);
    expect(s.f1).toBe(0);
    expect(s.exactMatch).toBe(0);
  });
});

describe("실패와 빈 입력", () => {
  it("전부 실패하면 evaluated 0, 비율은 모두 null", () => {
    const failed: TagPrediction[] = [{ slug: "a", ok: false, error: "x" }];
    const scores = scoreAll(TRUTH, failed);
    expect(scores.map((s) => s.field)).toEqual([
      "purpose", "alsoFor", "pricingKind", "koreanLevel", "platforms", "studentFree",
    ]);
    for (const s of scores) {
      expect(s.evaluated).toBe(0);
      if (s.kind === "single") expect(s.accuracy).toBeNull();
      else {
        expect(s.exactMatch).toBeNull();
        expect(s.precision).toBeNull();
        expect(s.recall).toBeNull();
        expect(s.f1).toBeNull();
      }
    }
  });

  it("실패한 예측을 빼도 넣어도 점수가 같다", () => {
    expect(scoreAll(TRUTH, PREDS)).toEqual(scoreAll(TRUTH, PREDS.slice(0, 4)));
  });

  it("정답에 없는 slug의 예측은 채점하지 않는다", () => {
    const extra = ok("zzz", TRUTH.get("a")!);
    expect(single("purpose", [...PREDS, extra]).evaluated).toBe(4);
  });
});

describe("findMismatches", () => {
  const names = new Map([["a", "에이"], ["b", "비"], ["c", "씨"], ["d", "디"]]);
  const mm = findMismatches(TRUTH, PREDS, names);

  it("틀린 칸만, 정답 UNKNOWN인 koreanLevel과 실패한 도구는 빼고 나온다", () => {
    expect(mm.map((m) => `${m.slug}.${m.field}`)).toEqual([
      "a.alsoFor", "a.platforms",
      "b.pricingKind",
      "c.koreanLevel", "c.studentFree",
      "d.purpose", "d.alsoFor", "d.koreanLevel",
    ]);
  });

  it("배열은 ', '로 잇고 빈 배열은 (없음), 이름은 names에서", () => {
    expect(mm[0]).toEqual({ slug: "a", name: "에이", field: "alsoFor", expected: "IMAGE, RESEARCH", predicted: "IMAGE" });
    expect(mm.find((m) => m.slug === "d" && m.field === "alsoFor")).toMatchObject({ expected: "(없음)", predicted: "CHAT" });
    expect(mm.find((m) => m.field === "studentFree")).toMatchObject({ expected: "false", predicted: "true" });
  });

  it("names에 없으면 slug를 이름으로 쓴다", () => {
    expect(findMismatches(TRUTH, PREDS, new Map())[0].name).toBe("a");
  });
});

describe("buildReport", () => {
  it("version, total, succeeded, failed를 채운다", () => {
    const r = buildReport({
      model: "m",
      search: true,
      predictions: PREDS,
      truth: TRUTH,
      names: new Map(),
      usage: { inputTokens: null, outputTokens: null, elapsedMs: 10 },
      createdAt: "2026-12-12T00:00:00.000Z",
    });
    expect(r.version).toBe(1);
    expect(r.createdAt).toBe("2026-12-12T00:00:00.000Z");
    expect(r.total).toBe(5);
    expect(r.succeeded).toBe(4);
    expect(r.failed).toEqual([{ slug: "e", error: "timeout" }]);
    expect(r.scores).toHaveLength(6);
    expect(r.mismatches).toHaveLength(8);
  });
});
/* Footer: tests/tagging-score.test.ts */
