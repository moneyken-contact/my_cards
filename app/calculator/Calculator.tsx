"use client";

import { useEffect, useReducer, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { formatDisplay, initialState, pressKey, visibleFormula } from "./arithmetic";
import type { CalculatorKey, Operator } from "./arithmetic";
import { useHoldGesture } from "./useHoldGesture";

const operators = {
  "/": { text: "÷", label: "Разделить" },
  "*": { text: "×", label: "Умножить" },
  "-": { text: "−", label: "Вычесть" },
  "+": { text: "+", label: "Сложить" },
} satisfies Record<Operator, { text: string; label: string }>;

const specialKeys = {
  reset: { text: "AC", label: "Сбросить вычисление", kind: "utility" },
  sign: { text: "+/−", label: "Сменить знак", kind: "utility" },
  "%": { text: "%", label: "Процент", kind: "utility" },
  ".": { text: ",", label: "Десятичная запятая", kind: "number" },
  "=": { text: "=", label: "Равно", kind: "equals" },
} as const;

const keypad = [
  "reset", "sign", "%", "/",
  "7", "8", "9", "*",
  "4", "5", "6", "-",
  "1", "2", "3", "+",
  "0", ".", "=",
] as const satisfies readonly CalculatorKey[];

const keyboard: Readonly<Partial<Record<string, CalculatorKey>>> = {
  ",": ".",
  Clear: "reset",
  Enter: "=",
  Backspace: "backspace",
  Escape: "reset",
};

function isOperator(key: string): key is Operator {
  return Object.hasOwn(operators, key);
}

export default function Calculator() {
  const [state, dispatch] = useReducer(pressKey, initialState);
  const formulaLine = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const formula = visibleFormula(state);
  const display = state.mode === "error" ? "Ошибка" : formatDisplay(state.entry, state.mode === "entry");
  const displayScale = 1 / (display.length * 0.63);

  useEffect(() => {
    const line = formulaLine.current;
    if (line) line.scrollLeft = line.scrollWidth;
  }, [formula]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.closest("dialog[open]")) return;
        if (target.isContentEditable || target.matches("input, textarea, select")) return;
        if (event.key === "Enter" && target.closest("a, button")) return;
      }

      const key = keypad.find((item) => item !== "reset" && item !== "sign" && item === event.key)
        ?? (Object.hasOwn(keyboard, event.key) ? keyboard[event.key] : undefined);
      if (!key) return;
      event.preventDefault();
      dispatch(key);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function tap(key: CalculatorKey) {
    dispatch(key);
    const app = window.Telegram?.WebApp;
    if (app?.isVersionAtLeast?.("6.1")) app.HapticFeedback?.impactOccurred("light");
  }

  const resetGesture = useHoldGesture(500, () => tap("reset"));

  function startSwipe(event: PointerEvent<HTMLOutputElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    swipeStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function endSwipe(event: PointerEvent<HTMLOutputElement>) {
    const start = swipeStart.current;
    if (!start || start.id !== event.pointerId) return;
    swipeStart.current = null;
    const left = start.x - event.clientX;
    const vertical = Math.abs(event.clientY - start.y);
    if (left >= 36 && vertical < 24 && vertical < left / 2) tap("backspace");
  }

  function cancelSwipe(event: PointerEvent<HTMLOutputElement>) {
    if (swipeStart.current?.id === event.pointerId) swipeStart.current = null;
  }

  return (
    <section className="calculator" aria-label="Вычисления">
      <div className="calculator-screen" data-mode={state.mode}>
        {formula && (
          <div className="calculator-operation" ref={formulaLine} tabIndex={0} aria-label="Текущее выражение">
            <span>{formula.replaceAll(" ", "\u2009")}</span>
          </div>
        )}
        <output
          className="calculator-display"
          aria-label="Дисплей калькулятора"
          aria-live="polite"
          aria-atomic="true"
          style={{
            "--calculator-display-width": `${100 * displayScale}cqi`,
            "--calculator-display-fallback": `calc(${100 * displayScale}vw - ${4.5 * displayScale}rem)`,
          } as CSSProperties}
          onPointerDown={startSwipe}
          onPointerUp={endSwipe}
          onPointerCancel={cancelSwipe}
          onLostPointerCapture={cancelSwipe}
        >{display}</output>
      </div>
      <div className="calculator-keypad">
        {keypad.map((key) => {
          const operator = isOperator(key);
          const active = operator && state.mode === "waiting" && state.pending?.operator === key;
          const face = operator ? { ...operators[key], kind: "operator" }
            : Object.hasOwn(specialKeys, key) ? specialKeys[key as keyof typeof specialKeys]
            : { text: key, label: undefined, kind: "number" };
          const reset = key === "reset";

          return (
            <button
              type="button"
              key={key}
              className={`calculator-key calculator-key--${face.kind}${key === "0" ? " calculator-key--wide" : ""}`}
              aria-label={face.label}
              aria-pressed={operator ? active : undefined}
              title={reset ? "Удерживайте 0,5 секунды для сброса" : undefined}
              {...(reset ? resetGesture : { onClick: () => tap(key) })}
            >{face.text}</button>
          );
        })}
      </div>
    </section>
  );
}
