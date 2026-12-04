// Netlify-Funktion „ki“: die KI-Zentrale des Klausurtrainers. Erreichbar unter /.netlify/functions/ki (nur POST, nur mit Anmeldung).
// Die Logik steht in kern.mjs, die Folientexte in material.mjs (erzeugt von src/ki_material.py). Schlüssel: Netlify › Environment variables.
import material from "./material.mjs";
import projekt from "./projekt.mjs"; // Bauplan und Dateiübersicht für die Werkstatt (nur Besitzer, erzeugt von src/ki_material.py)
import plugins from "./plugins/index.mjs"; // Erweiterungen (Werkzeuge für die Modelle)
import { erstelle } from "./kern.mjs";

const env = (k) => (globalThis.Netlify && globalThis.Netlify.env ? globalThis.Netlify.env.get(k) : undefined) ?? process.env[k];
const zentrale = erstelle({ env, fetch: (...a) => fetch(...a), material, projekt, plugins });
const antwort = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra } });
// Das Kraftbuch (eigene Website) darf von seiner Adresse aus nur die Rückmeldung zum Trainingsplan holen (ab 5.55). Alle anderen Schritte
// bleiben für fremde Adressen gesperrt, auch wenn ein gültiger Ausweis mitkommt.
const FREMD = { "https://fabians-kraftbuch.netlify.app": new Set(["status", "trainingsplan", "studienfrage"]) };
const herkunft = (req) => { const o = req.headers.get("origin") || ""; return Object.prototype.hasOwnProperty.call(FREMD, o) ? o : ""; };
const cors = (o) => (o ? { "access-control-allow-origin": o, vary: "origin" } : {});

export default async (req) => {
  const o = herkunft(req);
  if (req.method === "OPTIONS") return o ? new Response(null, { status: 204, headers: { ...cors(o), "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type, authorization", "access-control-max-age": "600" } })
    : new Response(null, { status: 403 });
  if (req.method !== "POST") return antwort(405, { ok: false, fehler: "eingabe", meldung: "Nur POST." });
  let daten = null;
  // Größere Anfragen nur für die Schritte „repo“ (Dateien für GitHub) und „hoeren“ (Sprachaufnahme), beide nur für den Besitzer;
  // der Kern kürzt alle Felder ohnehin.
  try { const roh = await req.text(); if (roh.length <= 60000 || (roh.length <= 4500000 && /^\s*\{\s*"was"\s*:\s*"(repo|hoeren)"/.test(roh))) daten = JSON.parse(roh); } catch (e) { daten = null; }
  if (!daten || typeof daten !== "object") return antwort(400, { ok: false, fehler: "eingabe", meldung: "Die Anfrage war unvollständig." });
  if (o && !FREMD[o].has(daten.was)) return antwort(403, { ok: false, fehler: "gesperrt", meldung: "Von dieser Seite aus nicht erlaubt." }, cors(o));
  const token = (/^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "") || [])[1] || "";
  const r = await zentrale.bearbeite({ token, daten });
  if (r.log) console.log(JSON.stringify(r.log)); // nur Schritt, Dauer, Modell. Keine Fragen, keine Namen.
  return antwort(r.status, r.body, cors(o));
};
