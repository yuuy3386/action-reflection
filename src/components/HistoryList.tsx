"use client";

import { useId, useState } from "react";
import { formatJaDate } from "@/lib/date";
import { RESULT_LABELS, type ReflectionRecord, type ResultInput } from "@/lib/storage";
import { ResultForm } from "./ResultForm";
import { card, okText, sectionTitle, secondaryButton } from "./ui";

type Props = {
  /** 新しい順に並んだ、今日より前の記録 */
  records: ReflectionRecord[];
  onSaveResult: (date: string, input: ResultInput) => boolean;
};

export function HistoryList({ records, onSaveResult }: Props) {
  return (
    <section aria-labelledby="history-title" className={card}>
      <h2 id="history-title" className={sectionTitle}>
        過去の記録
      </h2>
      {records.length === 0 ? (
        <p className="mt-2 text-sm text-stone-600">まだ過去の記録はありません。</p>
      ) : (
        <ul className="mt-2 divide-y divide-stone-200">
          {records.map((record) => (
            <HistoryItem key={record.date} record={record} onSaveResult={onSaveResult} />
          ))}
        </ul>
      )}
    </section>
  );
}

function HistoryItem({
  record,
  onSaveResult,
}: {
  record: ReflectionRecord;
  onSaveResult: Props["onSaveResult"];
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const resultLabel = record.result ? RESULT_LABELS[record.result.status] : "未記録";

  return (
    <li className="py-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-detail`}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        <span aria-hidden className={`text-stone-500 transition-transform ${open ? "rotate-90" : ""}`}>
          ▸
        </span>
        <span className="font-semibold text-stone-900">{formatJaDate(record.date)}</span>
        <span
          className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
            record.result ? "bg-emerald-100 text-emerald-900" : "bg-stone-100 text-stone-700"
          }`}
        >
          結果：{resultLabel}
        </span>
      </button>
      {open && (
        <div id={`${id}-detail`} className="space-y-3 px-1 pb-3 pt-1">
          <dl className="space-y-2 text-sm">
            <Item term="行動" value={record.action} />
            <Item term="理由・気持ち" value={record.reason} />
            <Item term="決めた一歩" value={record.nextStep} />
            <Item term="結果" value={resultLabel} />
            {record.result?.note && <Item term="メモ" value={record.result.note} />}
          </dl>
          {editing ? (
            <ResultForm
              legend={`${formatJaDate(record.date)}に決めた一歩の結果`}
              initial={record.result}
              onSave={(input) => {
                const ok = onSaveResult(record.date, input);
                if (ok) {
                  setEditing(false);
                  setSaved(true);
                }
                return ok;
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                setEditing(true);
                setSaved(false);
              }}
            >
              {record.result ? "結果を訂正する" : "結果を記録する"}
            </button>
          )}
          {saved && (
            <p role="status" className={okText}>
              保存しました
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function Item({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-stone-500">{term}</dt>
      <dd className="whitespace-pre-wrap break-words text-stone-900">{value}</dd>
    </div>
  );
}
