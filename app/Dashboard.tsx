"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

type CardId = "alfa" | "belarusbank" | "cash";
type BankId = Exclude<CardId, "cash">;
type Currency = "BYN" | "RUB";
type Page = "wallet" | "converter";
type PageDirection = "page-forward" | "page-backward";
type CardBalance = { id: CardId; name: string; shortName: string; balance: number };
type Rate = { rubPerByn: number; shortLabel: string };
type RateBundle = { alfa: Rate; mir: Rate; degraded: boolean; updatedAt: string };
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
    Telegram?: { WebApp?: { ready: () => void; expand: () => void; initDataUnsafe?: { user?: { id?: number | string } }; setHeaderColor?: (color: string) => void; setBackgroundColor?: (color: string) => void; HapticFeedback?: { impactOccurred: (style: "light" | "medium") => void } } };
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
const STORAGE_PREFIX = "my-cards-v4";
const HISTORY_PREFIX = "exchange-history-v2";
const DEVICE_ID_KEY = "my-cards-device-id-v1";
const LEGACY_KEYS = ["my-cards-v3", "my-cards-v2", "my-cards-v1", "exchange-history-v1"];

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
  return `${new Intl.NumberFormat("ru-BY", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(safeNumber(value))} ${currency === "BYN" ? "Br" : "₽"}`;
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

