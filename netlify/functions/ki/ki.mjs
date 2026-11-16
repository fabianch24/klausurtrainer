// Netlify-Funktion „ki“: die KI-Zentrale des Klausurtrainers. Erreichbar unter /.netlify/functions/ki (nur POST, nur mit Anmeldung).
// Die Logik steht in kern.mjs, die Folientexte in material.mjs (erzeugt von src/ki_material.py). Schlüssel: Netlify › Environment variables.
import material from "./material.mjs";
import projekt from "./projekt.mjs"; // Bauplan und Dateiübersicht für die Werkstatt (nur Besitzer, erzeugt von src/ki_material.py)
import plugins from "./plugins/index.mjs"; // Erweiterungen (Werkzeuge für die Modelle)
import { erstelle } from "./kern.mjs";
import { olatListe } from "./olat.mjs"; // Hilfe für den Studium-Abruf (listet OLAT-Dateien, ohne Anmeldung bei der KI)

const env = (k) => (globalThis.Netlify && globalThis.Netlify.env ? globalThis.Netlify.env.get(k) : undefined) ?? process.env[k];
const zentrale = erstelle({ env, fetch: (...a) => fetch(...a), material, projekt, plugins });
const antwort = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });

export default async (req) => {
  if (req.method !== "POST") return antwort(405, { ok: false, fehler: "eingabe", meldung: "Nur POST." });
  let daten = null;
  // Größere Anfragen nur für den Schritt „repo“ (Dateien für GitHub, Besitzer); der Kern kürzt alle Felder ohnehin.
  try { const roh = await req.text(); if (roh.length <= 60000 || (roh.length <= 4500000 && /^\s*\{\s*"was"\s*:\s*"repo"/.test(roh))) daten = JSON.parse(roh); } catch (e) { daten = null; }
  if (!daten || typeof daten !== "object") return antwort(400, { ok: false, fehler: "eingabe", meldung: "Die Anfrage war unvollständig." });
  if (daten.was === "olat-liste") { const o = await olatListe(daten, (...a) => fetch(...a)); return antwort(o.status, o.body); }
  const token = (/^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "") || [])[1] || "";
  const r = await zentrale.bearbeite({ token, daten });
  if (r.log) console.log(JSON.stringify(r.log)); // nur Schritt, Dauer, Modell. Keine Fragen, keine Namen.
  return antwort(r.status, r.body);
};
