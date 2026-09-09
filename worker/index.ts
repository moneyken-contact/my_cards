/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  TELEGRAM_BOT_TOKEN?: string;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface TelegramUser {
  id: number | string;
}

const encoder = new TextEncoder();
const REMINDER_SCHEMA = `CREATE TABLE IF NOT EXISTS savings_reminders (
  telegram_user_id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  saved_days TEXT NOT NULL DEFAULT '[]',
  reminder_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
)`;

async function ensureReminderSchema(db: D1Database) {
  await db.prepare(REMINDER_SCHEMA).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_savings_reminders_enabled
    ON savings_reminders(reminder_enabled)`).run();
}

async function hmacSha256(key: Uint8Array, value: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(value)));
}

function hex(bytes: Uint8Array) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

async function validateTelegramInitData(initData: string, botToken: string): Promise<TelegramUser | null> {
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!receivedHash || !Number.isFinite(authDate)) return null;

  params.delete("hash");
  params.delete("signature");
  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = await hmacSha256(encoder.encode("WebAppData"), botToken);
  const signature = hex(await hmacSha256(secret, dataCheckString));
  const ageSeconds = Math.abs(Date.now() / 1000 - authDate);
  if (!safeEqual(signature, receivedHash.toLowerCase()) || ageSeconds > 7 * 24 * 60 * 60) return null;

  try {
    const user = JSON.parse(params.get("user") || "{}") as Partial<TelegramUser>;
    return user.id !== undefined && user.id !== null ? { id: user.id } : null;
  } catch {
    return null;
  }
}

function normalizedSavedDays(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item)))].slice(-730);
}

async function registerSavingsReminder(request: Request, env: Env) {
  if (!env.DB || !env.TELEGRAM_BOT_TOKEN) {
    return Response.json({ ok: false, error: "reminders unavailable" }, { status: 503 });
  }

  let body: { initData?: unknown; savedDays?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  if (typeof body.initData !== "string" || body.initData.length > 16_000) {
    return Response.json({ ok: false, error: "invalid init data" }, { status: 400 });
  }
  const user = await validateTelegramInitData(body.initData, env.TELEGRAM_BOT_TOKEN);
  if (!user) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  await ensureReminderSchema(env.DB);
  const userId = String(user.id);
  await env.DB.prepare(`INSERT INTO savings_reminders
      (telegram_user_id, chat_id, saved_days, reminder_enabled, updated_at)
      VALUES (?, ?, ?, 1, ?)
      ON CONFLICT(telegram_user_id) DO UPDATE SET
        chat_id = excluded.chat_id,
        saved_days = excluded.saved_days,
        reminder_enabled = 1,
        updated_at = excluded.updated_at`)
    .bind(userId, userId, JSON.stringify(normalizedSavedDays(body.savedDays)), new Date().toISOString())
    .run();

  return Response.json({ ok: true, reminderTime: "20:00", timezone: "Europe/Minsk" });
}

function minskDate(timestamp: number) {
  return new Date(timestamp + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function sendSavingsReminders(timestamp: number, env: Env) {
  if (!env.DB || !env.TELEGRAM_BOT_TOKEN) return;
  await ensureReminderSchema(env.DB);
  const today = minskDate(timestamp);
  const result = await env.DB.prepare(`SELECT chat_id, saved_days
    FROM savings_reminders
    WHERE reminder_enabled = 1`).all<{ chat_id: string; saved_days: string }>();

  await Promise.allSettled((result.results || []).map(async (record) => {
    const savedDays = normalizedSavedDays(JSON.parse(record.saved_days || "[]"));
    if (savedDays.includes(today)) return;
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: record.chat_id,
        text: "Напоминание о накоплениях\n\nСегодня вы ещё не отложили $2. Откройте мини‑приложение и отметьте ежедневный взнос.",
      }),
    });
    if (!response.ok) console.error("Telegram reminder failed", response.status);
  }));
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/savings-reminder" && request.method === "POST") {
      return registerSavingsReminder(request, env);
    }

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    const response = await handler.fetch(request, env, ctx);
    const acceptsHtml = request.headers.get("accept")?.includes("text/html");

    if (request.method === "GET" && acceptsHtml) {
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      headers.set("CDN-Cache-Control", "no-store");
      headers.set("X-App-Build", "telegram-usd-converter-v5");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    return response;
  },
  async scheduled(controller: { scheduledTime: number }, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(sendSavingsReminders(controller.scheduledTime, env));
  },
};

export default worker;
