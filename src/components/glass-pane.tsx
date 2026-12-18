"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function GlassPane({ children, className }: { children: ReactNode; className: string }) {
  const sheen = useRef<HTMLElement>(null);
  const pos = useRef({ x: 0, y: 0, tx: 0, ty: 0, raf: 0, active: false });

  useEffect(() => {
    const state = pos.current;
    return () => {
      if (state.raf) cancelAnimationFrame(state.raf);
    };
  }, []);

  const step = () => {
    const s = pos.current;
    const dx = s.tx - s.x;
    const dy = s.ty - s.y;
    s.x += dx * 0.085;
    s.y += dy * 0.085;
    if (sheen.current) {
      sheen.current.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`;
    }
    if (Math.hypot(dx, dy) > 0.25 && s.active) {
      s.raf = requestAnimationFrame(step);
    } else {
      s.raf = 0;
    }
  };

  return (
    <div
      className={`arena-preview ${className}`}
      data-refract="1"
      data-refract-bezel-width="0.03"
      data-refract-bezel-depth="0.055"
      data-refract-aberration="0.16"
      data-refract-blur="16"
      onPointerMove={event => {
        if (
          event.pointerType !== "mouse" ||
          !matchMedia(
            "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (prefers-reduced-transparency: no-preference)",
          ).matches
        ) {
          return;
        }
        const box = event.currentTarget.getBoundingClientRect();
        const s = pos.current;
        s.tx = event.clientX - box.left;
        s.ty = event.clientY - box.top;
        if (!s.active) {
          s.x = s.tx;
          s.y = s.ty;
          s.active = true;
        }
        if (!s.raf) s.raf = requestAnimationFrame(step);
      }}
      onPointerLeave={() => {
        pos.current.active = false;
      }}
    >
      <span aria-hidden="true" className="arena-sheen"><i ref={sheen} /></span>
      {children}
    </div>
  );
}
