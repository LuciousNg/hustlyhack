"use client";

import { useEffect, type ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

export function ArenaThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    const keyboard = () => root.setAttribute("data-keyboard", "");
    const pointer = () => root.removeAttribute("data-keyboard");
    document.addEventListener("keydown", keyboard, true);
    document.addEventListener("pointerdown", pointer, true);
    return () => {
      document.removeEventListener("keydown", keyboard, true);
      document.removeEventListener("pointerdown", pointer, true);
      pointer();
    };
  }, []);

  return (
    <Theme theme={neutralTheme} mode="dark">
      {children}
    </Theme>
  );
}
