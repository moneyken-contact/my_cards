import type { Metadata } from "next";
import ToolScreen from "../ToolScreen";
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
    <ToolScreen title={title} current="/calculator">
      <Calculator />
    </ToolScreen>
  );
}
