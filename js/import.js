/* Převod seznamu ze starého rezervačního systému: jeden pacient na řádek.
   Řádek musí obsahovat datum (12. 1. 2027 nebo 12.1.), čas (16:15) a jméno; telefon a e-mail jsou nepovinné. */
function parseImportLine(line, todayIso) {
  let s = " " + line.replace(/\t/g, " ") + " ";
  const out = { line: line.trim() };
  const d = s.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})?/);
  if (!d) return { ...out, error: "chybí datum" };
  s = s.replace(d[0], " ");
  const t = s.match(/(?:^|\D)(\d{1,2})[:.](\d{2})(?!\d)/);
  if (!t) return { ...out, error: "chybí čas" };
  s = s.replace(t[0].replace(/^\D/, ""), " ");
  const e = s.match(/[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}/i);
  if (e) s = s.replace(e[0], " ");
  const p = s.match(/\+?\d[\d  \/-]{7,}\d/);
  if (p) s = s.replace(p[0], " ");
  const name = s.replace(/[;,|]/g, " ").replace(/\s+/g, " ").trim();
  if (name.length < 3) return { ...out, error: "chybí jméno" };
  const pad = (n) => String(n).padStart(2, "0");
  let year = d[3] ? +d[3] : +todayIso.slice(0, 4);
  let date = `${year}-${pad(d[2])}-${pad(d[1])}`;
  if (!d[3] && date < todayIso) date = `${year + 1}-${pad(d[2])}-${pad(d[1])}`;
  return { ...out, date, time: `${+t[1]}:${t[2]}`, name, phone: p ? p[0].replace(/[^\d+]/g, "") : "", email: e ? e[0] : "" };
}
if (typeof module !== "undefined") module.exports = { parseImportLine };
