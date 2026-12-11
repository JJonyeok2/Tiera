/* ---------------------------------------------------------------------------
 * Header: /dev/tagging — 자동 태깅 정확도. SPEC 27.6.
 *
 * LLM이 붙인 도구 태그를 사람이 적은 정답(SEED_TOOLS)으로 채점한 결과를 그린다.
 * 평가는 로컬 CLI(npm run tag:eval)가 돌리고 data/tagging-report.json을 커밋한다.
 * 이 화면은 그 파일만 읽는다. 운영 서버에서 Gemini를 부르지 않는다(SPEC 27.2).
 *
 * 순서: 실행 정보 → 속성별 점수와 판정 → 혼동행렬(purpose, pricingKind, koreanLevel)
 * → 틀린 것 목록. 리포트가 없으면 실행 방법만 보인다.
 * 비율은 0~1로 저장돼 있고 %는 여기서만 만든다.
 * ------------------------------------------------------------------------- */
import { EMPTY_SET_DISPLAY } from "@/lib/tagging/score";
import type { Metadata } from "next";
import CodeBlock from "@/components/dev/CodeBlock";
import { Badge } from "@/components/dev/DevBits";
import { KOREAN_LEVEL_LABEL, PLATFORM_LABEL, PRICING_LABEL, PURPOSE_LABEL } from "@/lib/labels";
import { shareMeta } from "@/lib/site";
import { loadTaggingReport } from "@/lib/tagging/load-report";
import { TAG_FIELDS, type FieldScore, type SingleLabelScore, type TagField, type TaggingReport } from "@/lib/tagging/types";
import { DRAFT_OK_THRESHOLD, verdictOf } from "./verdict";

const TITLE = "자동 태깅 정확도";
const DESC = "AI가 붙인 도구 태그(용도, 요금 형태, 한국어 지원 등)를 사람이 확인한 정답과 비교한 결과예요.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/dev/tagging" },
  ...shareMeta({ url: "/dev/tagging", title: `${TITLE} — Tiera`, description: DESC }),
};

// 빌드 때 한 번 읽고 굳으면, 새 리포트를 커밋해도 다시 빌드하기 전까지 옛 결과가 보인다.
export const dynamic = "force-dynamic";

const FIELD_LABEL: Record<TagField, string> = {
  purpose: "용도",
  alsoFor: "함께 쓰는 용도",
  pricingKind: "요금 형태",
  koreanLevel: "한국어 지원",
  platforms: "플랫폼",
  studentFree: "학생 무료",
};

/** 속성별 enum 값 → 화면 라벨. lib/labels.ts를 그대로 쓴다(같은 값을 두 군데서 다르게 부르지 않게). */
const VALUE_LABEL: Record<TagField, Record<string, string>> = {
  purpose: PURPOSE_LABEL,
  alsoFor: PURPOSE_LABEL,
  pricingKind: PRICING_LABEL,
  koreanLevel: KOREAN_LEVEL_LABEL,
  platforms: PLATFORM_LABEL,
  studentFree: { true: "예", false: "아니요" },
};

/** 혼동행렬을 그리는 속성. studentFree는 값이 둘뿐이라 점수 표 비고 칸에 한 줄로 쓴다. */
const MATRIX_FIELDS = ["purpose", "pricingKind", "koreanLevel"] as const;

const VERDICT_TEXT = { draft: "초안으로 써도 됨", human: "사람이 확인", none: "채점 안 됨" } as const;

