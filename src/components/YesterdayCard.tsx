"use client";

import { useState } from "react";
import { formatJaDate } from "@/lib/date";
import { RESULT_LABELS, type ReflectionRecord, type ResultInput } from "@/lib/storage";
import { ResultForm } from "./ResultForm";
import { card, okText, sectionTitle } from "./ui";

type Props = {
  record: ReflectionRecord;
  onSaveResult: (date: string, input: ResultInput) => boolean;
};

/** 昨日決めた一歩と、その結果の入力。 */
export function YesterdayCard({ record, onSaveResult }: Props) {
  const [saved, setSaved] = useState(false);

  return (
    <section aria-labelledby="yesterday-title" className={card}>
      <h2 id="yesterday-title" className={sectionTitle}>
        昨日決めた一歩
      </h2>
      <p className="mt-1 text-sm text-stone-600">{formatJaDate(record.date)}に決めたこと</p>
      <p className="mt-2 break-words rounded-xl bg-emerald-50 px-3 py-2 text-base font-semibold text-emerald-950">
        {record.nextStep}
      </p>
      <p className="mt-3 text-sm text-stone-700">
        結果：{record.result ? RESULT_LABELS[record.result.status] : "未記録"}
      </p>
      <div className="mt-3">
        <ResultForm
          key={record.result?.updatedAt ?? "none"}
          legend="やってみてどうだった？"
          initial={record.result}
          onSave={(input) => {
            const ok = onSaveResult(record.date, input);
            setSaved(ok);
            return ok;
          }}
        />
      </div>
      {saved && (
        <p role="status" className={`mt-2 ${okText}`}>
          保存しました
        </p>
      )}
    </section>
  );
}
