// Feinschliff neuer Vorlesungen (ab 7.47): das, was die Vorlesungen vom 24. und 25.12. von Hand bekommen haben, mit kostenlosen Modellen.
//  fair             richtige Antwort nicht an Länge oder Wörtern wie „immer“, „nur“ erratbar (7.28)
//  zusammenfassung  „Klausurrelevant: Das musst du können“ (Schnelldurchgang) und was die Aufgaben abfragen, aber der Überblick nicht erklärt (7.39, 7.41)
//  mehrfach         Literaturdidaktik: Mehrfachfragen für die Probeklausur, Kennung -mcNN (7.14, 7.35)
//  falsch           „Zu deiner Wahl“: ein Satz je verwechselbarer falscher Antwort, Feld „falsch“ an der Frage (7.46)
// Jede Änderung prüft ein zweites Modell gegen die Folien. Klappt ein Schritt nicht (Kontingent), steht er in meta.offen und ein
// späterer Lauf holt ihn nach. Einheiten ohne meta.offen werden nie angefasst.
import { frage, zweitPruefung, blindPruefung, abschnitte, folie, folientext, schwacheErklaerung } from "./neu.mjs";

const STARK = ["gemini-3.6-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"];
const LEICHT = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"];
export const SCHRITTE = ["fair", "zusammenfassung", "mehrfach", "falsch"];

const flach = (s) => String(s || "").replace(/\s+/g, " ").trim();
const kurz = (d) => d.id.split("-").pop();
const elementId = (x) => String(x || "").trim().replace(/[\[\]]/g, "").split("-").pop().toLowerCase();
const liste = (x) => (Array.isArray(x) ? x : []);
const VERRAET = /(^|[^a-zäöüß])(immer|nur|ausschließlich|niemals|nie|stets|keinerlei|grundsätzlich|automatisch|allein|vollständig|sämtliche)(?![a-zäöüß])/i;
const richtige = (f) => f.antworten.filter((_, i) => f.richtig.includes(i));
const falsche = (f) => f.antworten.filter((_, i) => !f.richtig.includes(i));

// Lässt sich die Lösung an der Form erraten? (etwas strenger als der Hinweis in src/daten.py)
export function erratbar(f) {
  if (f.richtig.length !== 1) return false;
  const r = richtige(f)[0], fs = falsche(f);
  if (r.length > 25 && r.length > Math.max(...fs.map((x) => x.length)) * 1.2) return true;
  return !VERRAET.test(r) && fs.filter((x) => VERRAET.test(x)).length >= 2;
}

// Korrekturlesen (Probelauf 25.12.: „Das Ververzichten“, „rebellious Verhalten“). Nur kleine Änderungen werden übernommen.
const KORREKTUR = `Du liest deutsche Sätze Korrektur. Verbessere NUR Rechtschreibung, Grammatik, erfundene oder englische Wörter. Inhalt, Wortwahl und Länge bleiben. Folienangaben wie (F12) bleiben.
Gib NUR JSON zurück, nur für fehlerhafte Sätze: {"korrekturen": [{"nr": 3, "text": "…"}]}.`;
export function kleinGeaendert(alt, neu) {
  const w = (s) => new Set(s.toLowerCase().match(/[a-zäöüß0-9]+/g) || []), a = w(alt), b = w(neu);
  return !!neu && Math.abs(neu.length - alt.length) <= Math.max(6, alt.length * 0.12) && [...a].filter((x) => b.has(x)).length >= a.size * 0.7
    && (alt.match(/F\d+/g) || []).join() === (neu.match(/F\d+/g) || []).join();
}
async function korrektur(K, texte) {
  if (!texte.length) return texte;
  try {
    const { daten } = await frage(K, { modelle: LEICHT, system: KORREKTUR, text: texte.map((t, i) => `${i + 1}: ${t}`).join("\n"), maxTokens: 8000 });
    const aus = [...texte];
    for (const x of liste(daten && daten.korrekturen)) { const i = x && x.nr - 1, t = flach(x && x.text); if (aus[i] && kleinGeaendert(aus[i], t)) aus[i] = t; }
    return aus;
  } catch (e) { K.log("Korrekturlesen nicht möglich: " + String(e.message).slice(0, 120)); return texte; }
}

