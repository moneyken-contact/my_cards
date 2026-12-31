"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        isVersionAtLeast?: (version: string) => boolean;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        HapticFeedback?: { impactOccurred: (style: "light") => void };
      };
    };
  }
}

export default function TelegramInit() {
  useEffect(() => {
    const app = window.Telegram?.WebApp;
    app?.ready();
    app?.expand();
    const background = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
    if (app?.isVersionAtLeast?.("6.10")) app.setHeaderColor?.(background);
    if (app?.isVersionAtLeast?.("6.1")) app.setBackgroundColor?.(background);
  }, []);

  return null;
}
