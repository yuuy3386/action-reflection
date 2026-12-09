import { formatJaDate, formatShortDate, type DateKey } from "@/lib/date";
import { secondaryButton } from "./ui";

export function DateChangeBanner({
  targetDate,
  currentDate,
  onSwitch,
}: {
  targetDate: DateKey;
  currentDate: DateKey;
  onSwitch: () => void;
}) {
  return (
    <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <p>
        日付が変わりました（{formatShortDate(targetDate)} → {formatShortDate(currentDate)}）。この入力は
        <strong>{formatJaDate(targetDate)}の記録</strong>として保存されます。
      </p>
      <button type="button" className={`${secondaryButton} mt-2`} onClick={onSwitch}>
        {formatShortDate(currentDate)} の記録に切り替える
      </button>
    </div>
  );
}

export function LoadWarning({ unavailable, hadCorruption }: { unavailable: boolean; hadCorruption: boolean }) {
  if (!unavailable && !hadCorruption) return null;
  return (
    <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
      {unavailable ? (
        <p>このブラウザでは記録を保存できません（プライベートモードなど）。入力しても保存されません。</p>
      ) : (
        <p>保存データの一部を読み込めませんでした。読み込めた記録だけを表示しています。元のデータはこのブラウザ内に退避してあります。</p>
      )}
    </div>
  );
}

export function StorageNotice() {
  return (
    <p className="text-xs leading-relaxed text-stone-600">
      記録はこのブラウザの中にだけ保存され、外部には送信されません。別の端末やブラウザとは共有されず、ブラウザのデータを消去すると記録も消えます。
    </p>
  );
}
