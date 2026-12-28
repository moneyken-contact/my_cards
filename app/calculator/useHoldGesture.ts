import { useEffect, useRef } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";

type Trigger = { pointerId: number; x: number; y: number } | { key: string };
type Gesture = Trigger & { timer: number };

export function useHoldGesture(delay: number, onHold: () => void) {
  const active = useRef<Gesture | null>(null);

  function cancel() {
    if (active.current) window.clearTimeout(active.current.timer);
    active.current = null;
  }

  useEffect(() => () => {
    if (active.current) window.clearTimeout(active.current.timer);
  }, []);

  function start(trigger: Trigger) {
    active.current = { ...trigger, timer: window.setTimeout(onHold, delay) };
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0 || active.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start({ pointerId: event.pointerId, x: event.clientX, y: event.clientY });
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const gesture = active.current;
    if (!gesture || !("pointerId" in gesture) || event.pointerId !== gesture.pointerId) return;
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 10) cancel();
  }

  function finishPointer(event: PointerEvent<HTMLElement>) {
    const gesture = active.current;
    if (gesture && "pointerId" in gesture && gesture.pointerId === event.pointerId) cancel();
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat && !active.current) start({ key: event.key });
  }

  function onKeyUp(event: KeyboardEvent<HTMLElement>) {
    const gesture = active.current;
    if (gesture && "key" in gesture && gesture.key === event.key) cancel();
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finishPointer,
    onPointerCancel: finishPointer,
    onLostPointerCapture: finishPointer,
    onKeyDown,
    onKeyUp,
    onBlur: cancel,
    onContextMenu: (event: MouseEvent<HTMLElement>) => event.preventDefault(),
  };
}
