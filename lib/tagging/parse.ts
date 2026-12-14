/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 평가 — 모델 응답 텍스트 → TagPrediction. SPEC 27.3.
 *
 * 모델은 JSON만 달라고 해도 ```json 펜스를 두르거나 앞뒤에 설명을 붙인다. 그건 형식
 * 문제라 첫 번째 {...} 덩어리를 꺼내 받아 준다. 반대로 값이 enum 밖이거나 필드가
 * 빠지면 실패로 남긴다. "GOOD "을 GOOD으로, "true"를 true로 고쳐 주면 모델이 실제로
 * 낸 답이 아니라 우리가 고친 답을 채점하게 되기 때문이다.
 *
 * 허용 값은 db/schema.ts의 pgEnum.enumValues에서 바로 가져온다. 목록을 여기 따로
 * 적으면 enum에 값이 늘 때 파서만 낡는다.
 * ------------------------------------------------------------------------- */
import { z } from "zod";
import {
  koreanLevelEnum,
  platformEnum,
  pricingKindEnum,
  toolPurposeEnum,
} from "@/db/schema";
import type { TagPrediction } from "@/lib/tagging/types";

const purpose = z.enum(toolPurposeEnum.enumValues);
const platform = z.enum(platformEnum.enumValues);

// 모르는 키는 버린다(zod 기본 strip). 검색을 켜면 모델이 출처 같은 키를 덧붙이는 일이
// 있는데, 채점할 여섯 값이 멀쩡하면 그걸로 실패 처리할 이유는 없다.
const tagSchema = z.object({
  purpose,
  alsoFor: z.array(purpose),
  pricingKind: z.enum(pricingKindEnum.enumValues),
  koreanLevel: z.enum(koreanLevelEnum.enumValues),
  platforms: z.array(platform),
  studentFree: z.boolean(),
});

/**
 * 텍스트에서 첫 번째 균형 잡힌 {...}를 꺼낸다.
 * 정규식 /\{.*\}/는 뒤 설명에 중괄호가 또 나오면 엉뚱한 범위를 잡으니, 문자열 안의
 * 중괄호를 건너뛰며 깊이를 센다.
 */
function extractFirstObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function sortedUnique<T extends string>(values: T[]): T[] {
  return [...new Set(values)].sort();
}

export function parseTagResponse(
  slug: string,
  text: string,
  sources: string[] = [],
): TagPrediction {
  const block = extractFirstObject(text);
  if (block === null) {
    return { slug, ok: false, error: "응답에 JSON 객체가 없음", raw: text };
  }

  let json: unknown;
  try {
    json = JSON.parse(block);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { slug, ok: false, error: `JSON 파싱 실패: ${msg}`, raw: text };
  }

  const result = tagSchema.safeParse(json);
  if (!result.success) {
    // 어느 필드가 왜 틀렸는지 한 줄로 남겨야 리포트의 failed 목록만 보고 원인을 안다.
    const detail = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    return { slug, ok: false, error: `스키마 불일치: ${detail}`, raw: text };
  }

  const t = result.data;
  return {
    slug,
    ok: true,
    tags: {
      purpose: t.purpose,
      // 정규화: 중복 제거와 정렬, 그리고 alsoFor에서 purpose 제거.
      // purpose를 alsoFor에 또 적은 건 값이 틀린 게 아니라 정의("그 밖의 용도")를 어긴
      // 중복이라 뺀다. 남겨 두면 정답 alsoFor에는 purpose가 절대 없으니 precision만
      // 억울하게 깎인다. enum 밖 값처럼 뜻을 바꾸는 보정과는 다르다.
      alsoFor: sortedUnique(t.alsoFor.filter((p) => p !== t.purpose)),
      pricingKind: t.pricingKind,
      koreanLevel: t.koreanLevel,
      platforms: sortedUnique(t.platforms),
      studentFree: t.studentFree,
    },
    sources,
  };
}
/* Footer: lib/tagging/parse.ts */
