/* Header: 공지 띠 기간 판정, 정렬, 스크립트 (SPEC 28, 29) */
import { describe, expect, it } from "vitest";
import {
  NOTICES,
  NOTICE_DAYS,
  activeNotices,
  dismissKey,
  isNoticeActive,
  isSafeNoticeHref,
  jsLiteral,
  noticeEnd,
  noticeExpiryCss,
  noticeHideScript,
  type SiteNotice,
} from "@/lib/notice";

const base: SiteNotice = {
  id: "t",
  text: "t",
  linkLabel: "t",
  href: "https://example.go.kr",
  startsAt: "2026-12-15T10:00:00+09:00",
  endsAt: "2027-01-31T23:59:59+09:00",
};
const at = (iso: string) => new Date(iso);

describe("isNoticeActive", () => {
  it("끝나는 시각까지는 띄운다 (KST 기준)", () => {
    expect(isNoticeActive(base, at("2027-01-31T14:59:59Z"))).toBe(true);
  });
  it("1초라도 지나면 내린다", () => {
    expect(isNoticeActive(base, at("2027-01-31T15:00:00Z"))).toBe(false);
  });
  it("시작 전에는 띄우지 않는다", () => {
    expect(isNoticeActive(base, at("2026-12-15T00:59:59Z"))).toBe(false);
    expect(isNoticeActive(base, at("2026-12-15T01:00:00Z"))).toBe(true);
  });
  it("공지가 없거나 날짜가 깨졌거나 끝이 시작보다 앞이면 띄우지 않는다", () => {
    expect(isNoticeActive(null)).toBe(false);
    expect(isNoticeActive({ ...base, endsAt: "언젠가" })).toBe(false);
    expect(isNoticeActive({ ...base, startsAt: "언젠가" })).toBe(false);
    expect(isNoticeActive({ ...base, endsAt: "2026-12-01T00:00:00+09:00" }, at("2026-12-10T00:00:00Z"))).toBe(false);
  });
});

describe("기본 기간 30일 (SPEC 29.2)", () => {
  const noEnd: SiteNotice = { ...base, endsAt: undefined };
  it("endsAt이 없으면 시작부터 30일", () => {
    expect(NOTICE_DAYS).toBe(30);
    expect(noticeEnd(noEnd) - Date.parse(noEnd.startsAt)).toBe(30 * 24 * 60 * 60 * 1000);
  });
  it("30일째까지 보이고 그 뒤로는 빠진다", () => {
    expect(isNoticeActive(noEnd, at("2027-01-14T01:00:00Z"))).toBe(true);
    expect(isNoticeActive(noEnd, at("2027-01-14T01:00:01Z"))).toBe(false);
  });
});

describe("activeNotices", () => {
  const a: SiteNotice = { ...base, id: "a", startsAt: "2026-12-01T00:00:00+09:00", endsAt: undefined };
  const b: SiteNotice = { ...base, id: "b", startsAt: "2026-12-10T00:00:00+09:00", endsAt: undefined };
  const c: SiteNotice = { ...base, id: "c", startsAt: "2026-12-20T00:00:00+09:00", endsAt: undefined };
  const old: SiteNotice = { ...base, id: "old", startsAt: "2026-10-01T00:00:00+09:00", endsAt: undefined };

  it("최근에 시작한 것이 앞, 시작 전과 끝난 것은 뺀다", () => {
    const ids = activeNotices([a, old, c, b], at("2026-12-15T00:00:00Z")).map((n) => n.id);
    expect(ids).toEqual(["b", "a"]);
  });
  it("같은 id가 두 번 있으면 하나만 쓴다", () => {
    expect(activeNotices([b, { ...b, text: "중복" }], at("2026-12-15T00:00:00Z"))).toHaveLength(1);
  });
  it("형식이 틀린 공지는 목록에서 조용히 빠진다", () => {
    const bad = { ...b, id: "</script>" };
    expect(activeNotices([bad, a], at("2026-12-15T00:00:00Z")).map((n) => n.id)).toEqual(["a"]);
  });
});

