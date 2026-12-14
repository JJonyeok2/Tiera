/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 평가 — 공용 타입 계약. SPEC 27.
 *
 * 세 갈래(채점 코어 / Gemini 클라이언트·CLI / /dev/tagging 화면)가 이 파일 하나만
 * 보고 동시에 만들어진다. 여기 모양을 바꾸면 세 군데가 다 깨지니, 바꿀 때는
 * SPEC 27.4부터 고친다.
 *
 * 정답(ground truth)은 db/seed-tools-data.ts의 SEED_TOOLS다. 사람이 공식 사이트를
 * 열어 보고 적은 값이라 이걸 기준으로 모델이 붙인 태그를 채점한다.
 * ------------------------------------------------------------------------- */
import type { KoreanLevel, Platform, PricingKind, ToolPurpose } from "@/db/schema";

/** 채점하는 속성. 화면 표의 행 순서도 이 순서다. */
export const TAG_FIELDS = [
  "purpose",
  "alsoFor",
  "pricingKind",
  "koreanLevel",
  "platforms",
  "studentFree",
] as const;
export type TagField = (typeof TAG_FIELDS)[number];

/** 한 도구에 붙는 태그 묶음. 정답과 예측이 같은 모양이다. */
export interface ToolTags {
  purpose: ToolPurpose;
  alsoFor: ToolPurpose[];
  pricingKind: PricingKind;
  /** 모델도 모르면 UNKNOWN을 낼 수 있다. 지어내는 것보다 낫다(SPEC 27.3). */
  koreanLevel: KoreanLevel;
  platforms: Platform[];
  studentFree: boolean;
}

/** 모델에게 넘기는 입력. summary·priceNote 같은 정답 힌트는 넣지 않는다. */
export interface TagInput {
  slug: string;
  name: string;
  maker: string;
  siteUrl: string;
}

/** 도구 하나에 대한 모델의 답. 파싱 실패도 결과로 남긴다(조용히 빼지 않는다). */
export type TagPrediction =
  | { slug: string; ok: true; tags: ToolTags; sources: string[] }
  | { slug: string; ok: false; error: string; raw?: string };

/** 단일 라벨 속성(purpose, pricingKind, koreanLevel, studentFree)의 점수. */
export interface SingleLabelScore {
  kind: "single";
  field: TagField;
  /** 채점에 들어간 도구 수. 정답이 UNKNOWN인 koreanLevel은 빠진다. */
  evaluated: number;
  correct: number;
  /** correct / evaluated. evaluated가 0이면 null. */
  accuracy: number | null;
  /** 모델이 UNKNOWN이라고 답한 수(koreanLevel만 의미 있음). 틀림으로 센다. */
  abstained: number;
  /** confusion[정답][예측] = 개수 */
  confusion: Record<string, Record<string, number>>;
}

/** 여러 라벨 속성(alsoFor, platforms)의 점수. 도구별 집합 비교의 평균. */
export interface MultiLabelScore {
  kind: "multi";
  field: TagField;
  evaluated: number;
  /** 정답 집합과 예측 집합이 완전히 같은 비율 */
  exactMatch: number | null;
  /** 라벨 단위 micro precision / recall / F1 */
  precision: number | null;
  recall: number | null;
  f1: number | null;
}

export type FieldScore = SingleLabelScore | MultiLabelScore;

/** 도구 하나에서 틀린 속성 목록. 화면의 "틀린 것" 표가 이걸 그대로 그린다. */
export interface ToolMismatch {
  slug: string;
  name: string;
  field: TagField;
  expected: string;
  predicted: string;
}

/** 평가 한 번의 결과. data/tagging-report.json에 이 모양 그대로 저장된다. */
export interface TaggingReport {
  /** 리포트 형식 버전. 모양이 바뀌면 올린다. */
  version: 1;
  /** ISO 시각 */
  createdAt: string;
  model: string;
  /** Google 검색 grounding을 켰는지. 켠 것/끈 것 정확도를 나란히 비교하려고 남긴다. */
  search: boolean;
  /** 대상 도구 수(= SEED_TOOLS 중 이번에 돌린 수) */
  total: number;
  /** 파싱까지 성공한 수 */
  succeeded: number;
  failed: { slug: string; error: string }[];
  /** TAG_FIELDS 순서 */
  scores: FieldScore[];
  mismatches: ToolMismatch[];
  /** 호출 비용 감 잡기용. 모르면 null. */
  usage: { inputTokens: number | null; outputTokens: number | null; elapsedMs: number };
}
/* Footer: lib/tagging/types.ts */
