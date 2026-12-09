"use client";

import { useState } from "react";
import { useCurrentDate, useIsClient } from "@/hooks/useCurrentDate";
import { addDays, formatJaDate, toLocalDateKey, type DateKey } from "@/lib/date";
import {
  loadRecords,
  saveResult,
  sortRecordsDesc,
  upsertReflection,
  type ReflectionInput,
  type ReflectionRecord,
  type ResultInput,
} from "@/lib/storage";
import { HistoryList } from "./HistoryList";
import { DateChangeBanner, LoadWarning, StorageNotice } from "./Notices";
import { TodayForm } from "./TodayForm";
import { YesterdayCard } from "./YesterdayCard";

const EMPTY_DRAFT: ReflectionInput = { action: "", reason: "", nextStep: "" };

const toDraft = (record?: ReflectionRecord): ReflectionInput =>
  record ? { action: record.action, reason: record.reason, nextStep: record.nextStep } : EMPTY_DRAFT;

/** localStorage と現在時刻はブラウザでしか読めないので、描画はクライアントに入ってから行う。 */
export function ReflectionApp() {
  const isClient = useIsClient();
  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-4 px-4 pb-10 pt-6">
      {isClient ? (
        <ReflectionMain />
      ) : (
        <p className="py-10 text-center text-sm text-stone-500">読み込み中…</p>
      )}
    </main>
  );
}

function ReflectionMain() {
  const currentDate = useCurrentDate();
  /** 今日の振り返りの保存先。ページを開いた時点の日付で固定し、日付をまたいでも勝手に変えない。 */
  const [targetDate, setTargetDate] = useState<DateKey>(() => toLocalDateKey(new Date()));
  const [initial] = useState(loadRecords);
  const [records, setRecords] = useState(initial.records);
  const [draft, setDraft] = useState<ReflectionInput>(() => toDraft(initial.records[targetDate]));

  const yesterdayRecord = records[addDays(targetDate, -1)];
  const pastRecords = sortRecordsDesc(records).filter((r) => r.date < targetDate);
  const dateChanged = currentDate !== null && currentDate !== targetDate;

  const handleSaveToday = (input: ReflectionInput) => {
    const result = upsertReflection(targetDate, input);
    if (!result.ok) return false;
    setRecords(result.records);
    setDraft(toDraft(result.records[targetDate]));
    return true;
  };

  const handleSaveResult = (date: DateKey, input: ResultInput) => {
    const result = saveResult(date, input);
    if (!result.ok) return false;
    setRecords(result.records);
    return true;
  };

  const switchToCurrentDate = () => {
    if (!currentDate) return;
    setTargetDate(currentDate);
    // 切り替え先にすでに記録があればそれを表示。なければ入力中の内容を残す。
    const existing = records[currentDate];
    if (existing) setDraft(toDraft(existing));
  };

  return (
    <>
      <header className="flex items-baseline justify-between gap-2">
        <h1 className="text-xl font-bold text-stone-900">行動振り返り</h1>
        <p className="text-sm text-stone-600">{formatJaDate(targetDate)}</p>
      </header>

      <LoadWarning unavailable={initial.unavailable} hadCorruption={initial.hadCorruption} />

      {dateChanged && (
        <DateChangeBanner targetDate={targetDate} currentDate={currentDate} onSwitch={switchToCurrentDate} />
      )}

      {yesterdayRecord && (
        <YesterdayCard key={yesterdayRecord.date} record={yesterdayRecord} onSaveResult={handleSaveResult} />
      )}

      <TodayForm
        key={targetDate}
        date={targetDate}
        draft={draft}
        onDraftChange={setDraft}
        hasSaved={Boolean(records[targetDate])}
        onSave={handleSaveToday}
      />

      <HistoryList records={pastRecords} onSaveResult={handleSaveResult} />

      <StorageNotice />
    </>
  );
}
