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
            {name}
          </a>
        ))}
      </nav>
      <ThemeSettings />
    </div>
  );
}
