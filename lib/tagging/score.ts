/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 평가 — 채점. SPEC 27.4.
 *
 * 규칙 요약
 * - 실패한 예측(ok:false)은 모든 속성의 분모에서 뺀다. 실패는 report.failed에 따로 남는다.
 *   여기서 틀림으로 세면 "모델이 틀린 것"과 "API가 죽은 것"이 한 숫자에 섞인다.
 * - 정답 맵에 없는 slug의 예측도 뺀다. 비교할 정답이 없으니 맞다 틀리다를 말할 수 없다.
 * - koreanLevel은 정답이 UNKNOWN인 도구를 분모에서 뺀다. 사람도 확인 못한 걸 모델에게
 *   맞히라고 할 수 없다. 반대로 모델이 UNKNOWN이라고 답하면 틀림으로 세되 abstained에
 *   따로 센다. 지어낸 오답과 모른다는 답은 다른 실패라서 화면에서 갈라 보여 준다.
 * - studentFree는 정답 true가 적어 정확도만 보면 "전부 false"가 높게 나온다. 그래서
 *   불리언도 혼동행렬("true"/"false" 키)을 같이 만든다.
 * - 다중 라벨은 micro 평균이다. 도구마다 라벨 수가 달라서 도구별 F1을 평균내면
 *   라벨이 하나뿐인 도구 하나가 평균을 크게 흔든다.
 * ------------------------------------------------------------------------- */
import {
  TAG_FIELDS,
  type FieldScore,
  type MultiLabelScore,
  type SingleLabelScore,
  type TagField,
  type TagPrediction,
  type ToolMismatch,
  type ToolTags,
} from "@/lib/tagging/types";

/** 틀린 것 표에서 빈 집합을 적는 문자열. 화면(app/dev/tagging)이 이 값으로 알아본다. */
export const EMPTY_SET_DISPLAY = "(없음)";

type SingleField = "purpose" | "pricingKind" | "koreanLevel" | "studentFree";
type MultiField = "alsoFor" | "platforms";

const MULTI_FIELDS: readonly TagField[] = ["alsoFor", "platforms"];

function isMulti(field: TagField): field is MultiField {
  return MULTI_FIELDS.includes(field);
}

/** 채점 대상 쌍만 남긴다: 성공한 예측 + 정답이 있는 slug. */
function pairs(
  truth: Map<string, ToolTags>,
  preds: TagPrediction[],
): { slug: string; truth: ToolTags; pred: ToolTags }[] {
  const out: { slug: string; truth: ToolTags; pred: ToolTags }[] = [];
  for (const p of preds) {
    if (!p.ok) continue;
    const t = truth.get(p.slug);
    if (!t) continue;
    out.push({ slug: p.slug, truth: t, pred: p.tags });
  }
  return out;
}

/** 단일 라벨 값을 혼동행렬 키로. 불리언은 "true"/"false" 문자열이 된다. */
function singleKey(tags: ToolTags, field: SingleField): string {
  return String(tags[field]);
}

function ratio(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

function scoreSingle(
  field: SingleField,
  truth: Map<string, ToolTags>,
  preds: TagPrediction[],
): SingleLabelScore {
  let evaluated = 0;
  let correct = 0;
  let abstained = 0;
  const confusion: Record<string, Record<string, number>> = {};

  for (const { truth: t, pred: p } of pairs(truth, preds)) {
    if (field === "koreanLevel" && t.koreanLevel === "UNKNOWN") continue;
    const tk = singleKey(t, field);
    const pk = singleKey(p, field);
    evaluated++;
    if (tk === pk) correct++;
    if (field === "koreanLevel" && p.koreanLevel === "UNKNOWN") abstained++;
    const row = (confusion[tk] ??= {});
    row[pk] = (row[pk] ?? 0) + 1;
  }

  return {
    kind: "single",
    field,
    evaluated,
    correct,
    accuracy: ratio(correct, evaluated),
    abstained,
    confusion,
  };
}

function scoreMulti(
  field: MultiField,
  truth: Map<string, ToolTags>,
  preds: TagPrediction[],
): MultiLabelScore {
  let evaluated = 0;
  let exact = 0;
  let tp = 0;
  let predCount = 0;
  let truthCount = 0;

  for (const { truth: t, pred: p } of pairs(truth, preds)) {
    const ts = new Set<string>(t[field]);
    const ps = new Set<string>(p[field]);
    evaluated++;
    let hit = 0;
    for (const v of ps) if (ts.has(v)) hit++;
    tp += hit;
    predCount += ps.size;
    truthCount += ts.size;
    // 빈 집합끼리도 일치다. "다른 용도 없음"을 맞힌 것도 맞힌 것이다.
    if (hit === ts.size && hit === ps.size) exact++;
  }

  const precision = ratio(tp, predCount);
  const recall = ratio(tp, truthCount);
  // 한쪽 분모가 0이라 precision이나 recall이 정의되지 않아도, 다른 쪽이 0이면
  // 맞힌 라벨이 하나도 없다는 건 분명하다. 이때 F1은 "채점 안 됨"(null)이 아니라 0이다.
  // 예: 정답에는 용도가 있는데 모델이 하나도 안 냄(recall 0), 그 반대(precision 0).
  const f1 =
    precision === 0 || recall === 0
      ? 0
      : precision === null || recall === null
        ? null
        : (2 * precision * recall) / (precision + recall);

  return {
    kind: "multi",
    field,
    evaluated,
    exactMatch: ratio(exact, evaluated),
    precision,
    recall,
    f1,
  };
}

export function scoreField(
  field: TagField,
  truth: Map<string, ToolTags>,
  preds: TagPrediction[],
): FieldScore {
  return isMulti(field)
    ? scoreMulti(field, truth, preds)
    : scoreSingle(field as SingleField, truth, preds);
}

export function scoreAll(
  truth: Map<string, ToolTags>,
  preds: TagPrediction[],
): FieldScore[] {
  return TAG_FIELDS.map((f) => scoreField(f, truth, preds));
}

/** 화면 표에 그대로 찍을 문자열. 빈 배열을 ""로 두면 칸이 비어 "값 없음"인지 "버그"인지 헷갈린다. */
function display(tags: ToolTags, field: TagField): string {
  const v = tags[field];
  if (Array.isArray(v)) return v.length === 0 ? EMPTY_SET_DISPLAY : [...v].sort().join(", ");
  return String(v);
}

function sameValue(a: ToolTags, b: ToolTags, field: TagField): boolean {
  if (isMulti(field)) {
    const as = new Set<string>(a[field]);
    const bs = new Set<string>(b[field]);
    return as.size === bs.size && [...as].every((v) => bs.has(v));
  }
  return a[field as SingleField] === b[field as SingleField];
}

export function findMismatches(
  truth: Map<string, ToolTags>,
  preds: TagPrediction[],
  names: Map<string, string>,
): ToolMismatch[] {
  const out: ToolMismatch[] = [];
  for (const { slug, truth: t, pred: p } of pairs(truth, preds)) {
    for (const field of TAG_FIELDS) {
      // 점수에서 뺀 칸은 "틀린 것"에도 넣지 않는다. 점수와 목록이 서로 다른 말을 하면 안 된다.
      if (field === "koreanLevel" && t.koreanLevel === "UNKNOWN") continue;
      if (sameValue(t, p, field)) continue;
      out.push({
        slug,
        name: names.get(slug) ?? slug,
        field,
        expected: display(t, field),
        predicted: display(p, field),
      });
    }
  }
  return out;
}
/* Footer: lib/tagging/score.ts */
