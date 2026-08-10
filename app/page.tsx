import type { Metadata } from "next";
import Dashboard from "./Dashboard";

export const metadata: Metadata = {
  title: "Мои карты — BYN в RUB",
  description: "Личный конвертер балансов белорусских карт в российские рубли.",
};

export default function Home() {
  return <Dashboard />;
}
