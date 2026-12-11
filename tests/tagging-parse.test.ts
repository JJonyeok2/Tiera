/* ---------------------------------------------------------------------------
 * Header: 모델 응답 파싱 테스트. SPEC 27.3, 27.8.
 *
 * 형식 문제(코드펜스, 앞뒤 설명)는 받아 주고, 값 문제(enum 밖, 필드 누락, 타입 틀림)는
 * 실패로 남기는지 본다. 이 경계가 무너지면 우리가 고친 답을 모델 점수로 착각하게 된다.
 * ------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { parseTagResponse } from "@/lib/tagging/parse";

const VALID = {
  purpose: "CHAT",
  alsoFor: ["RESEARCH", "IMAGE"],
  pricingKind: "FREEMIUM",
  koreanLevel: "GOOD",
  platforms: ["WEB", "IOS"],
  studentFree: false,
};
const json = (o: object) => JSON.stringify(o);

describe("parseTagResponse — 받아 주는 형식", () => {
  it("순수 JSON", () => {
    const p = parseTagResponse("x", json(VALID));
    expect(p).toEqual({
      slug: "x",
      ok: true,
      tags: { ...VALID, alsoFor: ["IMAGE", "RESEARCH"], platforms: ["IOS", "WEB"] },
      sources: [],
    });
  });

  it("```json 코드펜스", () => {
    const p = parseTagResponse("x", "```json\n" + json(VALID) + "\n```");
    expect(p.ok).toBe(true);
  });

  it("앞뒤 설명(뒤에 중괄호가 또 나와도 첫 객체만)", () => {
    const text = `확인해 보니 이렇습니다.\n${json({ ...VALID, note: "a {b} c" })}\n참고: {추가 설명}`;
    const p = parseTagResponse("x", text, ["https://example.com"]);
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.sources).toEqual(["https://example.com"]);
      // 모르는 키(note)는 버린다
      expect(Object.keys(p.tags).sort()).toEqual(
        ["alsoFor", "koreanLevel", "platforms", "pricingKind", "purpose", "studentFree"],
      );
    }
  });

  it("정규화: 중복 제거, 정렬, alsoFor에서 purpose 제거", () => {
    const p = parseTagResponse("x", json({ ...VALID, alsoFor: ["CHAT", "IMAGE", "IMAGE"], platforms: ["WEB", "WEB", "ANDROID"] }));
    expect(p.ok && p.tags.alsoFor).toEqual(["IMAGE"]);
    expect(p.ok && p.tags.platforms).toEqual(["ANDROID", "WEB"]);
  });

  it("koreanLevel UNKNOWN은 유효한 답이다", () => {
    expect(parseTagResponse("x", json({ ...VALID, koreanLevel: "UNKNOWN" })).ok).toBe(true);
  });
});

describe("parseTagResponse — 실패로 남기는 경우", () => {
  it.each([
    ["purpose enum 밖", { ...VALID, purpose: "CHATBOT" }, "purpose"],
    ["alsoFor 원소 enum 밖", { ...VALID, alsoFor: ["MUSIC"] }, "alsoFor"],
    ["pricingKind 소문자", { ...VALID, pricingKind: "freemium" }, "pricingKind"],
    ["koreanLevel 공백", { ...VALID, koreanLevel: "GOOD " }, "koreanLevel"],
    ["platforms 원소 enum 밖", { ...VALID, platforms: ["MAC"] }, "platforms"],
    ["studentFree 문자열", { ...VALID, studentFree: "true" }, "studentFree"],
  ])("%s", (_name, body, field) => {
    const raw = json(body);
    const p = parseTagResponse("x", raw);
    expect(p.ok).toBe(false);
    if (!p.ok) {
      expect(p.error).toContain(field);
      expect(p.raw).toBe(raw);
    }
  });

  it("필드 누락", () => {
    const rest: Partial<typeof VALID> = { ...VALID };
    delete rest.studentFree;
    const p = parseTagResponse("x", json(rest));
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.error).toContain("studentFree");
  });

  it("JSON이 아예 없음", () => {
    const p = parseTagResponse("x", "죄송하지만 확인할 수 없습니다.");
    expect(p).toEqual({ slug: "x", ok: false, error: expect.any(String), raw: "죄송하지만 확인할 수 없습니다." });
  });

  it("깨진 JSON", () => {
    const p = parseTagResponse("x", '{"purpose": "CHAT", alsoFor: }');
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.error).toMatch(/JSON/);
  });

  it("닫히지 않은 객체", () => {
    expect(parseTagResponse("x", '{"purpose": "CHAT"').ok).toBe(false);
  });

  it("배열이 객체 대신 오면 실패", () => {
    expect(parseTagResponse("x", "[1,2]").ok).toBe(false);
  });
});
/* Footer: tests/tagging-parse.test.ts */
