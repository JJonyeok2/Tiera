/* Header: 사이트 공지 띠 데이터 (SPEC 28, 29).
   공지는 DB가 아니라 코드에 둔다. 바꿀 때 리뷰를 거치게 하려는 것이다.
   새 모델이나 새 도구가 나오면 NOTICES 맨 위에 하나 더 넣는다. 끝난 공지는 지우지 않아도
   기간이 지나면 저절로 빠진다. 작성 원칙은 SPEC 29.4. */

export type SiteNotice = {
  /** 닫기 기록 키이자 CSS 선택자. 영문 소문자, 숫자, 하이픈만. 예: openai-gpt-6-2027-01 */
  id: string;
  text: string;
  linkLabel: string;
  href: string;
  /** KST 오프셋을 붙인 ISO 문자열 */
  startsAt: string;
  /** 없으면 startsAt부터 NOTICE_DAYS일 */
  endsAt?: string;
};

/** endsAt을 안 적었을 때 띄우는 기간 */
export const NOTICE_DAYS = 30;
/** 맨 위 공지 아래 "지난 소식"으로 접어 두는 최대 개수 */
export const MAX_PAST_NOTICES = 4;

export const NOTICES: SiteNotice[] = [
  {
    id: "modu-ai-2026-12",
    text: "정부 무료 AI '모두의 AI'가 12월 15일 나왔어요. 에이닷올은 전화 1532-1000, 톡톡박사는 카카오톡, 이음큐브는 KT 100번으로 써요.",
    linkLabel: "공식 안내",
    // .go.kr 공식 누리집만 건다. 블로그 정리 글은 번호나 조건이 틀려도 우리가 고칠 수 없다.
    href: "https://ai4all.go.kr",
    startsAt: "2026-12-15T10:00:00+09:00",
    endsAt: "2027-01-15T23:59:59+09:00",
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** localStorage 키. 맨 위 공지가 바뀌면 키도 바뀌어서 띠가 다시 뜬다 */
export function dismissKey(id: string): string {
  return `tiera:notice-dismissed:${id}`;
}

/** id는 스크립트, 저장 키, CSS 선택자에 들어가므로 영문 소문자, 숫자, 하이픈만 받는다 */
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

/** 공지가 끝나는 시각(ms). 날짜가 깨졌으면 NaN */
export function noticeEnd(notice: SiteNotice): number {
  if (notice.endsAt !== undefined) return Date.parse(notice.endsAt);
  return Date.parse(notice.startsAt) + NOTICE_DAYS * DAY_MS;
}

/** 형식이 맞는지만 본다. 기간은 보지 않는다 */
function isValidNotice(notice: SiteNotice): boolean {
  if (!NOTICE_ID.test(notice.id) || !isSafeNoticeHref(notice.href)) return false;
  const start = Date.parse(notice.startsAt);
  const end = noticeEnd(notice);
  // 날짜를 잘못 적었으면 띄우지 않는다. 끝나지 않는 공지가 되는 것보다 낫다.
  return Number.isFinite(start) && Number.isFinite(end) && start <= end;
}

export function isNoticeActive(notice: SiteNotice | null, now: Date = new Date()): notice is SiteNotice {
  if (!notice || !isValidNotice(notice)) return false;
  const t = now.getTime();
  return Date.parse(notice.startsAt) <= t && t <= noticeEnd(notice);
}

/** 지금 띄울 공지. 최근에 시작한 것이 앞. 같은 id가 두 번 있으면 앞의 것만 쓴다 */
export function activeNotices(list: SiteNotice[] = NOTICES, now: Date = new Date()): SiteNotice[] {
  const seen = new Set<string>();
  return list
    .filter((n) => isNoticeActive(n, now))
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
    .filter((n) => (seen.has(n.id) ? false : (seen.add(n.id), true)));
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

/** 첫 페인트 전에 돌 스크립트 (SPEC 29.3).
    맨 위 공지를 닫았거나 기간이 지났으면 띠 전체를, 지난 소식 중 끝난 것은 하나씩 숨긴다.
    레이아웃은 미리 그려 두므로 기간 검사를 브라우저에서도 한 번 더 한다.
    `notices`는 activeNotices()의 결과(검증을 통과한 것)여야 한다. */
export function noticeHideScript(notices: SiteNotice[]): string {
  const [head, ...rest] = notices;
  if (!head) return "";
  const headEnd = noticeEnd(head);
  if (!Number.isFinite(headEnd)) return "";
  const key = jsLiteral(dismissKey(head.id));
  const restEnds = jsLiteral(rest.map((n) => [n.id, noticeEnd(n)]));
  return (
    `(function(){try{var d=document.documentElement,t=Date.now();` +
    `if(t>${headEnd}||localStorage.getItem(${key})==="1")d.setAttribute("data-notice-hidden","");` +
    `var e=${restEnds}.filter(function(x){return t>x[1]}).map(function(x){return x[0]});` +
    `if(e.length)d.setAttribute("data-notice-expired",e.join(" "))}catch(_){}})();`
  );
}

/** 지난 소식을 기간이 지나면 숨기는 CSS. id는 NOTICE_ID를 통과한 값만 들어온다 */
export function noticeExpiryCss(notices: SiteNotice[]): string {
  return notices
    .filter((n) => NOTICE_ID.test(n.id))
    .map((n) => `html[data-notice-expired~="${n.id}"] [data-notice-item="${n.id}"]{display:none}`)
    .join("");
}
/* Footer: lib/notice.ts */
