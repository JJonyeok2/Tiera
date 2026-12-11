/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 평가 — 리포트 묶기. SPEC 27.4, 27.5.
 *
 * 채점 결과와 실행 조건(모델, 검색 여부, 비용)을 data/tagging-report.json 모양 하나로
 * 묶는다. 실행 조건을 결과와 같이 남겨야 검색 켠 것과 끈 것을 나중에 나란히 비교할 수 있다.
 * 파일 쓰기는 CLI가 한다. 여기는 순수 함수라 createdAt도 밖에서 넣을 수 있게 열어 둔다
 * (테스트와 픽스처가 매번 같은 결과를 내도록).
 * ------------------------------------------------------------------------- */
import { findMismatches, scoreAll } from "@/lib/tagging/score";
import type { TaggingReport, TagPrediction, ToolTags } from "@/lib/tagging/types";

export function buildReport(args: {
  model: string;
  search: boolean;
  predictions: TagPrediction[];
  truth: Map<string, ToolTags>;
  names: Map<string, string>;
  usage: TaggingReport["usage"];
  createdAt?: string;
}): TaggingReport {
  const { predictions, truth, names } = args;
  // 실패는 점수에서 빠지는 대신 여기 이름과 이유가 남는다. 조용히 사라지지 않게.
  const failed = predictions.flatMap((p) => (p.ok ? [] : [{ slug: p.slug, error: p.error }]));

  return {
    version: 1,
    createdAt: args.createdAt ?? new Date().toISOString(),
    model: args.model,
    search: args.search,
    total: predictions.length,
    succeeded: predictions.length - failed.length,
    failed,
    scores: scoreAll(truth, predictions),
    mismatches: findMismatches(truth, predictions, names),
    usage: args.usage,
  };
}
/* Footer: lib/tagging/report.ts */
