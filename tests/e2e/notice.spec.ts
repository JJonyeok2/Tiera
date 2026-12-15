/* Header: 공지 띠 E2E (SPEC 28) — 보이고, 닫히고, 새로고침해도 닫혀 있다 */
import { expect, test } from "@playwright/test";

test("공지 띠는 공식 누리집으로 새 탭 링크를 건다", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("region", { name: "공지" });
  await expect(bar).toBeVisible();
  const link = bar.getByRole("link", { name: "공식 안내" });
  await expect(link).toHaveAttribute("href", "https://ai4all.go.kr");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
});

test("닫으면 사라지고 새로고침해도, 다른 페이지로 가도 다시 안 뜬다", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("region", { name: "공지" });
  await bar.getByRole("button", { name: "공지 닫기" }).click();
  await expect(bar).toBeHidden();
  await page.reload();
  await expect(page.getByRole("region", { name: "공지" })).toBeHidden();
  await page.goto("/about");
  await expect(page.getByRole("region", { name: "공지" })).toBeHidden();
});
/* Footer: tests/e2e/notice.spec.ts */
