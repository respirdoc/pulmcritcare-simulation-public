import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Fade = { left: boolean; right: boolean };

export function ScrollStrip({
  children,
  className,
  as: Comp = "div",
  "aria-label": ariaLabel,
  "data-scroll-strip": dataScrollStrip,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "nav";
  "aria-label"?: string;
  "data-scroll-strip"?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [fade, setFade] = useState<Fade>({ left: false, right: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setFade({
      left: el.scrollLeft > 2,
      right: max - el.scrollLeft > 2,
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [children, update]);

  return (
    <div className="relative min-w-0">
      <Comp
        ref={ref as never}
        aria-label={ariaLabel}
        data-scroll-strip={dataScrollStrip}
        data-fade-left={fade.left ? "true" : "false"}
        data-fade-right={fade.right ? "true" : "false"}
        onScroll={update}
        className={cn("scroll-strip min-w-0 overflow-x-auto", className)}
      >
        {children}
      </Comp>
      {fade.left ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-bg via-bg/80 to-transparent"
        />
      ) : null}
      {fade.right ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-bg via-bg/80 to-transparent"
        />
      ) : null}
    </div>
  );
}
