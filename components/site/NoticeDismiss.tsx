"use client";
/* Header: 공지 띠 닫기 버튼 (SPEC 28).
   숨기는 방법은 인라인 스크립트와 같게 <html data-notice-hidden>을 붙이는 것 하나로 맞췄다.
   상태를 따로 두면 두 경로가 어긋날 수 있다. */

import { X } from "lucide-react";
import { dismissKey } from "@/lib/notice";

export default function NoticeDismiss({ id }: { id: string }) {
  function close() {
    try {
      localStorage.setItem(dismissKey(id), "1");
    } catch {
      // 사생활 보호 모드 등에서 저장이 막혀도 이번 화면에서는 닫는다.
    }
    document.documentElement.setAttribute("data-notice-hidden", "");
    // 누른 버튼이 사라지면 포커스가 body로 떨어져 키보드 사용자가 위치를 잃는다.
    const main = document.querySelector("main");
    if (main) {
      main.setAttribute("tabindex", "-1");
      main.focus({ preventScroll: true });
    }
  }

  return (
    <button
      type="button"
      onClick={close}
      aria-label="공지 닫기"
      className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--color-text-mute)] hover:text-[var(--color-text)]"
    >
      <X size={18} aria-hidden />
    </button>
  );
}
/* Footer: components/site/NoticeDismiss.tsx */
