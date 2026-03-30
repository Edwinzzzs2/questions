"use client";

import { useEffect } from "react";
import { UserProvider } from "@/features/shared/contexts/UserContext";

const FONT_SCALE_KEY = "app_font_scale";
const DEFAULT_FONT_SCALE = 1;

function FontScaleInitializer() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const saved = window.localStorage.getItem(FONT_SCALE_KEY);
    const parsed = saved ? Number(saved) : DEFAULT_FONT_SCALE;
    const normalized = Number.isFinite(parsed) ? parsed : DEFAULT_FONT_SCALE;

    document.documentElement.style.setProperty("--app-font-scale", String(normalized));
  }, []);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <FontScaleInitializer />
      {children}
    </UserProvider>
  );
}
