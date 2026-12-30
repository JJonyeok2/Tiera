/* Header: 도구 목록·상세 E2E — SPEC 23.5의 일반인 입구.

   여기서 지켜야 할 것은 "순위가 맞는가"가 아니다. 후기가 0개인 상태로 나가는
   화면이라, 검증 대상은 **잘 모르는 사람이 필요한 정보를 다 보는가**다. */
import { expect, test } from "@playwright/test";
import { SEED_TOOLS } from "@/db/seed-tools-data";
import { POPULARITY_RANK } from "@/db/seed-tools-popularity";

/**
 * 로케이터는 반드시 main 안으로 좁힌다.
 *
 * 스트리밍 중에는 본문이 main 바깥(body 첫 div)에 잠깐 복제돼 있다.
 * 전역 locator('h1')로 잡으면 그 찰나에 2개가 걸려 strict mode 위반으로 죽는다.
 * 실패가 화면 버그처럼 보이지만 아니다 — 기존 랭킹 테스트가 전부 'main ul > li'로
 * 시작하는 것도 같은 이유다.
 */
const main = (page: import("@playwright/test").Page) => page.locator("main");

test("홈은 랭킹이 아니라 도구 목록이다", async ({ page }) => {
  await page.goto("/");
  // 제목은 사이트가 던지는 질문, 설명 줄이 "모를 때 오는 곳"이라는 상황이다.
  await expect(main(page).locator("h1")).toContainText("무엇을 하려고");
  await expect(main(page)).toContainText("어떤 AI를 써야 할지 모르겠을 때");
  // 화면 언어 규칙(23.5): 일반인 화면에 전문 용어가 새어나오면 안 된다
  await expect(page.locator("main")).not.toContainText("벤치마크 N종");
  await expect(page.locator("main")).not.toContainText("괴리");
  const cards = page.locator("main ul > li");
  expect(await cards.count()).toBeGreaterThan(10);
});

test("첫 화면은 하려는 일부터 고르게 한다", async ({ page }) => {
  // 고르는 칸은 링크라서 뒤로 가기·새 탭이 그대로 된다. 버튼이면 안 된다.
  await page.goto("/");
  const tiles = main(page).locator('nav[aria-label="용도"] a[href^="/?for="]');
  // count()는 기다리지 않는다. 스트리밍이 끝나기 전에 세면 0이 나와서 먼저 첫 칸을 기다린다.
  await expect(tiles.first()).toBeVisible();
  expect(await tiles.count()).toBeGreaterThanOrEqual(8);
  // 고른 뒤에는 처음으로 돌아가는 길이 있어야 한다.
  await tiles.first().click();
  await expect(page).toHaveURL(/for=/);
  await expect(
    main(page).locator('a:has-text("다른 일 고르기")'),
  ).toBeVisible();
});

test("용도 탭이 URL과 목록에 반영된다", async ({ page }) => {
  await page.goto("/");
  // 첫 화면의 칸(링크)으로 들어간 뒤, 고른 화면의 탭(버튼)으로 옆 갈래로 옮긴다.
  await main(page)
    .locator('nav[aria-label="용도"] a[href="/?for=VIDEO"]')
    .click();
  await expect(page).toHaveURL(/for=VIDEO/);
  await expect(page.locator("main ul > li").first()).toBeVisible();
  await main(page)
    .locator('nav[aria-label="용도"] button', { hasText: "음악" })
    .first()
    .click();
  await expect(page).toHaveURL(/for=AUDIO/);
  await expect(page.locator("main ul > li").first()).toBeVisible();
});

test("대표 용도가 아니어도 also_for에 걸리면 그 탭에 뜬다", async ({
  page,
}) => {
  // 이 목록에서 제일 쓸모 있는 답이 "이미 쓰는 챗GPT로도 된다"인데,
  // purpose를 하나만 봤다면 이미지 탭에 ChatGPT가 없다.
  await page.goto("/?for=IMAGE");
  await expect(page.locator("main")).toContainText("ChatGPT");
});

