/* ---------------------------------------------------------------------------
 * Header: 도구 시드 데이터 무결성 테스트.
 *
 * seed-tools-data.ts 헤더에 적은 규칙은 주석으로만 두면 반드시 무너진다.
 * 도구를 하나 추가할 때마다 사람이 헤더를 다시 읽지는 않기 때문이다.
 * 그래서 규칙을 여기서 강제한다 — 특히 "가격 숫자를 박지 않는다"와
 * "모르면 UNKNOWN을 쓴다" 두 가지가 이 파일의 존재 이유다.
 * ------------------------------------------------------------------------- */

import { describe, expect, it } from "vitest";
import { DEVELOPER_DEFAULT_TOOL, SEED_TOOLS } from "@/db/seed-tools-data";
import { DEVELOPERS } from "@/db/seed-data";
import { toolPurposeEnum } from "@/db/schema";
import { LEARN_LINKS } from "@/db/seed-tools-learn";
import {
  POPULARITY,
  POPULARITY_RANK,
  POPULARITY_SOURCES,
  bestGlobalRank,
} from "@/db/seed-tools-popularity";

const slugs = SEED_TOOLS.map((t) => t.slug);

describe("도구 시드 — 식별자", () => {
  it("slug가 중복되지 않는다", () => {
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("slug는 소문자·숫자·하이픈만 쓴다", () => {
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("이름이 비어 있지 않다", () => {
    for (const t of SEED_TOOLS) expect(t.name.trim().length).toBeGreaterThan(0);
  });
});

describe("도구 시드 — 링크", () => {
  it("공식 주소는 https다", () => {
    for (const t of SEED_TOOLS) {
      expect(t.siteUrl, t.slug).toMatch(/^https:\/\//);
    }
  });

  it("알려진 래퍼·제휴 도메인을 쓰지 않는다", () => {
    // 'Seedance', 'Grok Imagine' 등을 한국어로 검색하면 상위가 대부분 이런
    // 사이트다. 공식이 아니면서 자체 과금을 한다. 비전문가 대상 사이트라
    // 하나라도 섞이면 신뢰가 통째로 무너진다.
    const BAD = [
      "seedance.kr",
      "seedance2-video.com",
      "seeddance.io",
      "grokvideo.ai",
      "imagine-grok.com",
      "seaimagine.com",
      "pollo.ai",
      "deevid.ai",
    ];
    for (const t of SEED_TOOLS) {
      for (const bad of BAD) {
        expect(t.siteUrl.includes(bad), `${t.slug} → ${t.siteUrl}`).toBe(false);
      }
    }
  });
});

describe("도구 시드 — 가격 서술", () => {
  it("priceNote에 통화 금액을 박지 않는다", () => {
    // 규칙 2. 2026년 3~9월에만 ChatGPT Pro 2단계 신설, Google AI Ultra 인하,
    // v0 $90→$30, Copilot 학생 모델 축소가 있었다. 정가는 적는 순간부터 틀린다.
    const MONEY = /(\$\s?\d)|(\d[\d,]*\s?원)|(₩\s?\d)|(\d+\s?달러)/;
    for (const t of SEED_TOOLS) {
      expect(MONEY.test(t.priceNote), `${t.slug}: "${t.priceNote}"`).toBe(
        false,
      );
    }
  });

  it("모든 도구에 가격 서술이 있다", () => {
    for (const t of SEED_TOOLS)
      expect(t.priceNote.trim().length).toBeGreaterThan(0);
  });

  it("PAID·TRIAL은 무료로 오해할 수 없게 주의사항을 단다", () => {
    // 이 둘이 사용자가 가장 자주 속는 지점이다. 카드에 경고가 없으면
    // '무료인 줄 알고 가입'이 그대로 일어난다.
    for (const t of SEED_TOOLS) {
      if (t.pricingKind === "PAID" || t.pricingKind === "TRIAL") {
        expect(
          t.caution?.trim(),
          `${t.slug}에 caution이 필요하다`,
        ).toBeTruthy();
      }
    }
  });
});

describe("도구 시드 — 한국어 정보", () => {
  it("UNKNOWN이면 왜 모르는지를 적고, 전체에서 차지하는 비율을 넘지 않는다", () => {
    // 모르는 걸 PARTIAL로 적당히 적는 게 이 데이터셋에서 제일 위험한 실수다.
    // UNKNOWN 자체는 정상 값이므로 막지 않는다. 대신 두 가지를 강제한다.
    //
    // 절대 개수로 상한을 두면 목록이 늘 때마다 테스트가 깨지는데, 깨진 게
    // "게을러졌다"인지 "도구가 늘었다"인지 구분이 안 된다. 그래서 비율로 둔다.
    const unknown = SEED_TOOLS.filter((t) => t.koreanLevel === "UNKNOWN");
    const ratio = unknown.length / SEED_TOOLS.length;
    expect(
      ratio,
      `UNKNOWN ${unknown.length}/${SEED_TOOLS.length}`,
    ).toBeLessThanOrEqual(0.2);

    // 그리고 UNKNOWN이면 왜 모르는지를 반드시 적는다. 빈칸으로 두면
    // "확인 중"이 화면에 나가는데 확인한 흔적이 코드 어디에도 남지 않는다.
    for (const t of unknown) {
      expect(
        t.koreanNote?.trim(),
        `${t.slug}: 왜 모르는지 koreanNote에 적을 것`,
      ).toBeTruthy();
    }
  });

  it("국산 도구는 한국어가 UNKNOWN·NONE일 수 없다 — 단 근거를 적은 경우만 예외", () => {
    for (const t of SEED_TOOLS) {
      if (t.origin !== "KR") continue;
      if (t.koreanLevel === "UNKNOWN" || t.koreanLevel === "NONE") {
        // 스냅덱이 여기 걸린다. 한국 팀이 만들었지만 한글 슬라이드 품질을
        // 확인하지 못했다. 국산이라는 이유로 NATIVE라고 적으면 그게 추측이다.
        expect(
          t.koreanNote?.trim(),
          `${t.slug}: 왜 모르는지 koreanNote에 적을 것`,
        ).toBeTruthy();
      }
    }
  });
});

describe("도구 시드 — 모델 매핑 규칙 (SPEC 23.4)", () => {
  it("규칙이 가리키는 도구가 전부 실재한다", () => {
    for (const toolSlug of Object.values(DEVELOPER_DEFAULT_TOOL)) {
      expect(slugs, `규칙이 없는 도구 '${toolSlug}'를 가리킨다`).toContain(
        toolSlug,
      );
    }
  });

  it("규칙이 가리키는 개발사가 전부 실재한다", () => {
    const devSlugs = DEVELOPERS.map((d) => d.slug);
    for (const devSlug of Object.keys(DEVELOPER_DEFAULT_TOOL)) {
      expect(devSlugs, `규칙이 없는 개발사 '${devSlug}'를 가리킨다`).toContain(
        devSlug,
      );
    }
  });

  it("developerSlug를 단 도구는 실재하는 개발사를 가리킨다", () => {
    const devSlugs = DEVELOPERS.map((d) => d.slug);
    for (const t of SEED_TOOLS) {
      if (t.developerSlug) expect(devSlugs, t.slug).toContain(t.developerSlug);
    }
  });
});

describe("도구 시드 — 용도", () => {
  it("모든 용도에 최소 1개가 있다", () => {
    // 빈 탭이 화면에 나가면 사이트가 미완성으로 보인다.
    // 목록을 손으로 적지 않고 enum에서 읽는다. 용도를 새로 만들고 도구를 안 넣으면
    // 여기서 깨져야 한다 — 예전 목록은 손으로 적혀 있어서 새 용도를 몰랐다.
    const covered = new Set(SEED_TOOLS.map((t) => t.purpose));
    for (const p of toolPurposeEnum.enumValues) {
      expect(covered, `'${p}' 용도가 비어 있다`).toContain(p);
    }
  });

  it("alsoFor에 자기 대표 용도를 중복해 넣지 않는다", () => {
    for (const t of SEED_TOOLS) {
      expect(t.alsoFor ?? [], t.slug).not.toContain(t.purpose);
    }
  });

  it("도구가 아닌 모델 이름이 목록에 섞이지 않았다", () => {
    // SPEC 23.3의 핵심 구분. Seedance는 Dreamina 안의 모델이고
    // 나노 바나나는 Gemini 안의 모델이다. 사람이 여는 것만 도구다.
    const MODEL_NAMES = [
      "seedance",
      "seedream",
      "nano-banana",
      "gpt-image",
      "veo",
      "gemini-3",
    ];
    for (const s of slugs) {
      for (const m of MODEL_NAMES) {
        expect(s === m, `'${s}'는 도구가 아니라 모델 이름이다`).toBe(false);
      }
    }
  });
});

describe("도구 시드 — 한국 제작", () => {
  it("한국 제작으로 표시한 도구가 실제로 한국 회사다", () => {
    const KR_MAKERS = [
      "네이버",
      "라이너",
      "뤼튼테크놀로지스",
      "미리디",
      "에스크잇모어",
      "더플레이토",
      "보이저엑스",
      "딥브레인AI",
      "수퍼톤",
      "부이코리아", // 부이. 서울 강남, 사업자등록번호 249-81-03902 (vooy.com 하단, 2026-12-30 확인)
      "위븐", // 재밋. 세종 본사, 사업자등록번호 589-81-02761 (zaemit.kr 하단, 2026-10-05 확인)
    ];
    for (const t of SEED_TOOLS) {
      if (t.origin === "KR") {
        expect(KR_MAKERS, `${t.slug}의 maker '${t.maker}'`).toContain(t.maker);
      }
    }
  });
});
describe("도구 시드 — 배우는 곳 (SPEC 23.21)", () => {
  const entries = Object.entries(LEARN_LINKS);

  it("모든 도구에 항목이 있다 — 비워 둔 것도 일부러 비웠다는 표시다", () => {
    // 키가 없으면 '안 찾아봤다'인지 '찾았는데 없었다'인지 구분이 안 된다.
    for (const s of slugs) expect(Object.keys(LEARN_LINKS), s).toContain(s);
  });

  it("없는 도구를 가리키지 않는다", () => {
    for (const [slug] of entries) expect(slugs, slug).toContain(slug);
  });

  it("도구당 3개 이하, 한 도구 안에서 같은 주소가 겹치지 않는다", () => {
    for (const [slug, links] of entries) {
      expect(links.length, slug).toBeLessThanOrEqual(3);
      expect(new Set(links.map((l) => l.url)).size, slug).toBe(links.length);
    }
  });

  it("주소는 https이고, 링크 줄임 서비스를 쓰지 않는다", () => {
    for (const [slug, links] of entries) {
      for (const l of links) {
        expect(l.url, slug).toMatch(/^https:\/\//);
        expect(l.url, slug).not.toMatch(
          /bit\.ly|tinyurl|han\.gl|me2\.do|vo\.la/,
        );
      }
    }
  });

  it("제목·만든 곳·설명이 비어 있지 않고, 종류·언어가 정해진 값이다", () => {
    for (const [slug, links] of entries) {
      for (const l of links) {
        expect(l.title.trim(), slug).not.toBe("");
        expect(l.by.trim(), slug).not.toBe("");
        expect(l.note.trim(), slug).not.toBe("");
        expect(["OFFICIAL", "COURSE", "VIDEO"], slug).toContain(l.kind);
        expect(["ko", "en"], slug).toContain(l.lang);
      }
    }
  });

  it("한국어 자료가 있으면 영어 자료보다 앞에 온다 (공식·강의 구분 없이)", () => {
    for (const [slug, links] of entries) {
      const firstEn = links.findIndex((l) => l.lang === "en");
      const lastKo = links.map((l) => l.lang).lastIndexOf("ko");
      if (firstEn >= 0 && lastKo >= 0)
        expect(lastKo, slug).toBeLessThan(firstEn);
    }
  });
});

describe("많이 쓰는 순 — SPEC 24", () => {
  // 순서는 손으로 적는 배열이라, 줄 하나를 잘못 옮기면 아무도 모르게 틀린다.
  // 파일 헤더의 규칙을 여기서 강제한다.

  it("시드에 있는 도구만 가리키고, 같은 도구가 두 번 나오지 않는다", () => {
    const listed = POPULARITY.map((e) => e.slug);
    expect(new Set(listed).size).toBe(listed.length);
    for (const s of listed) expect(slugs, s).toContain(s);
  });

  it("근거 없는 항목이 없다 — 국내 수치나 세계 순위 중 하나는 있어야 한다", () => {
    for (const e of POPULARITY) {
      const hasKr = e.kr !== undefined;
      const hasGlobal = bestGlobalRank(e) !== undefined;
      expect(hasKr || hasGlobal, e.slug).toBe(true);
    }
  });

  it("수치가 말이 되는 범위다", () => {
    for (const e of POPULARITY) {
      if (e.kr) {
        expect(e.kr.manUsers, e.slug).toBeGreaterThan(0);
        // 한국 인구보다 많을 수 없다.
        expect(e.kr.manUsers, e.slug).toBeLessThan(5200);
        expect(e.kr.month, e.slug).toMatch(/^20\d{2}-(0[1-9]|1[0-2])$/);
      }
      for (const r of [e.global?.web, e.global?.mobile]) {
        if (r === undefined) continue;
        expect(Number.isInteger(r), e.slug).toBe(true);
        expect(r, e.slug).toBeGreaterThanOrEqual(1);
        expect(r, e.slug).toBeLessThanOrEqual(50);
      }
    }
  });

  it("국내 수치가 있는 도구끼리는 이용자가 많은 쪽이 앞이다 (규칙 2)", () => {
    const kr = POPULARITY.filter((e) => e.kr);
    for (let i = 1; i < kr.length; i++) {
      expect(
        kr[i - 1].kr!.manUsers,
        `${kr[i - 1].slug} → ${kr[i].slug}`,
      ).toBeGreaterThanOrEqual(kr[i].kr!.manUsers);
    }
  });

  it("세계 순위만 있는 도구끼리는 순위가 높은 쪽이 앞이다 (규칙 3)", () => {
    const globalOnly = POPULARITY.filter((e) => !e.kr);
    for (let i = 1; i < globalOnly.length; i++) {
      expect(
        bestGlobalRank(globalOnly[i - 1])!,
        `${globalOnly[i - 1].slug} → ${globalOnly[i].slug}`,
      ).toBeLessThanOrEqual(bestGlobalRank(globalOnly[i])!);
    }
  });

  it("순위는 1부터 빈 번호 없이 이어진다", () => {
    const ranks = POPULARITY.map((e) => POPULARITY_RANK[e.slug]);
    expect(ranks).toEqual(POPULARITY.map((_, i) => i + 1));
  });

  it("출처 링크는 https이고 조사 시점이 적혀 있다", () => {
    for (const src of [POPULARITY_SOURCES.kr, POPULARITY_SOURCES.global]) {
      expect(src.url).toMatch(/^https:\/\//);
      expect(src.month).toMatch(/^20\d{2}-(0[1-9]|1[0-2])$/);
    }
    expect(POPULARITY_SOURCES.checkedAt).toMatch(/^20\d{2}-\d{2}-\d{2}$/);
  });
});
/* Footer: tests/seed-tools.test.ts */
