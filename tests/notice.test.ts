/* Header: 공지 띠 기간 판정 (SPEC 28) */
import { describe, expect, it } from "vitest";
import { CURRENT_NOTICE, dismissKey, isNoticeActive, noticeHideScript, type SiteNotice } from "@/lib/notice";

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

describe("지금 공지", () => {
  it("링크는 정부 도메인이다", () => {
    if (!CURRENT_NOTICE) return;
    expect(new URL(CURRENT_NOTICE.href).hostname.endsWith(".go.kr")).toBe(true);
  });
});
/* Footer: tests/notice.test.ts */
