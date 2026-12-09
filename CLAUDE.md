# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

行動振り返りアプリ（今日の行動 → 理由 → 明日試す一歩を1つ決める → 翌日に結果を残す）。仕様は [requirements.md](requirements.md)。

スタック：Next.js 16（App Router、Turbopack、`cacheComponents` 有効）/ React 19 / TypeScript / Tailwind CSS v4 / localStorage。Vercel にデプロイする想定。Next.js は学習データより新しい版なので、API を使う前に [AGENTS.md](AGENTS.md) の指示どおり `node_modules/next/dist/docs/` を確認する。

## コマンド

```bash
npm run dev          # 開発サーバー（http://localhost:3000）
npm run build        # 本番ビルド
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm test             # Vitest を1回実行
npm run test:watch   # Vitest ウォッチ
npx vitest run src/lib/storage.test.ts          # 1ファイルだけ
npx vitest run -t "同じ日の再保存"               # テスト名で絞る
```

テストは jsdom + Testing Library。`vitest.setup.ts` で `TZ=Asia/Tokyo` に固定し、各テスト後に localStorage とフェイクタイマーを戻す。日付の絡むテストは `vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] })` と `vi.setSystemTime` を使う（userEvent と両立させるため setTimeout は偽装しない）。

## アーキテクチャ

- `src/lib/date.ts`：日付キー `"YYYY-MM-DD"`（端末の現地日付）の生成・加算・表示。
- `src/lib/storage.ts`：localStorage の読み書きの唯一の窓口。キー `action-reflection:v1` に `{ version: 1, records: { [日付キー]: ReflectionRecord } }` を保存する。書き込み関数（`upsertReflection` / `saveResult`）は毎回 localStorage を読み直してから書き、例外を投げずに `{ ok: false }` を返す。読み込み（`loadRecords`）は1件ずつ検証して不正な記録を捨て、元データを `action-reflection:v1:backup-<timestamp>` に退避する。
- 結果（`result`）は「その日に決めた一歩」の記録に付く。12/8 に決めた一歩の結果は、12/9 に 12/8 の記録へ保存する。
- `src/components/ReflectionApp.tsx`：全体の state を持つ。localStorage と現在時刻はブラウザでしか読めないので、`useIsClient()` が true になるまで「読み込み中」を出し、`ReflectionMain` の `useState` 初期化で読む（`cacheComponents` 下でプリレンダー時に時刻へ触れないため）。
- `targetDate`（今日の振り返りの保存先）はページを開いた時点で固定する。`useCurrentDate()`（`src/hooks/useCurrentDate.ts`）が日付の変化を検知すると `DateChangeBanner` を出し、ユーザーが切り替えるまで保存先は変えない。昨日カードと過去の記録も `targetDate` 基準。
- `ResultForm` は昨日カードと過去の記録の両方で使う共通フォーム。

## 守るべき設計ルール

- **1ページのみ**：URL は `/` だけ。画面遷移なし。上から「昨日決めた一歩と結果入力（昨日の記録があるときのみ）」「今日の振り返り入力」「過去の記録（新しい順、同ページで展開）」。保存後は同じ場所に「保存しました」と表示する。
- **1日1件**：記録は日付をキーに1件。同日の再保存は既存記録を更新し、件数を増やさない。
- **記録はブラウザ内（localStorage）にのみ保存**：外部送信・ログイン・同期・通知・AI分析は初版の対象外。別端末と共有されず、ブラウザのデータ消去で失われる旨を画面に表示する。

## 日付と保存の扱い

- 日付は端末の現地日付（UTC ではない）。`toISOString()` の日付部分をそのまま使うと日本時間ではずれるので注意。
- アプリを開いたまま日付をまたいでも、入力中の内容を別の日の記録へ自動保存しない（保存先はページを開いた日で固定し、バナーで切り替えを促す。保存ボタンの上に常に保存先の日付を表示する）。
- 結果（できた／一部できた／できなかった＋任意メモ）は後から訂正でき、前日以外の過去記録にも入力できる（1日開けなかった場合）。結果が空なら「未記録」と表示。
- 保存失敗時は入力内容を残して未保存と伝える。localStorage の読み込みデータが壊れていてもページ全体を停止させない（パースとバリデーションを try/catch で守る）。
- 空白だけの欄は保存時にその場で案内する（3欄すべて必須）。

## UI 制約

- スマホ縦向きで完結し、横スクロールなし。入力欄と結果ボタンには必ずラベルを付ける。
- 公開用スクリーンショットは架空の記録で撮る。

## 確認項目

スマホ幅での表示・操作に加え、次のシナリオを必ず確認する：同日の再保存（件数が増えない）、翌日の「昨日の一歩」表示、翌々日以降の過去記録からの結果入力、保存失敗時の挙動。