// Neue falsche Antworten müssen etwa so lang sein wie die richtige, sonst verrät die Länge die Lösung in die andere Richtung
const spanne = (r) => [Math.round(Math.min(r.length * 0.6, r.length - 10)), Math.round(Math.max(r.length * 1.2, r.length + 8))];
export function passendLang(r, fs) {
  const [von, bis] = spanne(r);
  return fs.every((x) => x.length >= von && x.length <= bis) && Math.min(...fs.map((x) => x.length)) <= r.length * 1.05 + 3;
}

const FAIR = `Du überarbeitest Prüfungsfragen, bei denen man die Lösung an der Form errät. Grundlage sind die Folien.
Schreibe NUR die falschen Antworten neu (gleiche Anzahl, gleiche Fehlvorstellung). Jede ist so knapp und so gebaut wie die richtige und hält die angegebene Zeichenzahl ein; nicht ausschmücken. Sie müssen eindeutig falsch bleiben. Fehlerfreies, natürliches Deutsch. Keine Wörter wie „immer“, „nur“, „ausschließlich“, „nie“.
Gib NUR JSON zurück: {"fragen": [{"id": "f03", "falsch": ["…", "…", "…"]}]}.`;

// Aussagen werden bewusst nicht umformuliert: Ohne „nur“ oder „stets“ wird eine falsche Aussage leicht halb wahr (Probelauf 25.12.).
async function fair(K, E, seiten, ctx) {
  const fragen = E.fragen.filter(erratbar);
  if (!fragen.length) return "nichts zu tun";
  const text = fragen.map((f) => `[${kurz(f)}] Frage: ${f.frage}\n  richtig (${richtige(f)[0].length} Zeichen): ${richtige(f)[0]}\n  falsch (neu je ${spanne(richtige(f)[0]).join(" bis ")} Zeichen): ${falsche(f).join(" || ")}`).join("\n")
    + "\n\nFolien:\n" + folientext(seiten, 1000, 50000);
  const { daten } = await frage(K, { modelle: STARK, system: FAIR, text, maxTokens: 8000 });
  const roh = [];
  for (const x of liste(daten && daten.fragen)) {
    const f = fragen.find((q) => kurz(q) === elementId(x && x.id)), fs = liste(x && x.falsch).map(flach).filter(Boolean);
    if (f && fs.length === f.antworten.length - 1) roh.push({ f, fs });
  }
  const gelesen = await korrektur(K, roh.flatMap((x) => x.fs));
  const neu = new Map();
  let k = 0;
  for (const { f, fs: alt } of roh) {
    const fs = gelesen.slice(k, (k += alt.length)), r = richtige(f)[0];
    if (new Set([r, ...fs]).size !== fs.length + 1 || !passendLang(r, fs)) continue;
    let i = 0; const g = { ...f, antworten: f.antworten.map((a, n) => (f.richtig.includes(n) ? a : fs[i++])) };
    if (!erratbar(g)) neu.set(kurz(f), g);
  }
  if (!neu.size) return "nichts übernommen";
  const p = await blindPruefung(K, { fragen: [...neu.values()], aussagen: [] }, seiten, ctx.ersteller, ctx.einfach);
  if (p.abweichend && !p.probleme.length) return "Gegenprobe unsicher, nichts übernommen";
  for (const x of p.probleme) neu.delete(x.id);
  E.fragen = E.fragen.map((f) => neu.get(kurz(f)) || f);
  return `${neu.size} von ${fragen.length} Fragen neu formuliert`;
}

