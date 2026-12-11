/* ---------------------------------------------------------------------------
 * Header: 자동 태깅 평가 리포트 읽기 (서버 전용). SPEC 27.5, 27.6.
 *
 * /dev/tagging 화면이 data/tagging-report.json을 요청 때마다 읽는다. 평가는 로컬 CLI가
 * 돌리고 결과 JSON을 커밋하는 구조라(SPEC 27.2), 화면은 DB가 아니라 파일만 본다.
 *
 * 실패는 전부 null로 바꾼다. 파일이 없으면 "아직 안 돌림" 안내가 맞는 화면이고,
 * 깨진 파일이나 버전이 다른 파일 때문에 개발자 섹션 전체가 500이 나면 안 된다.
 * 깨진 경우만 console.error로 남겨, 조용히 "안 돌림"으로 보이는 걸 서버 로그에서 알아챈다.
 *
 * 경로는 TAGGING_REPORT_PATH로 바꿀 수 있다. e2e가 픽스처를 물리려고 쓴다.
 * ------------------------------------------------------------------------- */
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { TaggingReport } from "@/lib/tagging/types";

/** 기본 리포트 위치. next.config.ts의 outputFileTracingIncludes와 같은 경로여야 배포 번들에 들어간다. */
export const DEFAULT_TAGGING_REPORT_PATH = "data/tagging-report.json";

export function taggingReportPath(): string {
  const p = process.env.TAGGING_REPORT_PATH || DEFAULT_TAGGING_REPORT_PATH;
  // 상대 경로는 프로젝트 루트 기준. `TAGGING_REPORT_PATH=tests/fixtures/... npm run dev`처럼 쓴다.
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}

/** 화면이 그리다가 터지지 않을 만큼만 모양을 본다. 값 하나하나의 검증은 리포트를 만드는 쪽 책임이다. */
function looksLikeReport(v: unknown): v is TaggingReport {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    r.version === 1 &&
    typeof r.createdAt === "string" &&
    typeof r.model === "string" &&
    typeof r.total === "number" &&
    typeof r.succeeded === "number" &&
    Array.isArray(r.failed) &&
    Array.isArray(r.scores) &&
    Array.isArray(r.mismatches)
  );
}

export async function loadTaggingReport(): Promise<TaggingReport | null> {
  const file = taggingReportPath();
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (e) {
    // 파일이 없는 건 정상 상태(아직 평가를 안 돌렸다). 로그도 남기지 않는다.
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    console.error(`[tagging] 리포트를 읽지 못했어요: ${file}`, e);
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    console.error(`[tagging] 리포트 JSON이 깨져 있어요: ${file}`, e);
    return null;
  }

  if (!looksLikeReport(parsed)) {
    const version = (parsed as { version?: unknown } | null)?.version;
    console.error(`[tagging] 리포트 모양이 맞지 않아요(version=${String(version)}, 기대값 1): ${file}`);
    return null;
  }
  return parsed;
}
/* Footer: lib/tagging/load-report.ts */
