// update-wrap.mjs — aggiunge al Wrap dell'anno i mazzi comparsi nel catalogo dopo la sua
// creazione. Gira ogni notte in CI dopo `npm run sync`.
//
// Nuovo = id che non è né fra i mazzi del wrap né in `known` (tutti gli id presenti quando
// il wrap è stato creato). Così una copertina sostituita a un mazzo vecchio non conta.
// Data = giorno in cui lo script lo vede (ora italiana): può slittare di un giorno.
// Dall'anno successivo non aggiunge più nulla: il wrap resta congelato.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WRAP = join(ROOT, "data", "wrap-2026.json");
const CARDS = join(ROOT, "data", "cards.json");

// Data di oggi in Italia, nel formato AAAA-MM-GG.
export const todayRome = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());

// Una carta per riga: il diff git mostra solo le aggiunte.
export function formatWrap(w) {
  const { cards, known, ...head } = w;
  const lines = Object.entries(head).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  lines.push(`"known": ${JSON.stringify(known)}`);
  lines.push(`"cards": [\n${cards.map((c) => JSON.stringify(c)).join(",\n")}\n]`);
  return `{\n${lines.join(",\n")}\n}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!existsSync(WRAP)) { console.log("[wrap] nessun data/wrap-2026.json: niente da fare."); process.exit(0); }
  const wrap = JSON.parse(readFileSync(WRAP, "utf-8"));
  const today = todayRome();
  if (today.slice(0, 4) !== String(wrap.year)) {
    console.log(`[wrap] ${today}: l'anno ${wrap.year} è chiuso, il wrap non cambia.`);
    process.exit(0);
  }
  const seen = new Set([...wrap.known, ...wrap.cards.map((c) => c.id)]);
  const added = JSON.parse(readFileSync(CARDS, "utf-8")).cards
    .filter((c) => !seen.has(c.id))
    .map((c) => ({ id: c.id, date: today, title: c.title }));
  if (!added.length) { console.log("[wrap] nessun mazzo nuovo."); process.exit(0); }
  wrap.cards.push(...added);
  writeFileSync(WRAP, formatWrap(wrap));
  console.log(`[wrap] aggiunti ${added.length} mazzi: ${added.map((c) => c.title).join(", ")}`);
}
