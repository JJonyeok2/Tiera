/* Header: PATCH/DELETE /api/reviews/[id] — 본인 리뷰만 다룰 수 있다. */
import { NextResponse } from "next/server";
import { rateLimit, REVIEW_EDIT_LIMIT, sweepRateLimit } from "@/lib/rate-limit";
import { auth } from "@/auth";
import { deleteReview, ReviewError, updateReview } from "@/lib/reviews";
import { reviewInputSchema } from "@/lib/validation";

async function requireUser() {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** 수정, 삭제는 매번 점수 재계산을 돌리므로 횟수를 센다. 통과하면 null. */
function limitEdits(userId: string) {
  sweepRateLimit();
  const rl = rateLimit(`review-edit:${userId}`, REVIEW_EDIT_LIMIT.limit, REVIEW_EDIT_LIMIT.windowMs);
  if (rl.ok) return null;
  return NextResponse.json(
    { error: { code: "RATE_LIMITED", message: "잠시 후 다시 시도해 주세요." } },
    { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
  );
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await requireUser();
  if (!userId) return unauthorized();
  const limited = limitEdits(userId);
  if (limited) return limited;

  const parsed = reviewInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "입력한 내용을 다시 확인해 주세요." } },
      { status: 400 }
    );
  }

  try {
    return NextResponse.json({ data: await updateReview(userId, (await ctx.params).id, parsed.data) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await requireUser();
  if (!userId) return unauthorized();
  const limited = limitEdits(userId);
  if (limited) return limited;
  try {
    return NextResponse.json({ data: await deleteReview(userId, (await ctx.params).id) });
  } catch (e) {
    return errorResponse(e);
  }
}

function unauthorized() {
  return NextResponse.json(
    { error: { code: "UNAUTHORIZED", message: "로그인이 필요해요." } },
    { status: 401 }
  );
}

function errorResponse(e: unknown) {
  if (e instanceof ReviewError) {
    const status = e.code === "FORBIDDEN" ? 403 : e.code === "DUPLICATE" ? 409 : 404;
    return NextResponse.json({ error: { code: e.code, message: e.message } }, { status });
  }
  console.error(e);
  return NextResponse.json({ error: { code: "INTERNAL", message: "처리하지 못했어요. 잠시 후 다시 해주세요." } }, { status: 500 });
}
/* Footer: app/api/reviews/[id]/route.ts */
