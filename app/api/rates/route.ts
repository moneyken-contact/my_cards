type NbrbResponse = {
  Cur_Scale?: number;
  Cur_OfficialRate?: number;
  Date?: string;
};

const FALLBACK_RATE = 27.55;
const FALLBACK_USD_PER_BYN = 0.3255;

async function getNbrbRate(currency: "RUB" | "USD") {
  const response = await fetch(`https://api.nbrb.by/exrates/rates/${currency}?parammode=2`, {
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("NBRB unavailable");
  const data = await response.json() as NbrbResponse;
  const rate = Number(data.Cur_Scale) / Number(data.Cur_OfficialRate);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("Invalid NBRB rate");
  return { rate, date: data.Date || null };
}

async function getAlfaRate() {
  const response = await fetch("https://masterfin.by/rates", {
    headers: { "user-agent": "Mozilla/5.0", accept: "text/html" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Alfa rate source unavailable");
  const text = (await response.text()).replace(/\\"/g, '"');
  const match = text.match(/"slug":"alfa-bank"[\s\S]{0,1200}?"RUB":\{"buyRate":([0-9.]+),"sellRate":([0-9.]+),"updatedAt":"([^"]+)/i);
  const bynPerRub = match ? Number(match[2]) : Number.NaN;
  if (!Number.isFinite(bynPerRub) || bynPerRub <= 0) throw new Error("Invalid Alfa sell rate");
  return { rate: 1 / bynPerRub, updatedAt: match?.[3] || null };
}

async function getMirRate() {
  const response = await fetch("https://onlymir.ru/BYN", {
    headers: { "user-agent": "Mozilla/5.0", accept: "text/html" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Mir source unavailable");
  const compact = (await response.text()).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  const match = compact.match(/1\s*BYN[^=]{0,40}=\s*([0-9]+(?:[.,][0-9]+)?)\s*RUB/i);
  const rate = match ? Number(match[1].replace(",", ".")) : Number.NaN;
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("Invalid Mir rate");
  return rate;
}

export async function GET() {
  const [nbrbRubResult, nbrbUsdResult, alfaResult, mirResult] = await Promise.allSettled([
    getNbrbRate("RUB"),
    getNbrbRate("USD"),
    getAlfaRate(),
    getMirRate(),
  ]);
  const nbrbRub = nbrbRubResult.status === "fulfilled" ? nbrbRubResult.value : { rate: FALLBACK_RATE, date: null };
  const nbrbUsd = nbrbUsdResult.status === "fulfilled" ? nbrbUsdResult.value : { rate: FALLBACK_USD_PER_BYN, date: null };
  const alfaOk = alfaResult.status === "fulfilled";
  const mirOk = mirResult.status === "fulfilled";
  const usdOk = nbrbUsdResult.status === "fulfilled";

  return Response.json({
    alfa: {
      rubPerByn: alfaOk ? alfaResult.value.rate : nbrbRub.rate,
      shortLabel: alfaOk ? "Альфа • продажа RUB" : "НБРБ • резерв",
      updatedAt: alfaOk ? alfaResult.value.updatedAt : nbrbRub.date,
      sourceUrl: alfaOk ? "https://masterfin.by/rates" : "https://www.nb-rb.by/apihelp/exrates.htm",
    },
    mir: {
      rubPerByn: mirOk ? mirResult.value : nbrbRub.rate,
      shortLabel: mirOk ? "Мир • сегодня" : "НБРБ • резерв",
      sourceUrl: mirOk ? "https://onlymir.ru/BYN" : "https://www.nb-rb.by/apihelp/exrates.htm",
    },
    usd: {
      usdPerByn: nbrbUsd.rate,
      shortLabel: usdOk ? "НБРБ • официальный курс" : "Сохранённый курс",
      date: nbrbUsd.date,
      sourceUrl: "https://api.nbrb.by/exrates/rates/USD?parammode=2",
    },
    nbrb: { rubPerByn: nbrbRub.rate, date: nbrbRub.date },
    updatedAt: new Date().toISOString(),
    degraded: !alfaOk || !mirOk,
    usdDegraded: !usdOk,
  }, {
    headers: {
      "cache-control": "public, max-age=120",
      "x-content-type-options": "nosniff",
    },
  });
}
