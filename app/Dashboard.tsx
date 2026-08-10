"use client";

import { useEffect, useMemo, useState } from "react";

type CardId = "alfa" | "belarusbank";
type CardBalance = { id: CardId; name: string; shortName: string; balance: number };
type Rate = { rubPerByn: number; shortLabel: string };
type RateBundle = { alfa: Rate; mir: Rate; degraded: boolean; updatedAt: string };

declare global {
  interface Window {
    Telegram?: { WebApp?: { ready: () => void; expand: () => void; setHeaderColor?: (color: string) => void; setBackgroundColor?: (color: string) => void; HapticFeedback?: { impactOccurred: (style: "light" | "medium") => void } } };
  }
}

const DEFAULT_CARDS: CardBalance[] = [
  { id: "alfa", name: "Альфа‑Банк", shortName: "А", balance: 0 },
  { id: "belarusbank", name: "Беларусбанк", shortName: "ББ", balance: 0 },
];
const DEFAULT_RATES: Record<CardId, Rate> = {
  alfa: { rubPerByn: 27.55, shortLabel: "Альфа • сохранённый" },
  belarusbank: { rubPerByn: 27.55, shortLabel: "Мир • сохранённый" },
};
const STORAGE_KEY = "my-cards-v2";

function money(value: number, currency: "BYN" | "RUB") {
  return `${new Intl.NumberFormat("ru-BY", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} ${currency === "BYN" ? "Br" : "₽"}`;
}

export default function Dashboard() {
  const [cards, setCards] = useState(DEFAULT_CARDS);
  const [rates, setRates] = useState(DEFAULT_RATES);
  const [rateLoading, setRateLoading] = useState(true);
  const [rateOffline, setRateOffline] = useState(false);
  const [markup, setMarkup] = useState(0);
  const [editing, setEditing] = useState<CardId | null>(null);
  const [draft, setDraft] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem("my-cards-v1") || "{}");
      if (Array.isArray(saved.cards) && saved.cards.length === 2) setCards(saved.cards);
      if (saved.cards && !Array.isArray(saved.cards)) setCards((current) => current.map((card) => ({ ...card, balance: Number(saved.cards[card.id === "belarusbank" ? "bb" : card.id]) || 0 })));
      if (saved.rates) setRates((current) => ({ ...current, ...saved.rates }));
      if (Number.isFinite(saved.markup)) setMarkup(saved.markup);
    } catch { window.localStorage.removeItem(STORAGE_KEY); }
    const webApp = window.Telegram?.WebApp;
    webApp?.ready(); webApp?.expand(); webApp?.setHeaderColor?.("#0d1017"); webApp?.setBackgroundColor?.("#0d1017");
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

  const effectiveRate = (id: CardId) => rates[id].rubPerByn * (1 - markup / 100);
  const totalByn = useMemo(() => cards.reduce((sum, card) => sum + card.balance, 0), [cards]);
  const totalRub = useMemo(() => cards.reduce((sum, card) => sum + card.balance * effectiveRate(card.id), 0), [cards, rates, markup]);

  function openEditor(card: CardBalance) {
    setEditing(card.id); setDraft(card.balance ? String(card.balance).replace(".", ",") : "");
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }
  function saveBalance() {
    if (!editing) return;
    const value = Number(draft.replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(value) || value < 0) return;
    setCards((current) => current.map((card) => card.id === editing ? { ...card, balance: value } : card));
    setEditing(null); window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  return <main className="app-shell">
    <div className="ambient ambient-blue" /><div className="ambient ambient-red" />
    <header className="topbar"><div><p className="eyebrow">Личный кошелёк</p><h1>Мои карты</h1></div><button className="icon-button" onClick={() => setShowSettings(true)} aria-label="Настроить поправку"><span className="gear">⚙</span></button></header>
    <section className="summary"><div className="summary-head"><span>Всего на картах</span><span className={`live-pill ${rateOffline ? "offline" : ""}`}><i />{rateLoading ? "Обновляем курсы" : rateOffline ? "Есть резервный курс" : "Курсы актуальны"}</span></div><strong>{money(totalByn, "BYN")}</strong><div className="rub-total">≈ {money(totalRub, "RUB")}</div><div className="summary-note">Каждая карта считается по своему курсу</div></section>
    <section className="cards-section"><div className="section-title"><h2>Карты</h2><span>Нажмите, чтобы обновить</span></div><div className="card-list">{cards.map((card) => <button key={card.id} className={`bank-card ${card.id}`} onClick={() => openEditor(card)}><span className="card-shine" /><span className="bank-row"><span className="bank-mark">{card.shortName}</span><span className="bank-name">{card.name}</span><span className="edit-mark">↗</span></span><span className="balance-label">Доступный баланс</span><strong>{money(card.balance, "BYN")}</strong><span className="card-rub">≈ {money(card.balance * effectiveRate(card.id), "RUB")}</span><span className="card-rate"><span>1 Br = {effectiveRate(card.id).toFixed(2)} ₽</span><span>{rates[card.id].shortLabel}</span></span></button>)}</div></section>
    <section className="notice"><span className="notice-icon">i</span><p>Расчёт ориентировочный. Фактический курс фиксируется банком или платёжной системой при обработке операции и может немного отличаться.</p></section><footer>Балансы хранятся только на этом устройстве</footer>
    {editing && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">{cards.find((card) => card.id === editing)?.name}</p><h2>Обновить баланс</h2><label className="amount-input"><span>Сумма в BYN</span><div><input autoFocus inputMode="decimal" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveBalance()} placeholder="0,00" /><b>Br</b></div></label><div className="preview-line">В рублях: <strong>≈ {money((Number(draft.replace(",", ".")) || 0) * effectiveRate(editing), "RUB")}</strong></div><button className="primary-button" onClick={saveBalance}>Сохранить баланс</button><button className="text-button" onClick={() => setEditing(null)}>Отмена</button></section></div>}
    {showSettings && <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowSettings(false)}><section className="sheet" role="dialog" aria-modal="true"><div className="sheet-handle" /><p className="eyebrow">Точность расчёта</p><h2>Поправка к курсам</h2><p className="sheet-copy">Если фактическое списание менее выгодное, укажите разницу. Поправка применяется к обеим картам.</p><label className="amount-input compact"><span>Поправка</span><div><input inputMode="decimal" value={String(markup).replace(".", ",")} onChange={(event) => { const value = Number(event.target.value.replace(",", ".")); if (Number.isFinite(value) && value >= 0 && value <= 20) setMarkup(value); }} /><b>%</b></div></label><div className="preview-line">Альфа: <strong>1 Br = {effectiveRate("alfa").toFixed(2)} ₽</strong></div><div className="preview-line">Мир: <strong>1 Br = {effectiveRate("belarusbank").toFixed(2)} ₽</strong></div><button className="primary-button" onClick={() => setShowSettings(false)}>Готово</button></section></div>}
  </main>;
}
