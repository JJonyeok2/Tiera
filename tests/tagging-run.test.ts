/* ---------------------------------------------------------------------------
 * Header: 태깅 실행기 부품 — 캐시 경로와 동시 실행 풀. SPEC 27.5, 27.8.
 * ------------------------------------------------------------------------- */
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cachePath, runPool, sanitizeModel } from "@/lib/tagging/run";

describe("cachePath", () => {
  const root = path.join("/tmp", "cache");

  it("<root>/<model>/<search|nosearch>/<slug>.json", () => {
    expect(cachePath(root, "gemini-flash-latest", true, "chatgpt")).toBe(
      path.join(root, "gemini-flash-latest", "search", "chatgpt.json"),
    );
    expect(cachePath(root, "gemini-flash-latest", false, "chatgpt")).toBe(
      path.join(root, "gemini-flash-latest", "nosearch", "chatgpt.json"),
    );
  });

  it("models/ 접두어는 떼고, / : 공백 같은 문자는 폴더 하나로 접는다", () => {
    expect(sanitizeModel("models/gemini-2.5-flash")).toBe("gemini-2.5-flash");
    expect(sanitizeModel("gemini-x:latest")).toBe("gemini-x_latest");
    expect(sanitizeModel("a/b\\c d")).toBe("a_b_c_d");
    expect(sanitizeModel("../../etc")).toBe("etc");
    expect(sanitizeModel("///")).toBe("model");
    const p = cachePath(root, "models/../x:y", true, "claude");
    expect(path.dirname(path.dirname(path.dirname(p)))).toBe(root);
  });

  it("경로를 벗어나는 slug는 거부한다", () => {
    expect(() => cachePath(root, "m", true, "../evil")).toThrow();
    expect(() => cachePath(root, "m", true, "a/b")).toThrow();
  });
});

describe("runPool", () => {
  it("동시 실행 수를 넘지 않고, 결과는 입력 순서대로", async () => {
    let active = 0;
    let peak = 0;
    const items = [30, 5, 20, 1, 10, 2];
    const out = await runPool(items, 2, async (ms, i) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, ms));
      active--;
      return `${i}:${ms}`;
    });
    expect(peak).toBe(2);
    expect(out).toEqual(items.map((ms, i) => `${i}:${ms}`));
  });

  it("항목이 concurrency보다 적어도, 비어 있어도 된다", async () => {
    expect(await runPool([1], 5, async (x) => x * 2)).toEqual([2]);
    expect(await runPool([], 3, async (x: number) => x)).toEqual([]);
  });

  it("concurrency가 1 미만이거나 정수가 아니면 거부한다", async () => {
    await expect(runPool([1], 0, async (x) => x)).rejects.toThrow();
    await expect(runPool([1], 1.5, async (x) => x)).rejects.toThrow();
  });
});
/* Footer: tests/tagging-run.test.ts */
