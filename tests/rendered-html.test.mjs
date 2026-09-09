import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the cards dashboard", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Мои карты — BYN в RUB<\/title>/i);
  assert.match(html, /Мои карты/);
  assert.match(html, /Альфа/);
  assert.match(html, /Беларусбанк/);
  assert.match(html, /Наличные/);
  assert.match(html, /Конвертер/);
  assert.match(html, /BYN • RUB • USD/);
  assert.match(html, /Доллары/);
  assert.match(html, /Накопления/);
  assert.match(html, /Дополнительные пополнения/);
  assert.match(html, /Засчитать авансом/);
  assert.match(html, /VISA/);
  assert.match(html, /\$4,00/);
  assert.match(html, /Напоминание в 20:00/);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|react-loading-skeleton/i);
});
