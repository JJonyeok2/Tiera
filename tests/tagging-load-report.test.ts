/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 리포트 읽기 단위 테스트. SPEC 27.6, 27.8.
 *
 * 화면은 리포트가 없거나 깨져도 500이 나면 안 된다. 없으면 null(안내 화면),
 * 깨졌거나 버전이 다르면 null + console.error. 임시 파일로 각 경우를 만든다.
 * e2e는 픽스처 하나로 서버를 띄우므로 "리포트 없음" 화면은 여기서 지킨다.
 * ------------------------------------------------------------------------- */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadTaggingReport, taggingReportPath } from "@/lib/tagging/load-report";
import sample from "./fixtures/tagging-report.sample.json";

let dir: string;
const prev = process.env.TAGGING_REPORT_PATH;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "tagging-"));
});
afterEach(async () => {
  vi.restoreAllMocks();
  if (prev === undefined) delete process.env.TAGGING_REPORT_PATH;
  else process.env.TAGGING_REPORT_PATH = prev;
  await rm(dir, { recursive: true, force: true });
});

async function useFile(content: string) {
  const file = path.join(dir, "report.json");
  await writeFile(file, content, "utf8");
  process.env.TAGGING_REPORT_PATH = file;
}

describe("loadTaggingReport", () => {
  it("파일이 없으면 null이고 에러 로그도 없다 — 아직 안 돌린 정상 상태", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.TAGGING_REPORT_PATH = path.join(dir, "nope.json");
    expect(await loadTaggingReport()).toBeNull();
    expect(err).not.toHaveBeenCalled();
  });

  it("픽스처를 그대로 읽는다", async () => {
    await useFile(JSON.stringify(sample));
    const r = await loadTaggingReport();
    expect(r?.version).toBe(1);
    expect(r?.scores).toHaveLength(6);
    expect(r?.failed[0].slug).toBe("kling");
  });

  it("JSON이 깨졌으면 null + console.error (페이지를 죽이지 않는다)", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await useFile("{ not json");
    expect(await loadTaggingReport()).toBeNull();
    expect(err).toHaveBeenCalledOnce();
  });

  it("version이 1이 아니거나 모양이 다르면 null + console.error", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await useFile(JSON.stringify({ ...sample, version: 2 }));
    expect(await loadTaggingReport()).toBeNull();
    await useFile(JSON.stringify({ version: 1 }));
    expect(await loadTaggingReport()).toBeNull();
    await useFile("null");
    expect(await loadTaggingReport()).toBeNull();
    expect(err).toHaveBeenCalledTimes(3);
  });

  it("상대 경로는 프로젝트 루트 기준, 기본값은 data/tagging-report.json", () => {
    delete process.env.TAGGING_REPORT_PATH;
    expect(taggingReportPath()).toBe(path.join(process.cwd(), "data/tagging-report.json"));
    process.env.TAGGING_REPORT_PATH = "tests/fixtures/tagging-report.sample.json";
    expect(taggingReportPath()).toBe(path.join(process.cwd(), "tests/fixtures/tagging-report.sample.json"));
  });
});
/* Footer: tests/tagging-load-report.test.ts */