// Jeder Punkt wird als eigener Abschnitt geprüft, damit nur Beanstandetes wegfällt
async function gepruefte(K, texte, seiten, ersteller) {
  if (!texte.length) return [];
  const z = await zweitPruefung(K, texte.map((t, i) => `### Punkt ${i + 1}\n- ${t}`).join("\n"), seiten, ersteller);
  const raus = new Set(liste(z.probleme).filter((p) => p && ["falsch", "unbelegt", "mehrdeutig"].includes(String(p.urteil).toLowerCase())).map((p) => (/(\d+)\]?\s*$/.exec(String(p.id)) || [])[1]));
  return texte.map((t, i) => (raus.has(String(i + 1)) ? null : t));
}

const ZUSAMMEN = `Du vervollständigst eine Lernzusammenfassung, allein anhand der Folien. Sie bekommt den Überblick in Abschnitten [u1], [u2] … und alles, was die Übungsaufgaben abfragen.
1. "koennen": 3 bis 6 kurze Punkte „Das musst du können“: die wichtigsten Begriffe, Unterscheidungen und Modelle, Fachbegriffe **fett**, am Ende die Folie, z. B. "Der **Vortrag** und der **Advance Organizer** (F16–18)."
2. "ergaenzungen": Gehe jede Aufgabe durch. Lässt sie sich allein mit dem Überblick nicht lösen, oder nennt der Überblick einen Fachbegriff nur, ohne ihn zu erklären, dann ergänze im passenden Abschnitt einen Punkt, der genau das erklärt, mit Folie. Nichts wiederholen, was schon dasteht. Nichts, was nicht auf den Folien steht.
Gib NUR JSON zurück: {"koennen": ["… (F6)"], "ergaenzungen": [{"abschnitt": "u2", "punkte": ["… (F12)"]}]}.`;

async function zusammenfassung(K, E, seiten, ctx) {
  const teile = abschnitte(E.recap);
  const aufgaben = [...E.fragen.map((f) => `- ${f.frage} → ${richtige(f).join(" / ")}`), ...E.aussagen.map((a) => `- ${a.text} → ${a.wahr ? "stimmt" : "stimmt nicht: " + a.erklaerung}`), ...E.karten.map((k) => `- ${k.vorne} → ${k.hinten}`)];
  const text = "Überblick:\n" + teile.map((a) => `[${a.id}] ${a.text}`).join("\n\n") + "\n\nAufgaben:\n" + aufgaben.join("\n") + "\n\nFolien:\n" + folientext(seiten, 1000, 45000);
  const { daten } = await frage(K, { modelle: STARK, system: ZUSAMMEN, text, maxTokens: 10000 });
  // Nur Punkte mit gültiger Folie
  const gut = (s) => { const t = flach(s).replace(/^[-•]\s*/, ""), m = /\(F(\d+)(?:\s?[–-]\s?(\d+))?[^)]*\)/.exec(t); return t.length >= 15 && t.length <= 400 && m && folie(m[2] ? m[1] + "-" + m[2] : m[1], seiten.length) != null && !E.recap.includes(t) ? t : ""; };
  const hat = /^### Klausurrelevant/m.test(E.recap);
  const koennen = hat ? [] : liste(daten && daten.koennen).map(gut).filter(Boolean).slice(0, 6);
  const neu = [];
  for (const x of liste(daten && daten.ergaenzungen)) {
    const nr = +((/u(\d+)/i.exec(String(x && x.abschnitt)) || [])[1] || 0);
    if (nr < 1 || nr > teile.length) continue;
    for (const p of liste(x.punkte).map(gut).filter(Boolean)) if (neu.length < 12 && !neu.some((y) => y.p === p)) neu.push({ nr, p });
  }
  if (!hat && koennen.length < 3) throw new Error("kein „Das musst du können“ bekommen");
  const ok = await gepruefte(K, await korrektur(K, [...koennen, ...neu.map((x) => x.p)]), seiten, ctx.ersteller);
  const k = ok.slice(0, koennen.length).filter(Boolean), dazu = neu.filter((_, i) => ok[koennen.length + i]);
  const rumpf = teile.map((t, i) => { const p = dazu.filter((x) => x.nr === i + 1).map((x) => "- " + x.p); return p.length ? t.text.trimEnd() + "\n" + p.join("\n") + "\n" : t.text; }).join("\n");
  E.recap = ((k.length >= 2 ? "### Klausurrelevant: Das musst du können\n" + k.map((t) => "- " + t).join("\n") + "\n\n" : "") + rumpf).replace(/\n{3,}/g, "\n\n").trim();
  return `${k.length} „Das musst du können“, ${dazu.length} Ergänzungen`;
}

