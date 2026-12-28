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
    if (app?.isVersionAtLeast?.("6.10")) app.setHeaderColor?.("#1c1917");
    if (app?.isVersionAtLeast?.("6.1")) app.setBackgroundColor?.("#1c1917");
  }, []);

  return null;
}
