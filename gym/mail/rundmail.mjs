// Einmalige Rundmail „neues App-Symbol“ (ab 3.31). Aufruf nur über den Ablauf .github/workflows/gym-rundmail.yml.
// Umgebung: MAIL_KONTO, MAIL_PASSWORT (GitHub-Geheimnisse), EMPFAENGER (Adressen, durch Komma, Leerzeichen oder Zeilen getrennt; Namen optional als „Name <adresse>“), MODUS = vorschau | test | senden.
//   vorschau: nichts wird verschickt, nur Anzahl und Text.  test: nur eine Mail an MAIL_KONTO selbst.  senden: an alle Empfänger.
import { sendeMail, gueltig } from "./smtp.mjs";
import { neuesSymbol, willkommen } from "./texte.mjs";
const vorlage = process.env.VORLAGE === "willkommen" ? willkommen : neuesSymbol;

const e = process.env, modus = e.MODUS || "vorschau";
const roh = String(e.EMPFAENGER || "").split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
const liste = [], gesehen = new Set();
for (const z of roh) { const m = /^(?:(.*?)\s*<)?([^<>\s]+@[^<>\s]+)>?$/.exec(z); if (!m) { console.log("Übersprungen (keine Adresse): " + z.replace(/@.*/, "@…")); continue; }
  const a = m[2].toLowerCase(); if (!gueltig(a) || gesehen.has(a)) continue; gesehen.add(a); liste.push({ an: a, name: m[1] || "" }); }
console.log("Modus: " + modus + ", Empfänger: " + liste.length);
const probe = vorlage("Beispiel"); console.log("Betreff: " + probe.betreff + "\n--- Text ---\n" + probe.text);
if (modus === "vorschau") process.exit(0);
if (!e.MAIL_KONTO || !e.MAIL_PASSWORT) { console.error("MAIL_KONTO oder MAIL_PASSWORT fehlt."); process.exit(1); }
if (liste.length > 60) { console.error("Mehr als 60 Empfänger, abgebrochen."); process.exit(1); }
const ziele = modus === "test" ? [{ an: e.MAIL_KONTO.toLowerCase(), name: "" }] : modus === "senden" ? liste : null;
if (!ziele) { console.error("Unbekannter Modus."); process.exit(1); }
let ok = 0, fehl = 0;
for (const z of ziele) {
  const m = vorlage(z.name);
  try { await sendeMail({ konto: e.MAIL_KONTO, passwort: e.MAIL_PASSWORT, an: z.an, betreff: m.betreff, text: m.text, html: m.html, vonName: "Kraftbuch" }); ok++; console.log("Gesendet " + ok + "/" + ziele.length); }
  catch (x) { fehl++; console.log("Fehler bei Empfänger " + (ok + fehl) + ": " + String(x && x.message).slice(0, 60)); }
  await new Promise((r) => setTimeout(r, 1500));
}
console.log("Fertig: " + ok + " gesendet, " + fehl + " Fehler.");
process.exit(fehl ? 1 : 0);
