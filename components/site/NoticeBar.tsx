/* Header: 헤더 아래 공지 띠 (SPEC 28). 서버 컴포넌트다.
   닫기 버튼만 클라이언트(NoticeDismiss)로 떼어 냈다. 띠 전체를 클라이언트로 그리면
   localStorage를 읽기 전까지 비워 둬야 해서, 닫지 않은 사람에게는 띠가 늦게 튀어나온다. */

import { CURRENT_NOTICE, isNoticeActive, noticeHideScript } from "@/lib/notice";
import NoticeDismiss from "./NoticeDismiss";

export default function NoticeBar() {
  const notice = CURRENT_NOTICE;
  // 빌드 시점에 이미 끝난 공지는 HTML에 넣지도 않는다.
  if (!isNoticeActive(notice)) return null;

  const external = /^https:\/\//.test(notice.href);
  const hideScript = noticeHideScript(notice);

  return (
    <>
      {/* 띠보다 먼저 실행돼야 닫은 사람에게 띠가 한 번도 안 보인다 */}
      {hideScript && <script dangerouslySetInnerHTML={{ __html: hideScript }} />}
      <div
        id="site-notice"
        role="region"
        aria-label="공지"
        className="border-b border-[var(--color-line)] bg-[var(--color-surface)]"
      >
        <div className="mx-auto flex w-full max-w-5xl items-start gap-3 px-4 py-3 sm:px-6">
          <p className="min-w-0 flex-1 text-small text-[var(--color-text-dim)]">
            {notice.text}{" "}
            <a
              href={notice.href}
              className="font-semibold whitespace-nowrap text-[var(--color-primary)] underline underline-offset-2"
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              {notice.linkLabel}
              {external && <span className="sr-only"> (새 탭에서 열림)</span>}
            </a>
          </p>
          <NoticeDismiss id={notice.id} />
        </div>
      </div>
    </>
  );
}
/* Footer: components/site/NoticeBar.tsx */
