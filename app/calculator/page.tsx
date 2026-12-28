import type { Metadata } from "next";
import SectionNav from "../SectionNav";
import Calculator from "./Calculator";

const title = "Калькулятор";
const description = "Базовый калькулятор для арифметики и расчёта процентов.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
};

export default function CalculatorPage() {
  return (
    <>
      <main className="calculator-shell">
        <header className="section-header">
          <h1>{title}</h1>
        </header>
        <Calculator />
      </main>
      <SectionNav current="/calculator" />
    </>
  );
}
