/* Header: 헤더 아래 공지 띠 (SPEC 28, 29). 서버 컴포넌트다.
   가장 최근에 시작한 공지 하나만 크게 보이고, 나머지는 "지난 소식"으로 접는다.
   접기는 <details>라서 JS가 필요 없다. 닫기 버튼만 클라이언트(NoticeDismiss)로 떼어 냈다.
   띠 전체를 클라이언트로 그리면 localStorage를 읽기 전까지 비워 둬야 해서,
   닫지 않은 사람에게는 띠가 늦게 튀어나온다. */

import {
  MAX_PAST_NOTICES,
  activeNotices,
  noticeExpiryCss,
  noticeHideScript,
  type SiteNotice,
} from "@/lib/notice";
import NoticeDismiss from "./NoticeDismiss";

function NoticeLink({ notice }: { notice: SiteNotice }) {
  const external = /^https:\/\//.test(notice.href);
  return (
    <a
      href={notice.href}
      className="font-semibold whitespace-nowrap text-[var(--color-primary)] underline underline-offset-2"
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {notice.linkLabel}
      {external && <span className="sr-only"> (새 탭에서 열림)</span>}
    </a>
  );
}

export default function NoticeBar() {
  // 시작 전이거나 이미 끝난 공지는 HTML에 넣지도 않는다.
  const notices = activeNotices();
  const [head, ...older] = notices;
  if (!head) return null;
  const past = older.slice(0, MAX_PAST_NOTICES);

  const hideScript = noticeHideScript([head, ...past]);
  const expiryCss = noticeExpiryCss(past);

  return (
    <>
      {/* 띠보다 먼저 실행돼야 닫은 사람에게 띠가 한 번도 안 보인다 */}
      {hideScript && <script dangerouslySetInnerHTML={{ __html: hideScript }} />}
      {expiryCss && <style dangerouslySetInnerHTML={{ __html: expiryCss }} />}
      <div
        id="site-notice"
        role="region"
        aria-label="공지"
        className="border-b border-[var(--color-line)] bg-[var(--color-surface)]"
      >
        <div className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-6">
          <div className="flex items-start gap-3">
            <p className="min-w-0 flex-1 text-small text-[var(--color-text-dim)]">
              {head.text} <NoticeLink notice={head} />
            </p>
            <NoticeDismiss id={head.id} />
          </div>
          {past.length > 0 && (
            <details className="mt-1 text-small text-[var(--color-text-mute)]">
              <summary className="w-fit cursor-pointer select-none hover:text-[var(--color-text-dim)]">
                지난 소식 {past.length}개
              </summary>
              <ul className="mt-2 space-y-2 border-l border-[var(--color-line)] pl-3">
                {past.map((n) => (
                  <li key={n.id} data-notice-item={n.id} className="text-[var(--color-text-dim)]">
                    {n.text} <NoticeLink notice={n} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
/* Footer: components/site/NoticeBar.tsx */
