// Jednoduché seznamy pro ordinaci v Redisu (hash id → JSON):
//   rx     žádosti o eRecept z webu
//   money  lístky na peníze, které zapisuje sestra
// Vyřízené položky se po KEEP_DAYS samy smažou, nevyřízené nejpozději po MAX_DAYS (GDPR – nic se nedrží zbytečně).
import { redis } from "./redis.js";
import { id as newId, fail } from "./http.js";

export const LISTS = { rx: "rx", money: "money" };
const KEEP_DAYS = 60;
const MAX_DAYS = 365;
const DAY = 86400000;

const key = (list) => {
  if (!LISTS[list]) fail(400, "Neznámý seznam.");
  return LISTS[list];
};

async function all(list) {
  const raw = (await redis("HGETALL", key(list))) || [];
  const out = [];
  for (let i = 1; i < raw.length; i += 2) {
    try { out.push(JSON.parse(raw[i])); } catch {}
  }
  return out;
}

// nevyřízené nahoře (nejstarší první, ať se na nic nezapomene), vyřízené dole (naposledy vyřízené první)
export async function items(list) {
  const now = Date.now();
  const rows = await all(list);
  const old = rows.filter((x) => (x.done && now - Date.parse(x.doneAt) > KEEP_DAYS * DAY) || now - Date.parse(x.createdAt) > MAX_DAYS * DAY);
  if (old.length) await redis("HDEL", key(list), ...old.map((x) => x.id));
  const keep = rows.filter((x) => !old.includes(x));
  const open = keep.filter((x) => !x.done).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const done = keep.filter((x) => x.done).sort((a, b) => b.doneAt.localeCompare(a.doneAt));
  return [...open, ...done];
}

export async function addItem(list, data) {
  const item = { id: newId(8), ...data, done: false, createdAt: new Date().toISOString() };
  await redis("HSET", key(list), item.id, JSON.stringify(item));
  return item;
}

async function one(list, id) {
  const raw = await redis("HGET", key(list), String(id || ""));
  if (!raw) fail(404, "Záznam nebyl nalezen. Obnovte prosím stránku.");
  return JSON.parse(raw);
}

export async function updateItem(list, id, patch) {
  const item = { ...(await one(list, id)), ...patch };
  if ("done" in patch) {
    item.done = Boolean(patch.done);
    if (item.done) item.doneAt = new Date().toISOString(); else delete item.doneAt;
  }
  await redis("HSET", key(list), item.id, JSON.stringify(item));
  return item;
}

export async function removeItem(list, id) {
  await redis("HDEL", key(list), String(id || ""));
}

export async function openCount(list) {
  return (await all(list)).filter((x) => !x.done).length;
}
