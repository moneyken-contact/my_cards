"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type CardId = "alfa" | "belarusbank" | "cash";
type BankId = Exclude<CardId, "cash">;
type Currency = "BYN" | "RUB" | "USD";
type QuoteCurrency = Exclude<Currency, "BYN">;
type Page = "wallet" | "converter" | "savings";
type CardBalance = { id: CardId; name: string; shortName: string; balance: number };
type Rate = { rubPerByn: number; shortLabel: string };
type UsdRate = { usdPerByn: number; shortLabel: string };
type RateBundle = { alfa: Rate; mir: Rate; usd: UsdRate; degraded: boolean; usdDegraded: boolean; updatedAt: string };
type ExchangeRecord = {
  id: string;
  createdAt: string;
  from: Currency;
  to: Currency;
  amount: number;
  result: number;
  rate: number;
};

declare global {
  interface Window {
    Telegram?: { WebApp?: { ready: () => void; expand: () => void; initData?: string; initDataUnsafe?: { user?: { id?: number | string } }; setHeaderColor?: (color: string) => void; setBackgroundColor?: (color: string) => void; HapticFeedback?: { impactOccurred: (style: "light" | "medium") => void } } };
  }
}

const DEFAULT_CARDS: CardBalance[] = [
  { id: "alfa", name: "Альфа‑Банк", shortName: "А", balance: 0 },
  { id: "belarusbank", name: "Беларусбанк", shortName: "ББ", balance: 0 },
  { id: "cash", name: "Наличные", shortName: "Н", balance: 0 },
];
const DEFAULT_RATES: Record<BankId, Rate> = {
  alfa: { rubPerByn: 27.55, shortLabel: "Альфа • сохранённый" },
  belarusbank: { rubPerByn: 27.55, shortLabel: "Мир • сохранённый" },
};
const DEFAULT_USD_RATE: UsdRate = { usdPerByn: 0.3255, shortLabel: "Сохранённый курс" };
const STORAGE_PREFIX = "my-cards-v4";
const HISTORY_PREFIX = "exchange-history-v2";
const SAVINGS_PREFIX = "savings-v2";
const DEVICE_ID_KEY = "my-cards-device-id-v1";
const LEGACY_KEYS = ["my-cards-v3", "my-cards-v2", "my-cards-v1", "exchange-history-v1"];
const DAILY_SAVING = 2;
const SAVINGS_START_DATE = "2026-08-22";
const INITIAL_SAVED_DAYS = ["2026-08-22", "2026-08-23"];
const INITIAL_SAVING_BALANCE = 4;

