type NbrbResponse = {
  Cur_Scale?: number;
  Cur_OfficialRate?: number;
  Date?: string;
};

const FALLBACK_RATE = 27.55;

async function getNbrbRate() {
  const response = await fetch("https://api.nbrb.by/exrates/rates/RUB?parammode=2", {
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
  const [nbrbResult, alfaResult, mirResult] = await Promise.allSettled([
    getNbrbRate(),
    getAlfaRate(),
    getMirRate(),
  ]);
  const nbrb = nbrbResult.status === "fulfilled" ? nbrbResult.value : { rate: FALLBACK_RATE, date: null };
  const alfaOk = alfaResult.status === "fulfilled";
  const mirOk = mirResult.status === "fulfilled";

  return Response.json({
    alfa: {
      rubPerByn: alfaOk ? alfaResult.value.rate : nbrb.rate,
      shortLabel: alfaOk ? "Альфа • продажа RUB" : "НБРБ • резерв",
      updatedAt: alfaOk ? alfaResult.value.updatedAt : nbrb.date,
      sourceUrl: alfaOk ? "https://masterfin.by/rates" : "https://www.nb-rb.by/apihelp/exrates.htm",
    },
    mir: {
      rubPerByn: mirOk ? mirResult.value : nbrb.rate,
      shortLabel: mirOk ? "Мир • сегодня" : "НБРБ • резерв",
      sourceUrl: mirOk ? "https://onlymir.ru/BYN" : "https://www.nb-rb.by/apihelp/exrates.htm",
    },
    nbrb: { rubPerByn: nbrb.rate, date: nbrb.date },
    updatedAt: new Date().toISOString(),
    degraded: !alfaOk || !mirOk,
  }, {
    headers: {
      "cache-control": "public, max-age=120",
      "x-content-type-options": "nosniff",
    },
  });
}
