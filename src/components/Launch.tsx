import { useLayoutEffect, useRef, useState } from "react";

// The same cover exists before and after the database opens, so hydration
// never restarts the entrance or adds a second wait on slow devices.
export function Launch({ ready }: { ready: boolean }) {
  const cover = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLDivElement>(null);
  const [done, finish] = useState(false);

  useLayoutEffect(() => {
    if (done || !ready || !cover.current || !badge.current) return;
    const target = document.querySelector(".brand .logo");
    if (!target?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish(true);
      return;
    }
    const node = cover.current;
    const badgeNode = badge.current;
    const intro = badgeNode.firstElementChild?.getAnimations?.()[0];
    const wait = Math.max(0, 490 - Number(intro?.currentTime ?? 0));
    node.style.setProperty("--wait", wait + "ms");
    node.dataset.leaving = "true";

    // Measure after the intro. Animate the header logo back to its own layout
    // position so a viewport change cannot leave a stale landing offset.
    let flight: Animation | undefined;
    const timer = window.setTimeout(() => {
      const start = badgeNode.getBoundingClientRect();
      const end = target.getBoundingClientRect();
      if (!end.width || !end.height) return finish(true);
      const x = start.left - end.left + (start.width - end.width) / 2;
      const y = start.top - end.top + (start.height - end.height) / 2;
      node.dataset.flying = "true";
      flight = target.animate(
        [
          { transform: `translate3d(${x}px, ${y}px, 0) scale(${start.width / end.width})` },
          { transform: "translate3d(0, 0, 0) scale(1)" }
        ],
        { duration: 460, easing: "cubic-bezier(0.55, 0, 0.17, 1)" }
      );
      flight.onfinish = flight.oncancel = () => finish(true);
    }, wait);
    return () => {
      window.clearTimeout(timer);
      if (flight) {
        flight.onfinish = flight.oncancel = null;
        flight.cancel();
      }
    };
  }, [ready, done]);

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
        <div ref={badge} className="launchBadge">
          <span className="catIcon" />
        </div>
        <span className="launchName">
          <span>Meowords</span>
        </span>
      </div>
    </div>
  );
}