test("탭에 적힌 숫자와 실제 목록 개수가 같다", async ({ page }) => {
  // 탭에 5라고 적혀 있는데 눌러서 7개가 나오면 둘 중 하나가 거짓말이다.
  await page.goto("/");
  const tab = main(page).locator(
    'nav[aria-label="용도"] a[href="/?for=AVATAR"]',
  );
  // 칸 안의 설명 줄에 숫자가 섞일 수 있어서, 개수 자리만 읽는다.
  const claimed = Number(await tab.locator("[data-count]").innerText());
  expect(claimed).toBeGreaterThan(0);
  await tab.click();
  await expect(page).toHaveURL(/for=AVATAR/);
  await expect(page.locator("main ul > li")).toHaveCount(claimed);
});

test("한국 필터가 한국 도구만 남긴다", async ({ page }) => {
  await page.goto("/?origin=KR");
  const cards = page.locator("main ul > li");
  // 목록은 스트리밍으로 늦게 온다. 기다리지 않고 세면 가끔 0개가 나온다.
  await expect(cards.first()).toBeVisible();
  const n = await cards.count();
  expect(n).toBeGreaterThan(5);
  for (let i = 0; i < n; i++) {
    await expect(cards.nth(i)).toContainText("한국");
  }
});

test("제작사 배지와 한국어 지원 라벨이 서로 다른 말을 쓴다", async ({
  page,
}) => {
  // 배지는 '어디서 만들었나', 라벨은 '한국어가 되나'다. 둘 다 '한국 서비스'였을 때
  // 같은 뜻으로 읽혔다. 한 카드 안에서 구분이 서는지 본다.
  await page.goto("/?origin=KR");
  const card = page.locator("main ul > li", { hasText: "클로바노트" });
  await expect(card).toContainText("한국");
  await expect(card).toContainText("한국어 완벽");
  await expect(card).not.toContainText("한국 서비스");
});

test("유료·체험만 도구는 목록에서 미리 경고한다", async ({ page }) => {
  // 상세로 들어가야 알 수 있게 두면 가입하고 나서 아는 사람이 생긴다.
  // 문구를 테스트에 베껴 쓰지 않고 시드에서 가져온다 — 베껴 쓰면 문구를 다듬을
  // 때마다 테스트가 깨지고, 정작 "경고가 사라진 것"은 못 잡는다.
  const seed = SEED_TOOLS.find((t) => t.slug === "runway");
  expect(seed?.caution, "runway 시드에 caution이 있어야 한다").toBeTruthy();

  await page.goto("/?for=VIDEO");
  const runway = page.locator("main ul > li", { hasText: seed!.name });
  await expect(runway).toContainText("체험만 무료");
  await expect(runway).toContainText(seed!.caution!);
});

test("TRIAL·PAID 도구는 예외 없이 카드에 주의사항이 붙는다", async ({
  page,
}) => {
  // 시드 테스트가 caution의 '존재'를 강제하고, 여기서 그게 '화면에 나오는지'를 본다.
  const risky = SEED_TOOLS.filter(
    (t) => t.pricingKind === "TRIAL" || t.pricingKind === "PAID",
  );
  expect(risky.length).toBeGreaterThan(0);

  for (const t of risky) {
    await page.goto(`/?for=${t.purpose}`);
    await expect(
      page.locator("main ul > li", { hasText: t.name }),
    ).toContainText(t.caution!);
  }
});

test("한국어를 확인 못한 도구는 빈칸이 아니라 '확인 중'이라고 쓴다", async ({
  page,
}) => {
  await page.goto("/?for=SLIDES");
  await expect(
    page.locator("main ul > li", { hasText: "스냅덱" }),
  ).toContainText("한국어 확인 중");
});

