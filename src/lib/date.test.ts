import { describe, expect, it } from "vitest";
import { addDays, formatJaDate, isDateKey, toLocalDateKey } from "./date";

describe("toLocalDateKey", () => {
  it("日本時間の0:30はUTCでは前日だが、現地日付を返す", () => {
    const d = new Date("2026-12-09T00:30:00+09:00");
    expect(d.toISOString().slice(0, 10)).toBe("2026-12-08");
    expect(toLocalDateKey(d)).toBe("2026-12-09");
  });
});

describe("addDays", () => {
  it("月末・年末・うるう年をまたぐ", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });
});

describe("isDateKey / formatJaDate", () => {
  it("存在しない日付を弾く", () => {
    expect(isDateKey("2026-12-09")).toBe(true);
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("2026-1-1")).toBe(false);
    expect(isDateKey(20261209)).toBe(false);
  });
  it("曜日つきで表示する", () => {
    expect(formatJaDate("2026-12-09")).toBe("12月9日(水)");
  });
});
