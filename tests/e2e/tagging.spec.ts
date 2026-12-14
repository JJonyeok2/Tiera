/* ---------------------------------------------------------------------------
 * Header: /dev/tagging(자동 태깅 정확도) E2E — SPEC 27.6, 27.8.
 *
 * 지킬 것: 픽스처 리포트로 점수 표가 TAG_FIELDS 순서로 뜨고, 기준(80%) 위아래가
 * "초안으로 써도 됨"/"사람이 확인"으로 갈리고, 혼동행렬의 틀린 칸이 강조되고,
 * 틀린 것 표에 실제 행이 있고, 개발자 탭에서 "자동 태깅"이 현재 탭으로 표시된다.
 *
 * 실행: 서버를 픽스처 경로로 띄워야 한다(기본 data/tagging-report.json은 없을 수 있다).
 *   TAGGING_REPORT_PATH=tests/fixtures/tagging-report.sample.json npx next dev -p 3107
 *   E2E_BASE_URL=http://localhost:3107 npx playwright test tests/e2e/tagging.spec.ts
 * 리포트가 없을 때의 안내 화면은 서버를 하나 더 띄워야 해서 여기서 다루지 않고
 * tests/tagging-load-report.test.ts가 null 반환을 지킨다.
 * 픽스처가 아닌 실제 리포트로 서버를 띄웠다면 값 검사가 맞지 않아 건너뛴다.
 * ------------------------------------------------------------------------- */
import { expect, test } from "@playwright/test";
import sample from "../fixtures/tagging-report.sample.json";

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/tagging");
  const count = page.getByTestId("tagging-count");
  test.skip(
    !(await count.isVisible()) || !(await count.textContent())?.includes(`${sample.total}개 중 ${sample.succeeded}개 채점`),
    "서버가 픽스처 리포트로 떠 있지 않다(TAGGING_REPORT_PATH 확인)",
  );
});

test("실행 정보와 실패한 도구가 맨 위에 보인다", async ({ page }) => {
  const meta = page.getByTestId("tagging-meta");
  await expect(meta).toContainText(sample.model);
  await expect(meta).toContainText("검색 사용");
  // 2026-12-12T05:30Z = 한국 시각 14:30
  await expect(meta).toContainText("14:30");
  await expect(page.getByTestId("tagging-failed")).toContainText("kling");
});

test("점수 표: 여섯 속성이 순서대로, 기준 위아래로 판정이 갈린다", async ({ page }) => {
  const rows = page.getByTestId("tagging-scores").locator("tbody tr");
  await expect(rows).toHaveCount(6);
  await expect(rows.locator("th")).toHaveText(["용도", "함께 쓰는 용도", "요금 형태", "한국어 지원", "플랫폼", "학생 무료"]);

  const row = (f: string) => page.locator(`[data-testid="tagging-scores"] tr[data-field="${f}"]`);
  await expect(row("purpose")).toContainText("100%");
  await expect(row("purpose")).toContainText("초안으로 써도 됨");
  // 정확히 80%는 기준 이상 → 초안
  await expect(row("pricingKind")).toContainText("80%");
  await expect(row("pricingKind")).toContainText("초안으로 써도 됨");
  await expect(row("koreanLevel")).toContainText("60%");
  await expect(row("koreanLevel")).toContainText("모른다고 답함 1");
  await expect(row("koreanLevel")).toContainText("사람이 확인");
  // 다중 라벨은 완전일치로 판정하고 F1을 옆에 둔다
  await expect(row("alsoFor")).toContainText("완전일치 60%");
  await expect(row("alsoFor")).toContainText("F1 87.5%");
  await expect(row("alsoFor")).toContainText("사람이 확인");
});

test("혼동행렬: 세 속성, 대각선 밖 칸만 강조", async ({ page }) => {
  for (const f of ["purpose", "pricingKind", "koreanLevel"]) {
    await expect(page.getByTestId(`tagging-confusion-${f}`)).toBeVisible();
  }
  await expect(page.getByTestId("tagging-confusion-purpose").locator("[data-miss]")).toHaveCount(0);
  // FREEMIUM → TRIAL 하나
  await expect(page.getByTestId("tagging-confusion-pricingKind").locator("[data-miss]")).toHaveCount(1);
  // GOOD → UNKNOWN, PARTIAL → GOOD
  await expect(page.getByTestId("tagging-confusion-koreanLevel").locator("[data-miss]")).toHaveCount(2);
});

test("틀린 것 표에 도구, 속성, 정답, 모델 답이 한국어 라벨로 나온다", async ({ page }) => {
  const table = page.getByTestId("tagging-mismatches");
  await expect(table.locator("tbody tr")).toHaveCount(sample.mismatches.length);
  const gamma = table.locator("tbody tr").filter({ hasText: "감마" }).filter({ hasText: "요금 형태" });
  await expect(gamma).toContainText("무료로 시작");
  await expect(gamma).toContainText("체험만 무료");
  // 빈 집합은 "없음"으로
  await expect(table.locator("tbody tr").filter({ hasText: "티로" }).filter({ hasText: "함께 쓰는 용도" })).toContainText("없음");
});

test("개발자 탭에 '자동 태깅'이 현재 탭으로 표시된다", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "개발자 섹션" });
  await expect(nav.getByRole("link", { name: "자동 태깅", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "하네스", exact: true }).click();
  await expect(page).toHaveURL(/\/dev\/harness$/);
  await nav.getByRole("link", { name: "자동 태깅", exact: true }).click();
  await expect(page).toHaveURL(/\/dev\/tagging$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("자동 태깅 정확도");
});
/* Footer: tests/e2e/tagging.spec.ts */
