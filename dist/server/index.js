const html = String.raw`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0d1017"><title>Мои карты — BYN в RUB</title><meta name="description" content="Личный конвертер балансов карт"><script src="https://telegram.org/js/telegram-web-app.js"></script><style>
:root{--bg:#0d1017;--text:#f7f8fb;--muted:#949baa;--line:#ffffff14;--green:#62d7aa;--amber:#f2c46f}*{box-sizing:border-box}html{background:#080a0f;color-scheme:dark}body{margin:0;background:#080a0f;color:var(--text);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}button,input{font:inherit}.app{position:relative;isolation:isolate;width:min(100%,520px);min-height:100dvh;margin:auto;padding:max(22px,env(safe-area-inset-top)) 18px max(28px,env(safe-area-inset-bottom));overflow:hidden;background:var(--bg)}.glow{position:absolute;z-index:-1;width:260px;height:260px;border-radius:50%;filter:blur(80px);opacity:.17}.g1{background:#2764ff;top:-130px;left:-100px}.g2{background:#f02645;top:300px;right:-190px}.top,.sumhead,.sectionhead,.bankrow{display:flex;align-items:center;justify-content:space-between}.top{margin-bottom:24px}.eye{margin:0 0 5px;color:var(--muted);font-size:11px;font-weight:750;letter-spacing:.12em;text-transform:uppercase}h1{margin:0;font-size:30px;letter-spacing:-.04em}h2{margin:0;font-size:18px}.gear{width:42px;height:42px;border:1px solid var(--line);border-radius:15px;background:#ffffff0e;color:white;font-size:19px}.summary{padding:20px;border:1px solid #ffffff17;border-radius:25px;background:linear-gradient(145deg,#2b3141e0,#131720ed);box-shadow:0 18px 50px #0004,inset 0 1px #fff1}.sumhead{color:#b5bbca;font-size:13px}.live{display:inline-flex;gap:7px;align-items:center;padding:6px 9px;color:#a9edd1;border:1px solid #62d7aa33;border-radius:99px;background:#62d7aa14;font-size:10px;font-weight:700}.live i{width:6px;height:6px;border-radius:50%;background:var(--green)}.live.offline{color:var(--amber);border-color:#f2c46f33;background:#f2c46f14}.live.offline i{background:var(--amber)}.summary>strong{display:block;margin:17px 0 3px;font-size:clamp(31px,9vw,42px);line-height:1;letter-spacing:-.055em}.rub{color:#9cbcff;font-size:20px;font-weight:720}.summarynote{margin-top:18px;padding-top:14px;border-top:1px solid var(--line);color:var(--muted);font-size:11px}.cards{margin-top:27px}.sectionhead{margin:0 2px 13px}.sectionhead span{color:var(--muted);font-size:11px}.list{display:grid;gap:12px}.card{position:relative;width:100%;min-height:194px;padding:17px;overflow:hidden;text-align:left;color:#fff;border:1px solid #ffffff1c;border-radius:24px;box-shadow:0 14px 30px #0004}.card:active{transform:scale(.985)}.alfa{background:radial-gradient(circle at 90% 0,#ff465e59,transparent 42%),linear-gradient(145deg,#351d28,#1d141a)}.bb{background:radial-gradient(circle at 90% 0,#2c87ff5c,transparent 42%),linear-gradient(145deg,#142a43,#111b29)}.bankrow{justify-content:flex-start;gap:10px}.mark{display:grid;place-items:center;width:29px;height:29px;border-radius:9px;background:#ffffff21;font-size:11px;font-weight:850}.name{font-size:14px;font-weight:720}.edit{margin-left:auto;display:grid;place-items:center;width:27px;height:27px;border:1px solid #ffffff1a;border-radius:50%}.label{display:block;margin-top:22px;color:#ffffff94;font-size:11px}.card strong{display:block;margin-top:4px;font-size:29px;letter-spacing:-.045em}.cardrub{display:block;margin-top:5px;color:#ffffffc4;font-size:14px;font-weight:650}.cardrate{display:flex;justify-content:space-between;gap:8px;margin-top:13px;padding-top:10px;border-top:1px solid #ffffff14;color:#ffffff8f;font-size:10px}.cardrate span:last-child{text-align:right}.notice{display:flex;gap:11px;margin-top:18px;padding:14px;border:1px solid var(--line);border-radius:17px;background:#ffffff09}.info{flex:0 0 auto;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#3478f62e;color:#8fb5ff;font-size:12px;font-weight:800}.notice p{margin:0;color:var(--muted);font-size:11px;line-height:1.5}footer{margin-top:20px;text-align:center;color:#646b7a;font-size:10px}.back{position:fixed;z-index:20;inset:0;display:none;align-items:flex-end;justify-content:center;padding:12px;background:#030508a8;backdrop-filter:blur(8px)}.back.open{display:flex}.sheet{width:min(100%,500px);padding:12px 20px max(16px,env(safe-area-inset-bottom));border:1px solid #ffffff1a;border-radius:28px;background:#1a1e28;box-shadow:0 -24px 80px #0008}.handle{width:38px;height:4px;margin:0 auto 22px;border-radius:99px;background:#4e5565}.sheet h2{margin-bottom:18px;font-size:25px}.copy{margin:-8px 0 18px;color:var(--muted);font-size:13px;line-height:1.5}.field{display:block;padding:13px 15px;border:1px solid #ffffff1a;border-radius:17px;background:#11141b}.field>span{display:block;margin-bottom:5px;color:var(--muted);font-size:10px}.field div{display:flex;align-items:center}.field input{width:100%;padding:0;border:0;outline:0;background:transparent;color:white;font-size:28px;font-weight:750}.preview{display:flex;justify-content:space-between;margin:13px 3px 20px;color:var(--muted);font-size:12px}.preview strong{color:#c7d8ff}.primary{width:100%;padding:15px;border:0;border-radius:15px;background:linear-gradient(135deg,#397ff7,#2468df);color:#fff;font-weight:750}.cancel{width:100%;padding:13px;border:0;background:transparent;color:var(--muted)}@media(min-width:700px){.app{min-height:calc(100dvh - 40px);margin-block:20px;border:1px solid #ffffff12;border-radius:32px;box-shadow:0 30px 90px #0007}}
</style></head><body><main class="app"><i class="glow g1"></i><i class="glow g2"></i><header class="top"><div><p class="eye">Личный кошелёк</p><h1>Мои карты</h1></div><button class="gear" id="settings" aria-label="Настроить поправку">⚙</button></header><section class="summary"><div class="sumhead"><span>Всего на картах</span><span class="live" id="status"><i></i> Обновляем курсы</span></div><strong id="totalByn">0,00 Br</strong><div class="rub" id="totalRub">≈ 0,00 ₽</div><div class="summarynote">Каждая карта считается по своему курсу</div></section><section class="cards"><div class="sectionhead"><h2>Карты</h2><span>Нажмите, чтобы обновить</span></div><div class="list"><button class="card alfa" data-card="alfa"><span class="bankrow"><span class="mark">А</span><span class="name">Альфа‑Банк</span><span class="edit">↗</span></span><span class="label">Доступный баланс</span><strong data-byn>0,00 Br</strong><span class="cardrub" data-rub>≈ 0,00 ₽</span><span class="cardrate"><span data-rate>1 Br = 27,55 ₽</span><span data-source>Альфа • загрузка</span></span></button><button class="card bb" data-card="bb"><span class="bankrow"><span class="mark">ББ</span><span class="name">Беларусбанк</span><span class="edit">↗</span></span><span class="label">Доступный баланс</span><strong data-byn>0,00 Br</strong><span class="cardrub" data-rub>≈ 0,00 ₽</span><span class="cardrate"><span data-rate>1 Br = 27,55 ₽</span><span data-source>Мир • загрузка</span></span></button></div></section><section class="notice"><span class="info">i</span><p>Расчёт ориентировочный. Фактический курс фиксируется банком или платёжной системой при обработке операции и может немного отличаться.</p></section><footer>Балансы хранятся только на этом устройстве</footer></main><div class="back" id="editor"><section class="sheet"><div class="handle"></div><p class="eye" id="bank"></p><h2>Обновить баланс</h2><label class="field"><span>Сумма в BYN</span><div><input id="amount" inputmode="decimal" placeholder="0,00"><b>Br</b></div></label><div class="preview">В рублях: <strong id="preview">≈ 0,00 ₽</strong></div><button class="primary" id="save">Сохранить баланс</button><button class="cancel" data-close>Отмена</button></section></div><div class="back" id="settingsSheet"><section class="sheet"><div class="handle"></div><p class="eye">Точность расчёта</p><h2>Поправка к курсам</h2><p class="copy">Если фактическое списание менее выгодное, укажите разницу. Поправка применяется к обеим картам. Например: 2%.</p><label class="field"><span>Поправка</span><div><input id="markup" inputmode="decimal" value="0"><b>%</b></div></label><div class="preview">Альфа: <strong id="effectiveAlfa"></strong></div><div class="preview">Мир: <strong id="effectiveMir"></strong></div><button class="primary" data-close>Готово</button></section></div><script>
const KEY='my-cards-v2';
const state={cards:{alfa:0,bb:0},rates:{alfa:27.55,bb:27.55},sources:{alfa:'Альфа • сохранённый',bb:'Мир • сохранённый'},date:'',markup:0,edit:null};
const money=(v,c)=>new Intl.NumberFormat('ru-BY',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v)+(c==='BYN'?' Br':' ₽');
const effective=id=>state.rates[id]*(1-state.markup/100);
function render(){
 const totalByn=state.cards.alfa+state.cards.bb;
 const totalRub=state.cards.alfa*effective('alfa')+state.cards.bb*effective('bb');
 totalBynEl.textContent=money(totalByn,'BYN');totalRubEl.textContent='≈ '+money(totalRub,'RUB');
 document.querySelectorAll('[data-card]').forEach(el=>{const id=el.dataset.card,v=state.cards[id];el.querySelector('[data-byn]').textContent=money(v,'BYN');el.querySelector('[data-rub]').textContent='≈ '+money(v*effective(id),'RUB');el.querySelector('[data-rate]').textContent='1 Br = '+effective(id).toFixed(2)+' ₽';el.querySelector('[data-source]').textContent=state.sources[id]});
 effectiveAlfa.textContent='1 Br = '+effective('alfa').toFixed(2)+' ₽';effectiveMir.textContent='1 Br = '+effective('bb').toFixed(2)+' ₽';
 localStorage.setItem(KEY,JSON.stringify(state));
}
const totalBynEl=document.querySelector('#totalByn'),totalRubEl=document.querySelector('#totalRub');
try{const saved=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem('my-cards-v1')||'{}');if(saved.cards)state.cards={...state.cards,...saved.cards};if(saved.rates)state.rates={...state.rates,...saved.rates};if(saved.sources)state.sources={...state.sources,...saved.sources};if(Number.isFinite(saved.markup))state.markup=saved.markup}catch{}
render();const tg=window.Telegram&&Telegram.WebApp;tg&&tg.ready();tg&&tg.expand();
document.querySelectorAll('[data-card]').forEach(el=>el.onclick=()=>{state.edit=el.dataset.card;bank.textContent=state.edit==='alfa'?'Альфа‑Банк':'Беларусбанк';amount.value=state.cards[state.edit]||'';preview.textContent='≈ '+money((+String(amount.value).replace(',','.')||0)*effective(state.edit),'RUB');editor.classList.add('open');amount.focus()});
amount.oninput=()=>preview.textContent='≈ '+money((+amount.value.replace(',','.')||0)*effective(state.edit),'RUB');
save.onclick=()=>{const v=+amount.value.replace(',','.');if(Number.isFinite(v)&&v>=0){state.cards[state.edit]=v;editor.classList.remove('open');render()}};
settings.onclick=()=>{markup.value=String(state.markup).replace('.',',');settingsSheet.classList.add('open')};
markup.oninput=()=>{const v=+markup.value.replace(',','.');if(Number.isFinite(v)&&v>=0&&v<=20){state.markup=v;render()}};
document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>el.closest('.back').classList.remove('open'));document.querySelectorAll('.back').forEach(el=>el.onclick=e=>{if(e.target===el)el.classList.remove('open')});
fetch('/api/rates',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('rates');return r.json()}).then(d=>{state.rates.alfa=d.alfa.rubPerByn;state.rates.bb=d.mir.rubPerByn;state.sources.alfa=d.alfa.shortLabel;state.sources.bb=d.mir.shortLabel;state.date=d.updatedAt;status.innerHTML='<i></i> Курсы актуальны';status.classList.toggle('offline',Boolean(d.degraded));render()}).catch(()=>{status.innerHTML='<i></i> Сохранённые курсы';status.classList.add('offline');render()});
</script></body></html>`;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=120" } });

