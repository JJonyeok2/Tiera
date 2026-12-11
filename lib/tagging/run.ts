/* ---------------------------------------------------------------------------
 * Header: 태깅 평가 실행기의 순수 부품 — 캐시 경로와 동시 실행 풀. SPEC 27.5.
 *
 * scripts/tag-eval.ts는 파일·네트워크·콘솔을 다루느라 테스트하기 어렵다.
 * 그래서 경로 계산과 동시성 제어처럼 틀리기 쉬운 부분만 여기로 빼서 단위 테스트한다.
 * ------------------------------------------------------------------------- */
import path from "node:path";

/** 모델 이름을 폴더 이름으로 쓸 수 있게 바꾼다. "models/gemini-x:latest" → "gemini-x_latest" */
export function sanitizeModel(model: string): string {
  // API가 "models/" 접두어를 붙여도 안 붙여도 같은 모델이니 같은 캐시를 쓰게 한다.
  const bare = model.trim().replace(/^models\//, "");
  // 경로 구분자·콜론(Windows에서 금지)·".."이 섞이면 캐시가 엉뚱한 곳에 써진다.
  const safe = bare.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/\.{2,}/g, "_");
  return safe.replace(/^[._]+|[._]+$/g, "") || "model";
}

/** .cache/tagging/<model>/<search|nosearch>/<slug>.json (SPEC 27.5) */
export function cachePath(root: string, model: string, search: boolean, slug: string): string {
  // slug는 시드 데이터에서 오지만, 경로에 쓰는 값이라 한 번 더 막아 둔다.
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(slug)) throw new Error(`캐시 경로에 쓸 수 없는 slug: ${slug}`);
  return path.join(root, sanitizeModel(model), search ? "search" : "nosearch", `${slug}.json`);
}

/**
 * items를 최대 concurrency개씩 동시에 처리한다. 결과는 입력 순서 그대로.
 * fn이 throw하면 풀 전체가 reject된다 — 도구 하나의 실패를 삼키는 건 호출하는 쪽 몫이다.
 */
export async function runPool<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(`concurrency는 1 이상의 정수여야 한다: ${concurrency}`);
  }
  const results = new Array<R>(items.length);
  let next = 0;
  // 일꾼 N개가 공용 커서에서 하나씩 집어 간다. JS는 단일 스레드라 next++가 경합하지 않는다.
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}
/* Footer: lib/tagging/run.ts */
