/* EVANA LUXE - order receipt -> Telegram (Cloudflare Worker, free, no card needed)

   SECRETS (never written in this file - add them in Cloudflare, see the steps):
     TELEGRAM_BOT_TOKEN   the token from @BotFather
     TELEGRAM_CHAT_ID     your own Telegram chat number

   What it does: the website sends the finished order here, the Worker checks it,
   then sends the PDF receipt + a short summary to YOUR Telegram chat only. */

const ALLOWED_ORIGINS = [
  "https://www.evanaluxe.com",
  "https://evanaluxe.com",
  "https://shaymaa128.github.io",
  // for testing with Live Server on your computer - delete these two lines when you are done testing
  "http://127.0.0.1:5500",
  "http://localhost:5500"
];

const MAX_BODY_BYTES = 1_500_000;      // a receipt PDF is small; anything bigger is refused
const MAX_PDF_CHARS = 1_200_000;
const MAX_ITEMS = 50;
const RATE_LIMIT = 5;                  // orders per minute from one visitor (best effort)
const hits = new Map();                // visitor -> recent times (resets when the Worker restarts)

const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) < 100000 ? Number(v) : null);
const money = (v) => "$" + Number(v).toFixed(2);

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function reply(status, text, origin) {
  return new Response(text, { status, headers: origin ? cors(origin) : {} });
}

function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 500) hits.clear();
  return list.length > RATE_LIMIT;
}

function validate(o) {
  if (!o || typeof o !== "object") return "bad order";
  if (!/^EL-\d{8}-\d{6}$/.test(String(o.number || ""))) return "bad order number";
  const c = o.customer || {};
  if (clean(c.name, 100).length < 3) return "bad name";
  if (clean(c.address, 300).length < 8) return "bad address";
  if (clean(c.phone, 30).replace(/\D/g, "").length < 7) return "bad phone";
  if (!Array.isArray(o.items) || o.items.length < 1 || o.items.length > MAX_ITEMS) return "bad items";
  for (const it of o.items) {
    if (!clean(it && it.name, 200)) return "bad item";
    const q = num(it.quantity), p = num(it.price);
    if (q === null || p === null || q < 1 || q > 999 || p <= 0) return "bad item numbers";
  }
  if (num(o.subtotal) === null || num(o.delivery) === null || num(o.total) === null) return "bad totals";
  if (typeof o.pdfData !== "string" || o.pdfData.length > MAX_PDF_CHARS) return "bad pdf";
  if (o.pdfData && !/^[A-Za-z0-9+/=]+$/.test(o.pdfData)) return "bad pdf data";
  return "";
}

function summary(o) {
  const c = o.customer;
  const lines = [
    "NEW ORDER - EVANA LUXE",
    "Order: " + o.number,
    "Name: " + clean(c.name, 100),
    "Phone: " + clean(c.phone, 30),
    "Address: " + clean(c.address, 300),
    ...(c.email ? ["Email: " + clean(c.email, 100)] : []),
    ""
  ];
  o.items.forEach((it, i) => {
    const extra = [it.color ? "Color: " + clean(it.color, 40) : "", it.size ? "Size: " + clean(it.size, 20) : ""].filter(Boolean).join(", ");
    lines.push((i + 1) + ". " + clean(it.name, 120) + (extra ? " (" + extra + ")" : "") +
      " x" + Number(it.quantity) + " = " + money(Number(it.price) * Number(it.quantity)));
  });
  lines.push("", "Delivery: " + money(o.delivery), "TOTAL: " + money(o.total), "Payment: Whish");
  return lines.join("\n");
}

async function telegram(env, method, form) {
  const r = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/" + method, { method: "POST", body: form });
  if (!r.ok) throw new Error("Telegram answered " + r.status);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = ALLOWED_ORIGINS.includes(origin);

    if (request.method === "OPTIONS") return allowed ? reply(204, null, origin) : reply(403, "Forbidden");
    if (request.method !== "POST") return reply(405, "Method not allowed", allowed ? origin : "");
    if (!allowed) return reply(403, "Forbidden");
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return reply(500, "Not configured", origin);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (tooMany(ip)) return reply(429, "Too many orders, try again in a minute", origin);

    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > MAX_BODY_BYTES) return reply(413, "Too large", origin);

    let order;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) return reply(413, "Too large", origin);
      order = JSON.parse(text);
    } catch (e) {
      return reply(400, "Bad request", origin);
    }

    const problem = validate(order);
    if (problem) return reply(400, "Rejected: " + problem, origin);

    try {
      const caption = summary(order);
      if (order.pdfData) {
        const bytes = Uint8Array.from(atob(order.pdfData), (ch) => ch.charCodeAt(0));
        const form = new FormData();
        form.append("chat_id", env.TELEGRAM_CHAT_ID);
        form.append("caption", caption.slice(0, 1000));
        form.append("document", new Blob([bytes], { type: "application/pdf" }), "EvanaLuxe-" + order.number + ".pdf");
        await telegram(env, "sendDocument", form);
      } else {
        const form = new FormData();
        form.append("chat_id", env.TELEGRAM_CHAT_ID);
        form.append("text", caption.slice(0, 4000));
        await telegram(env, "sendMessage", form);
      }
      return reply(200, "OK", origin);
    } catch (e) {
      return reply(502, "Could not send", origin);
    }
  }
};
