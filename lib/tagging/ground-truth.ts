/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 평가 — 정답지와 모델 입력. SPEC 27.3, 27.5.
 *
 * 정답은 SEED_TOOLS다. 사람이 공식 사이트를 열어 보고 적은 값이라 따로 정답 파일을
 * 만들지 않는다. 두 벌을 두면 시드를 고칠 때 정답이 낡는다.
 *
 * 모델 입력(TagInput)은 slug, name, maker, siteUrl 네 개만 꺼낸다. summary,
 * priceNote, koreanNote, caution, aliases에는 정답이 문장으로 들어 있어서
 * 하나라도 넘기면 채점이 아니라 베끼기가 된다. 그래서 스프레드로 복사하지 않고
 * 필드를 하나씩 집어 온다. SeedTool에 필드가 늘어도 입력에 새어 들어가지 않는다.
 * ------------------------------------------------------------------------- */
import { SEED_TOOLS, type SeedTool } from "@/db/seed-tools-data";
import type { TagInput, ToolTags } from "@/lib/tagging/types";

/** 다중 라벨은 순서가 의미 없으니 정렬해 둔다. 화면의 "정답" 문자열도 매번 같게 나온다. */
function sorted<T extends string>(values: readonly T[]): T[] {
  return [...new Set(values)].sort();
}

/**
 * 시드 한 줄 → 정답 태그.
 * alsoFor·studentFree는 시드에서 생략 가능하다. 생략은 "없음/아님"으로 적은 것이라
 * 빈 배열·false로 채운다(모름이 아니다).
 */
export function groundTruthOf(t: SeedTool): ToolTags {
  return {
    purpose: t.purpose,
    alsoFor: sorted(t.alsoFor ?? []),
    pricingKind: t.pricingKind,
    koreanLevel: t.koreanLevel,
    platforms: sorted(t.platforms),
    studentFree: t.studentFree ?? false,
  };
}

/** 시드 한 줄 → 모델 입력. 네 필드 외에는 절대 넣지 않는다(헤더 참고). */
export function toTagInput(t: SeedTool): TagInput {
  return { slug: t.slug, name: t.name, maker: t.maker, siteUrl: t.siteUrl };
}

export const TAG_INPUTS: TagInput[] = SEED_TOOLS.map(toTagInput);

export const GROUND_TRUTH: Map<string, ToolTags> = new Map(
  SEED_TOOLS.map((t) => [t.slug, groundTruthOf(t)]),
);

/** 틀린 것 표에 slug 대신 사람이 읽는 이름을 쓰려고 둔다. */
export const TOOL_NAMES: Map<string, string> = new Map(
  SEED_TOOLS.map((t) => [t.slug, t.name]),
);
/* Footer: lib/tagging/ground-truth.ts */
