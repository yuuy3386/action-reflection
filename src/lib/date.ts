/** "YYYY-MM-DD" 形式の日付キー（端末の現地日付）。 */
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, "0");

/** 端末の現地日付からキーを作る。toISOString() は UTC になるので使わない。 */
export function toLocalDateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toLocalDateKey(parseDateKey(value)) === value;
}

/** 日付キーに日数を足す（月末・年末・夏時間をまたいでも暦日で計算する）。 */
export function addDays(key: DateKey, days: number): DateKey {
  const d = parseDateKey(key);
  return toLocalDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 例: "12月9日(水)" */
export function formatJaDate(key: DateKey): string {
  const d = parseDateKey(key);
  return `${d.getMonth() + 1}月${d.getDate()}日(${WEEKDAYS[d.getDay()]})`;
}

/** 例: "12/9" */
export function formatShortDate(key: DateKey): string {
  const d = parseDateKey(key);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