async function getNbrbRate() {
  const response = await fetch("https://api.nbrb.by/exrates/rates/RUB?parammode=2", { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error("NBRB unavailable");
  const data = await response.json();
  const rate = Number(data.Cur_Scale) / Number(data.Cur_OfficialRate);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("Invalid NBRB rate");
  return { rate, date: data.Date };
}

async function getAlfaRate() {
  const response = await fetch("https://masterfin.by/rates", { headers: { "user-agent": "Mozilla/5.0", accept: "text/html" } });
  if (!response.ok) throw new Error("Alfa rate source unavailable");
  const text = (await response.text()).replace(/\\"/g, '"');
  const match = text.match(/"slug":"alfa-bank"[\s\S]{0,1200}?"RUB":\{"buyRate":([0-9.]+),"sellRate":([0-9.]+),"updatedAt":"([^"]+)/i);
  const bynPerRub = match ? Number(match[2]) : NaN;
  if (!Number.isFinite(bynPerRub) || bynPerRub <= 0) throw new Error("Invalid Alfa sell rate");
  return { rate: 1 / bynPerRub, updatedAt: match[3] };
}

async function getMirRate() {
  const response = await fetch("https://onlymir.ru/BYN", { headers: { "user-agent": "Mozilla/5.0", accept: "text/html" } });
  if (!response.ok) throw new Error("Mir mirror unavailable");
  const compact = (await response.text()).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  const match = compact.match(/1\s*BYN[^=]{0,40}=\s*([0-9]+(?:[.,][0-9]+)?)\s*RUB/i);
  const rate = match ? Number(match[1].replace(",", ".")) : NaN;
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("Invalid Mir rate");
  return rate;
}

async function ratesResponse() {
  const [nbrbResult, alfaResult, mirResult] = await Promise.allSettled([getNbrbRate(), getAlfaRate(), getMirRate()]);
  const nbrb = nbrbResult.status === "fulfilled" ? nbrbResult.value : { rate: 27.55, date: null };
  const alfaOk = alfaResult.status === "fulfilled";
  const mirOk = mirResult.status === "fulfilled";
  return {
    alfa: { rubPerByn: alfaOk ? alfaResult.value.rate : nbrb.rate, shortLabel: alfaOk ? "Альфа • продажа RUB" : "НБРБ • резерв", updatedAt: alfaOk ? alfaResult.value.updatedAt : nbrb.date, sourceUrl: alfaOk ? "https://masterfin.by/rates" : "https://www.nb-rb.by/apihelp/exrates.htm" },
    mir: { rubPerByn: mirOk ? mirResult.value : nbrb.rate, shortLabel: mirOk ? "Мир • сегодня" : "НБРБ • резерв", sourceUrl: mirOk ? "https://onlymir.ru/BYN" : "https://www.nb-rb.by/apihelp/exrates.htm" },
    nbrb: { rubPerByn: nbrb.rate, date: nbrb.date },
    updatedAt: new Date().toISOString(), degraded: !alfaOk || !mirOk,
  };
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/api/rates") {
      try { return json(await ratesResponse()); } catch (error) { return json({ error: "rates unavailable" }, 503); }
    }
    if (url.pathname === "/og.png") return new Response("Not found", { status: 404 });
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" } });
  },
};
