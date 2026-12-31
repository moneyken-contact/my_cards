import assert from "node:assert/strict";
import test from "node:test";

async function render(path) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the converter as the home section", async () => {
  const response = await render("/");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Конвертер валют — BYN, RUB и USD<\/title>/i);
  assert.match(html, /<h1>Конвертер<\/h1>/);
  assert.match(html, /<\/main><div class="section-toolbar"><nav[^>]*aria-label="Разделы приложения"[^>]*data-section="converter"[^>]*>.*<\/nav><button[^>]*class="theme-gear"/s);
  assert.match(html, /href="\/calculator"[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>Калькулятор<\/span><\/a>/s);
  assert.match(html, /aria-label="Выбор валюты"/);
  assert.doesNotMatch(html, /Валютная пара|Рассчитывает сумму сразу при вводе|При обмене фактическая сумма может отличаться|exchange-kicker/);
  assert.match(html, /У меня есть/);
  assert.match(html, /Я получу/);
  assert.match(html, /Поменять валюты местами/);
  assert.match(html, /Обратный курс<\/span><strong>—<\/strong>/);
  assert.doesNotMatch(html, /Мои карты|Беларусбанк|Наличные|Накопления|История обмена|Рассчитать и добавить в историю/i);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|react-loading-skeleton/i);
});

test("server-renders the calculator at its direct URL", async () => {
  const response = await render("/calculator");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>Калькулятор<\/title>/);
  assert.match(html, /<header class="section-header"><h1>Калькулятор<\/h1><\/header>/);
  assert.match(html, /<\/main><div class="section-toolbar"><nav[^>]*aria-label="Разделы приложения"[^>]*data-section="calculator"[^>]*>.*<\/nav><button[^>]*class="theme-gear"/s);
  assert.match(html, /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/calculator")[^>]*>.*?<span>Калькулятор<\/span><\/a>/s);
  assert.match(html, /<a[^>]*href="\/"[^>]*>.*?<span>Конвертер<\/span><\/a>/s);
  assert.match(html, /<output class="calculator-display"[^>]*>0<\/output>/);
  assert.doesNotMatch(html, /Буфер обмена|calculator-clipboard/);
  assert.doesNotMatch(html, /class="calculator-operation"/);
  assert.match(html, /aria-label="Сбросить вычисление" title="Удерживайте 0,5 секунды для сброса">AC<\/button>/);
  assert.match(html, /aria-label="Равно">=<\/button>/);
});
