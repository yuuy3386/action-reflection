import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { STORAGE_KEY, loadRecords, saveResult, upsertReflection } from "@/lib/storage";
import { ReflectionApp } from "./ReflectionApp";

const DAY1 = new Date("2026-12-08T21:00:00+09:00");
const DAY2 = new Date("2026-12-09T08:00:00+09:00");
const DAY4 = new Date("2026-12-11T08:00:00+09:00");

function setNow(date: Date) {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(date);
}

function setup() {
  const user = userEvent.setup();
  const view = render(<ReflectionApp />);
  return { user, ...view };
}

async function fillToday(user: ReturnType<typeof userEvent.setup>, values: [string, string, string]) {
  const labels = ["今日の行動", "理由・そのときの気持ち", "明日試すこと（1つ）"];
  for (const [i, label] of labels.entries()) {
    const field = screen.getByLabelText(label);
    await user.clear(field);
    await user.type(field, values[i]);
  }
}

const sample = { action: "コーヒーを買った", reason: "余裕がなかった", nextStep: "水筒を入れる" };

describe("今日の振り返り（F-01, F-02）", () => {
  it("保存すると再読み込み後に復元され、同日の再保存では件数が増えない", async () => {
    setNow(DAY1);
    const { user, unmount } = setup();
    await fillToday(user, ["コーヒーを買った", "余裕がなかった", "水筒を入れる"]);
    await user.click(screen.getByRole("button", { name: "保存する" }));
    expect(screen.getByText("保存しました")).toBeInTheDocument();
    unmount();

    // 再読み込み
    const second = setup();
    expect(screen.getByLabelText("今日の行動")).toHaveValue("コーヒーを買った");
    await fillToday(second.user, ["コーヒーを買った", "寝坊した", "前夜に水筒を用意する"]);
    await second.user.click(screen.getByRole("button", { name: "更新する" }));
    expect(screen.getByText("更新しました")).toBeInTheDocument();

    const { records } = loadRecords();
    expect(Object.keys(records)).toEqual(["2026-12-08"]);
    expect(records["2026-12-08"].nextStep).toBe("前夜に水筒を用意する");
  });

  it("空白だけの欄はその場で案内し、保存しない", async () => {
    setNow(DAY1);
    const { user } = setup();
    await fillToday(user, ["コーヒーを買った", "   ", "水筒を入れる"]);
    await user.click(screen.getByRole("button", { name: "保存する" }));

    const reason = screen.getByLabelText("理由・そのときの気持ち");
    expect(reason).toHaveAttribute("aria-invalid", "true");
    expect(reason).toHaveAccessibleDescription(/空白だけでは保存できません/);
    expect(reason).toHaveFocus();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("保存に失敗したら入力を残して未保存と伝える", async () => {
    setNow(DAY1);
    const { user } = setup();
    await fillToday(user, ["コーヒーを買った", "余裕がなかった", "水筒を入れる"]);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    await user.click(screen.getByRole("button", { name: "保存する" }));

    expect(screen.getByRole("alert")).toHaveTextContent("未保存");
    expect(screen.getByLabelText("今日の行動")).toHaveValue("コーヒーを買った");
    expect(screen.queryByText("保存しました")).not.toBeInTheDocument();
  });
});

describe("昨日の一歩（F-03, F-04）", () => {
  it("翌日に開くと前日の日付と一歩を先頭に表示し、結果を保存・訂正できる", async () => {
    upsertReflection("2026-12-08", sample);
    setNow(DAY2);
    const { user } = setup();

    const card = screen.getByRole("region", { name: "昨日決めた一歩" });
    expect(card).toHaveTextContent("12月8日(火)に決めたこと");
    expect(card).toHaveTextContent("水筒を入れる");
    expect(card).toHaveTextContent("結果：未記録");
    // 今日の入力より前にある
    const today = screen.getByRole("region", { name: "今日の振り返り" });
    expect(card.compareDocumentPosition(today) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(within(card).getByRole("radio", { name: "一部できた" }));
    await user.type(within(card).getByLabelText("メモ（任意）"), "行きだけ持参");
    await user.click(within(card).getByRole("button", { name: "結果を保存する" }));
    expect(within(card).getByText("保存しました")).toBeInTheDocument();
    expect(card).toHaveTextContent("結果：一部できた");

    await user.click(within(card).getByRole("radio", { name: "できた" }));
    await user.click(within(card).getByRole("button", { name: "結果を訂正する" }));
    expect(loadRecords().records["2026-12-08"].result).toMatchObject({ status: "done", note: "行きだけ持参" });
  });

  it("前日の記録がなければ今日の入力が先頭になる", () => {
    upsertReflection("2026-12-06", sample);
    setNow(DAY2);
    setup();
    expect(screen.queryByRole("region", { name: "昨日決めた一歩" })).not.toBeInTheDocument();
    const regions = screen.getAllByRole("region");
    expect(regions[0]).toHaveAccessibleName("今日の振り返り");
  });

  it("結果は選ばないと保存しない", async () => {
    upsertReflection("2026-12-08", sample);
    setNow(DAY2);
    const { user } = setup();
    const card = screen.getByRole("region", { name: "昨日決めた一歩" });
    await user.click(within(card).getByRole("button", { name: "結果を保存する" }));
    expect(within(card).getByRole("alert")).toHaveTextContent("結果を1つ選んでください");
    expect(loadRecords().records["2026-12-08"].result).toBeUndefined();
  });
});

describe("過去の記録（F-04, F-05）", () => {
  it("新しい順に並び、空の結果は「未記録」。数日後でも結果を入力・訂正できる", async () => {
    upsertReflection("2026-12-06", sample);
    upsertReflection("2026-12-08", { ...sample, nextStep: "早く寝る" });
    saveResult("2026-12-08", { status: "done", note: "" });
    setNow(DAY4);
    const { user } = setup();

    const history = screen.getByRole("region", { name: "過去の記録" });
    const items = within(history).getAllByRole("button", { expanded: false });
    expect(items.map((b) => b.textContent)).toEqual([
      expect.stringContaining("12月8日(火)"),
      expect.stringContaining("12月6日(日)"),
    ]);
    expect(items[0]).toHaveTextContent("結果：できた");
    expect(items[1]).toHaveTextContent("結果：未記録");

    await user.click(items[1]);
    expect(items[1]).toHaveAttribute("aria-expanded", "true");
    expect(history).toHaveTextContent("余裕がなかった");
    await user.click(within(history).getByRole("button", { name: "結果を記録する" }));
    await user.click(within(history).getByRole("radio", { name: "できなかった" }));
    await user.click(within(history).getByRole("button", { name: "結果を保存する" }));
    expect(within(history).getByText("保存しました")).toBeInTheDocument();
    expect(items[1]).toHaveTextContent("結果：できなかった");

    await user.click(within(history).getByRole("button", { name: "結果を訂正する" }));
    await user.click(within(history).getByRole("radio", { name: "一部できた" }));
    await user.click(within(history).getByRole("button", { name: "結果を訂正する" }));
    expect(loadRecords().records["2026-12-06"].result?.status).toBe("partial");
  });
});

describe("日付の変更と保存データの異常", () => {
  it("開いたまま日付が変わってもバナーで知らせ、別の日には自動保存しない", async () => {
    setNow(new Date("2026-12-08T23:59:00+09:00"));
    const { user } = setup();
    await fillToday(user, ["コーヒーを買った", "余裕がなかった", "水筒を入れる"]);

    act(() => {
      vi.setSystemTime(new Date("2026-12-09T00:01:00+09:00"));
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByText(/日付が変わりました（12\/8 → 12\/9）/)).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    // 切り替えると入力内容は残り、12/9 の記録として保存される
    await user.click(screen.getByRole("button", { name: "12/9 の記録に切り替える" }));
    expect(screen.queryByText(/日付が変わりました/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("今日の行動")).toHaveValue("コーヒーを買った");
    expect(screen.getByText("12月9日(水)の記録として保存します")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "保存する" }));
    expect(Object.keys(loadRecords().records)).toEqual(["2026-12-09"]);
  });

  it("保存データが壊れていてもページを表示し、案内を出す", () => {
    localStorage.setItem(STORAGE_KEY, "{broken");
    setNow(DAY2);
    setup();
    expect(screen.getByRole("alert")).toHaveTextContent("保存データの一部を読み込めませんでした");
    expect(screen.getByRole("region", { name: "今日の振り返り" })).toBeInTheDocument();
  });

  it("ブラウザ内保存の注意を表示する", () => {
    setNow(DAY2);
    setup();
    expect(screen.getByText(/このブラウザの中にだけ保存され、外部には送信されません/)).toBeInTheDocument();
  });
});