test("상세는 시작법·가격·한국어·공식링크를 모두 보여준다", async ({ page }) => {
  await page.goto("/tools/gemini");
  await expect(page.locator("h1")).toContainText("Gemini");
  const main = page.locator("main");
  // 한 줄 소개는 제목 바로 아래에 있다(섹션 제목은 화면 낭독기용으로만 남겼다).
  const seed = SEED_TOOLS.find((t) => t.slug === "gemini")!;
  await expect(main).toContainText(seed.summary);
  await expect(main).toContainText("어떻게 시작하나");
  await expect(main).toContainText("돈이 드나");
  await expect(main).toContainText("한국어가 되나");
  await expect(main.locator('a:has-text("공식 사이트 열기")')).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
});

test("써보러 가는 버튼이 모바일 첫 화면 안에 있다", async ({ page }) => {
  // 이 사이트의 목적이 "보고 실제로 써보게" 하는 것이다. 예전엔 공식 사이트
  // 버튼이 본문 맨 아래에만 있어서 모바일에서 한참 내려야 보였다.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/runway"); // 주의사항이 있는 체험형 도구로 본다
  const cta = page.locator('main a:has-text("써보러 가기")');
  await expect(cta).toHaveAttribute("href", /^https:\/\//);
  const box = await cta.boundingBox();
  expect(box, "버튼이 보여야 한다").not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);

  // 주의사항보다는 아래여야 한다 — 읽기 전에 나가버리면 경고가 소용없다.
  const caution = page.getByTestId("tool-caution");
  const cbox = await caution.boundingBox();
  expect(cbox!.y).toBeLessThan(box!.y);
});

