import { isDateKey, type DateKey } from "./date";

export const STORAGE_KEY = "action-reflection:v1";
export const BACKUP_KEY_PREFIX = `${STORAGE_KEY}:backup-`;

export const RESULT_STATUSES = ["done", "partial", "not_done"] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

export const RESULT_LABELS: Record<ResultStatus, string> = {
  done: "できた",
  partial: "一部できた",
  not_done: "できなかった",
};

export type StepResult = {
  status: ResultStatus;
  note: string;
  updatedAt: string;
};

export type ReflectionRecord = {
  date: DateKey;
  action: string;
  reason: string;
  nextStep: string;
  result?: StepResult;
  createdAt: string;
  updatedAt: string;
};

/** 日付をキーにした辞書。キーが日付なので1日1件になる。 */
export type Records = Record<DateKey, ReflectionRecord>;

type StoreShape = { version: 1; records: Records };

export type LoadResult = {
  records: Records;
  /** 保存データの一部または全部を読み込めなかった */
  hadCorruption: boolean;
  /** localStorage 自体が使えない */
  unavailable: boolean;
};

export type SaveResult = { ok: true; records: Records } | { ok: false };

export type ReflectionInput = Pick<ReflectionRecord, "action" | "reason" | "nextStep">;
export type ResultInput = Pick<StepResult, "status" | "note">;

function getStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const isString = (v: unknown): v is string => typeof v === "string";
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function parseResult(v: unknown): StepResult | undefined | null {
  if (v === undefined) return undefined;
  if (!isObject(v)) return null;
  const { status, note, updatedAt } = v;
  if (!RESULT_STATUSES.includes(status as ResultStatus) || !isString(note) || !isString(updatedAt)) {
    return null;
  }
  return { status: status as ResultStatus, note, updatedAt };
}

/** 1件を検証する。不正なら null。 */
function parseRecord(key: string, v: unknown): ReflectionRecord | null {
  if (!isDateKey(key) || !isObject(v)) return null;
  const { date, action, reason, nextStep, createdAt, updatedAt } = v;
  if (date !== key) return null;
  if (![action, reason, nextStep, createdAt, updatedAt].every(isString)) return null;
  const result = parseResult(v.result);
  if (result === null) return null;
  const record: ReflectionRecord = {
    date: key,
    action: action as string,
    reason: reason as string,
    nextStep: nextStep as string,
    createdAt: createdAt as string,
    updatedAt: updatedAt as string,
  };
  if (result) record.result = result;
  return record;
}

function backupRaw(storage: Storage, raw: string) {
  try {
    // 同じ内容をすでに退避済みなら重ねて退避しない
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(BACKUP_KEY_PREFIX) && storage.getItem(key) === raw) return;
    }
    storage.setItem(`${BACKUP_KEY_PREFIX}${Date.now()}`, raw);
  } catch {
    // 退避できなくても表示は続ける
  }
}

/** 保存データを読む。壊れていても例外を投げず、読めた分だけ返す。 */
export function loadRecords(): LoadResult {
  const storage = getStorage();
  if (!storage) return { records: {}, hadCorruption: false, unavailable: true };

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { records: {}, hadCorruption: false, unavailable: true };
  }
  if (raw === null) return { records: {}, hadCorruption: false, unavailable: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  if (!isObject(parsed) || !isObject(parsed.records)) {
    backupRaw(storage, raw);
    return { records: {}, hadCorruption: true, unavailable: false };
  }

  const records: Records = {};
  let hadCorruption = false;
  for (const [key, value] of Object.entries(parsed.records)) {
    const record = parseRecord(key, value);
    if (record) records[key] = record;
    else hadCorruption = true;
  }
  // 不正な記録を含むデータは、次の保存で上書きされる前に退避しておく
  if (hadCorruption) backupRaw(storage, raw);
  return { records, hadCorruption, unavailable: false };
}

function writeRecords(records: Records): SaveResult {
  const storage = getStorage();
  if (!storage) return { ok: false };
  const data: StoreShape = { version: 1, records };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true, records };
  } catch {
    return { ok: false };
  }
}

/** 指定日の振り返りを保存する。同じ日は上書きし、件数を増やさない。 */
export function upsertReflection(date: DateKey, input: ReflectionInput, now = new Date()): SaveResult {
  const { records, unavailable } = loadRecords();
  if (unavailable) return { ok: false };
  const existing = records[date];
  const timestamp = now.toISOString();
  const next: ReflectionRecord = {
    ...existing,
    date,
    action: input.action.trim(),
    reason: input.reason.trim(),
    nextStep: input.nextStep.trim(),
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
  };
  return writeRecords({ ...records, [date]: next });
}

/** 指定日に決めた一歩の結果を保存（訂正も同じ操作）。 */
export function saveResult(date: DateKey, input: ResultInput, now = new Date()): SaveResult {
  const { records, unavailable } = loadRecords();
  const existing = records[date];
  if (unavailable || !existing) return { ok: false };
  const next: ReflectionRecord = {
    ...existing,
    result: { status: input.status, note: input.note.trim(), updatedAt: now.toISOString() },
  };
  return writeRecords({ ...records, [date]: next });
}

/** 新しい順に並べる。 */
export function sortRecordsDesc(records: Records): ReflectionRecord[] {
  return Object.values(records).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
