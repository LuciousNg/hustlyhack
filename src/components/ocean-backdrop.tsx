"use client";

import { useEffect, useRef } from "react";

const POINTER_MEDIA =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (prefers-reduced-transparency: no-preference) and (forced-colors: none)";

export function OceanBackdrop() {
  const cursor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia(POINTER_MEDIA);
    const state = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, active: false };

    const hide = () => {
      state.active = false;
      if (state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
      if (cursor.current) {
        cursor.current.style.opacity = "0";
      }
    };

    const step = () => {
      const dx = state.tx - state.x;
      const dy = state.ty - state.y;
      state.x += dx * 0.085;
      state.y += dy * 0.085;
      if (cursor.current) {
        cursor.current.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;
      }
      if (Math.hypot(dx, dy) > 0.25 && state.active) {
        state.raf = requestAnimationFrame(step);
      } else {
        state.raf = 0;
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !mq.matches) return;
      state.tx = event.clientX;
      state.ty = event.clientY;
      if (!state.active) {
        state.x = state.tx;
        state.y = state.ty;
        state.active = true;
        if (cursor.current) {
          cursor.current.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;
          cursor.current.style.opacity = "1";
        }
      }
      if (!state.raf) {
        state.raf = requestAnimationFrame(step);
      }
    };

    const onMediaChange = () => {
      if (!mq.matches) hide();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", hide);
    window.addEventListener("blur", hide);
    mq.addEventListener?.("change", onMediaChange);

    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", hide);
      window.removeEventListener("blur", hide);
      mq.removeEventListener?.("change", onMediaChange);
      if (state.raf) cancelAnimationFrame(state.raf);
    };
  }, []);

  return (
    <div aria-hidden="true" className="arena-backdrop">
      <div className="arena-mist arena-mist-a" />
      <div className="arena-mist arena-mist-b" />
      <div className="arena-mist arena-mist-c" />
      <div className="arena-mist arena-mist-d" />
      <div ref={cursor} className="arena-cursor-glow" />
      <div className="arena-grain" />
    </div>
  );
}
