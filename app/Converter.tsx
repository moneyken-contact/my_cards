"use client";

import { useEffect, useState } from "react";

type Quote = "RUB" | "USD";
type Currency = "BYN" | Quote;
type Rate = { value: number; source: string; fallback: boolean };
type Rates = Record<Quote, Rate>;
type RateResponse = {
  alfa?: { rubPerByn?: number; shortLabel?: string };
  usd?: { usdPerByn?: number };
  usdDegraded?: boolean;
};

const currencies: Record<Currency, { name: string; symbol: string }> = {
  BYN: { name: "Белорусский рубль", symbol: "Br" },
  RUB: { name: "Российский рубль", symbol: "₽" },
  USD: { name: "Доллар США", symbol: "$" },
};

const fallbackRates: Rates = {
  RUB: { value: 27.55, source: "Резервный курс", fallback: true },
  USD: { value: 0.3255, source: "Резервный курс", fallback: true },
};

const amountFormat = new Intl.NumberFormat("ru-BY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const rateFormat = new Intl.NumberFormat("ru-BY", { maximumFractionDigits: 4 });
const enteredAmountFormat = new Intl.NumberFormat("ru-BY", { maximumFractionDigits: 20 });

function isPositiveRate(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function readRates(data: RateResponse): Rates {
  const rub = data.alfa?.rubPerByn;
  const usd = data.usd?.usdPerByn;
  const isAlfa = data.alfa?.shortLabel?.startsWith("Альфа");

  return {
    RUB: isPositiveRate(rub)
      ? { value: rub, source: isAlfa ? "Альфа-Банк" : "Резервный курс", fallback: !isAlfa }
      : fallbackRates.RUB,
    USD: isPositiveRate(usd) && !data.usdDegraded
      ? { value: usd, source: "НБРБ", fallback: false }
      : fallbackRates.USD,
  };
}

function parseAmount(value: string) {
  const normalized = value.replace(/\s/g, "").replace(",", ".");
  if (!normalized) return 0;
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function CurrencyMark({ currency }: { currency: Currency }) {
  return (
    <span className="currency-mark">
      <span className={`currency-symbol symbol-${currency.toLowerCase()}`} aria-hidden="true">
        {currencies[currency].symbol}
      </span>
      <span className="currency-code" title={currencies[currency].name}>{currency}</span>
    </span>
  );
}

export default function Converter() {
  const [quote, setQuote] = useState<Quote>("RUB");
  const [reversed, setReversed] = useState(false);
  const [entry, setEntry] = useState({ text: "", reversed: false });
  const [touched, setTouched] = useState(false);
  const [rates, setRates] = useState<Rates>(fallbackRates);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const request = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 6500);
    let active = true;

    async function refresh() {
      try {
        const response = await fetch("/api/rates", { signal: request.signal });
        if (!response.ok) return;
        const data = await response.json() as RateResponse;
        if (active) setRates(readRates(data));
      } catch {
        // The initial rates are available when the request fails.
      } finally {
        window.clearTimeout(timeout);
        if (active) setLoading(false);
      }
    }

    void refresh();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      request.abort();
    };
  }, []);

  const from = reversed ? quote : "BYN";
  const to = reversed ? "BYN" : quote;
  const rate = rates[quote];
  const reciprocalRate = 1 / rate.value;
  const multiplier = reversed ? reciprocalRate : rate.value;
  const reverseMultiplier = reversed ? rate.value : reciprocalRate;
  const value = parseAmount(entry.text);
  const showError = touched && value === null;
  // Keep the original entry so repeated swaps never use rounded display values.
  const entryMultiplier = entry.reversed ? 1 / rate.value : rate.value;
  const converted = value === null ? "—" : amountFormat.format(value * entryMultiplier);
  const isSwapped = reversed !== entry.reversed;
  const amount = isSwapped && value !== null && entry.text.trim() ? converted : entry.text;
  const formattedResult = isSwapped && value !== null ? amountFormat.format(value) : converted;
  const reverseAmount = amount.trim() ? parseAmount(amount) : null;

  function resetAmount() {
    setEntry({ text: "", reversed });
    setTouched(false);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function swapCurrencies() {
    setReversed((current) => !current);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  return (
    <section className="exchange-card" aria-label="Пересчёт валют">
      <fieldset className="pair-select" aria-label="Выбор валюты">
        <div className="pair-options">
          {(["RUB", "USD"] as const).map((option) => (
            <label className="pair-option" key={option}>
              <input
                type="radio"
                name="currency-pair"
                checked={quote === option}
                onChange={() => { setQuote(option); resetAmount(); }}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="amount-stack">
        <div className="amount-panel amount-entry">
          <label htmlFor="exchange-amount">У меня есть</label>
          <div className="amount-line">
            <input
              id="exchange-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              maxLength={24}
              placeholder="0,00"
              value={amount}
              onChange={(event) => setEntry({ text: event.target.value, reversed })}
              onBlur={() => setTouched(true)}
              aria-invalid={showError || undefined}
              aria-describedby={showError ? "amount-error" : "input-currency"}
            />
            <span className="sr-only" id="input-currency">{currencies[from].name}, {from}</span>
            <CurrencyMark currency={from} />
          </div>
          {showError && <p className="amount-error" id="amount-error" role="alert">Введите число, например 120,50.</p>}
        </div>

        <div className="swap-row">
          <button
            type="button"
            className={`swap-button${reversed ? " is-reversed" : ""}`}
            aria-label="Поменять валюты местами"
            onClick={swapCurrencies}
          >
            <span className="swap-icon" aria-hidden="true"><i /><i /></span>
          </button>
        </div>

        <div className="amount-panel amount-result">
          <span id="result-label">Я получу</span>
          <div className="amount-line">
            <output htmlFor="exchange-amount" aria-labelledby="result-label" aria-live="polite" aria-atomic="true">
              {formattedResult}<span className="sr-only"> {to}</span>
            </output>
            <CurrencyMark currency={to} />
          </div>
        </div>
      </div>

      <div className="rate-line">
        <div className="rate-primary">
          <div>
            <span className="rate-label">Курс обмена</span>
            <strong>1 {from} = {rateFormat.format(multiplier)} {to}</strong>
          </div>
          <span className={`rate-source${rate.fallback && !loading ? " is-fallback" : ""}`}>
            {loading ? "Обновляем курс" : rate.source}
          </span>
        </div>
        <div>
          <span className="rate-label">Обратный курс</span>
          <strong>
            {reverseAmount === null
              ? "—"
              : `${enteredAmountFormat.format(reverseAmount)} ${to} = ${amountFormat.format(reverseAmount * reverseMultiplier)} ${from}`}
          </strong>
        </div>
      </div>
    </section>
  );
}
