/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 판정 기준 — "초안으로 써도 됨" / "사람이 확인". SPEC 27.6.
 *
 * 기준을 상수 하나로 둔다. 숫자를 바꾸면 화면 문구와 배지가 같이 바뀐다.
 * 다중 라벨(alsoFor, platforms)은 F1이 아니라 완전일치율로 판정한다. 초안으로 쓴다는 건
 * 사람이 손대지 않아도 맞아야 한다는 뜻이고, F1은 "대부분 맞음"도 높게 쳐 준다.
 * ------------------------------------------------------------------------- */
import type { FieldScore } from "@/lib/tagging/types";

/** 이 비율(0~1) 이상이면 자동 태깅 초안으로 써도 된다고 본다. */
export const DRAFT_OK_THRESHOLD = 0.8;

export type Verdict = "draft" | "human" | "none";

/** 판정에 쓰는 대표 값. 단일은 정확도, 다중은 완전일치율. */
export function headlineRate(s: FieldScore): number | null {
  return s.kind === "single" ? s.accuracy : s.exactMatch;
}

export function verdictOf(s: FieldScore): Verdict {
  const v = headlineRate(s);
  // 채점된 도구가 0개면 판정할 근거가 없다. "사람이 확인"으로 쓰면 낮게 나온 것처럼 읽힌다.
  if (v === null) return "none";
  return v >= DRAFT_OK_THRESHOLD ? "draft" : "human";
}
/* Footer: app/dev/tagging/verdict.ts */
