/* Header: 공지 띠 기간 판정 (SPEC 28) */
import { describe, expect, it } from "vitest";
import { CURRENT_NOTICE, dismissKey, isNoticeActive, isSafeNoticeHref, jsLiteral, noticeHideScript, type SiteNotice } from "@/lib/notice";

const base: SiteNotice = { id: "t", text: "t", linkLabel: "t", href: "https://example.go.kr", endsAt: "2027-01-31T23:59:59+09:00" };

describe("isNoticeActive", () => {
  it("끝나는 시각까지는 띄운다 (KST 기준)", () => {
    expect(isNoticeActive(base, new Date("2027-01-31T14:59:59Z"))).toBe(true);
  });
  it("1초라도 지나면 내린다", () => {
    expect(isNoticeActive(base, new Date("2027-01-31T15:00:00Z"))).toBe(false);
  });
  it("공지가 없거나 날짜가 깨졌으면 띄우지 않는다", () => {
    expect(isNoticeActive(null)).toBe(false);
    expect(isNoticeActive({ ...base, endsAt: "언젠가" })).toBe(false);
  });
});

describe("닫기 기록", () => {
  it("공지마다 키가 달라서 다음 공지는 다시 뜬다", () => {
    expect(dismissKey("a")).not.toBe(dismissKey("b"));
  });
  it("스크립트에 들어가는 키는 JSON으로 이스케이프된다", () => {
    expect(noticeHideScript({ ...base, id: 'x"y' })).toContain(JSON.stringify(dismissKey('x"y')));
  });
});

describe("QA 2026-12-15", () => {
  it("스크립트 안에 </script>가 그대로 들어가지 않는다", () => {
    const out = jsLiteral("</script><img src=x onerror=alert(1)><!--");
    expect(out).not.toMatch(/<|>/);
    expect(JSON.parse(out)).toBe("</script><img src=x onerror=alert(1)><!--");
  });
  it("id 형식이 틀리면 공지를 띄우지 않는다", () => {
    expect(isNoticeActive({ ...base, id: "</script>" }, new Date("2026-12-15T00:00:00Z"))).toBe(false);
  });
  it("날짜가 깨졌으면 스크립트를 내지 않는다", () => {
    expect(noticeHideScript({ ...base, endsAt: "언젠가" })).toBe("");
  });
  it("https와 사이트 안 주소만 링크로 받는다", () => {
    expect(isSafeNoticeHref("https://ai4all.go.kr")).toBe(true);
    expect(isSafeNoticeHref("/about")).toBe(true);
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "/\\evil.com", "http://x.go.kr", "언젠가"]) {
      expect(isSafeNoticeHref(bad)).toBe(false);
    }
  });
});

describe("지금 공지", () => {
  it("링크는 정부 도메인이다", () => {
    if (!CURRENT_NOTICE) return;
    expect(new URL(CURRENT_NOTICE.href).hostname.endsWith(".go.kr")).toBe(true);
  });
});
/* Footer: tests/notice.test.ts */