function safeNumber(value: unknown, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function positiveRate(value: unknown, fallback: number) {
  const numeric = safeNumber(value, fallback);
  return numeric > 0 ? numeric : fallback;
}

function normalizeRate(value: unknown, fallback: Rate): Rate {
  if (!value || typeof value !== "object") return fallback;
  const candidate = value as Partial<Rate>;
  return {
    rubPerByn: positiveRate(candidate.rubPerByn, fallback.rubPerByn),
    shortLabel: typeof candidate.shortLabel === "string" && candidate.shortLabel.trim()
      ? candidate.shortLabel
      : fallback.shortLabel,
  };
}

function normalizeUsdRate(value: unknown): UsdRate {
  if (!value || typeof value !== "object") return DEFAULT_USD_RATE;
  const candidate = value as Partial<UsdRate>;
  return {
    usdPerByn: positiveRate(candidate.usdPerByn, DEFAULT_USD_RATE.usdPerByn),
    shortLabel: typeof candidate.shortLabel === "string" && candidate.shortLabel.trim()
      ? candidate.shortLabel
      : DEFAULT_USD_RATE.shortLabel,
  };
}

function storageScope() {
  const telegramId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
  if (telegramId !== undefined && telegramId !== null && String(telegramId).trim()) {
    return `telegram-${String(telegramId)}`;
  }

  let deviceId = window.localStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return `device-${deviceId}`;
}

function money(value: number, currency: Currency) {
  const formatted = new Intl.NumberFormat("ru-BY", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(safeNumber(value));
  if (currency === "USD") return `$${formatted}`;
  return `${formatted} ${currency === "BYN" ? "Br" : "₽"}`;
}

function currencySymbol(currency: Currency) {
  return currency === "BYN" ? "Br" : currency === "RUB" ? "₽" : "$";
}

function rateText(rate: number, currency: QuoteCurrency) {
  return `1 Br = ${rate.toFixed(currency === "USD" ? 4 : 2)} ${currencySymbol(currency)}`;
}

function parseAmount(value: string) {
  return Number(value.replace(/\s/g, "").replace(",", "."));
}

function historyDate(value: string) {
  return new Intl.DateTimeFormat("ru-BY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function usd(value: number) {
  return `$${new Intl.NumberFormat("ru-BY", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(safeNumber(value))}`;
}

function dayKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function monthDays(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const mondayOffset = (first.getDay() + 6) % 7;
  return [
    ...Array.from({ length: mondayOffset }, () => null),
    ...Array.from({ length: count }, (_, index) => new Date(date.getFullYear(), date.getMonth(), index + 1)),
  ];
}

function currentWeek(date: Date) {
  const mondayOffset = (date.getDay() + 6) % 7;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const item = new Date(monday);
    item.setDate(monday.getDate() + index);
    return item.getMonth() === date.getMonth() ? item : null;
  });
}

export default function Dashboard() {
  const [page, setPage] = useState<Page>("wallet");
  const [cards, setCards] = useState(DEFAULT_CARDS);
  const [rates, setRates] = useState(DEFAULT_RATES);
  const [usdRate, setUsdRate] = useState(DEFAULT_USD_RATE);
  const [rateLoading, setRateLoading] = useState(true);
  const [rateOffline, setRateOffline] = useState(false);
  const [usdRateOffline, setUsdRateOffline] = useState(false);
  const [markup, setMarkup] = useState(0);
  const [editing, setEditing] = useState<CardId | null>(null);
  const [draft, setDraft] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [converterAmount, setConverterAmount] = useState("");
  const [fromCurrency, setFromCurrency] = useState<Currency>("BYN");
  const [quoteCurrency, setQuoteCurrency] = useState<QuoteCurrency>("RUB");
  const [history, setHistory] = useState<ExchangeRecord[]>([]);
  const [savingBalance, setSavingBalance] = useState(INITIAL_SAVING_BALANCE);
  const [savedDays, setSavedDays] = useState<string[]>(INITIAL_SAVED_DAYS);
  const [extraAmount, setExtraAmount] = useState("");
  const [countAhead, setCountAhead] = useState(false);
  const [deductAmount, setDeductAmount] = useState("");
  const [savingsNotice, setSavingsNotice] = useState("");
  const [reminderStatus, setReminderStatus] = useState<"idle" | "active" | "unavailable">("idle");
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const storageKey = useRef("");
  const historyKey = useRef("");
  const savingsKey = useRef("");

  useEffect(() => {
    try {
      const scope = storageScope();
      storageKey.current = `${STORAGE_PREFIX}:${scope}`;
      historyKey.current = `${HISTORY_PREFIX}:${scope}`;
      savingsKey.current = `${SAVINGS_PREFIX}:${scope}`;
      const saved = JSON.parse(window.localStorage.getItem(storageKey.current) || "{}");
      if (Array.isArray(saved.cards)) {
        setCards(DEFAULT_CARDS.map((card) => {
          const savedCard = saved.cards.find((item: Partial<CardBalance>) => item.id === card.id);
          return savedCard && Number.isFinite(Number(savedCard.balance))
            ? { ...card, balance: Math.max(0, Number(savedCard.balance)) }
            : card;
        }));
      }
      if (Number.isFinite(Number(saved.markup))) setMarkup(Math.min(20, Math.max(0, Number(saved.markup))));

      const savedHistory = JSON.parse(window.localStorage.getItem(historyKey.current) || "[]");
      if (Array.isArray(savedHistory)) setHistory(savedHistory.slice(0, 5));

      const storedSavings = window.localStorage.getItem(savingsKey.current);
      const savedSavings = JSON.parse(storedSavings || "{}");
      if (storedSavings && Number.isFinite(Number(savedSavings.balance))) setSavingBalance(Math.max(0, Number(savedSavings.balance)));
      if (storedSavings && Array.isArray(savedSavings.savedDays)) {
        setSavedDays(savedSavings.savedDays.filter((value: unknown) => typeof value === "string"));
      }

      // Previous versions used shared WebView keys. They are intentionally not
      // migrated because another Telegram account could otherwise inherit them.
      LEGACY_KEYS.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      if (storageKey.current) window.localStorage.removeItem(storageKey.current);
      if (historyKey.current) window.localStorage.removeItem(historyKey.current);
      if (savingsKey.current) window.localStorage.removeItem(savingsKey.current);
    }

    const webApp = window.Telegram?.WebApp;
    webApp?.ready();
    webApp?.expand();
    webApp?.setHeaderColor?.("#0d1017");
    webApp?.setBackgroundColor?.("#0d1017");
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/rates", { cache: "no-store" }).then((response) => {
      if (!response.ok) throw new Error("rates unavailable");
      return response.json() as Promise<RateBundle>;
    }).then((data) => {
      if (cancelled) return;
      const alfa = normalizeRate(data.alfa, DEFAULT_RATES.alfa);
      const belarusbank = normalizeRate(data.mir, DEFAULT_RATES.belarusbank);
      const usd = normalizeUsdRate(data.usd);
      setRates({ alfa, belarusbank });
      setUsdRate(usd);
      setUsdRateOffline(Boolean(data.usdDegraded)
        || usd.usdPerByn === DEFAULT_USD_RATE.usdPerByn && data.usd?.usdPerByn !== DEFAULT_USD_RATE.usdPerByn);
      setRateOffline(Boolean(data.degraded)
        || alfa.rubPerByn === DEFAULT_RATES.alfa.rubPerByn && data.alfa?.rubPerByn !== DEFAULT_RATES.alfa.rubPerByn
        || belarusbank.rubPerByn === DEFAULT_RATES.belarusbank.rubPerByn && data.mir?.rubPerByn !== DEFAULT_RATES.belarusbank.rubPerByn);
    }).catch(() => {
      if (!cancelled) {
        setRateOffline(true);
        setUsdRateOffline(true);
      }
    }).finally(() => !cancelled && setRateLoading(false));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (mounted && storageKey.current) window.localStorage.setItem(storageKey.current, JSON.stringify({ cards, markup }));
  }, [cards, markup, mounted]);

  useEffect(() => {
    if (mounted && savingsKey.current) {
      window.localStorage.setItem(savingsKey.current, JSON.stringify({ balance: savingBalance, savedDays }));
    }
  }, [savingBalance, savedDays, mounted]);

  useEffect(() => {
    if (!mounted) return;
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) {
      setReminderStatus("unavailable");
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      fetch("/api/savings-reminder", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData, savedDays }),
        signal: controller.signal,
      }).then((response) => {
        setReminderStatus(response.ok ? "active" : "unavailable");
      }).catch(() => setReminderStatus("unavailable"));
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [mounted, savedDays]);

  const effectiveRate = (id: CardId) => {
    const bankId: BankId = id === "cash" ? "alfa" : id;
    const baseRate = positiveRate(rates[bankId]?.rubPerByn, DEFAULT_RATES[bankId].rubPerByn);
    const safeMarkup = Math.min(20, Math.max(0, safeNumber(markup)));
    return baseRate * (1 - safeMarkup / 100);
  };
  const totalByn = useMemo(() => cards.reduce((sum, card) => sum + card.balance, 0), [cards]);
  const totalRub = useMemo(() => cards.reduce((sum, card) => sum + card.balance * effectiveRate(card.id), 0), [cards, rates, markup]);
  const alfaRate = positiveRate(rates.alfa?.rubPerByn, DEFAULT_RATES.alfa.rubPerByn);
  const selectedRate = quoteCurrency === "RUB" ? alfaRate : usdRate.usdPerByn;
  const selectedRateOffline = quoteCurrency === "RUB" ? rateOffline : usdRateOffline;
  const selectedRateSource = quoteCurrency === "RUB" ? "Альфа‑Банк" : usdRate.shortLabel;
  const toCurrency: Currency = fromCurrency === "BYN" ? quoteCurrency : "BYN";
  const numericConverterAmount = parseAmount(converterAmount);
  const converterResult = Number.isFinite(numericConverterAmount) && numericConverterAmount > 0
    ? fromCurrency === "BYN" ? numericConverterAmount * selectedRate : numericConverterAmount / selectedRate
    : 0;
  const today = mounted ? startOfDay(new Date()) : null;
  const todayKey = today ? dayKey(today) : "";
  const todaySaved = Boolean(todayKey && savedDays.includes(todayKey));
  const calendarDays = today ? (calendarExpanded ? monthDays(today) : currentWeek(today)) : [];
  const savedThisMonth = today
    ? savedDays.filter((value) => value.startsWith(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-`)).length
    : 0;

  function openEditor(card: CardBalance) {
    setEditing(card.id);
    setDraft(card.balance ? String(card.balance).replace(".", ",") : "");
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function saveBalance() {
    if (!editing) return;
    const value = parseAmount(draft);
    if (!Number.isFinite(value) || value < 0) return;
    setCards((current) => current.map((card) => card.id === editing ? { ...card, balance: value } : card));
    setEditing(null);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  function switchCurrency() {
    setFromCurrency((current) => current === "BYN" ? quoteCurrency : "BYN");
    setConverterAmount("");
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function selectQuoteCurrency(currency: QuoteCurrency) {
    if (currency === quoteCurrency) return;
    setQuoteCurrency(currency);
    setFromCurrency((current) => current === "BYN" ? current : currency);
    setConverterAmount("");
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function saveExchange() {
    if (!Number.isFinite(numericConverterAmount) || numericConverterAmount <= 0 || converterResult <= 0) return;
    const record: ExchangeRecord = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      createdAt: new Date().toISOString(),
      from: fromCurrency,
      to: toCurrency,
      amount: numericConverterAmount,
      result: converterResult,
      rate: selectedRate,
    };
    const nextHistory = [record, ...history].slice(0, 5);
    setHistory(nextHistory);
    if (historyKey.current) window.localStorage.setItem(historyKey.current, JSON.stringify(nextHistory));
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  function markToday() {
    if (!todayKey || todaySaved) return;
    setSavedDays((current) => [...new Set([...current, todayKey])].sort());
    setSavingBalance((current) => current + DAILY_SAVING);
    setSavingsNotice("Сегодняшние $2 добавлены в накопления");
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  function addExtraSaving() {
    const amount = parseAmount(extraAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !today) {
      setSavingsNotice("Введите сумму больше нуля");
      return;
    }

    let daysCovered = 0;
    if (countAhead) {
      const availableDays = Math.floor(amount / DAILY_SAVING);
      const nextDays = new Set(savedDays);
      const cursor = new Date(today);
      while (daysCovered < availableDays) {
        const key = dayKey(cursor);
        if (!nextDays.has(key)) {
          nextDays.add(key);
          daysCovered += 1;
        }
        cursor.setDate(cursor.getDate() + 1);
      }
      setSavedDays([...nextDays].sort());
    }

    setSavingBalance((current) => current + amount);
    setExtraAmount("");
    setSavingsNotice(countAhead
      ? `Добавлено ${usd(amount)} · авансом засчитано дней: ${daysCovered}`
      : `В накопления добавлено ${usd(amount)}`);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  function deductSaving() {
    const amount = parseAmount(deductAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setSavingsNotice("Введите сумму больше нуля");
      return;
    }
    if (amount > savingBalance) {
      setSavingsNotice("Нельзя вычесть больше текущего баланса");
      return;
    }

    setSavingBalance((current) => Math.max(0, current - amount));
    setDeductAmount("");
    setSavingsNotice(`Из накоплений вычтено ${usd(amount)}`);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  function calendarDayClass(date: Date) {
    if (!today) return "";
    const key = dayKey(date);
    if (savedDays.includes(key)) return "saved";
    if (key < SAVINGS_START_DATE) return "before-start";
    if (date > today) return "future";
    return "missed";
  }

  function changePage(nextPage: Page) {
    if (nextPage === page) return;
    setPage(nextPage);
    setEditing(null);
    setShowSettings(false);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLElement>) {
    if (touchStartX.current === null) return;
    const distance = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(distance) < 65) return;
    if (distance < 0 && page === "wallet") changePage("converter");
    else if (distance < 0 && page === "converter") changePage("savings");
    else if (distance > 0 && page === "savings") changePage("converter");
    else if (distance > 0 && page === "converter") changePage("wallet");
  }

  return <main
    className="app-shell"
    onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; }}
    onTouchEnd={handleTouchEnd}
  >
    <div className="ambient ambient-blue" /><div className="ambient ambient-red" /><div className="ambient ambient-green" />

    <section className={`page-stage stage-${page}`}>
    <div className={`page-view page-wallet ${page === "wallet" ? "active" : ""}`} aria-hidden={page !== "wallet"} inert={page !== "wallet"}>
      <header className="topbar"><div><p className="eyebrow">Личный кошелёк</p><h1>Мои деньги</h1></div><button className="icon-button" onClick={() => setShowSettings(true)} aria-label="Настроить поправку"><span className="gear">⚙</span></button></header>
      <section className="summary"><div className="summary-head"><span>Всего доступно</span><span className={`live-pill ${rateOffline ? "offline" : ""}`}><i />{rateLoading ? "Обновляем курсы" : rateOffline ? "Есть резервный курс" : "Курсы актуальны"}</span></div><strong>{money(totalByn, "BYN")}</strong><div className="rub-total">≈ {money(totalRub, "RUB")}</div><div className="summary-note">Карты и наличные считаются по выбранному для них курсу</div></section>
      <section className="cards-section"><div className="section-title"><h2>Карты и наличные</h2><span>Нажмите, чтобы обновить</span></div><div className="card-list">{cards.map((card) => <button key={card.id} className={`bank-card ${card.id}`} onClick={() => openEditor(card)}><span className="card-shine" /><span className="bank-row"><span className="bank-mark">{card.shortName}</span><span className="bank-name">{card.name}</span><span className="edit-mark">↗</span></span><span className="balance-label">{card.id === "cash" ? "Сумма наличными" : "Доступный баланс"}</span><strong>{money(card.balance, "BYN")}</strong><span className="card-rub">≈ {money(card.balance * effectiveRate(card.id), "RUB")}</span><span className="card-rate"><span>1 Br = {effectiveRate(card.id).toFixed(2)} ₽</span><span>{card.id === "cash" ? "Курс Альфа‑Банка" : rates[card.id].shortLabel}</span></span></button>)}</div></section>
      <section className="notice"><span className="notice-icon">i</span><p>Расчёт ориентировочный. Фактический курс фиксируется банком или платёжной системой при обработке операции и может немного отличаться.</p></section><footer>Балансы хранятся только на этом устройстве</footer>
    </div>
    <div className={`page-view page-converter ${page === "converter" ? "active" : ""}`} aria-hidden={page !== "converter"} inert={page !== "converter"}>
      <header className="converter-header"><p className="eyebrow">BYN • RUB • USD</p><h1>Конвертер</h1><p>Переводите белорусские рубли в российские рубли или доллары и обратно.</p></header>
      <section className="converter-card">
        <div className="currency-picker" role="group" aria-label="Выберите валюту"><button className={quoteCurrency === "RUB" ? "active" : ""} onClick={() => selectQuoteCurrency("RUB")} aria-pressed={quoteCurrency === "RUB"}><span>₽</span>Рубли</button><button className={quoteCurrency === "USD" ? "active" : ""} onClick={() => selectQuoteCurrency("USD")} aria-pressed={quoteCurrency === "USD"}><span>$</span>Доллары</button></div>
        <div className="converter-rate"><span>Текущий курс</span><strong>{rateText(selectedRate, quoteCurrency)}</strong><span className={`rate-status ${selectedRateOffline ? "offline" : ""}`}>{rateLoading ? "Обновляем" : selectedRateOffline ? "Резервный курс" : selectedRateSource}</span></div>
        <label className="converter-field"><span>У меня есть</span><div><input inputMode="decimal" autoComplete="off" value={converterAmount} onChange={(event) => setConverterAmount(event.target.value)} placeholder="0,00" aria-label={`Сумма в ${fromCurrency}`} /><b>{currencySymbol(fromCurrency)}</b></div></label>
        <button className="swap-button" onClick={switchCurrency} aria-label="Поменять валюты местами">⇅</button>
        <div className="converter-field result-field"><span>Я получу</span><div><strong>{money(converterResult, toCurrency)}</strong></div></div>
        <button className="primary-button converter-action" onClick={saveExchange} disabled={!converterResult}>Рассчитать и добавить в историю</button>
        <p className="converter-note">Введённая сумма не сохраняется и будет пустой при следующем открытии.</p>
      </section>
      <section className="history-section"><div className="section-title"><div><p className="eyebrow">Последние операции</p><h2>История обмена</h2></div><span>{history.length} из 5</span></div>{history.length ? <div className="history-list">{history.map((item) => { const quote: QuoteCurrency = item.from === "USD" || item.to === "USD" ? "USD" : "RUB"; return <article className="history-item" key={item.id}><div className="history-icon">↗</div><div><strong>{money(item.amount, item.from)} → {money(item.result, item.to)}</strong><span>{historyDate(item.createdAt)}</span></div><small>{rateText(item.rate, quote)}</small></article>; })}</div> : <div className="history-empty"><span>↗</span><strong>История пока пуста</strong><p>Выполните расчёт — здесь сохранятся пять последних обменов.</p></div>}</section>
      <footer>История хранится только на этом устройстве</footer>
    </div>
    <div className={`page-view page-savings ${page === "savings" ? "active" : ""}`} aria-hidden={page !== "savings"} inert={page !== "savings"}>
      <header className="converter-header savings-header"><p className="eyebrow">Ежедневная привычка</p><h1>Накопления</h1><p>Откладывайте по {usd(DAILY_SAVING)} каждый день и следите за прогрессом.</p></header>

      <section className="savings-card" aria-label="Баланс накоплений">
        <span className="glass-orb glass-orb-one" /><span className="glass-orb glass-orb-two" />
        <div className="savings-card-top"><span>Накопительный счёт</span><span className="contactless">)))</span></div>
        <span className="balance-label">Общий баланс</span>
        <strong>{usd(savingBalance)}</strong>
        <div className="savings-card-meta"><span>{savedDays.length} дней накоплено</span><span>{usd(DAILY_SAVING)} / день</span></div>
        <div className="visa-wordmark">VISA</div>
      </section>

      <section className={`calendar-card ${calendarExpanded ? "expanded" : ""}`}>
        <button className="calendar-head" onClick={() => setCalendarExpanded((current) => !current)} aria-expanded={calendarExpanded}>
          <div><p className="eyebrow">Трекер месяца</p><h2>{today ? new Intl.DateTimeFormat("ru-BY", { month: "long", year: "numeric" }).format(today) : "Текущий месяц"}</h2></div>
          <span>{calendarExpanded ? "Свернуть" : "Открыть полностью"} <b>⌄</b></span>
        </button>
        <div className="calendar-weekdays" aria-hidden="true">{["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid">
          {calendarDays.map((date, index) => date
            ? <div
              className={`calendar-day ${calendarDayClass(date)} ${dayKey(date) === todayKey ? "today" : ""}`}
              key={dayKey(date)}
              aria-label={new Intl.DateTimeFormat("ru-BY", { day: "numeric", month: "long" }).format(date)}
            ><span>{date.getDate()}</span></div>
            : <div className="calendar-day empty" key={`empty-${index}`} />)}
        </div>
        <div className="calendar-legend"><span><i className="saved" />Отложено</span><span><i className="missed" />Пропущено</span><span><i className="before-start" />До старта</span><span><i className="future" />Впереди</span></div>
        <div className="today-saving-row"><div><span>Сегодня</span><strong>{todaySaved ? "Взнос уже засчитан" : `Пора отложить ${usd(DAILY_SAVING)}`}</strong></div><button onClick={markToday} disabled={todaySaved}>{todaySaved ? "Готово ✓" : `+${usd(DAILY_SAVING)}`}</button></div>
        <p className="month-progress">В этом месяце отмечено дней: <strong>{savedThisMonth}</strong></p>
        <div className="reminder-row"><span className="reminder-bell">●</span><div><strong>Напоминание в 20:00</strong><small>{reminderStatus === "active" ? "Активно · только если за день не отложено $2" : reminderStatus === "unavailable" ? "Активируется при открытии внутри Telegram" : "Подключаем уведомления…"}</small></div></div>
      </section>

      <section className="savings-form glass-panel">
        <div className="form-title"><span className="form-icon plus">+</span><div><p className="eyebrow">Внести больше</p><h2>Дополнительные пополнения</h2></div></div>
        <label className="savings-amount"><span>Сумма в долларах</span><div><b>$</b><input inputMode="decimal" autoComplete="off" value={extraAmount} onChange={(event) => setExtraAmount(event.target.value)} placeholder="0,00" /></div></label>
        <label className="advance-check"><input type="checkbox" checked={countAhead} onChange={(event) => setCountAhead(event.target.checked)} /><span className="checkmark">✓</span><span><strong>Засчитать авансом</strong><small>Каждые полные $2 отметят один будущий день. Остаток останется в общем балансе.</small></span></label>
        <button className="primary-button savings-add-button" onClick={addExtraSaving}>Добавить в накопления</button>
      </section>

      <section className="savings-form glass-panel deduct-panel">
        <div className="form-title"><span className="form-icon minus">−</span><div><p className="eyebrow">Расход из копилки</p><h2>Вычесть</h2></div></div>
        <p className="form-copy">Укажите сумму, которую потратили из накоплений.</p>
        <label className="savings-amount"><span>Сумма в долларах</span><div><b>$</b><input inputMode="decimal" autoComplete="off" value={deductAmount} onChange={(event) => setDeductAmount(event.target.value)} placeholder="0,00" /></div></label>
        <button className="danger-button" onClick={deductSaving}>Вычесть из баланса</button>
      </section>

      <p className="savings-notice" aria-live="polite">{savingsNotice}</p>
      <footer>Накопления хранятся только на этом устройстве</footer>
    </div>
    </section>

    <nav className={`bottom-nav nav-${page}`} aria-label="Разделы приложения"><button className={page === "wallet" ? "active" : ""} onClick={() => changePage("wallet")} aria-current={page === "wallet" ? "page" : undefined}><span>▣</span>Карты</button><button className={page === "converter" ? "active" : ""} onClick={() => changePage("converter")} aria-current={page === "converter" ? "page" : undefined}><span>⇄</span>Конвертер</button><button className={page === "savings" ? "active" : ""} onClick={() => changePage("savings")} aria-current={page === "savings" ? "page" : undefined}><span>◈</span>Накопления</button></nav>

    {editing && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">{cards.find((card) => card.id === editing)?.name}</p><h2>Обновить баланс</h2><label className="amount-input"><span>Сумма в BYN</span><div><input autoFocus inputMode="decimal" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveBalance()} placeholder="0,00" /><b>Br</b></div></label><div className="preview-line">В рублях: <strong>≈ {money((parseAmount(draft) || 0) * effectiveRate(editing), "RUB")}</strong></div><button className="primary-button" onClick={saveBalance}>Сохранить баланс</button><button className="text-button" onClick={() => setEditing(null)}>Отмена</button></section></div>}
    {showSettings && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowSettings(false)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">Точность расчёта</p><h2>Поправка к курсам</h2><p className="sheet-copy">Если фактическое списание менее выгодное, укажите разницу. Поправка применяется ко всем балансам в кошельке.</p><label className="amount-input compact"><span>Поправка</span><div><input inputMode="decimal" value={String(markup).replace(".", ",")} onChange={(event) => { const value = parseAmount(event.target.value); if (Number.isFinite(value) && value >= 0 && value <= 20) setMarkup(value); }} /><b>%</b></div></label><div className="preview-line">Альфа: <strong>1 Br = {effectiveRate("alfa").toFixed(2)} ₽</strong></div><div className="preview-line">Мир: <strong>1 Br = {effectiveRate("belarusbank").toFixed(2)} ₽</strong></div><button className="primary-button" onClick={() => setShowSettings(false)}>Готово</button></section></div>}
  </main>;
}
