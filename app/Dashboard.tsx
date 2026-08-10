"use client";

import { useEffect, useMemo, useState } from "react";

type CardId = "alfa" | "belarusbank";

type CardBalance = {
  id: CardId;
  name: string;
  shortName: string;
  balance: number;
};

type NbrbRate = {
  Cur_OfficialRate: number;
  Cur_Scale: number;
  Date: string;
};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        HapticFeedback?: { impactOccurred: (style: "light" | "medium") => void };
      };
    };
  }
}

const DEFAULT_CARDS: CardBalance[] = [
  { id: "alfa", name: "Альфа‑Банк", shortName: "А", balance: 0 },
  { id: "belarusbank", name: "Беларусбанк", shortName: "ББ", balance: 0 },
];

const FALLBACK_RUB_PER_BYN = 27.55;
const STORAGE_KEY = "my-cards-v1";

function money(value: number, currency: "BYN" | "RUB") {
  return new Intl.NumberFormat("ru-BY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value) + ` ${currency === "BYN" ? "Br" : "₽"}`;
}

function shortDate(date: string | null) {
  if (!date) return "последний доступный";
  return new Intl.DateTimeFormat("ru-BY", {
    day: "numeric",
    month: "long",
  }).format(new Date(date));
}

export default function Dashboard() {
  const [cards, setCards] = useState<CardBalance[]>(DEFAULT_CARDS);
  const [rubPerByn, setRubPerByn] = useState(FALLBACK_RUB_PER_BYN);
  const [rateDate, setRateDate] = useState<string | null>(null);
  const [rateLoading, setRateLoading] = useState(true);
  const [rateOffline, setRateOffline] = useState(false);
  const [markup, setMarkup] = useState(0);
  const [editing, setEditing] = useState<CardId | null>(null);
  const [draft, setDraft] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as { cards?: CardBalance[]; markup?: number; rate?: number; rateDate?: string };
        if (parsed.cards?.length === 2) setCards(parsed.cards);
        if (typeof parsed.markup === "number") setMarkup(parsed.markup);
        if (typeof parsed.rate === "number") setRubPerByn(parsed.rate);
        if (parsed.rateDate) setRateDate(parsed.rateDate);
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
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
    async function loadRate() {
      try {
        const response = await fetch("https://api.nbrb.by/exrates/rates/RUB?parammode=2", {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("rate unavailable");
        const data = (await response.json()) as NbrbRate;
        if (!cancelled && data.Cur_OfficialRate > 0 && data.Cur_Scale > 0) {
          setRubPerByn(data.Cur_Scale / data.Cur_OfficialRate);
          setRateDate(data.Date);
          setRateOffline(false);
        }
      } catch {
        if (!cancelled) setRateOffline(true);
      } finally {
        if (!cancelled) setRateLoading(false);
      }
    }
    loadRate();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ cards, markup, rate: rubPerByn, rateDate }));
  }, [cards, markup, rubPerByn, rateDate, mounted]);

  const effectiveRate = rubPerByn * (1 - markup / 100);
  const totalByn = useMemo(() => cards.reduce((sum, card) => sum + card.balance, 0), [cards]);

  function openEditor(card: CardBalance) {
    setEditing(card.id);
    setDraft(card.balance ? String(card.balance).replace(".", ",") : "");
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function saveBalance() {
    if (!editing) return;
    const value = Number(draft.replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(value) || value < 0) return;
    setCards((current) => current.map((card) => card.id === editing ? { ...card, balance: value } : card));
    setEditing(null);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
  }

  return (
    <main className="app-shell">
      <div className="ambient ambient-blue" />
      <div className="ambient ambient-red" />

      <header className="topbar">
        <div>
          <p className="eyebrow">Личный кошелёк</p>
          <h1>Мои карты</h1>
        </div>
        <button className="icon-button" onClick={() => setShowSettings(true)} aria-label="Настроить курс">
          <span className="gear">⚙</span>
        </button>
      </header>

      <section className="summary" aria-label="Общий баланс">
        <div className="summary-head">
          <span>Всего на картах</span>
          <span className={`live-pill ${rateOffline ? "offline" : ""}`}>
            <i /> {rateLoading ? "Обновляем курс" : rateOffline ? "Сохранённый курс" : "Курс актуален"}
          </span>
        </div>
        <strong>{money(totalByn, "BYN")}</strong>
        <div className="rub-total">≈ {money(totalByn * effectiveRate, "RUB")}</div>
        <div className="rate-line">
          <span>1 Br = {effectiveRate.toFixed(2)} ₽</span>
          <span>НБРБ · {shortDate(rateDate)}</span>
        </div>
      </section>

      <section className="cards-section">
        <div className="section-title">
          <h2>Карты</h2>
          <span>Нажмите, чтобы обновить</span>
        </div>

        <div className="card-list">
          {cards.map((card) => (
            <button key={card.id} className={`bank-card ${card.id}`} onClick={() => openEditor(card)}>
              <span className="card-shine" />
              <span className="bank-row">
                <span className="bank-mark">{card.shortName}</span>
                <span className="bank-name">{card.name}</span>
                <span className="edit-mark">↗</span>
              </span>
              <span className="balance-label">Доступный баланс</span>
              <strong>{money(card.balance, "BYN")}</strong>
              <span className="card-rub">≈ {money(card.balance * effectiveRate, "RUB")}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="notice">
        <span className="notice-icon">i</span>
        <p>Итоговое списание может отличаться: банк и платёжная система используют собственный курс. Укажите поправку в настройках, если хотите считать точнее.</p>
      </section>

      <footer>Данные карт не запрашиваются и не передаются</footer>

      {editing && (
        <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}>
          <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="balance-title">
            <div className="sheet-handle" />
            <p className="eyebrow">{cards.find((card) => card.id === editing)?.name}</p>
            <h2 id="balance-title">Обновить баланс</h2>
            <label className="amount-input">
              <span>Сумма в BYN</span>
              <div><input autoFocus inputMode="decimal" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveBalance()} placeholder="0,00" /><b>Br</b></div>
            </label>
            <div className="preview-line">В рублях: <strong>≈ {money((Number(draft.replace(",", ".")) || 0) * effectiveRate, "RUB")}</strong></div>
            <button className="primary-button" onClick={saveBalance}>Сохранить баланс</button>
            <button className="text-button" onClick={() => setEditing(null)}>Отмена</button>
          </section>
        </div>
      )}

      {showSettings && (
        <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowSettings(false)}>
          <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title">
            <div className="sheet-handle" />
            <p className="eyebrow">Точность расчёта</p>
            <h2 id="settings-title">Поправка банка</h2>
            <p className="sheet-copy">Если при оплате банк даёт менее выгодный курс, укажите разницу. Например, при потере около 2% поставьте 2.</p>
            <label className="amount-input compact">
              <span>Поправка к курсу</span>
              <div><input inputMode="decimal" value={String(markup).replace(".", ",")} onChange={(event) => { const value = Number(event.target.value.replace(",", ".")); if (Number.isFinite(value) && value >= 0 && value <= 20) setMarkup(value); }} /><b>%</b></div>
            </label>
            <div className="preview-line">Расчётный курс: <strong>1 Br = {effectiveRate.toFixed(2)} ₽</strong></div>
            <button className="primary-button" onClick={() => setShowSettings(false)}>Готово</button>
          </section>
        </div>
      )}
    </main>
  );
}