test("도구 상세에서 그 도구가 쓰는 모델로 내려갈 수 있다", async ({ page }) => {
  // 일반인 층과 개발자 층을 잇는 유일한 지점이다(23.5).
  await page.goto("/tools/chatgpt");
  await expect(page.locator("main")).toContainText("이 도구가 쓰는 모델");
  await page.locator('main a[href^="/models/"]').first().click();
  await expect(page).toHaveURL(/\/models\//);
});

test("후기가 없으면 별점을 지어내지 않는다", async ({ page }) => {
  await page.goto("/tools/suno");
  await expect(page.locator("main")).toContainText("아직 후기가 없어요");
  // 구조화 데이터에 aggregateRating이 새어나가면 검색엔진 스팸이고
  // 도메인 단위로 불이익을 받는다.
  const scripts = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  for (const raw of scripts) {
    expect(JSON.parse(raw || "{}").aggregateRating).toBeUndefined();
  }
});

test("후기가 없으면 축별 점수 영역 자체가 없다", async ({ page }) => {
  // 회색 "–"로 채운 칸이 네 개 늘어선 화면은 사이트가 고장난 것처럼 보인다.
  await page.goto("/tools/suno");
  await expect(page.locator("main")).not.toContainText("써 본 사람들");
});

test("비로그인은 후기 작성 대신 로그인 유도를 본다", async ({ page }) => {
  await page.goto("/tools/gemini");
  await expect(page.locator("main")).toContainText("로그인하고 후기 남기기");
});

test("비로그인 후기 POST는 401", async ({ request }) => {
  const res = await request.post("/api/tools/gemini/reviews", {
    data: { ratings: [{ axis: "EASE", score: 5 }] },
  });
  expect(res.status()).toBe(401);
});

test("없는 도구에 후기를 달면 404", async ({ request }) => {
  const res = await request.get("/api/tools/does-not-exist/reviews");
  expect(res.status()).toBe(404);
});

test("모델 축은 도구 후기 API가 거부한다", async ({ request }) => {
  // 인증 전에 막히므로 401이지만, 스키마가 갈라져 있다는 것 자체는
  // 단위 테스트(tests/tool-scoring.test.ts)가 지킨다. 여기서는 경로 분리만 본다.
  const res = await request.post("/api/tools/gemini/reviews", {
    data: { ratings: [{ axis: "CODING", score: 5 }] },
  });
  expect([400, 401]).toContain(res.status());
});

test("홈과 모델 순위는 서로를 가리킨다", async ({ page }) => {
  await page.goto("/");
  await page.click('a:has-text("모델 단위로 보기")');
  await expect(page).toHaveURL(/\/models$/);
  await page.click('a:has-text("도구로 돌아가기")');
  await expect(page).toHaveURL(/\/$/);
});

test("모델 순위에서 검색해도 홈으로 튕기지 않는다", async ({ page }) => {
  // 예전에는 검색 경로가 '/'로 박혀 있어서, 랭킹이 옮겨간 뒤였다면
  // 한 글자 칠 때마다 도구 목록으로 쫓겨났을 것이다.
  await page.goto("/models");
  await page.fill("#site-search", "deep");
  // URL 갱신이 startTransition 안에 있어서, 주소가 바뀌기 전에 /models의 RSC
  // 응답을 한 번 기다린다. 이 파일 전체를 연달아 돌리면 5초를 넘겨 간헐적으로
  // 깨졌다 — 느린 것이지 틀린 게 아니다. 이 테스트가 보는 건 속도가 아니라
  // **검색이 /models에 머무는가**이므로 여유를 준다.
  await expect(page).toHaveURL(/\/models\?.*q=deep/, { timeout: 15_000 });
});

test("Pretendard가 실제로 적용된다", async ({ page }) => {
  // CSS만 넣고 정작 안 쓰이는 경우가 흔하다. 파일이 200을 주는지가 아니라
  // 브라우저가 **로드해서 쓰고 있는지**를 본다.
  await page.goto("/", { waitUntil: "networkidle" });
  const r = await page.evaluate(async () => {
    await document.fonts.ready;
    const loaded: string[] = [];
    document.fonts.forEach((f) => {
      if (f.status === "loaded") loaded.push(f.family);
    });
    return {
      family: getComputedStyle(document.body).fontFamily,
      hasPretendard: loaded.some((x) => x.includes("Pretendard")),
      // 동적 서브셋이라 92개 전부가 아니라 쓰인 범위만 받아야 한다.
      loadedCount: loaded.length,
    };
  });
  expect(r.hasPretendard).toBe(true);
  expect(r.family).toContain("Pretendard");
  expect(r.loadedCount).toBeLessThan(92);
});
test("용도 탭에서는 그 용도가 본업인 도구가 겸하는 도구보다 먼저 나온다", async ({
  page,
}) => {
  // 예전엔 enum 순서 때문에 감마(발표자료)·캔바가 웹사이트 탭 맨 위를 차지했다.
  await page.goto("/?for=WEBSITE");
  const rows = page.locator("main ul > li a[data-purpose]");
  // 목록은 스트리밍으로 늦게 온다. 기다리지 않고 세면 가끔 0개가 나온다.
  await expect(rows.first()).toBeVisible();
  const purposes = await rows.evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-purpose")),
  );
  expect(purposes.length).toBeGreaterThan(3);
  const firstGuest = purposes.findIndex((p) => p !== "WEBSITE");
  const lastHome = purposes.lastIndexOf("WEBSITE");
  expect(
    firstGuest,
    "겸하는 도구도 있어야 정렬을 확인할 수 있다",
  ).toBeGreaterThan(0);
  expect(lastHome, purposes.join(" / ")).toBeLessThan(firstGuest);
});
test("용도 탭 안에서는 많이 쓰는 도구가 먼저 나온다 (SPEC 24)", async ({
  page,
}) => {
  // 예전에는 용도 순·이름 순이라 영상 탭 맨 위가 브루였다. 처음 온 사람이 제일 먼저
  // 찾는 캡컷이 그 아래에 있었다.
  await page.goto("/?for=VIDEO");
  const rows = page.locator("main ul > li a[data-purpose]");
  // 목록은 스트리밍으로 늦게 온다. 기다리지 않고 세면 가끔 0개가 나온다.
  await expect(rows.first()).toBeVisible();
  const list = await rows.evaluateAll((els) =>
    els.map((e) => ({
      slug: (e.getAttribute("href") ?? "").replace("/tools/", ""),
      purpose: e.getAttribute("data-purpose"),
    })),
  );
  // 본업 도구만 본다. 겸하는 도구는 순위가 높아도 뒤에 오는 게 맞다(위 테스트).
  const home = list.filter((r) => r.purpose === "VIDEO").map((r) => r.slug);
  expect(home.length).toBeGreaterThan(2);
  expect(home[0]).toBe("capcut");

  // 순위 있는 도구가 전부 순위 없는 도구보다 앞이고, 자기들끼리는 순위 순이다.
  const ranks = home.map((s) => POPULARITY_RANK[s] ?? Infinity);
  expect(ranks, home.join(" / ")).toEqual([...ranks].sort((a, b) => a - b));
  expect(ranks.some((r) => r === Infinity), "순위 없는 도구도 목록에 남아야 한다").toBe(
    true,
  );
});
test("목록 순서의 기준을 밝히고, 근거 설명으로 이어진다 (SPEC 24)", async ({
  page,
}) => {
  await page.goto("/?for=CHAT");
  const note = main(page).getByTestId("sort-note");
  await expect(note).toHaveText("많이 쓰는 순");
  await note.click();
  await expect(page).toHaveURL(/\/about#tool-order$/);
  const section = main(page).locator("#tool-order");
  await expect(section).toContainText("많이 쓰는 순");
  // 출처 없이 "많이 쓴다"고만 하면 근거가 없는 말이다. 바깥 링크는 안전하게 연다.
  const links = section.locator('a[target="_blank"]');
  expect(await links.count()).toBe(2);
  for (const a of await links.all()) {
    await expect(a).toHaveAttribute("rel", /noopener/);
    await expect(a).toHaveAttribute("href", /^https:\/\//);
  }
  // 순위 사이트로 읽히면 안 된다. 홈 목록에 "N위"를 찍지 않는다.
  await page.goto("/?for=CHAT");
  await expect(main(page).locator("ul > li").first()).not.toContainText(/\d+위/);
});
test("검색 중에는 '많이 쓰는 순'이라고 말하지 않는다 (SPEC 24)", async ({
  page,
}) => {
  // 검색 결과는 이름이 맞은 도구가 먼저다. 그 화면에 이 말이 있으면 틀린 말이 된다.
  await page.goto("/?q=ppt");
  await expect(main(page).locator("ul > li").first()).toBeVisible();
  await expect(main(page).getByTestId("sort-note")).toHaveCount(0);
});
test("첫 화면에는 고르기 칸만 보이고, 목록은 스크롤하면 떠오른다", async ({
  page,
}) => {
  // 첫 화면에 목록 머리가 걸치면 고르기와 목록이 한꺼번에 보여서, 무엇부터
  // 하라는 화면인지가 흐려졌다.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const vh = 800;
  const tiles = main(page).locator('nav[aria-label="용도"] a');
  await expect(tiles).toHaveCount(12);
  const n = 12;
  for (let i = 0; i < n; i++) {
    const b = await tiles.nth(i).boundingBox();
    expect(b!.y + b!.height, `칸 ${i}`).toBeLessThanOrEqual(vh);
  }
  const listTop = await main(page).locator("#all-tools").boundingBox();
  expect(listTop!.y).toBeGreaterThanOrEqual(vh);

  // 아래 안내를 누르면 목록으로 내려가고, 내려간 섹션은 다 보이는 상태가 된다.
  await main(page).locator('a[href="#all-tools"]').click();
  const firstSection = main(page).locator("#sec-CHAT");
  await expect(firstSection).toBeInViewport();
  await expect
    .poll(() =>
      firstSection.evaluate(
        (el) => getComputedStyle(el.parentElement!).opacity,
      ),
    )
    .toBe("1");
});

test("둘러보기 버튼은 떠 있다가 목록이 보이면 사라진다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const cue = main(page).locator('a[href="#all-tools"]');
  await expect(cue).toHaveCSS("position", "fixed");
  await expect(cue).toHaveCSS("opacity", "1");
  await cue.click();
  await expect(page).toHaveURL(/#all-tools$/);
  await expect(main(page).locator("#all-tools")).toBeInViewport();
  await expect(cue).toHaveCSS("opacity", "0");
  await expect(cue).toHaveAttribute("tabindex", "-1");
  // 다시 맨 위로 올라가면 돌아온다.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(cue).toHaveCSS("opacity", "1");
});

test("일 맡기기 탭에 피클·뮤즈가 본업으로, ChatGPT·Gemini가 겸업으로 뜬다 (SPEC 29)", async ({
  page,
}) => {
  await page.goto("/?for=AGENT");
  const rows = main(page).locator("ul > li a[data-purpose]");
  // 목록은 스트리밍으로 늦게 온다. 기다리지 않고 세면 가끔 0개가 나온다.
  await expect(rows.first()).toBeVisible();
  const list = await rows.evaluateAll((els) =>
    els.map((e) => [
      (e.getAttribute("href") ?? "").replace("/tools/", ""),
      e.getAttribute("data-purpose"),
    ]),
  );
  const home = list.filter(([, p]) => p === "AGENT").map(([s]) => s);
  const guest = list.filter(([, p]) => p !== "AGENT").map(([s]) => s);
  expect(home).toEqual(
    expect.arrayContaining(["pickle", "muse", "naver-bird", "vooy", "claude-duet", "manus"]),
  );
  expect(guest).toEqual(expect.arrayContaining(["chatgpt", "gemini"]));
});

test("첫 화면 목록 머리에서 한국 도구만 볼 수 있다 (SPEC 29.3)", async ({ page }) => {
  // 고르기 칸에서 빠진 대신 목록 제목 옆으로 옮겼다. 길이 아예 없어지면 안 된다.
  await page.goto("/");
  await main(page).locator('#all-tools a[href="/?origin=KR"]').click();
  await expect(page).toHaveURL(/origin=KR/);
});

test("키 큰 화면에서는 고르기 칸이 남는 높이를 채운다", async ({ page }) => {
  // 칸이 위에만 몰리고 아래가 휑하게 비어 보였다.
  await page.setViewportSize({ width: 1048, height: 940 });
  await page.goto("/");
  const tiles = main(page).locator('nav[aria-label="용도"] a');
  const first = await tiles.first().boundingBox();
  const last = await tiles.last().boundingBox();
  expect(first!.height).toBeGreaterThan(160);
  // 마지막 줄이 떠 있는 버튼 바로 위까지 내려온다(바닥 여백 100px 이내).
  expect(940 - (last!.y + last!.height)).toBeLessThan(100);
  expect(last!.y + last!.height).toBeLessThanOrEqual(940);
});

test("휴대폰 첫 화면에도 고르기 칸 12개가 다 들어간다", async ({ page }) => {
  // 좁은 화면은 칸 안의 로고 줄을 빼서 6줄을 한 화면에 넣는다.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const tiles = main(page).locator('nav[aria-label="용도"] a');
  await expect(tiles).toHaveCount(12);
  const last = await tiles.last().boundingBox();
  expect(last!.y + last!.height).toBeLessThanOrEqual(844);
});

test("목록 섹션은 아래에서 작게 들어와 올라올수록 제 크기가 된다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const wrap = main(page).locator("#sec-RESEARCH").locator("xpath=..");
  const scaleOf = () =>
    wrap.evaluate(
      (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a,
    );
  // 섹션 윗변이 화면 바닥 바로 위에 오게 내린다 → 아직 작다.
  await wrap.evaluate((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top - window.innerHeight + 40);
  });
  await expect.poll(scaleOf).toBeLessThan(0.95);
  // 화면 위쪽까지 올리면 원래 크기.
  await wrap.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect.poll(scaleOf).toBeCloseTo(1, 2);
});

test("움직임 줄이기 설정이면 목록을 숨기지 않는다", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  const last = page.locator("main section[id^='sec-']").last();
  await expect
    .poll(() =>
      last.evaluate((el) => getComputedStyle(el.parentElement!).opacity),
    )
    .toBe("1");
  await ctx.close();
});
test("상세에 '어디서 배우나요'가 있고, 링크는 새 탭으로 안전하게 열린다", async ({
  page,
}) => {
  // SPEC 23.21. 링크 목록은 시드(db/seed-tools-learn.ts)와 같아야 한다.
  const { LEARN_LINKS } = await import("@/db/seed-tools-learn");
  await page.goto("/tools/chatgpt");
  const box = main(page).getByTestId("learn-links");
  await expect(main(page)).toContainText("어디서 배우나요");
  const links = box.locator("a");
  await expect(links).toHaveCount(LEARN_LINKS.chatgpt.length);
  for (let i = 0; i < LEARN_LINKS.chatgpt.length; i++) {
    await expect(links.nth(i)).toHaveAttribute(
      "href",
      LEARN_LINKS.chatgpt[i].url,
    );
    await expect(links.nth(i)).toHaveAttribute("target", "_blank");
    await expect(links.nth(i)).toHaveAttribute("rel", /noopener/);
  }
  // 영어 자료인지 누르기 전에 알 수 있어야 한다.
  await expect(box).toContainText("한국어");
});

