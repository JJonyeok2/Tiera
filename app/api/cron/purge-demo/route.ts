/* Header: POST /api/cron/purge-demo — 시드가 만든 더미 리뷰 삭제.
   CRON_SECRET으로 보호한다. 삭제 범위는 @tiera.local 계정으로 한정되어 있어
   실제 사용자의 평가는 이 경로로 지워질 수 없다 (lib/demo-data.ts 참고). */
import { NextResponse } from "next/server";
import { checkCronAuth } from "@/lib/cron-auth";
import { purgeDemoReviews } from "@/lib/demo-data";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const denied = checkCronAuth(req);
  if (denied) return denied;

  try {
    return NextResponse.json({ data: await purgeDemoReviews() });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: { code: "PURGE_FAILED", message: "삭제하지 못했어요." } },
      { status: 500 }
    );
  }
}
/* Footer: app/api/cron/purge-demo/route.ts */
