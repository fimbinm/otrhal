// Administrace pro ordinaci: přihlášení heslem (ADMIN_PASSWORD), přehled, ruční zápis, zrušení, aktuality, blokování časů.
import { route, body, fail, clean, cleanText, email, phone, ip, limit, baseUrl, sign, verify, same, cookies, setCookie } from "./_lib/http.js";
import { create, cancel, setNote, listRange, notices, addNotice, removeNotice, pruneNotices, blockTimes, unblockTime, availability } from "./_lib/bookings.js";
import { clinicEmail } from "./_lib/mail.js";
import { gcalStatus } from "./_lib/gcal.js";
import { ADMIN_DAYS } from "./_lib/schedule.js";
import { items, addItem, updateItem, removeItem, openCount } from "./_lib/lists.js";
import { today, addDays, isDate } from "./_lib/time.js";

const COOKIE = "ortohal_admin";
const DAYS = 30;

async function requireAdmin(req) {
  const [exp, sig] = String(cookies(req)[COOKIE] || "").split(".");
  if (!exp || Number(exp) < Date.now() || !(await verify(`admin:${exp}`, sig))) fail(401, "Přihlaste se prosím.");
}

export default route({
  "POST login": async (req, res) => {
    await limit(`login:${ip(req)}`, 10, 900);
    const pass = process.env.ADMIN_PASSWORD;
    if (!pass) fail(503, "Administrace zatím nemá nastavené heslo (ADMIN_PASSWORD).");
    if (!same(String(body(req).password || "").trim(), pass.trim())) fail(401, "Nesprávné heslo.");
    const exp = String(Date.now() + DAYS * 86400000);
    setCookie(res, COOKIE, `${exp}.${await sign(`admin:${exp}`)}`, DAYS * 86400);
    return { ok: true };
  },

  "POST logout": async (req, res) => {
    setCookie(res, COOKIE, "", 0);
    return { ok: true };
  },

  "GET overview": async (req) => {
    await requireAdmin(req);
    const from = isDate(req.query.from) ? req.query.from : today();
    const to = isDate(req.query.to) ? req.query.to : addDays(from, 13);
    await pruneNotices();
    const [list, news, days, rxOpen, moneyOpen] = await Promise.all([listRange(from, to), notices(), availability(ADMIN_DAYS), openCount("rx"), openCount("money")]);
    return {
      from, to,
      bookings: list,
      notices: news,
      days,
      clinicEmail: clinicEmail(),
      feedUrl: `${baseUrl(req)}/api/booking?a=feed&k=${await sign("feed")}`,
      mailReady: Boolean(process.env.RESEND_API_KEY),
      gcal: gcalStatus(),
      open: { rx: rxOpen, money: moneyOpen },
    };
  },

  "POST add": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    const name = clean(b.name, 80);
    if (name.length < 3) fail(400, "Vyplňte jméno pacienta.");
    const booking = await create({
      date: clean(b.date, 10),
      time: clean(b.time, 5),
      name,
      phone: b.phone ? phone(b.phone) : "",
      email: email(b.email, false),
      note: clean(b.note, 300),
    }, { manual: true, base: baseUrl(req), notifyPatient: !b.quiet }); // quiet = import ze starého systému bez potvrzení
    return { ok: true, id: booking.id };
  },

  "POST note": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    await setNote(clean(b.id, 40), clean(b.note, 300));
    return { ok: true };
  },

  // záložky eRecepty a Lístky na peníze
  "GET list": async (req) => {
    await requireAdmin(req);
    return { items: await items(clean(req.query.list, 10)) };
  },

  "POST money": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    const name = clean(b.name, 80);
    if (name.length < 3) fail(400, "Vyplňte jméno pacienta.");
    await addItem("money", { name, phone: b.phone ? phone(b.phone) : "", note: cleanText(b.note, 500) });
    return { ok: true };
  },

  "POST item": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    const patch = {};
    if ("done" in b) patch.done = b.done;
    if ("note" in b) patch.note = cleanText(b.note, 500);
    await updateItem(clean(b.list, 10), clean(b.id, 40), patch);
    return { ok: true };
  },

  "POST item-remove": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    await removeItem(clean(b.list, 10), clean(b.id, 40));
    return { ok: true };
  },

  "POST cancel": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    await cancel(b.id, { by: "ordinace", notifyPatient: b.notify !== false });
    return { ok: true };
  },

  "POST notice": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    await addNotice({ text: clean(b.text, 200), from: clean(b.from, 10), to: clean(b.to, 10), closed: b.closed });
    return { ok: true };
  },

  "POST notice-remove": async (req) => {
    await requireAdmin(req);
    await removeNotice(clean(body(req).id, 40));
    return { ok: true };
  },

  "POST block": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    return { ok: true, ...(await blockTimes(clean(b.date, 10), clean(b.from, 5), clean(b.to, 5))) };
  },

  "POST unblock": async (req) => {
    await requireAdmin(req);
    const b = body(req);
    await unblockTime(clean(b.date, 10), clean(b.time, 5));
    return { ok: true };
  },
});
