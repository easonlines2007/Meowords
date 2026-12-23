import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChartColumn, GraduationCap } from "lucide-react";
import type { ViewKey } from "@/types/vocab";

const tabs = [
  { id: "learn", label: "学习", icon: GraduationCap },
  { id: "books", label: "词书", icon: BookOpen },
  { id: "stats", label: "统计", icon: ChartColumn }
] as const;

export function TabBar({ view, select }: { view: ViewKey; select: (view: ViewKey) => void }) {
  const [hidden, setHidden] = useState(false);
  const hiddenRef = useRef(false);

  const updateHidden = (next: boolean) => {
    if (hiddenRef.current === next) return;
    hiddenRef.current = next;
    setHidden(next);
  };

  useLayoutEffect(() => {
    updateHidden(false);
    if (view === "learn") return;
    const mobile = matchMedia("(max-width: 740px)");
    let low = window.scrollY;
    let high = low;
    let frame = 0;

    // Track the last turn inside rAF to avoid scroll layout thrashing and iOS rubber-banding.
    function measure() {
      frame = 0;
      if (!mobile.matches || document.querySelector("dialog[open]")) return;
      const root = document.documentElement;
      const maxScroll = Math.max(0, root.scrollHeight - root.clientHeight);
      const y = Math.max(0, Math.min(window.scrollY, maxScroll));
      low = Math.min(low, y);
      high = Math.max(high, y);
      if (y <= 10 || high - y >= 12) {
        updateHidden(false);
        high = low = y;
      } else if (y - low >= 28 && maxScroll > 60) {
        updateHidden(true);
        high = low = y;
      }
    }

    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(measure);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [view]);

  return (
    <nav
      aria-label="主导航"
      data-tab={view}
      data-hidden={hidden || undefined}
      onFocus={() => updateHidden(false)}
    >
      {tabs.map(({ id, label, icon: Icon }) => (
        <TabButton key={id} current={view === id} onSelect={() => select(id)}>
          <Icon />
          {label}
        </TabButton>
      ))}
    </nav>
  );
}

type Props = {
  current: boolean;
  onSelect: () => void;
  children: ReactNode;
};

// Keep the hit area still while the contents compress. A release animation starts
// at full depth even when a short tap finishes between two rendered frames.
function TabButton({ current, onSelect, children }: Props) {
  const [phase, setPhase] = useState<"down" | "release">();
  const pointer = useRef<number | null>(null);
  const cancelled = useRef(false);

  function release() {
    setPhase(matchMedia("(prefers-reduced-motion: reduce)").matches ? undefined : "release");
  }

  function cancel() {
    pointer.current = null;
    cancelled.current = true;
    setPhase(undefined);
  }

  return (
    <button
      type="button"
      aria-current={current ? "page" : undefined}
      data-press={phase}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        pointer.current = event.pointerId;
        cancelled.current = false;
        setPhase("down");
      }}
      onPointerMove={(event) => {
        // Touch pointers may be implicitly captured even after leaving the tab.
        if (pointer.current !== event.pointerId) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        if (x < left || x > right || y < top || y > bottom) cancel();
      }}
      onPointerLeave={(event) => {
        if (pointer.current === event.pointerId) cancel();
      }}
      onPointerCancel={(event) => {
        if (pointer.current === event.pointerId) cancel();
      }}
      onBlur={cancel}
      onPointerUp={(event) => {
        if (pointer.current !== event.pointerId) return;
        pointer.current = null;
        release();
      }}
      onKeyDown={(event) => {
        if (!event.repeat && (event.key === " " || event.key === "Enter")) setPhase("down");
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") release();
      }}
      onClick={(event) => {
        if (!cancelled.current || event.detail === 0) onSelect();
      }}
    >
      <span className="tabFace" onAnimationEnd={() => setPhase(undefined)}>
        {children}
      </span>
    </button>
  );
}