test("배울 곳을 확인 못 한 도구는 섹션 자체가 없다", async ({ page }) => {
  // 빈 제목만 덩그러니 있으면 고장난 화면처럼 보인다.
  await page.goto("/tools/papago");
  await expect(main(page)).toContainText("어떻게 시작하나");
  await expect(main(page)).not.toContainText("어디서 배우나요");
});
test("이름을 몰라도 하려는 일로 검색된다 (ppt → 발표자료 도구들)", async ({
  page,
}) => {
  // SPEC 23.22. 예전엔 'ppt'가 감마·젠스파크 둘만 나왔다.
  await page.goto("/?q=ppt");
  const rows = main(page).locator("ul > li a[data-purpose]");
  await expect(main(page)).toContainText("발표자료에 쓰는 도구도 함께");
  const purposes = await rows.evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-purpose")),
  );
  expect(purposes.filter((p) => p === "SLIDES").length).toBeGreaterThanOrEqual(
    5,
  );
  // 본업 도구가 먼저다.
  expect(purposes[0]).toBe("SLIDES");
  await expect(main(page)).toContainText("미리캔버스");
});

test("검색 결과가 없으면 예시 검색어와 돌아갈 길을 보여준다", async ({
  page,
}) => {
  await page.goto("/?q=zzzz");
  const examples = main(page).locator('ul[aria-label="검색 예시"] a');
  expect(await examples.count()).toBeGreaterThan(3);
  await examples.first().click();
  await expect(page).toHaveURL(/q=PPT/);
  await expect(
    main(page).locator("ul > li a[data-purpose]").first(),
  ).toBeVisible();
});

test("첫 화면에 사용법 세 단계가 있다", async ({ page }) => {
  await page.goto("/");
  const steps = main(page).locator('ol[aria-label="사용법"] > li');
  await expect(steps).toHaveCount(3);
});

test("목록 위 '표시 보는 법'을 열면 가격 표시의 뜻이 나온다", async ({
  page,
}) => {
  // '무료로 시작'과 '체험만 무료'는 처음 보는 사람에게 같은 말로 읽힌다.
  await page.goto("/?for=VIDEO");
  await main(page).locator("summary", { hasText: "표시 보는 법" }).click();
  await expect(main(page)).toContainText("처음 몇 번만 무료예요");
  await expect(main(page)).toContainText("아직 직접 확인하지 못했어요");
});
/* Footer: tests/e2e/tools.spec.ts */
