// Ordinační hodiny ORTOHAL (platné od 1. 4. 2025).
// Online se objednává jen do bloků „pouze objednaní“; ostatní ordinace jsou bez objednání.
// Při změně hodin stačí upravit tento soubor (a tabulku na webu v index.html).
import { today, addDays, weekday, toTs } from "./time.js";

export const DOCTORS = {
  halir: "MUDr. Miroslav Halíř",
  kocian: "MUDr. Rostislav Kocián",
  zapalac: "MUDr. Karel Zapalač",
};

// weekday: 1 = pondělí … 5 = pátek
export const BLOCKS = [
  { weekday: 1, doctor: "halir", from: "16:00", to: "18:00" },
  { weekday: 2, doctor: "kocian", from: "12:30", to: "15:30" },
];

export const SLOT_MIN = Number(process.env.SLOT_MINUTES) || 15; // stejně jako ve starém systému ordinace
export const HORIZON_DAYS = Number(process.env.BOOKING_DAYS_AHEAD) || 42;
export const ADMIN_DAYS = 366; // ordinace zapisuje až rok dopředu
export const LEAD_MIN = 60; // online nejpozději hodinu před termínem

const min = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const hhmm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

export function blockFor(date) {
  return BLOCKS.find((b) => b.weekday === weekday(date)) || null;
}

export function slotsFor(date) {
  const b = blockFor(date);
  if (!b) return [];
  const out = [];
  for (let m = min(b.from); m + SLOT_MIN <= min(b.to); m += SLOT_MIN) out.push(hhmm(m));
  return out;
}

export const startTs = (date, time) => toTs(date, min(time));
export const endTs = (date, time) => toTs(date, min(time) + SLOT_MIN);

// dny, na které se dá online objednat (od dneška po horizont); administrace si bere delší rozsah
export function bookableDates(days = HORIZON_DAYS) {
  const t = today();
  const out = [];
  for (let i = 0; i <= days; i++) {
    const d = addDays(t, i);
    if (blockFor(d)) out.push(d);
  }
  return out;
}

export const tooLate = (date, time) => startTs(date, time) - Date.now() < LEAD_MIN * 60000;
