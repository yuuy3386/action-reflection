"use client";

import { useId, useState, type FormEvent } from "react";
import {
  RESULT_LABELS,
  RESULT_STATUSES,
  type ResultInput,
  type ResultStatus,
  type StepResult,
} from "@/lib/storage";
import { errorText, fieldLabel, primaryButton, secondaryButton, textArea } from "./ui";

type Props = {
  /** 結果の対象（「○月○日に決めた一歩」など） */
  legend: string;
  initial?: StepResult;
  /** 保存に成功したら true */
  onSave: (input: ResultInput) => boolean;
  onCancel?: () => void;
};

/** 一歩の結果（できた／一部できた／できなかった＋任意メモ）を記録・訂正するフォーム。 */
export function ResultForm({ legend, initial, onSave, onCancel }: Props) {
  const id = useId();
  const [status, setStatus] = useState<ResultStatus | null>(initial?.status ?? null);
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!status) {
      setError("結果を1つ選んでください。");
      return;
    }
    if (onSave({ status, note })) {
      setError(null);
    } else {
      setError("保存できませんでした。入力内容は残っています（未保存）。");
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <fieldset aria-describedby={error ? `${id}-error` : undefined}>
        <legend className={fieldLabel}>{legend}</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {RESULT_STATUSES.map((s) => (
            <label
              key={s}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-white px-1 text-center text-sm font-semibold text-stone-800 has-checked:border-emerald-700 has-checked:bg-emerald-700 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-emerald-600 has-focus-visible:ring-offset-2"
            >
              <input
                type="radio"
                name={`${id}-status`}
                value={s}
                checked={status === s}
                onChange={() => {
                  setStatus(s);
                  setError(null);
                }}
                className="sr-only"
              />
              {RESULT_LABELS[s]}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`${id}-note`} className={fieldLabel}>
          メモ（任意）
        </label>
        <textarea
          id={`${id}-note`}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={textArea}
          placeholder="例：水筒を持参した"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryButton}>
          {initial ? "結果を訂正する" : "結果を保存する"}
        </button>
        {onCancel && (
          <button type="button" className={secondaryButton} onClick={onCancel}>
            キャンセル
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className={errorText}>
          {error}
        </p>
      )}
    </form>
  );
}
