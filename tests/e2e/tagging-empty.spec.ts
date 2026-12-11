/* ---------------------------------------------------------------------------
 * Header: /dev/tagging 리포트가 없을 때의 안내 화면 E2E — SPEC 27.6, 27.8.
 *
 * 리포트를 한 번도 안 돌린 상태(data/tagging-report.json 없음)에서 화면이 깨지지 않고
 * 실행 방법을 보여주는지 본다. tagging.spec.ts와 반대 조건이라 파일을 나눴다 —
 * 서버를 TAGGING_REPORT_PATH 없이 띄우면 이쪽이, 픽스처로 띄우면 저쪽이 돈다.
 *
 * 실행: 리포트 파일이 없는 경로를 주고 서버를 띄운다.
 *   TAGGING_REPORT_PATH=tests/fixtures/does-not-exist.json npx next dev -p 3108
 *   E2E_BASE_URL=http://localhost:3108 npx playwright test tests/e2e/tagging-empty.spec.ts
 * ------------------------------------------------------------------------- */
import { expect, test } from "@playwright/test";

test("리포트가 없으면 실행 방법을 안내한다", async ({ page }) => {
  await page.goto("/dev/tagging");
  const empty = page.getByTestId("tagging-empty");
  test.skip(!(await empty.isVisible()), "서버에 리포트가 있다(빈 상태 검사는 리포트 없이 띄운 서버에서만)");
  await expect(empty).toContainText("npm run tag:eval");
  await expect(empty).toContainText("GEMINI_API_KEY");
  await expect(page.getByTestId("tagging-count")).toHaveCount(0);
});
/* Footer: tests/e2e/tagging-empty.spec.ts */
