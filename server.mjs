import http from "node:http";

const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const INGEST_SECRET = process.env.INGEST_SECRET || "";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !INGEST_SECRET) {
  console.error("Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or INGEST_SECRET.");
  process.exit(1);
}

const headers = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json"
};

function send(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-ingest-secret"
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16_384) throw new Error("Payload too large");
  }
  return JSON.parse(raw || "{}");
}

async function db(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Database error ${response.status}: ${body}`);
  return body ? JSON.parse(body) : null;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  try {
    if (req.method === "GET" && url.pathname === "/health") {
      return send(res, 200, { ok: true, service: "KSAW ranking API" });
    }

    if (req.method === "POST" && url.pathname === "/api/public/ingest") {
      if (req.headers["x-ingest-secret"] !== INGEST_SECRET) {
        return send(res, 401, { ok: false, error: "Unauthorized" });
      }

      const event = await readBody(req);
      const eventId = String(event.event_id || "");
      const userId = String(event.user_id || "");
      const nickname = String(event.nickname || "").trim();
      const kind = event.kind;
      const amount = Number(event.amount);

      if (!eventId || eventId.length > 200 || !userId || userId.length > 200 ||
          !nickname || nickname.length > 100 || !["tap", "coin"].includes(kind) ||
          !Number.isSafeInteger(amount) || amount <= 0) {
        return send(res, 400, { ok: false, error: "Invalid event" });
      }

      const record = {
        event_id: eventId,
        user_id: userId,
        nickname,
        kind,
        amount,
        month: new Date().toISOString().slice(0, 7)
      };

      const result = await db("ranking_events", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(record)
      });
      return send(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/rankings") {
      const month = url.searchParams.get("month") || new Date().toISOString().slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) return send(res, 400, { error: "Invalid month" });
      const kind = url.searchParams.get("kind");
      if (kind && !["tap", "coin"].includes(kind)) return send(res, 400, { error: "Invalid kind" });

      const filter = kind ? `&kind=eq.${kind}` : "";
      const rows = await db(`ranking_events?select=user_id,nickname,kind,amount&month=eq.${month}${filter}&limit=10000`);
      const totals = new Map();
      for (const row of rows || []) {
        const key = `${row.kind}:${row.user_id}`;
        const old = totals.get(key) || { user_id: row.user_id, nickname: row.nickname, kind: row.kind, amount: 0 };
        old.amount += Number(row.amount);
        old.nickname = row.nickname;
        totals.set(key, old);
      }
      const users = [...totals.values()].sort((a,b) => b.amount - a.amount).slice(0, 10);
      return send(res, 200, { month, users });
    }

    return send(res, 404, { error: "Not found" });
  } catch (error) {
    console.error(error);
    return send(res, 500, { ok: false, error: "Internal server error" });
  }
});

server.listen(PORT, "0.0.0.0", () => console.log(`KSAW API listening on ${PORT}`));