const MEHRFACH = `Du schreibst Ankreuzaufgaben mit MEHREREN richtigen Antworten wie in einer Klausur (Lehramt Grundschule), allein anhand der Folien. 6 Fragen, je 5 Antworten, davon 2 oder 3 richtig (die Zahl wechselt von Frage zu Frage). Falsche Antworten sind plausible Verwechslungen, eindeutig falsch. Alle Antworten etwa gleich lang, ohne „immer“, „nur“, „nie“. Erklärung: zwei bis drei Sätze, warum die richtigen stimmen und was an den falschen nicht passt. Frage nach Stoff, nie nach der Vorlesung selbst. Wiederhole die vorhandenen Fragen nicht.
Gib NUR JSON zurück: {"fragen": [{"frage": "…", "richtig": ["…", "…"], "falsch": ["…", "…", "…"], "erklaerung": "…", "folie": "12"}]}.`;

async function mehrfach(K, E, seiten, ctx) {
  if (ctx.kz !== "fd1") return "nichts zu tun";
  if (E.fragen.some((f) => /-mc\d/.test(f.id))) return "schon da";
  const text = "Vorhandene Fragen:\n" + E.fragen.map((f) => "- " + f.frage).join("\n") + "\n\nFolien:\n" + folientext(seiten, 1200, 60000);
  const { daten } = await frage(K, { modelle: STARK, system: MEHRFACH, text, maxTokens: 12000 });
  const roh = [];
  for (const q of liste(daten && daten.fragen)) {
    const fr = flach(q && q.frage), erkl = flach(q && q.erklaerung), f = folie(q && q.folie, seiten.length);
    const r = liste(q && q.richtig).map(flach).filter(Boolean), falsch = liste(q && q.falsch).map(flach).filter(Boolean), alle = [...r, ...falsch];
    if (!fr || f == null || schwacheErklaerung(erkl) || r.length < 2 || r.length > 4 || falsch.length < 2 || alle.length < 4 || alle.length > 6 || new Set(alle).size !== alle.length) continue;
    roh.push({ id: `${ctx.kz}-v${ctx.nr}-f${90 + roh.length}`, vl: ctx.nr, stufe: 2, frage: fr, antworten: alle, richtig: r.map((_, i) => i), mehrfach: true, erklaerung: erkl, folie: f });
  }
  if (roh.length < 3) throw new Error("zu wenig brauchbare Mehrfachfragen (" + roh.length + ")");
  const gelesen = await korrektur(K, roh.flatMap((f) => [f.frage, f.erklaerung, ...f.antworten]));
  let k = 0;
  for (const f of roh) { f.frage = gelesen[k++]; f.erklaerung = gelesen[k++]; f.antworten = f.antworten.map(() => gelesen[k++]); }
  const p = await blindPruefung(K, { fragen: roh, aussagen: [] }, seiten, "", false);
  if (p.abweichend && !p.probleme.length) throw new Error("Gegenprobe der Mehrfachfragen zu unsicher");
  const raus = new Set(p.probleme.map((x) => x.id)), rest = roh.filter((f) => !raus.has(kurz(f)));
  if (rest.length < 3) throw new Error("Gegenprobe ließ zu wenig Mehrfachfragen übrig");
  E.fragen = [...E.fragen, ...rest.map((f, i) => ({ ...f, id: `${ctx.kz}-v${ctx.nr}-mc${String(i + 1).padStart(2, "0")}` }))];
  return rest.length + " Mehrfachfragen";
}