export default function Dashboard() {
  const [page, setPage] = useState<Page>("wallet");
  const [pageDirection, setPageDirection] = useState<PageDirection>("page-forward");
  const [cards, setCards] = useState(DEFAULT_CARDS);
  const [rates, setRates] = useState(DEFAULT_RATES);
  const [rateLoading, setRateLoading] = useState(true);
  const [rateOffline, setRateOffline] = useState(false);
  const [markup, setMarkup] = useState(0);
  const [editing, setEditing] = useState<CardId | null>(null);
  const [draft, setDraft] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [converterAmount, setConverterAmount] = useState("");
  const [fromCurrency, setFromCurrency] = useState<Currency>("BYN");
  const [history, setHistory] = useState<ExchangeRecord[]>([]);
  const touchStartX = useRef<number | null>(null);
  const storageKey = useRef("");
  const historyKey = useRef("");

  useEffect(() => {
    try {
      const scope = storageScope();
      storageKey.current = `${STORAGE_PREFIX}:${scope}`;
      historyKey.current = `${HISTORY_PREFIX}:${scope}`;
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

      // Previous versions used shared WebView keys. They are intentionally not
      // migrated because another Telegram account could otherwise inherit them.
      LEGACY_KEYS.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      if (storageKey.current) window.localStorage.removeItem(storageKey.current);
      if (historyKey.current) window.localStorage.removeItem(historyKey.current);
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
      setRates({ alfa, belarusbank });
      setRateOffline(Boolean(data.degraded)
        || alfa.rubPerByn === DEFAULT_RATES.alfa.rubPerByn && data.alfa?.rubPerByn !== DEFAULT_RATES.alfa.rubPerByn
        || belarusbank.rubPerByn === DEFAULT_RATES.belarusbank.rubPerByn && data.mir?.rubPerByn !== DEFAULT_RATES.belarusbank.rubPerByn);
    }).catch(() => !cancelled && setRateOffline(true)).finally(() => !cancelled && setRateLoading(false));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (mounted && storageKey.current) window.localStorage.setItem(storageKey.current, JSON.stringify({ cards, markup }));
  }, [cards, markup, mounted]);

  const effectiveRate = (id: CardId) => {
    const bankId: BankId = id === "cash" ? "alfa" : id;
    const baseRate = positiveRate(rates[bankId]?.rubPerByn, DEFAULT_RATES[bankId].rubPerByn);
    const safeMarkup = Math.min(20, Math.max(0, safeNumber(markup)));
    return baseRate * (1 - safeMarkup / 100);
  };
  const totalByn = useMemo(() => cards.reduce((sum, card) => sum + card.balance, 0), [cards]);
  const totalRub = useMemo(() => cards.reduce((sum, card) => sum + card.balance * effectiveRate(card.id), 0), [cards, rates, markup]);
  const alfaRate = positiveRate(rates.alfa?.rubPerByn, DEFAULT_RATES.alfa.rubPerByn);
  const toCurrency: Currency = fromCurrency === "BYN" ? "RUB" : "BYN";
  const numericConverterAmount = parseAmount(converterAmount);
  const converterResult = Number.isFinite(numericConverterAmount) && numericConverterAmount > 0
    ? fromCurrency === "BYN" ? numericConverterAmount * alfaRate : numericConverterAmount / alfaRate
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
    setFromCurrency((current) => current === "BYN" ? "RUB" : "BYN");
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
      rate: alfaRate,
    };
    const nextHistory = [record, ...history].slice(0, 5);
    setHistory(nextHistory);
    if (historyKey.current) window.localStorage.setItem(historyKey.current, JSON.stringify(nextHistory));
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  function changePage(nextPage: Page) {
    if (nextPage === page) return;

    const direction: PageDirection = nextPage === "converter" ? "page-forward" : "page-backward";
    const commitPageChange = () => {
      setPageDirection(direction);
      setPage(nextPage);
      setEditing(null);
      setShowSettings(false);
    };
    const transitionDocument = document as Document & {
      startViewTransition?: (update: () => void) => { finished: Promise<void> };
    };

    if (!transitionDocument.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      commitPageChange();
    } else {
      document.documentElement.dataset.pageDirection = direction;
      document.documentElement.classList.add("page-transitioning");
      const transition = transitionDocument.startViewTransition(() => flushSync(commitPageChange));
      transition.finished.finally(() => {
        delete document.documentElement.dataset.pageDirection;
        document.documentElement.classList.remove("page-transitioning");
      });
    }

    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLElement>) {
    if (touchStartX.current === null) return;
    const distance = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(distance) < 65) return;
    if (distance < 0 && page === "wallet") changePage("converter");
    if (distance > 0 && page === "converter") changePage("wallet");
  }

  return <main
    className="app-shell"
    onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; }}
    onTouchEnd={handleTouchEnd}
  >
    <div className="ambient ambient-blue" /><div className="ambient ambient-red" /><div className="ambient ambient-green" />

    <section className="page-stage">
    {page === "wallet" ? <div className={`page-view page-wallet ${pageDirection}`} key="wallet">
      <header className="topbar"><div><p className="eyebrow">Личный кошелёк</p><h1>Мои деньги</h1></div><button className="icon-button" onClick={() => setShowSettings(true)} aria-label="Настроить поправку"><span className="gear">⚙</span></button></header>
      <section className="summary"><div className="summary-head"><span>Всего доступно</span><span className={`live-pill ${rateOffline ? "offline" : ""}`}><i />{rateLoading ? "Обновляем курсы" : rateOffline ? "Есть резервный курс" : "Курсы актуальны"}</span></div><strong>{money(totalByn, "BYN")}</strong><div className="rub-total">≈ {money(totalRub, "RUB")}</div><div className="summary-note">Карты и наличные считаются по выбранному для них курсу</div></section>
      <section className="cards-section"><div className="section-title"><h2>Карты и наличные</h2><span>Нажмите, чтобы обновить</span></div><div className="card-list">{cards.map((card) => <button key={card.id} className={`bank-card ${card.id}`} onClick={() => openEditor(card)}><span className="card-shine" /><span className="bank-row"><span className="bank-mark">{card.shortName}</span><span className="bank-name">{card.name}</span><span className="edit-mark">↗</span></span><span className="balance-label">{card.id === "cash" ? "Сумма наличными" : "Доступный баланс"}</span><strong>{money(card.balance, "BYN")}</strong><span className="card-rub">≈ {money(card.balance * effectiveRate(card.id), "RUB")}</span><span className="card-rate"><span>1 Br = {effectiveRate(card.id).toFixed(2)} ₽</span><span>{card.id === "cash" ? "Курс Альфа‑Банка" : rates[card.id].shortLabel}</span></span></button>)}</div></section>
      <section className="notice"><span className="notice-icon">i</span><p>Расчёт ориентировочный. Фактический курс фиксируется банком или платёжной системой при обработке операции и может немного отличаться.</p></section><footer>Балансы хранятся только на этом устройстве</footer>
    </div> : <div className={`page-view page-converter ${pageDirection}`} key="converter">
      <header className="converter-header"><p className="eyebrow">Курс Альфа‑Банка</p><h1>Конвертер</h1><p>Переводите белорусские рубли в российские и обратно.</p></header>
      <section className="converter-card">
        <div className="converter-rate"><span>Текущий курс</span><strong>1 Br = {alfaRate.toFixed(2)} ₽</strong><span className={`rate-status ${rateOffline ? "offline" : ""}`}>{rateLoading ? "Обновляем" : rateOffline ? "Резервный курс" : "Альфа‑Банк"}</span></div>
        <label className="converter-field"><span>У меня есть</span><div><input inputMode="decimal" autoComplete="off" value={converterAmount} onChange={(event) => setConverterAmount(event.target.value)} placeholder="0,00" aria-label={`Сумма в ${fromCurrency}`} /><b>{fromCurrency === "BYN" ? "Br" : "₽"}</b></div></label>
        <button className="swap-button" onClick={switchCurrency} aria-label="Поменять валюты местами">⇅</button>
        <div className="converter-field result-field"><span>Я получу</span><div><strong>{money(converterResult, toCurrency)}</strong></div></div>
        <button className="primary-button converter-action" onClick={saveExchange} disabled={!converterResult}>Рассчитать и добавить в историю</button>
        <p className="converter-note">Введённая сумма не сохраняется и будет пустой при следующем открытии.</p>
      </section>
      <section className="history-section"><div className="section-title"><div><p className="eyebrow">Последние операции</p><h2>История обмена</h2></div><span>{history.length} из 5</span></div>{history.length ? <div className="history-list">{history.map((item) => <article className="history-item" key={item.id}><div className="history-icon">↗</div><div><strong>{money(item.amount, item.from)} → {money(item.result, item.to)}</strong><span>{historyDate(item.createdAt)}</span></div><small>1 Br = {item.rate.toFixed(2)} ₽</small></article>)}</div> : <div className="history-empty"><span>↗</span><strong>История пока пуста</strong><p>Выполните расчёт — здесь сохранятся пять последних обменов.</p></div>}</section>
      <footer>История хранится только на этом устройстве</footer>
    </div>}
    </section>

    <nav className={`bottom-nav nav-${page}`} aria-label="Разделы приложения"><button className={page === "wallet" ? "active" : ""} onClick={() => changePage("wallet")} aria-current={page === "wallet" ? "page" : undefined}><span>▣</span>Кошелёк</button><button className={page === "converter" ? "active" : ""} onClick={() => changePage("converter")} aria-current={page === "converter" ? "page" : undefined}><span>⇄</span>Конвертер</button></nav>

    {editing && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">{cards.find((card) => card.id === editing)?.name}</p><h2>Обновить баланс</h2><label className="amount-input"><span>Сумма в BYN</span><div><input autoFocus inputMode="decimal" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveBalance()} placeholder="0,00" /><b>Br</b></div></label><div className="preview-line">В рублях: <strong>≈ {money((parseAmount(draft) || 0) * effectiveRate(editing), "RUB")}</strong></div><button className="primary-button" onClick={saveBalance}>Сохранить баланс</button><button className="text-button" onClick={() => setEditing(null)}>Отмена</button></section></div>}
    {showSettings && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowSettings(false)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">Точность расчёта</p><h2>Поправка к курсам</h2><p className="sheet-copy">Если фактическое списание менее выгодное, укажите разницу. Поправка применяется ко всем балансам в кошельке.</p><label className="amount-input compact"><span>Поправка</span><div><input inputMode="decimal" value={String(markup).replace(".", ",")} onChange={(event) => { const value = parseAmount(event.target.value); if (Number.isFinite(value) && value >= 0 && value <= 20) setMarkup(value); }} /><b>%</b></div></label><div className="preview-line">Альфа: <strong>1 Br = {effectiveRate("alfa").toFixed(2)} ₽</strong></div><div className="preview-line">Мир: <strong>1 Br = {effectiveRate("belarusbank").toFixed(2)} ₽</strong></div><button className="primary-button" onClick={() => setShowSettings(false)}>Готово</button></section></div>}
  </main>;
}
