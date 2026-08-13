"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type CardId = "alfa" | "belarusbank" | "cash";
type BankId = Exclude<CardId, "cash">;
type Currency = "BYN" | "RUB";
type Page = "wallet" | "converter";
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
    Telegram?: { WebApp?: { ready: () => void; expand: () => void; setHeaderColor?: (color: string) => void; setBackgroundColor?: (color: string) => void; HapticFeedback?: { impactOccurred: (style: "light" | "medium") => void } } };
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
const STORAGE_KEY = "my-cards-v3";
const HISTORY_KEY = "exchange-history-v1";

function money(value: number, currency: Currency) {
  return `${new Intl.NumberFormat("ru-BY", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} ${currency === "BYN" ? "Br" : "₽"}`;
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

  useEffect(() => {
    try {
      const saved = JSON.parse(
        window.localStorage.getItem(STORAGE_KEY)
          || window.localStorage.getItem("my-cards-v2")
          || window.localStorage.getItem("my-cards-v1")
          || "{}",
      );
      if (Array.isArray(saved.cards)) {
        setCards(DEFAULT_CARDS.map((card) => {
          const savedCard = saved.cards.find((item: Partial<CardBalance>) => item.id === card.id);
          return savedCard && Number.isFinite(Number(savedCard.balance))
            ? { ...card, balance: Math.max(0, Number(savedCard.balance)) }
            : card;
        }));
      }
      if (saved.cards && !Array.isArray(saved.cards)) {
        setCards((current) => current.map((card) => ({
          ...card,
          balance: Number(saved.cards[card.id === "belarusbank" ? "bb" : card.id]) || 0,
        })));
      }
      if (saved.rates) setRates((current) => ({ ...current, ...saved.rates }));
      if (Number.isFinite(saved.markup)) setMarkup(saved.markup);

      const savedHistory = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]");
      if (Array.isArray(savedHistory)) setHistory(savedHistory.slice(0, 5));
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(HISTORY_KEY);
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
      setRates({ alfa: data.alfa, belarusbank: data.mir });
      setRateOffline(data.degraded);
    }).catch(() => !cancelled && setRateOffline(true)).finally(() => !cancelled && setRateLoading(false));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (mounted) window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ cards, rates, markup }));
  }, [cards, rates, markup, mounted]);

  const effectiveRate = (id: CardId) => rates[id === "cash" ? "alfa" : id].rubPerByn * (1 - markup / 100);
  const totalByn = useMemo(() => cards.reduce((sum, card) => sum + card.balance, 0), [cards]);
  const totalRub = useMemo(() => cards.reduce((sum, card) => sum + card.balance * effectiveRate(card.id), 0), [cards, rates, markup]);
  const alfaRate = rates.alfa.rubPerByn;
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
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  function changePage(nextPage: Page) {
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
    if (distance > 0 && page === "converter") changePage("wallet");
  }

  return <main
    className="app-shell"
    onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; }}
    onTouchEnd={handleTouchEnd}
  >
    <div className="ambient ambient-blue" /><div className="ambient ambient-red" /><div className="ambient ambient-green" />

    {page === "wallet" ? <div className="page-view page-wallet" key="wallet">
      <header className="topbar"><div><p className="eyebrow">Личный кошелёк</p><h1>Мои деньги</h1></div><button className="icon-button" onClick={() => setShowSettings(true)} aria-label="Настроить поправку"><span className="gear">⚙</span></button></header>
      <section className="summary"><div className="summary-head"><span>Всего доступно</span><span className={`live-pill ${rateOffline ? "offline" : ""}`}><i />{rateLoading ? "Обновляем курсы" : rateOffline ? "Есть резервный курс" : "Курсы актуальны"}</span></div><strong>{money(totalByn, "BYN")}</strong><div className="rub-total">≈ {money(totalRub, "RUB")}</div><div className="summary-note">Карты и наличные считаются по выбранному для них курсу</div></section>
      <section className="cards-section"><div className="section-title"><h2>Карты и наличные</h2><span>Нажмите, чтобы обновить</span></div><div className="card-list">{cards.map((card) => <button key={card.id} className={`bank-card ${card.id}`} onClick={() => openEditor(card)}><span className="card-shine" /><span className="bank-row"><span className="bank-mark">{card.shortName}</span><span className="bank-name">{card.name}</span><span className="edit-mark">↗</span></span><span className="balance-label">{card.id === "cash" ? "Сумма наличными" : "Доступный баланс"}</span><strong>{money(card.balance, "BYN")}</strong><span className="card-rub">≈ {money(card.balance * effectiveRate(card.id), "RUB")}</span><span className="card-rate"><span>1 Br = {effectiveRate(card.id).toFixed(2)} ₽</span><span>{card.id === "cash" ? "Курс Альфа‑Банка" : rates[card.id].shortLabel}</span></span></button>)}</div></section>
      <section className="notice"><span className="notice-icon">i</span><p>Расчёт ориентировочный. Фактический курс фиксируется банком или платёжной системой при обработке операции и может немного отличаться.</p></section><footer>Балансы хранятся только на этом устройстве</footer>
    </div> : <div className="page-view page-converter" key="converter">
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

    <nav className="bottom-nav" aria-label="Разделы приложения"><button className={page === "wallet" ? "active" : ""} onClick={() => changePage("wallet")} aria-current={page === "wallet" ? "page" : undefined}><span>▣</span>Кошелёк</button><button className={page === "converter" ? "active" : ""} onClick={() => changePage("converter")} aria-current={page === "converter" ? "page" : undefined}><span>⇄</span>Конвертер</button></nav>

    {editing && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">{cards.find((card) => card.id === editing)?.name}</p><h2>Обновить баланс</h2><label className="amount-input"><span>Сумма в BYN</span><div><input autoFocus inputMode="decimal" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveBalance()} placeholder="0,00" /><b>Br</b></div></label><div className="preview-line">В рублях: <strong>≈ {money((parseAmount(draft) || 0) * effectiveRate(editing), "RUB")}</strong></div><button className="primary-button" onClick={saveBalance}>Сохранить баланс</button><button className="text-button" onClick={() => setEditing(null)}>Отмена</button></section></div>}
    {showSettings && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowSettings(false)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">Точность расчёта</p><h2>Поправка к курсам</h2><p className="sheet-copy">Если фактическое списание менее выгодное, укажите разницу. Поправка применяется ко всем балансам в кошельке.</p><label className="amount-input compact"><span>Поправка</span><div><input inputMode="decimal" value={String(markup).replace(".", ",")} onChange={(event) => { const value = parseAmount(event.target.value); if (Number.isFinite(value) && value >= 0 && value <= 20) setMarkup(value); }} /><b>%</b></div></label><div className="preview-line">Альфа: <strong>1 Br = {effectiveRate("alfa").toFixed(2)} ₽</strong></div><div className="preview-line">Мир: <strong>1 Br = {effectiveRate("belarusbank").toFixed(2)} ₽</strong></div><button className="primary-button" onClick={() => setShowSettings(false)}>Готово</button></section></div>}
  </main>;
}
