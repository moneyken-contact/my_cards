"use client";

import { useEffect, useRef, useState } from "react";

type ColorKind = "accent" | "background";
type ColorSetting = { color: string | null; previous?: string | null };
type Theme = Record<ColorKind, ColorSetting>;

const storageKey = "mini-app-colors-v1";
const initialTheme: Theme = { accent: { color: null }, background: { color: null } };
const colors = {
  accent: {
    label: "Акцентный цвет",
    defaultColor: "#a8cff0",
    presets: ["#a8cff0", "#8faac7", "#85b3ae", "#aca0c6", "#c79eae"],
  },
  background: {
    label: "Цвет фона",
    defaultColor: "#111111",
    presets: ["#111111", "#262626", "#424242", "#dddddd", "#f0f0f0"],
  },
};

function parseHex(value: string) {
  const hex = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${Array.from(hex, (digit) => digit.repeat(2)).join("")}`;
  return null;
}

function readSetting(value: unknown): ColorSetting {
  if (!value || typeof value !== "object") return { color: null };
  const { color, previous } = value as { color?: unknown; previous?: unknown };
  return {
    color: typeof color === "string" ? parseHex(color) : null,
    previous: typeof previous === "string" ? parseHex(previous) ?? undefined : previous === null ? null : undefined,
  };
}

function readTheme(): Theme | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
    return { accent: readSetting(saved?.accent), background: readSetting(saved?.background) };
  } catch {
    return null;
  }
}

function isLight(hex: string) {
  const channels = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2] > 0.179;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const accent = theme.accent.color;
  const background = theme.background.color;
  root.toggleAttribute("data-custom-accent", accent !== null);
  root.toggleAttribute("data-custom-background", background !== null);
  root.toggleAttribute("data-light-background", background !== null && isLight(background));

  for (const [property, value] of [
    ["--picked-accent", accent],
    ["--picked-background", background],
    ["--picked-accent-foreground", accent && (isLight(accent) ? "#000" : "#fff")],
  ] as const) {
    if (value) root.style.setProperty(property, value);
    else root.style.removeProperty(property);
  }

  const app = window.Telegram?.WebApp;
  if (app?.isVersionAtLeast?.("6.1")) app.setBackgroundColor?.(background ?? colors.background.defaultColor);
}

function ColorControls({ kind, setting, onChange, onUndo }: {
  kind: ColorKind;
  setting: ColorSetting;
  onChange: (color: string | null) => void;
  onUndo: () => void;
}) {
  const { label, defaultColor, presets } = colors[kind];
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const current = setting.color ?? defaultColor;
  const value = draft ?? current;

  function choose(color: string | null) {
    setDraft(null);
    setInvalid(false);
    onChange(color);
  }

  return (
    <section className="theme-color-card" aria-labelledby={`theme-${kind}-title`}>
      <h3 id={`theme-${kind}-title`}>{label}</h3>
      <div className="theme-swatches" role="group" aria-label={`${label}: готовые цвета`}>
        {presets.map((hex) => (
          <button key={hex} type="button" className="theme-swatch" aria-label={`${label} ${hex}`}
            aria-pressed={current === hex} style={{ backgroundColor: hex, color: isLight(hex) ? "#000" : "#fff" }}
            onClick={() => choose(hex === defaultColor ? null : hex)} />
        ))}
      </div>
      <form className="theme-color-form" onSubmit={(event) => {
        event.preventDefault();
        const hex = parseHex(value);
        if (hex === null) setInvalid(true);
        else choose(hex);
      }}>
        <label>
          <span>Палитра</span>
          <input type="color" aria-label={`${label}: палитра`} value={parseHex(value) ?? current}
            onChange={(event) => { setDraft(event.target.value); setInvalid(false); }} />
        </label>
        <label>
          <span>HEX-код</span>
          <input type="text" aria-label={`${label}: HEX-код`} value={value}
            maxLength={7} autoComplete="off" autoCapitalize="off" spellCheck={false}
            aria-invalid={invalid || undefined} aria-describedby={invalid ? `theme-${kind}-error` : undefined}
            onChange={(event) => { setDraft(event.target.value); setInvalid(false); }} />
        </label>
        <button type="submit" className="theme-apply">Применить</button>
      </form>
      {invalid && <p className="theme-color-error" id={`theme-${kind}-error`} role="alert">Введите HEX-код, например {defaultColor}.</p>}
      <div className="theme-color-actions">
        <button type="button" disabled={setting.previous === undefined} onClick={() => {
          setDraft(null);
          setInvalid(false);
          onUndo();
        }}>Отменить последнее</button>
        <button type="button" disabled={setting.color === null} onClick={() => choose(null)}>По умолчанию</button>
      </div>
    </section>
  );
}

export default function ThemeSettings() {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [theme, setTheme] = useState(initialTheme);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function restore() {
      const saved = readTheme();
      if (!saved) return;
      applyTheme(saved);
      setTheme(saved);
    }
    restore();
    window.addEventListener("pageshow", restore);
    window.addEventListener("storage", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("storage", restore);
    };
  }, []);

  function update(kind: ColorKind, next: ColorSetting) {
    const updated = { ...theme, [kind]: next };
    setTheme(updated);
    applyTheme(updated);
    try { window.localStorage.setItem(storageKey, JSON.stringify(updated)); } catch { /* Still usable for this page. */ }
  }

  return (
    <>
      <button ref={trigger} type="button" className="theme-gear" aria-label="Настройки цвета"
        aria-haspopup="dialog" aria-controls="theme-settings" aria-expanded={open} onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}>
        <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 7h6m4 0h6M4 17h10m4 0h2" />
          <circle cx="12" cy="7" r="2" />
          <circle cx="16" cy="17" r="2" />
        </svg>
      </button>
      <dialog ref={dialog} className="theme-settings" id="theme-settings" aria-labelledby="theme-title"
        onClose={() => { setOpen(false); trigger.current?.focus(); }}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="theme-settings-content">
          <header className="theme-settings-header">
            <h2 id="theme-title">Настройки цвета</h2>
            <button type="button" onClick={() => dialog.current?.close()}>Закрыть</button>
          </header>
          {open && (["accent", "background"] as const).map((kind) => (
            <ColorControls key={kind} kind={kind} setting={theme[kind]}
              onChange={(color) => {
                if (color !== theme[kind].color) update(kind, { color, previous: theme[kind].color });
              }}
              onUndo={() => {
                const { previous } = theme[kind];
                if (previous !== undefined) update(kind, { color: previous });
              }} />
          ))}
        </div>
      </dialog>
    </>
  );
}
