import { useLayoutEffect, useRef, useState } from "react";

// The same cover exists before and after the database opens, so hydration
// never restarts the entrance or adds a second wait on slow devices.
export function Launch({ ready }: { ready: boolean }) {
  const cover = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLDivElement>(null);
  const [done, finish] = useState(false);

  useLayoutEffect(() => {
    if (!ready || !cover.current || !badge.current) return;
    const target = document.querySelector(".brand .logo");
    if (!target || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish(true);
      return;
    }
    const node = cover.current;
    const start = badge.current.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const intro = badge.current.firstElementChild?.getAnimations?.()[0];
    const wait = Math.max(0, 490 - Number(intro?.currentTime ?? 0));
    node.style.setProperty("--fly-x", end.x - start.x + (end.width - start.width) / 2 + "px");
    node.style.setProperty("--fly-y", end.y - start.y + (end.height - start.height) / 2 + "px");
    node.style.setProperty("--fly-scale", String(end.width / start.width));
    node.style.setProperty("--wait", wait + "ms");
    node.dataset.leaving = "true";

    // Also retire the cover if the system interrupts the animation.
    const timer = window.setTimeout(() => finish(true), wait + 530);
    return () => window.clearTimeout(timer);
  }, [ready]);

  if (done) return null;
  return (
    <div
      ref={cover}
      className="launch"
      role="status"
      aria-label="正在打开词书"
      onPointerDown={() => ready && finish(true)}
    >
      <div className="launchPaper">
        <div className="wallpaper" />
      </div>
      <div className="launchBrand">
        <div
          ref={badge}
          className="launchBadge"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) finish(true);
          }}
        >
          <span className="catIcon" />
        </div>
        <span className="launchName">
          <span>Meowords</span>
        </span>
      </div>
    </div>
  );
}
