import type { Metadata } from "next";
import Script from "next/script";
import TelegramInit from "./TelegramInit";
import "./globals.css";

export const metadata: Metadata = {
  title: "Конвертер валют — BYN, RUB и USD",
  description: "Пересчёт белорусских рублей в российские рубли и доллары США, и обратно.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: {
    title: "Конвертер валют",
    description: "Мгновенный пересчёт BYN, RUB и USD.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        <TelegramInit />
        {children}
      </body>
    </html>
  );
}
