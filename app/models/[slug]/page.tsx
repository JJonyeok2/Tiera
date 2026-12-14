/* Header: 모델 상세.
   순서: 히어로 → 듀얼 스코어 + 괴리 → 카테고리 breakdown → 스펙 → 벤치마크 원본 → 리뷰. */
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import DualScore from "@/components/model/DualScore";
import CategoryBars from "@/components/model/CategoryBars";
import { StatusBadge } from "@/components/ranking/Badges";
import { getModelDetail } from "@/lib/queries";
import JsonLd from "@/components/seo/JsonLd";
import { modelJsonLd } from "@/lib/structured-data";
import { COUNTRY_LABEL, CATEGORY_LABEL } from "@/lib/labels";
import { formatContext, formatPrice, MODALITY_LABEL } from "@/lib/format";
import ReviewSection from "@/components/review/ReviewSection";
import { auth } from "@/auth";
import { getMyReview, listReviews } from "@/lib/reviews";
import { shareMeta } from "@/lib/site";
import LocalRunSection from "@/components/local/LocalRunSection";

// 세션(로그인 여부)에 따라 리뷰 영역이 달라지므로 정적 캐시를 쓰지 않는다.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const slug = (await params).slug;
  const m = await getModelDetail(slug);
  if (!m) return { title: "찾을 수 없는 모델" };

  // 검색 결과에 그대로 노출되는 문장이다. 모델 설명이 없을 때를 대비해
  // 개발사·국가·순위처럼 이 페이지에서만 알 수 있는 정보로 채운다.
  const rank = m.benchmarkRank ?? m.communityRank;
  const description =
    m.description ??
    `${m.name}(${m.developerName}, ${COUNTRY_LABEL[m.country]})의 벤치마크 점수와 커뮤니티 체감 평가` +
      (rank ? ` — 현재 ${rank}위.` : ".");

  const title = `${m.name} — ${m.developerName} AI 모델 평가`;
  const url = `/models/${slug}`;

  // 점수도 리뷰도 없는 모델은 "데이터 없음"만 찍힌 빈 문서다.
  // 이런 페이지가 색인되면 얇은 콘텐츠로 잡혀 사이트 전체 평가가 깎인다.
  // 페이지 자체는 살려두되(직접 방문·내부 링크는 유효) 색인에서만 뺀다.
  const hasData =
    Object.keys(m.community).length > 0 ||
    Object.keys(m.benchmark).length > 0 ||
    m.benchmarks.length > 0;

  return {
    title,
    description,
    alternates: { canonical: url },
    ...shareMeta({ url, title, description, type: "article" }),
    ...(hasData ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function ModelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = await getModelDetail(slug);
  if (!model) notFound();

  // 모델 id를 이미 알고 있으므로 slug→id 재조회를 넘긴다.
  // 이 페이지는 왕복 횟수가 곧 체감 속도라, 한 번이라도 줄이는 게 눈에 띈다.
  const session = await auth();
  const viewerId = session?.user?.id;
  const [{ items, total }, myReview] = await Promise.all([
    listReviews(slug, { sort: "recent", limit: 10, viewerId, modelId: model.id }),
    viewerId ? getMyReview(viewerId, slug, model.id) : Promise.resolve(null),
  ]);

  return (
    <article className="space-y-8 py-7">
      <JsonLd data={modelJsonLd(model)} />
      <header className="space-y-2">
        <Link href="/models" className="text-caption text-[var(--color-text-mute)] hover:underline">
          ← 모델 순위로
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-h3 font-bold">{model.name}</h1>
          <StatusBadge status={model.status} />
          {model.isOpenWeight && (
            <span className="rounded-md bg-[var(--color-surface-2)] px-1.5 py-[2px] text-caption text-[var(--color-text-dim)]">
              오픈 웨이트
            </span>
          )}
        </div>
        <p className="text-small text-[var(--color-text-dim)]">
          {model.developerSiteUrl ? (
            <a
              href={model.developerSiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              {model.developerName}
            </a>
          ) : (
            model.developerName
          )}{" "}
          · {COUNTRY_LABEL[model.country]}
          {model.releasedAt && ` · ${model.releasedAt} 출시`}
        </p>
        {model.description && (
          <p className="text-small text-[var(--color-text-dim)]">{model.description}</p>
        )}
        {/* 도구 상세의 "이 도구가 쓰는 모델"을 거꾸로 잇는 링크. 벤치마크를 보러 왔다가
            "그래서 어디서 써?"로 넘어가는 길이고, 모델 페이지에서 나가는 유일한 도구 링크다. */}
        {model.tool && (
          <p className="text-small text-[var(--color-text-dim)]" data-testid="model-tool">
            {/* "이 모델은 ○○에서 쓸 수 있어요"라고 쓰지 않는다. 매핑은 개발사 규칙(SPEC 23.4)이라
                GPT-3.5처럼 지금은 ChatGPT에서 못 고르는 옛 모델도 ChatGPT에 붙어 있다. */}
            관련 도구:{" "}
            <Link
              href={`/tools/${model.tool.slug}`}
              className="font-semibold text-[var(--color-text)] underline decoration-[var(--color-line)] underline-offset-4 hover:decoration-[var(--color-text-mute)]"
            >
              {model.tool.name}
            </Link>
          </p>
        )}
      </header>

      <DualScore
        community={model.community.OVERALL}
        benchmark={model.benchmark.OVERALL}
        communityRank={model.communityRank}
        benchmarkRank={model.benchmarkRank}
        gap={model.gap}
        provisional={model.status === "PROVISIONAL"}
      />

      <Section title="카테고리별 점수">
        <CategoryBars community={model.community} benchmark={model.benchmark} />
      </Section>

      <Section title="스펙">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-small sm:grid-cols-4">
          <Spec label="컨텍스트" value={formatContext(model.contextWindow)} />
          <Spec label="입력 가격" value={`${formatPrice(model.inputPricePerM)} / 1M`} />
          <Spec label="출력 가격" value={`${formatPrice(model.outputPricePerM)} / 1M`} />
          <Spec
            label="모달리티"
            value={model.modalities.map((m) => MODALITY_LABEL[m] ?? m).join(", ")}
          />
        </dl>
      </Section>

      <LocalRunSection modelSlug={model.slug} />

      <Section title="벤치마크 원본">
        {model.benchmarks.length === 0 ? (
          <p className="text-caption text-[var(--color-text-mute)]">등록된 벤치마크 결과가 없어요.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-small">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-left text-caption text-[var(--color-text-mute)]">
                  <th className="py-2 font-semibold">벤치마크</th>
                  <th className="py-2 font-semibold">카테고리</th>
                  <th className="py-2 text-right font-semibold">원점수</th>
                  <th className="py-2 text-right font-semibold">정규화</th>
                  <th className="py-2 text-right font-semibold">측정일</th>
                  <th className="py-2 text-right font-semibold">출처</th>
                </tr>
              </thead>
              <tbody>
                {model.benchmarks.map((b) => (
                  <tr key={b.name} className="border-b border-[var(--color-line-soft)]">
                    <td className="py-2">{b.name}</td>
                    <td className="py-2 text-[var(--color-text-dim)]">
                      {b.categoryLabelKey ? CATEGORY_LABEL[b.categoryLabelKey] : "종합"}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {b.value}
                      <span className="ml-0.5 text-[var(--color-text-mute)]">{b.unit}</span>
                    </td>
                    <td className="py-2 text-right tabular-nums text-[var(--color-text-dim)]">
                      {b.normalized === null ? "–" : b.normalized.toFixed(1)}
                    </td>
                    <td className="py-2 text-right text-[var(--color-text-mute)] tabular-nums">
                      {b.measuredAt}
                    </td>
                    <td className="py-2 text-right">
                      <a
                        href={b.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--color-text-mute)] underline hover:text-[var(--color-text-dim)]"
                      >
                        {b.sourceName}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <ReviewSection
        slug={model.slug}
        initialItems={items}
        total={total}
        signedIn={Boolean(viewerId)}
        myReview={myReview}
      />
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-small font-semibold text-[var(--color-text-dim)]">{title}</h2>
      {children}
    </section>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-caption text-[var(--color-text-mute)]">{label}</dt>
      <dd className="mt-0.5 tabular-nums">{value}</dd>
    </div>
  );
}
/* Footer: app/models/[slug]/page.tsx */
