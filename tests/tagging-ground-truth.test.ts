/* ---------------------------------------------------------------------------
 * Header: 정답지와 모델 입력 테스트. SPEC 27.3.
 *
 * 이 파일이 지키는 건 하나다: 모델 입력에 정답이 새어 들어가지 않는다.
 * summary나 priceNote가 한 번이라도 섞이면 그 실행의 점수는 전부 무효다.
 * ------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { SEED_TOOLS } from "@/db/seed-tools-data";
import {
  GROUND_TRUTH,
  TAG_INPUTS,
  TOOL_NAMES,
  groundTruthOf,
  toTagInput,
} from "@/lib/tagging/ground-truth";
import { buildTagPrompt } from "@/lib/tagging/prompt";

describe("정답지", () => {
  // 개수를 숫자로 박지 않는다. 도구를 추가할 때마다 이 테스트를 고치게 되면 의미가 없다.
  // 지킬 것은 "시드 전부가 빠짐없이 정답지·입력이 된다"는 것이다.
  it("시드 도구 수와 같다", () => {
    expect(SEED_TOOLS.length).toBeGreaterThan(0);
    expect(TAG_INPUTS).toHaveLength(SEED_TOOLS.length);
    expect(GROUND_TRUTH.size).toBe(SEED_TOOLS.length);
    expect(TOOL_NAMES.size).toBe(SEED_TOOLS.length);
  });

  it("생략된 alsoFor·studentFree는 빈 배열·false, 배열은 정렬", () => {
    for (const t of SEED_TOOLS) {
      const g = groundTruthOf(t);
      expect(g.alsoFor).toEqual([...(t.alsoFor ?? [])].sort());
      expect(g.platforms).toEqual([...t.platforms].sort());
      expect(g.studentFree).toBe(t.studentFree ?? false);
      expect(g.alsoFor).not.toContain(g.purpose);
    }
  });

  it("TOOL_NAMES는 slug → name", () => {
    for (const t of SEED_TOOLS) expect(TOOL_NAMES.get(t.slug)).toBe(t.name);
  });
});

describe("모델 입력에 정답이 새지 않는다", () => {
  it("TagInput은 정확히 네 키", () => {
    for (const input of TAG_INPUTS) {
      expect(Object.keys(input).sort()).toEqual(["maker", "name", "siteUrl", "slug"]);
    }
  });

  it("toTagInput은 시드의 다른 필드를 복사하지 않는다", () => {
    const t = SEED_TOOLS[0];
    expect(toTagInput(t)).toEqual({ slug: t.slug, name: t.name, maker: t.maker, siteUrl: t.siteUrl });
  });

  it("프롬프트에 summary·priceNote·koreanNote·caution 문장이 없다", () => {
    for (const t of SEED_TOOLS) {
      for (const search of [true, false]) {
        const prompt = buildTagPrompt(toTagInput(t), { search });
        for (const leak of [t.summary, t.priceNote, t.koreanNote, t.caution, t.howToStart]) {
          if (leak) expect(prompt).not.toContain(leak);
        }
      }
    }
  });
});

describe("프롬프트", () => {
  const input = TAG_INPUTS[0];

  it("검색 여부에 따라 지시가 다르다", () => {
    const on = buildTagPrompt(input, { search: true });
    const off = buildTagPrompt(input, { search: false });
    expect(on).toContain("웹 검색으로");
    expect(off).toContain("웹 검색 없이");
    expect(on).not.toBe(off);
  });

  it("여섯 키와 모든 enum 값을 설명한다", () => {
    const p = buildTagPrompt(input, { search: true });
    for (const key of ["purpose", "alsoFor", "pricingKind", "koreanLevel", "platforms", "studentFree"]) {
      expect(p).toContain(key);
    }
    for (const v of ["CHAT", "AGENT", "RESEARCH", "TRANSLATE", "SLIDES", "NOTE", "IMAGE", "VIDEO", "AVATAR", "AUDIO", "WEBSITE", "CODE",
      "FREE", "FREEMIUM", "TRIAL", "PAID", "NATIVE", "GOOD", "PARTIAL", "NONE", "UNKNOWN",
      "WEB", "IOS", "ANDROID", "DESKTOP", "EXTENSION", "PLUGIN"]) {
      expect(p).toContain(v);
    }
    expect(p).toContain(input.siteUrl);
  });
});
/* Footer: tests/tagging-ground-truth.test.ts */