// 7.46: Sätze nur zu Fachbegriffen, nicht zu ganzen Beschreibungen
const istBegriff = (a) => /^\p{L}/u.test(a) && a.length <= 60 && a.split(/\s+/).length <= 6 && !/[.?!]$/.test(a);
const FALSCH = `Lernende haben bei einer Frage eine falsche Antwort gewählt. Du schreibst dazu je EINEN Satz, der erklärt, was dieser gewählte Begriff wirklich bedeutet, damit man ihn nicht mehr verwechselt, z. B. "Syntax": "Die Syntax beschreibt den Satzbau: wie Wörter zu Sätzen zusammengesetzt werden."
NUR für verwechselbare Fachbegriffe, Modelle, Personen oder Konzepte, die auf den Folien erklärt sind (die Antwort ist der Begriff selbst, kein ganzer Satz). Keine Anmerkungen dazu, ob oder wie der Begriff auf den Folien vorkommt. Für offensichtlich Falsches, ganze Fallbeschreibungen oder Begriffe ohne Folienerklärung schreibst du NICHTS. Nie „die Antwort ist falsch“ schreiben.
Gib NUR JSON zurück: {"saetze": [{"id": "f03", "antwort": "B", "satz": "…"}]}.`;

async function falschSaetze(K, E, seiten, ctx) {
  if (!ctx.falsch) return "nichts zu tun";
  const text = E.fragen.map((f) => `[${kurz(f)}] ${f.frage} (Folie ${f.folie})\n` + f.antworten.map((a, i) => `  ${"ABCDEF"[i]}) ${a}${f.richtig.includes(i) ? "  (richtig, kein Satz)" : ""}`).join("\n")).join("\n") + "\n\nFolien:\n" + folientext(seiten, 1000, 45000);
  const { daten } = await frage(K, { modelle: LEICHT, system: FALSCH, text, maxTokens: 10000 });
  const saetze = [];
  for (const x of liste(daten && daten.saetze)) {
    const f = E.fragen.find((q) => kurz(q) === elementId(x && x.id)); if (!f) continue;
    const i = "ABCDEF".indexOf(String(x.antwort || "").trim().charAt(0).toUpperCase()), t = flach(x.satz);
    if (i < 0 || i >= f.antworten.length || f.richtig.includes(i) || !istBegriff(f.antworten[i]) || t.length < 30 || t.length > 260 || /antwort/i.test(t)) continue;
    saetze.push({ f, a: f.antworten[i], t });
  }
  (await korrektur(K, saetze.map((s) => s.t))).forEach((t, i) => { saetze[i].t = t; });
  const ok = await gepruefte(K, saetze.map((s) => `${s.a}: ${s.t} (F${s.f.folie})`), seiten, ctx.ersteller);
  const je = new Map();
  saetze.forEach((s, i) => { if (ok[i]) je.set(s.f.id, { ...(je.get(s.f.id) || {}), [s.a]: s.t }); });
  E.fragen = E.fragen.map((f) => (je.has(f.id) ? { ...f, falsch: je.get(f.id) } : f));
  return [...je.values()].reduce((n, x) => n + Object.keys(x).length, 0) + " Sätze zu falschen Antworten";
}

const TUN = { fair, zusammenfassung, mehrfach, falsch: falschSaetze };
export const FALSCH_FAECHER = ["sb1", "sb2", "fd1", "fw1"]; // Februarfächer

// E: Einheit (wird geändert). ctx: { kz, nr, einfach, ersteller, ende }. Liefert die Schritte, die noch offen sind.
export async function veredeln(K, E, seiten, ctx, schritte = SCHRITTE) {
  ctx = { falsch: FALSCH_FAECHER.includes(ctx.kz), ...ctx };
  const offen = [];
  for (const s of schritte) {
    // Sätze zu falschen Antworten hängen am Antworttext: erst nach dem Umformulieren
    if ((s === "falsch" && offen.includes("fair")) || (ctx.ende && Date.now() > ctx.ende)) { offen.push(s); continue; }
    try { K.log(`${s}: ${await TUN[s](K, E, seiten, ctx)}`); }
    catch (e) { offen.push(s); K.log(`${s} nicht möglich: ${String(e.message).slice(0, 200)}`); }
  }
  return offen;
}
