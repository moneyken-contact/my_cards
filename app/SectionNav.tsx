"use client";

import { useEffect, useRef } from "react";
import ThemeSettings from "./ThemeSettings";

const sections = [
  { name: "Конвертер", href: "/" },
  { name: "Калькулятор", href: "/calculator" },
] as const;

export default function SectionNav({ current }: { current: (typeof sections)[number]["href"] }) {
  const keyboardNavigation = useRef(false);

  useEffect(() => {
    function onPageSwap(event: PageSwapEvent) {
      if (keyboardNavigation.current) event.viewTransition?.skipTransition();
      keyboardNavigation.current = false;
    }
    window.addEventListener("pageswap", onPageSwap);
    return () => window.removeEventListener("pageswap", onPageSwap);
  }, []);

  return (
    <div className="section-toolbar">
      <nav className="section-nav" aria-label="Разделы приложения" data-section={current === "/calculator" ? "calculator" : "converter"}>
        <span className="section-nav-selection" aria-hidden="true" />
        {sections.map(({ name, href }) => (
          <a
            key={href}
            href={href}
            aria-current={current === href ? "page" : undefined}
            onClick={(event) => {
              if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              keyboardNavigation.current = event.detail === 0;
            }}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {href === "/" ? (
                <path d="M3 8h17m-4-4 4 4-4 4m5 4H4m4-4-4 4 4 4" />
              ) : (
                <>
                  <rect x="5" y="3" width="14" height="18" rx="3" />
                  <path d="M9 8h6m-6 4h.01M15 12h.01M9 16h.01M15 16h.01" strokeWidth="2" />
                </>
              )}
            </svg>
            <span>{name}</span>
          </a>
        ))}
      </nav>
      <ThemeSettings />
    </div>
  );
}
