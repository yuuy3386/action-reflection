"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { formatJaDate, type DateKey } from "@/lib/date";
import type { ReflectionInput } from "@/lib/storage";
import { card, errorText, fieldLabel, okText, primaryButton, sectionTitle, textArea } from "./ui";

type Field = keyof ReflectionInput;

const FIELDS: { name: Field; label: string; placeholder: string }[] = [
  { name: "action", label: "今日の行動", placeholder: "例：コンビニでコーヒーを150円で買った" },
  { name: "reason", label: "理由・そのときの気持ち", placeholder: "例：朝に余裕がなく、持参し忘れた" },
  { name: "nextStep", label: "明日試すこと（1つ）", placeholder: "例：出かける前に水筒をバッグへ入れる" },
];

type Status = "saved" | "updated" | "failed" | null;

type Props = {
  date: DateKey;
  draft: ReflectionInput;
  onDraftChange: (draft: ReflectionInput) => void;
  /** その日の記録がすでに保存されているか */
  hasSaved: boolean;
  /** 保存に成功したら true */
  onSave: (input: ReflectionInput) => boolean;
};

/** 今日の振り返り（行動・理由・明日試すこと）の入力と保存。 */
export function TodayForm({ date, draft, onDraftChange, hasSaved, onSave }: Props) {
  const id = useId();
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<Status>(null);
  const refs = useRef<Partial<Record<Field, HTMLTextAreaElement | null>>>({});

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<Field, string>> = {};
    for (const { name } of FIELDS) {
      if (draft[name].trim() === "") nextErrors[name] = "空白だけでは保存できません。内容を入力してください。";
    }
    setErrors(nextErrors);
    const firstInvalid = FIELDS.find(({ name }) => nextErrors[name]);
    if (firstInvalid) {
      setStatus(null);
      refs.current[firstInvalid.name]?.focus();
      return;
    }
    const wasSaved = hasSaved;
    setStatus(onSave(draft) ? (wasSaved ? "updated" : "saved") : "failed");
  };

  return (
    <section aria-labelledby="today-title" className={card}>
      <h2 id="today-title" className={sectionTitle}>
        今日の振り返り
      </h2>
      <p className="mt-1 text-sm text-stone-600">{formatJaDate(date)}</p>
      <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-4">
        {FIELDS.map(({ name, label, placeholder }) => {
          const fieldId = `${id}-${name}`;
          const error = errors[name];
          return (
            <div key={name}>
              <label htmlFor={fieldId} className={fieldLabel}>
                {label}
              </label>
              <textarea
                id={fieldId}
                ref={(el) => {
                  refs.current[name] = el;
                }}
                rows={2}
                value={draft[name]}
                placeholder={placeholder}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${fieldId}-error` : undefined}
                onChange={(e) => {
                  onDraftChange({ ...draft, [name]: e.target.value });
                  setStatus(null);
                  if (error) setErrors((prev) => ({ ...prev, [name]: undefined }));
                }}
                className={textArea}
              />
              {error && (
                <p id={`${fieldId}-error`} className={`mt-1 ${errorText}`}>
                  {error}
                </p>
              )}
            </div>
          );
        })}
        <div className="space-y-2">
          <p className="text-xs text-stone-600">{formatJaDate(date)}の記録として保存します</p>
          <button type="submit" className={`${primaryButton} w-full`}>
            {hasSaved ? "更新する" : "保存する"}
          </button>
          <div role="status" aria-live="polite">
            {status === "saved" && <p className={okText}>保存しました</p>}
            {status === "updated" && <p className={okText}>更新しました</p>}
          </div>
          {status === "failed" && (
            <p role="alert" className={errorText}>
              保存できませんでした。入力内容は残っています（未保存）。
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