describe("닫기 기록", () => {
  it("공지마다 키가 달라서 맨 위가 바뀌면 다시 뜬다", () => {
    expect(dismissKey("a")).not.toBe(dismissKey("b"));
  });
  it("스크립트는 맨 위 공지의 키만 본다", () => {
    const s = noticeHideScript([{ ...base, id: "new" }, { ...base, id: "older" }]);
    expect(s).toContain(dismissKey("new"));
    expect(s).not.toContain(dismissKey("older"));
  });
});

describe("숨김 스크립트를 실제로 돌려 본다", () => {
  function run(script: string, now: number, stored: Record<string, string> = {}) {
    const attrs: Record<string, string> = {};
    const doc = { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } };
    const ls = { getItem: (k: string) => stored[k] ?? null };
    const fakeDate = { now: () => now };
    new Function("document", "localStorage", "Date", script)(doc, ls, fakeDate);
    return attrs;
  }
  const head: SiteNotice = { ...base, id: "head" };
  const past: SiteNotice = { ...base, id: "past", endsAt: "2026-12-20T00:00:00+09:00" };

  it("닫은 적 없고 기간 안이면 아무것도 안 붙인다", () => {
    expect(run(noticeHideScript([head, past]), Date.parse("2026-12-16T00:00:00Z"))).toEqual({});
  });
  it("맨 위를 닫았으면 띠 전체를 숨긴다", () => {
    const attrs = run(noticeHideScript([head]), Date.parse("2026-12-16T00:00:00Z"), { [dismissKey("head")]: "1" });
    expect(attrs).toHaveProperty("data-notice-hidden");
  });
  it("지난 소식 중 끝난 것만 표시한다", () => {
    const attrs = run(noticeHideScript([head, past]), Date.parse("2026-12-25T00:00:00Z"));
    expect(attrs["data-notice-expired"]).toBe("past");
    expect(attrs).not.toHaveProperty("data-notice-hidden");
  });
});

describe("QA 2026-12-15", () => {
  it("스크립트 안에 </script>가 그대로 들어가지 않는다", () => {
    const out = jsLiteral("</script><img src=x onerror=alert(1)><!--");
    expect(out).not.toMatch(/<|>/);
    expect(JSON.parse(out)).toBe("</script><img src=x onerror=alert(1)><!--");
  });
  it("날짜가 깨졌으면 스크립트를 내지 않는다", () => {
    expect(noticeHideScript([{ ...base, endsAt: "언젠가" }])).toBe("");
    expect(noticeHideScript([])).toBe("");
  });
  it("CSS 규칙에는 형식이 맞는 id만 들어간다", () => {
    const css = noticeExpiryCss([{ ...base, id: "ok-1" }, { ...base, id: '"]{}*{display:none' }]);
    expect(css).toContain('[data-notice-item="ok-1"]');
    expect(css).not.toContain("*{");
  });
  it("https와 사이트 안 주소만 링크로 받는다", () => {
    expect(isSafeNoticeHref("https://ai4all.go.kr")).toBe(true);
    expect(isSafeNoticeHref("/about")).toBe(true);
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "/\\evil.com", "http://x.go.kr", "언젠가"]) {
      expect(isSafeNoticeHref(bad)).toBe(false);
    }
  });
});

describe("지금 공지 목록", () => {
  it("모든 공지가 형식을 통과한다 (오타로 조용히 빠지는 걸 막는다)", () => {
    for (const n of NOTICES) {
      expect(isNoticeActive(n, new Date(Date.parse(n.startsAt)))).toBe(true);
    }
  });
  it("id가 겹치지 않는다", () => {
    expect(new Set(NOTICES.map((n) => n.id)).size).toBe(NOTICES.length);
  });
  it("모두의 AI 공지는 한 달, 정부 도메인으로 건다", () => {
    const modu = NOTICES.find((n) => n.id === "modu-ai-2026-12");
    expect(modu?.endsAt).toBe("2027-01-15T23:59:59+09:00");
    expect(new URL(modu!.href).hostname.endsWith(".go.kr")).toBe(true);
  });
});
/* Footer: tests/notice.test.ts */
