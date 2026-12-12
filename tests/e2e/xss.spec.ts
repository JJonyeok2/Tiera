/* ---------------------------------------------------------------------------
 * Header: XSS 점검 E2E — 사용자가 넣은 값이 화면에 나오는 자리마다 실제로
 * 스크립트 페이로드를 넣고, 브라우저에서 실행됐는지 확인한다.
 *
 * 판정 방법: 페이로드는 실행되면 window.__xss 카운터를 올린다. alert를 쓰지
 * 않는 이유는 dialog를 놓치면 실행 여부를 잘못 읽을 수 있어서다. 카운터와
 * 함께 dialog 이벤트, 페이로드가 진짜 태그로 DOM에 들어갔는지도 같이 본다.
 *
 * 대상 자리
 *   1. 모델 리뷰 한줄평      (/models/[slug])
 *   2. 도구 후기 한줄평      (/tools/[slug])
 *   3. 작성자 표시 이름      (dev-login 이메일 앞부분이 이름이 된다)
 *   4. 검색어 q             (/models?q=, /?q=)
 *   5. 로그인 callbackUrl   (javascript:, //외부, /\외부)
 *   6. 테마 localStorage    (<head> 인라인 스크립트가 읽는 값)
 * ------------------------------------------------------------------------- */
import { expect, test, type Page } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const MODEL = "k-exaone-2-0";
const TOOL = "supertone-play";
const PAYLOAD = `"><img src=x onerror="window.__xss=(window.__xss||0)+1"><script>window.__xss=(window.__xss||0)+1</script>`;

/** 페이지가 열린 뒤 페이로드가 실행됐는지, 진짜 태그로 박혔는지 본다. */
async function expectNoXss(page: Page, dialogs: string[]) {
  await page.waitForLoadState("networkidle");
  const ran = await page.evaluate(() => (window as unknown as { __xss?: number }).__xss ?? 0);
  const injectedImg = await page.locator('img[src="x"][onerror]').count();
  expect(ran, "페이로드 실행 횟수").toBe(0);
  expect(injectedImg, "DOM에 들어간 onerror img").toBe(0);
  expect(dialogs, "뜬 dialog").toEqual([]);
}

function watchDialogs(page: Page) {
  const seen: string[] = [];
  page.on("dialog", (d) => {
    seen.push(d.message());
    void d.dismiss();
  });
  return seen;
}

async function devLogin(page: Page, email: string, callbackUrl: string) {
  await page.goto(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  // 브라우저의 type=email 검사는 공격자가 언제든 끌 수 있다. 서버 검사만 보려고 끈다.
  await page.waitForLoadState("networkidle");
  await page.locator("input[name=email]").evaluate((el) => {
    el.setAttribute("type", "text");
    (el as HTMLInputElement).form!.noValidate = true;
  });
  await page.fill("input[name=email]", email);
  await page.click('button:has-text("이메일로 계속하기")');
  await page.waitForURL((u) => u.pathname === callbackUrl);
}

test("모델 리뷰 한줄평과 작성자 이름에 넣은 스크립트가 실행되지 않는다", async ({ page }) => {
  const dialogs = watchDialogs(page);
  // 이메일 앞부분이 그대로 표시 이름이 된다. 공백 없이 태그를 만든다.
  const email = `<img/src=x/onerror=window.__xss=1>${Date.now()}@example.com`;
  await devLogin(page, email, `/models/${MODEL}`);

  const res = await page.evaluate(
    async ([m, c]) => {
      const r = await fetch(`/api/models/${m}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ratings: [{ category: "CODING", score: 4 }], comment: c }),
      });
      return { status: r.status, body: (await r.json()) as { data?: unknown } };
    },
    [MODEL, PAYLOAD] as const,
  );
  expect(res.status).toBe(201);

  await page.reload();
  const mine = page.locator('li:has-text("내 평가")').first();
  await expect(mine).toContainText("onerror="); // 글자로 보인다 = 이스케이프됨
  await expectNoXss(page, dialogs);

  // 뒷정리: 남의 화면에 남지 않게 지운다.
  await page.evaluate(async (m) => {
    const list = await (await fetch(`/api/models/${m}/reviews?limit=30`)).json();
    const own = (list.data as { id: string; isMine: boolean }[]).find((r) => r.isMine);
    if (own) await fetch(`/api/reviews/${own.id}`, { method: "DELETE" });
  }, MODEL);
});

test("도구 후기 한줄평에 넣은 스크립트가 실행되지 않는다", async ({ page }) => {
  const dialogs = watchDialogs(page);
  await devLogin(page, `xss-tool-${Date.now()}@example.com`, `/tools/${TOOL}`);

  const status = await page.evaluate(
    async ([t, c]) => {
      const r = await fetch(`/api/tools/${t}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ratings: [{ axis: "EASE", score: 4 }], comment: c }),
      });
      return r.status;
    },
    [TOOL, PAYLOAD] as const,
  );
  expect(status).toBe(201);

  await page.reload();
  await expect(page.locator("main")).toContainText("onerror=");
  await expectNoXss(page, dialogs);

  await page.evaluate(async (t) => {
    const list = await (await fetch(`/api/tools/${t}/reviews?limit=30`)).json();
    const own = (list.data as { id: string; isMine: boolean }[]).find((r) => r.isMine);
    if (own) await fetch(`/api/tool-reviews/${own.id}`, { method: "DELETE" });
  }, TOOL);
});

for (const path of ["/models", "/"]) {
  test(`검색어 q에 넣은 스크립트가 실행되지 않는다 (${path})`, async ({ page }) => {
    const dialogs = watchDialogs(page);
    await page.goto(`${path}?q=${encodeURIComponent(PAYLOAD)}`);
    await expectNoXss(page, dialogs);
  });
}

for (const cb of ["javascript:window.__xss=1", "//example.org", "/\\example.org", "/%09/example.org"]) {
  test(`로그인 뒤 돌아갈 주소가 밖으로 새지 않는다 (${cb})`, async ({ page }) => {
    const dialogs = watchDialogs(page);
    await page.goto(`/login?callbackUrl=${encodeURIComponent(cb)}`);
    await page.fill("input[name=email]", `xss-cb-${Date.now()}@example.com`);
    await page.click('button:has-text("이메일로 계속하기")');
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).host).toBe(new URL(BASE).host);
    await expectNoXss(page, dialogs);
  });
}

test("테마 저장값에 넣은 스크립트가 <head> 인라인 스크립트에서 실행되지 않는다", async ({ page }) => {
  const dialogs = watchDialogs(page);
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("tiera-theme", `dark');window.__xss=1;('`),
  );
  await page.reload();
  await expectNoXss(page, dialogs);
  // 허용값(light/dark)이 아니면 data-theme을 박지 않는다.
  expect(await page.locator("html").getAttribute("data-theme") ?? "").not.toContain("__xss");
});
/* Footer: tests/e2e/xss.spec.ts */
