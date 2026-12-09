import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "行動振り返り",
  description: "今日の行動を振り返り、明日試す一歩を1つ決め、翌日に結果を残すアプリ",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
