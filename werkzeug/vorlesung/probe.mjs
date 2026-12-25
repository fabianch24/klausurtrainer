// Probelauf des Feinschliffs (veredeln.mjs) an einer vorhandenen Vorlesung. Ändert keine Datei, gibt nur aus, was neu wäre.
// Zeigt jede Modellanfrage mit Antwortcode. PROBE_LIMIT=1 tut so, als wäre das Tageslimit der starken Gemini-Modelle erreicht.
// Aufruf (braucht GEMINI_API_KEY): node werkzeug/vorlesung/probe.mjs fd1:10 sb2:10
import fs from "node:fs";
import { veredeln } from "./veredeln.mjs";

const env = process.env;
const zahl = {};
async function holen(url, opt) {
  const modell = (/models\/([\w.-]+):/.exec(url) || [])[1] || (JSON.parse(opt.body || "{}").model ?? new URL(url).host);
  const r = env.PROBE_LIMIT && /flash(?!-lite)/.test(modell) ? new Response("RESOURCE_EXHAUSTED PerDay", { status: 429 }) : await fetch(url, opt);
  zahl[modell + " " + r.status] = (zahl[modell + " " + r.status] || 0) + 1;
  console.log("[anfrage]", modell, r.status);
  return r;
}
const K = { env, wurzel: process.cwd(), holen, warte: (ms) => new Promise((r) => setTimeout(r, ms)), log: (...x) => console.log("[probe]", ...x) };
for (const was of process.argv.slice(2)) {
  const [kz, n] = was.split(":"), nr = +n, zwei = String(nr).padStart(2, "0");
  const E = JSON.parse(fs.readFileSync(`src/inhalt/${kz}/v${zwei}.json`, "utf8")), vorher = structuredClone(E);
  const seiten = fs.readFileSync(`material/${kz}-v${zwei}.k.txt`, "utf8").split(/^## F\d+\n/m).slice(1);
  console.log(`\n=== ${kz} Vorlesung ${nr}`);
  const offen = await veredeln(K, E, seiten, { kz, nr, einfach: kz !== "fw1", ersteller: E.meta.modelle?.erstellt });
  console.log("offen:", offen.join(", ") || "nichts");
  const alt = new Set(vorher.recap.split("\n"));
  console.log("--- neu im Überblick:\n" + E.recap.split("\n").filter((z) => !alt.has(z)).join("\n"));
  const je = new Map(vorher.fragen.map((f) => [f.id, f]));
  for (const f of E.fragen) {
    const a = je.get(f.id);
    if (!a) console.log("NEU", f.id, f.frage, "| richtig:", f.richtig.map((i) => f.antworten[i]).join(" / "), "| falsch:", f.antworten.filter((_, i) => !f.richtig.includes(i)).join(" / "), "| F" + f.folie);
    else if (a.antworten.join() !== f.antworten.join()) console.log("UMFORMULIERT", f.id, f.frage, "| vorher:", a.antworten.join(" / "), "| jetzt:", f.antworten.join(" / "));
    if (f.falsch) console.log("WAHL", f.id, JSON.stringify(f.falsch));
  }
  E.aussagen.forEach((a, i) => { if (a.text !== vorher.aussagen[i].text) console.log("AUSSAGE", a.id, "|", vorher.aussagen[i].text, "→", a.text); });
}
console.log("\nAnfragen:", JSON.stringify(zahl));
