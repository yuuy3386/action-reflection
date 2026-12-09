import { describe, expect, it, vi } from "vitest";
import {
  BACKUP_KEY_PREFIX,
  STORAGE_KEY,
  loadRecords,
  saveResult,
  sortRecordsDesc,
  upsertReflection,
} from "./storage";

const input = { action: " コーヒーを買った ", reason: "余裕がなかった", nextStep: "水筒を入れる" };

const backups = () =>
  Object.keys(localStorage).filter((k) => k.startsWith(BACKUP_KEY_PREFIX));

describe("upsertReflection", () => {
  it("同じ日の再保存は上書きで、件数が増えず createdAt が変わらない", () => {
    const first = upsertReflection("2026-12-09", input, new Date("2026-12-09T10:00:00+09:00"));
    expect(first.ok).toBe(true);
    const second = upsertReflection(
      "2026-12-09",
      { ...input, nextStep: "前夜に水筒を用意する" },
      new Date("2026-12-09T21:00:00+09:00"),
    );
    expect(second.ok).toBe(true);

    const { records } = loadRecords();
    expect(Object.keys(records)).toEqual(["2026-12-09"]);
    expect(records["2026-12-09"].nextStep).toBe("前夜に水筒を用意する");
    expect(records["2026-12-09"].action).toBe("コーヒーを買った");
    expect(records["2026-12-09"].createdAt).toBe("2026-12-09T01:00:00.000Z");
    expect(records["2026-12-09"].updatedAt).toBe("2026-12-09T12:00:00.000Z");
  });

  it("振り返りを更新しても保存済みの結果は残る", () => {
    upsertReflection("2026-12-08", input);
    saveResult("2026-12-08", { status: "done", note: "" });
    upsertReflection("2026-12-08", { ...input, reason: "寝坊した" });
    expect(loadRecords().records["2026-12-08"].result?.status).toBe("done");
  });

  it("setItem が失敗したら ok: false を返し、既存データは変わらない", () => {
    upsertReflection("2026-12-08", input);
    const before = localStorage.getItem(STORAGE_KEY);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(upsertReflection("2026-12-09", input)).toEqual({ ok: false });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
  });
});

describe("saveResult", () => {
  it("結果を保存し、訂正で上書きできる", () => {
    upsertReflection("2026-12-06", input);
    saveResult("2026-12-06", { status: "not_done", note: "忘れた" });
    saveResult("2026-12-06", { status: "partial", note: "  帰りは持った " });
    expect(loadRecords().records["2026-12-06"].result).toMatchObject({
      status: "partial",
      note: "帰りは持った",
    });
  });

  it("存在しない日の結果は保存しない", () => {
    expect(saveResult("2026-12-01", { status: "done", note: "" })).toEqual({ ok: false });
  });
});

describe("loadRecords", () => {
  it("JSON 全体が壊れていても例外を投げず、元データを退避する", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");
    const result = loadRecords();
    expect(result).toEqual({ records: {}, hadCorruption: true, unavailable: false });
    expect(backups()).toHaveLength(1);
    expect(localStorage.getItem(backups()[0])).toBe("{not json");
    // 何度読んでも退避は1つだけ
    loadRecords();
    expect(backups()).toHaveLength(1);
  });

  it("不正な記録だけを捨て、正常な記録は読む", () => {
    upsertReflection("2026-12-08", input);
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    data.records["2026-12-07"] = { date: "2026-12-07", action: 1 };
    data.records["bad-key"] = { ...data.records["2026-12-08"], date: "bad-key" };
    data.records["2026-12-05"] = {
      ...data.records["2026-12-08"],
      date: "2026-12-05",
      result: { status: "maybe", note: "", updatedAt: "" },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

    const result = loadRecords();
    expect(Object.keys(result.records)).toEqual(["2026-12-08"]);
    expect(result.hadCorruption).toBe(true);
    expect(backups()).toHaveLength(1);
  });

  it("保存データがなければ空", () => {
    expect(loadRecords()).toEqual({ records: {}, hadCorruption: false, unavailable: false });
  });
});

describe("sortRecordsDesc", () => {
  it("日付の新しい順", () => {
    upsertReflection("2026-12-01", input);
    upsertReflection("2026-12-09", input);
    upsertReflection("2026-11-30", input);
    expect(sortRecordsDesc(loadRecords().records).map((r) => r.date)).toEqual([
      "2026-12-09",
      "2026-12-01",
      "2026-11-30",
    ]);
  });
});
