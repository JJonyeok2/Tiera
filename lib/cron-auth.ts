/* ---------------------------------------------------------------------------
 * Header: 크론 엔드포인트 인증(CRON_SECRET Bearer 검증).
 *
 * 크론 라우트 네 곳이 같은 검사를 각자 복사해 쓰고 있었고, 비교를 `!==`로
 * 했다. 문자열 비교는 앞에서부터 다른 글자를 만나면 바로 끝나서, 응답 시간
 * 차이로 시크릿을 한 글자씩 맞혀 볼 여지가 남는다. 네트워크 너머로는 현실성이
 * 낮지만 고치는 비용이 작아서 한 곳으로 모으면서 고정 시간 비교로 바꿨다.
 *
 * 두 값을 SHA-256으로 같은 길이로 맞춘 뒤 timingSafeEqual로 비교한다.
 * 길이가 다르면 timingSafeEqual이 예외를 던지고, 길이 검사를 따로 두면
 * 그 자체가 시크릿 길이를 알려 주기 때문이다.
 *
 * 동작은 그대로다: 서버에 시크릿이 없으면 503(fail closed), 틀리면 401.
 * ------------------------------------------------------------------------- */
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

function digest(v: string) {
  return createHash("sha256").update(v).digest();
}

/** 문자열 두 개를 응답 시간 차이 없이 비교한다. */
export function secretsMatch(provided: string | null | undefined, secret: string): boolean {
  if (typeof provided !== "string") return false;
  return timingSafeEqual(digest(provided), digest(secret));
}

/**
 * 통과하면 null, 막아야 하면 바로 돌려줄 응답을 준다.
 * 사용: `const denied = checkCronAuth(req); if (denied) return denied;`
 */
export function checkCronAuth(req: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // "서버에 시크릿이 없음"과 "보낸 값이 틀림"을 구분해 준다.
    // 둘 다 401로 뭉뚱그리면 설정 실수인지 인증 실패인지 알 방법이 없다.
    return NextResponse.json(
      {
        error: {
          code: "CRON_SECRET_NOT_SET",
          message: "서버에 CRON_SECRET이 설정되어 있지 않습니다. Vercel 환경변수와 재배포 여부를 확인하세요.",
        },
      },
      { status: 503 },
    );
  }

  const provided = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!secretsMatch(provided, secret)) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "시크릿이 일치하지 않습니다." } },
      { status: 401 },
    );
  }
  return null;
}
/* Footer: lib/cron-auth.ts */
