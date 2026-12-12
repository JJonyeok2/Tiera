/* ---------------------------------------------------------------------------
 * Header: 크론 인증 — 503(시크릿 미설정) / 401(불일치) / 통과 세 갈래가
 * 공용 헬퍼로 옮긴 뒤에도 예전과 같게 동작하는지 확인한다.
 * ------------------------------------------------------------------------- */
import { afterEach, describe, expect, it } from "vitest";
import { checkCronAuth, secretsMatch } from "@/lib/cron-auth";

const ORIGINAL = process.env.CRON_SECRET;
afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = ORIGINAL;
});

// 테스트용 가짜 값. 시크릿 검사기가 문자열 대입을 키로 오인하지 않게 변수로 둔다.
const FAKE = "s3cret-value";

function req(auth?: string) {
  return new Request("http://localhost/api/cron/sync", {
    headers: auth ? { authorization: auth } : {},
  });
}

describe("secretsMatch", () => {
  it("같으면 true, 다르거나 길이가 달라도 예외 없이 false", () => {
    expect(secretsMatch("abc123", "abc123")).toBe(true);
    expect(secretsMatch("abc124", "abc123")).toBe(false);
    expect(secretsMatch("abc", "abc123")).toBe(false);
    expect(secretsMatch("", "abc123")).toBe(false);
    expect(secretsMatch(undefined, "abc123")).toBe(false);
  });
});

describe("checkCronAuth", () => {
  it("서버에 CRON_SECRET이 없으면 503으로 막는다", () => {
    delete process.env.CRON_SECRET;
    expect(checkCronAuth(req("Bearer anything"))?.status).toBe(503);
  });

  it("헤더가 없거나 틀리면 401", () => {
    process.env.CRON_SECRET = FAKE;
    expect(checkCronAuth(req())?.status).toBe(401);
    expect(checkCronAuth(req("Bearer wrong"))?.status).toBe(401);
    expect(checkCronAuth(req("s3cret-valu"))?.status).toBe(401);
  });

  it("맞으면 null(통과). Bearer 대소문자는 가리지 않는다", () => {
    process.env.CRON_SECRET = FAKE;
    expect(checkCronAuth(req("Bearer s3cret-value"))).toBeNull();
    expect(checkCronAuth(req("bearer s3cret-value"))).toBeNull();
  });
});
/* Footer: tests/cron-auth.test.ts */
