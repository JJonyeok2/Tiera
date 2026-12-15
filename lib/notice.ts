/* Header: 사이트 공지 띠 데이터 (SPEC 28).
   공지는 몇 달에 한 번이라 DB가 아니라 코드에 둔다. 바꿀 때 리뷰를 거치게 하려는 것이다.
   한 번에 하나만 띄운다. 끝난 공지는 지우지 말고 CURRENT_NOTICE를 null로 두거나 새 것으로 바꾼다. */

export type SiteNotice = {
  /** 닫기 기록 키. 문구만 고칠 때는 그대로 두고, 다른 공지면 바꾼다 */
  id: string;
  text: string;
  linkLabel: string;
  href: string;
  /** KST 오프셋을 붙인 ISO 문자열 */
  endsAt: string;
};

export const CURRENT_NOTICE: SiteNotice | null = {
  id: "modu-ai-2026-12",
  text: "정부 무료 AI '모두의 AI'가 12월 15일 나왔어요. 에이닷올은 전화 1532-1000, 톡톡박사는 카카오톡, 이음큐브는 KT 100번으로 써요.",
  linkLabel: "공식 안내",
  // .go.kr 공식 누리집만 건다. 블로그 정리 글은 번호나 조건이 틀려도 우리가 고칠 수 없다.
  href: "https://ai4all.go.kr",
  endsAt: "2027-01-15T23:59:59+09:00",
};

/** localStorage 키. 공지마다 따로 둬서 다음 공지는 다시 뜨게 한다 */
export function dismissKey(id: string): string {
  return `tiera:notice-dismissed:${id}`;
}

/** id는 스크립트와 저장 키에 들어가므로 영문 소문자, 숫자, 하이픈만 받는다 */
const NOTICE_ID = /^[a-z0-9-]{1,64}$/;

/** 링크는 https 바깥 주소나 "/"로 시작하는 사이트 안 주소만 받는다.
    "//evil.com" 같은 프로토콜 상대 주소와 javascript:, data:는 막는다. */
export function isSafeNoticeHref(href: string): boolean {
  if (href.startsWith("/")) return !href.startsWith("//") && !href.startsWith("/\\");
  try {
    return new URL(href).protocol === "https:";
  } catch {
    return false;
  }
}

export function isNoticeActive(notice: SiteNotice | null, now: Date = new Date()): notice is SiteNotice {
  if (!notice) return false;
  // 지금은 코드 상수지만 나중에 DB나 관리 화면으로 옮겨도 여기서 걸리게 한다 (QA 2026-12-15).
  if (!NOTICE_ID.test(notice.id) || !isSafeNoticeHref(notice.href)) return false;
  const end = Date.parse(notice.endsAt);
  // 날짜를 잘못 적었으면 띄우지 않는다. 끝나지 않는 공지가 되는 것보다 낫다.
  if (Number.isNaN(end)) return false;
  return now.getTime() <= end;
}

/** 인라인 <script>에 넣을 JS 문자열 리터럴.
    JSON.stringify는 <, >를 그대로 둬서 값에 "</script>"가 있으면 HTML 파서가 스크립트를 끝내 버린다.
    QA에서 실제 브라우저로 alert가 뜨는 걸 확인했다 (2026-12-15). */
export function jsLiteral(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** 첫 페인트 전에 돌 스크립트. 닫았거나 기간이 지났으면 <html>에 표시를 붙여 CSS로 숨긴다.
    레이아웃은 빌드 때 그려지므로 기간 검사를 브라우저에서도 한 번 더 한다 (SPEC 28.4). */
export function noticeHideScript(notice: SiteNotice): string {
  const end = Date.parse(notice.endsAt);
  // NaN이 박히면 "기간 지남" 검사가 늘 false가 된다. 그럴 바엔 스크립트를 내지 않는다.
  if (!Number.isFinite(end)) return "";
  const key = jsLiteral(dismissKey(notice.id));
  return `(function(){try{var h=Date.now()>${end};if(!h)h=localStorage.getItem(${key})==="1";if(h)document.documentElement.setAttribute("data-notice-hidden","")}catch(e){}})();`;
}
/* Footer: lib/notice.ts */