function pct(v: number | null): string {
  if (v === null) return "—";
  // 정수로 반올림하면 0.795가 "80%"로 보이는데 판정은 "사람이 확인"이 된다. 소수 한 자리까지 둔다.
  const n = Math.round(v * 1000) / 10;
  return `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
}

function formatKst(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function valueLabel(field: TagField, code: string): string {
  return VALUE_LABEL[field][code] ?? code;
}

/**
 * 틀린 것 표의 값("IMAGE, CODE" 같은 문자열)을 한국어로 바꾼다.
 * 리포트를 만드는 쪽의 구분자가 바뀌어도 깨지지 않게 쉼표·대괄호·따옴표를 넓게 받고,
 * 모르는 값은 그대로 보여준다(지우면 무엇이 틀렸는지 알 수 없다).
 */
function mismatchValue(field: TagField, raw: string): string {
  // 채점 코어(lib/tagging/score.ts)는 빈 집합을 EMPTY_SET_DISPLAY로 적는다.
  if (raw.trim() === EMPTY_SET_DISPLAY) return "없음";
  const tokens = raw
    .replace(/[[\]"]/g, "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return "없음";
  return tokens.map((t) => valueLabel(field, t)).join(", ");
}

/** 행렬 축: 정답이나 예측에 한 번이라도 나온 값만, labels.ts 순서대로. 11×11을 다 그리면 빈 칸만 많다. */
function matrixAxis(field: TagField, confusion: SingleLabelScore["confusion"]): string[] {
  const seen = new Set<string>();
  for (const [truth, row] of Object.entries(confusion)) {
    seen.add(truth);
    for (const pred of Object.keys(row)) seen.add(pred);
  }
  const order = Object.keys(VALUE_LABEL[field]);
  const known = order.filter((k) => seen.has(k));
  const unknown = [...seen].filter((k) => !order.includes(k)).sort();
  return [...known, ...unknown];
}

function VerdictBadge({ score }: { score: FieldScore }) {
  const v = verdictOf(score);
  return <Badge tone={v === "draft" ? "good" : v === "human" ? "warn" : "plain"}>{VERDICT_TEXT[v]}</Badge>;
}

/** 점수 표의 비고 칸. koreanLevel은 모른다는 답 수, studentFree는 정답 "예"를 몇 개 맞췄는지. */
function ScoreNote({ score }: { score: FieldScore }) {
  if (score.kind === "multi") return <>F1 {pct(score.f1)}</>;
  if (score.field === "koreanLevel") return <>모른다고 답함 {score.abstained}</>;
  if (score.field === "studentFree") {
    // 정답 true가 적어서 전부 false로 찍어도 정확도가 높게 나온다(SPEC 27.4). 그래서 따로 보여준다.
    const row = score.confusion["true"] ?? {};
    const total = Object.values(row).reduce((a, b) => a + b, 0);
    if (total === 0) return null;
    return (
      <>
        정답 &lsquo;예&rsquo; {total}개 중 {row["true"] ?? 0}개 맞춤
      </>
    );
  }
  return null;
}

function EmptyState() {
  return (
    <div className="space-y-4" data-testid="tagging-empty">
      <p className="max-w-2xl text-[14.5px] leading-relaxed text-[var(--color-text-dim)]">
        아직 평가 결과가 없어요. 이 페이지는 AI가 도구 이름과 주소만 보고 붙인 태그를, 사람이 공식 사이트를
        확인하고 적은 값과 비교해 보여줘요. 로컬에서 평가를 돌리면 <code className="font-mono text-[13px]">data/tagging-report.json</code>이
        생기고, 그 파일을 커밋하면 여기에 결과가 나와요.
      </p>
      <CodeBlock label="평가 실행" code="npm run tag:eval" />
      <p className="max-w-2xl text-[13px] leading-relaxed text-[var(--color-text-mute)]">
        Gemini API 키가 필요해요. <code className="font-mono">GEMINI_API_KEY</code>를{" "}
        <code className="font-mono">.env.local</code>에 넣어 두세요. 키는 커밋하지 않아요.
      </p>
    </div>
  );
}

function ReportMeta({ report }: { report: TaggingReport }) {
  const { usage } = report;
  return (
    <section className="space-y-3" data-testid="tagging-meta">
      <dl className="grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-[7rem_1fr]">
        <dt className="text-[var(--color-text-mute)]">모델</dt>
        <dd className="font-mono text-[12.5px] text-[var(--color-text)]">{report.model}</dd>
        <dt className="text-[var(--color-text-mute)]">검색</dt>
        <dd className="text-[var(--color-text-dim)]">{report.search ? "검색 사용" : "검색 미사용"}</dd>
        <dt className="text-[var(--color-text-mute)]">실행 시각</dt>
        <dd className="text-[var(--color-text-dim)]">
          <time dateTime={report.createdAt}>{formatKst(report.createdAt)}</time>
        </dd>
        <dt className="text-[var(--color-text-mute)]">채점</dt>
        <dd className="font-semibold text-[var(--color-text)]" data-testid="tagging-count">
          {report.total}개 중 {report.succeeded}개 채점
        </dd>
        <dt className="text-[var(--color-text-mute)]">걸린 시간</dt>
        <dd className="text-[var(--color-text-dim)]">
          {Math.round(usage.elapsedMs / 1000)}초
          {usage.inputTokens !== null && usage.outputTokens !== null &&
            ` · 입력 ${usage.inputTokens.toLocaleString("ko-KR")} / 출력 ${usage.outputTokens.toLocaleString("ko-KR")} 토큰`}
        </dd>
      </dl>
      {report.failed.length > 0 && (
        <div className="rounded-lg bg-[var(--color-surface-2)] px-3 py-2 text-[13px]" data-testid="tagging-failed">
          <p className="font-semibold text-[var(--color-down)]">채점에서 빠진 도구 {report.failed.length}개</p>
          <ul className="mt-1 space-y-0.5 text-[var(--color-text-dim)]">
            {report.failed.map((f) => (
              <li key={f.slug}>
                <span className="font-mono text-[12.5px] text-[var(--color-text)]">{f.slug}</span>: {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ScoreTable({ scores }: { scores: FieldScore[] }) {
  // 리포트 안 순서를 믿지 않고 TAG_FIELDS 순서로 다시 줄 세운다.
  const rows = TAG_FIELDS.map((f) => scores.find((s) => s.field === f)).filter((s): s is FieldScore => !!s);
  return (
    <section className="space-y-3">
      <h2 className="text-[17px] font-bold text-[var(--color-text)]">속성별 점수</h2>
      <p className="text-[12.5px] leading-relaxed text-[var(--color-text-mute)]">
        정확도(여러 값인 속성은 완전일치율)가 {pct(DRAFT_OK_THRESHOLD)} 이상이면 &ldquo;초안으로 써도 됨&rdquo;이에요.
        한국어 지원은 정답이 &lsquo;확인 중&rsquo;인 도구를 빼고 셌고, 모른다고 답한 건 틀림으로 셌어요.
      </p>
      <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[560px] border-collapse text-[13px]" data-testid="tagging-scores">
          <caption className="sr-only">속성별 자동 태깅 점수</caption>
          <thead>
            <tr className="border-b border-[var(--color-line)] text-left text-[12px] text-[var(--color-text-mute)]">
              <th scope="col" className="py-2 pr-3 font-medium">속성</th>
              <th scope="col" className="px-2 py-2 font-medium">점수</th>
              <th scope="col" className="px-2 py-2 font-medium">비고</th>
              <th scope="col" className="px-2 py-2 text-right font-medium">채점한 도구</th>
              <th scope="col" className="py-2 pl-2 font-medium">판정</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.field} className="border-b border-[var(--color-line-soft)]" data-field={s.field}>
                <th scope="row" className="py-2 pr-3 text-left font-semibold text-[var(--color-text)]">
                  {FIELD_LABEL[s.field]}
                </th>
                <td className="px-2 py-2 text-[var(--color-text)]">
                  <span className="text-[var(--color-text-mute)]">{s.kind === "single" ? "정확도" : "완전일치"}</span>{" "}
                  <span className="font-semibold tabular-nums">{pct(s.kind === "single" ? s.accuracy : s.exactMatch)}</span>
                </td>
                <td className="px-2 py-2 tabular-nums text-[var(--color-text-dim)]">
                  <ScoreNote score={s} />
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-[var(--color-text-dim)]">{s.evaluated}개</td>
                <td className="py-2 pl-2">
                  <VerdictBadge score={s} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ConfusionMatrix({ score }: { score: SingleLabelScore }) {
  const axis = matrixAxis(score.field, score.confusion);
  if (axis.length === 0) return null;
  return (
    <div className="space-y-2" data-testid={`tagging-confusion-${score.field}`}>
      <h3 className="text-[14.5px] font-semibold text-[var(--color-text)]">{FIELD_LABEL[score.field]}</h3>
      <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table className="border-collapse text-[12.5px]">
          <caption className="sr-only">{FIELD_LABEL[score.field]} 혼동행렬. 행은 정답, 열은 모델 답</caption>
          <thead>
            <tr className="border-b border-[var(--color-line)] text-[11.5px] text-[var(--color-text-mute)]">
              <th scope="col" className="whitespace-nowrap py-1.5 pr-3 text-left font-medium">
                정답 ↓ / 모델 답 →
              </th>
              {axis.map((c) => (
                <th key={c} scope="col" className="whitespace-nowrap px-2 py-1.5 text-center font-medium">
                  {valueLabel(score.field, c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {axis.map((r) => (
              <tr key={r} className="border-b border-[var(--color-line-soft)]">
                <th scope="row" className="whitespace-nowrap py-1.5 pr-3 text-left font-medium text-[var(--color-text-dim)]">
                  {valueLabel(score.field, r)}
                </th>
                {axis.map((c) => {
                  const n = score.confusion[r]?.[c] ?? 0;
                  const miss = r !== c && n > 0;
                  // 대각선(맞춘 것)은 평범하게 두고, 대각선 밖에서 0이 아닌 칸만 눈에 띄게 한다.
                  // 어떤 값끼리 헷갈리는지(예: 무료로 시작 vs 체험만 무료)가 이 표에서 보고 싶은 것이다.
                  return (
                    <td
                      key={c}
                      data-miss={miss ? "true" : undefined}
                      className={`px-2 py-1.5 text-center tabular-nums ${
                        miss
                          ? "bg-[var(--color-surface-2)] font-bold text-[var(--color-down)]"
                          : n > 0
                            ? "text-[var(--color-text)]"
                            : "text-[var(--color-text-mute)]"
                      }`}
                    >
                      {n > 0 ? n : "·"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MismatchTable({ report }: { report: TaggingReport }) {
  const order = (f: TagField) => TAG_FIELDS.indexOf(f);
  const rows = [...report.mismatches].sort((a, b) => a.name.localeCompare(b.name, "ko") || order(a.field) - order(b.field));
  return (
    <section className="space-y-3">
      <h2 className="text-[17px] font-bold text-[var(--color-text)]">틀린 것 {rows.length}개</h2>
      {rows.length === 0 ? (
        <p className="text-[13px] text-[var(--color-text-mute)]">채점한 도구에서 틀린 속성이 없어요.</p>
      ) : (
        <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[560px] border-collapse text-[13px]" data-testid="tagging-mismatches">
            <caption className="sr-only">모델 답이 정답과 다른 속성 목록</caption>
            <thead>
              <tr className="border-b border-[var(--color-line)] text-left text-[12px] text-[var(--color-text-mute)]">
                <th scope="col" className="py-2 pr-3 font-medium">도구</th>
                <th scope="col" className="px-2 py-2 font-medium">속성</th>
                <th scope="col" className="px-2 py-2 font-medium">정답</th>
                <th scope="col" className="py-2 pl-2 font-medium">모델 답</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={`${m.slug}:${m.field}`} className="border-b border-[var(--color-line-soft)]">
                  <th scope="row" className="whitespace-nowrap py-2 pr-3 text-left font-semibold text-[var(--color-text)]">
                    {m.name}
                    <span className="ml-1.5 font-mono text-[11.5px] font-normal text-[var(--color-text-mute)]">{m.slug}</span>
                  </th>
                  <td className="whitespace-nowrap px-2 py-2 text-[var(--color-text-dim)]">{FIELD_LABEL[m.field]}</td>
                  <td className="px-2 py-2 text-[var(--color-text)]">{mismatchValue(m.field, m.expected)}</td>
                  <td className="py-2 pl-2 text-[var(--color-down)]">{mismatchValue(m.field, m.predicted)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function TaggingPage() {
  const report = await loadTaggingReport();
  const matrices = report
    ? MATRIX_FIELDS.map((f) => report.scores.find((s) => s.field === f)).filter(
        (s): s is SingleLabelScore => !!s && s.kind === "single",
      )
    : [];

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[var(--color-text)]">{TITLE}</h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-[var(--color-text-dim)]">
          도구 카드의 속성을 AI에게 맡기면 얼마나 맞는지 재 봤어요. AI에게는 도구 이름, 만든 곳, 주소만 주고, 사람이
          확인한 값과 비교했어요. 여기 나온 태그는 DB에 넣지 않아요.
        </p>
      </header>

      {!report ? (
        <EmptyState />
      ) : (
        <>
          <ReportMeta report={report} />
          <ScoreTable scores={report.scores} />
          {matrices.length > 0 && (
            <section className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-[17px] font-bold text-[var(--color-text)]">헷갈린 값</h2>
                <p className="text-[12.5px] text-[var(--color-text-mute)]">
                  행은 정답, 열은 모델 답이에요. 색이 칠해진 칸이 틀린 조합이에요.
                </p>
              </div>
              <div className="space-y-6">
                {matrices.map((s) => (
                  <ConfusionMatrix key={s.field} score={s} />
                ))}
              </div>
            </section>
          )}
          <MismatchTable report={report} />
        </>
      )}
    </div>
  );
}
/* Footer: app/dev/tagging/page.tsx */
