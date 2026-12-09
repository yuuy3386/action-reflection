"use client";

import { useSyncExternalStore } from "react";
import { toLocalDateKey, type DateKey } from "@/lib/date";

const CHECK_INTERVAL_MS = 60_000;

function subscribe(onChange: () => void) {
  const onVisibility = () => {
    if (document.visibilityState === "visible") onChange();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("focus", onChange);
  const timer = window.setInterval(onChange, CHECK_INTERVAL_MS);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("focus", onChange);
    window.clearInterval(timer);
  };
}

const getSnapshot = (): DateKey => toLocalDateKey(new Date());
const getServerSnapshot = (): DateKey | null => null;

/**
 * 端末の現地日付。タブに戻ったとき・フォーカス時・60秒ごとに確認し、日付が変わると更新される。
 * サーバー描画中は null。
 */
export function useCurrentDate(): DateKey | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const noopSubscribe = () => () => {};

/** ブラウザで描画しているか（サーバー描画・ハイドレーション中は false）。 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
