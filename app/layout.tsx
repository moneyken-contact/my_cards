import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Мои карты — BYN в RUB",
  description: "Личный Telegram‑конвертер балансов белорусских карт в российские рубли.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: {
    title: "Мои карты",
    description: "BYN → RUB без лишних расчётов",
    images: [{ url: "/og.png", width: 1792, height: 1024, alt: "Мои карты — BYN в RUB" }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}<Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" /></body>
    </html>
  );
}
