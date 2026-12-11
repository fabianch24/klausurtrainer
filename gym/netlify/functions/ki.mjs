// Netlify-Funktion „ki“ der Kraftbuch-Seite: die eigene KI des Kraftbuchs (ab 3.18), erreichbar unter /.netlify/functions/ki,
// nur von der eigenen Seite (gleiche Adresse, kein CORS). Die Logik steht in gym/ki/kern.mjs. Schlüssel: Umgebungsvariablen der Seite.
import { erstelle } from "../../ki/kern.mjs";

const env = (k) => (globalThis.Netlify && globalThis.Netlify.env ? globalThis.Netlify.env.get(k) : undefined) ?? process.env[k];
const seite = env("URL") || "https://fabians-kraftbuch.netlify.app";
const ki = erstelle({ env, fetch: (...a) => fetch(...a), studienUrl: seite + "/studien.json" });
const antwort = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });

export default async (req) => {
  if (req.method !== "POST") return antwort(405, { ok: false, fehler: "eingabe", meldung: "Nur POST." });
  let daten = null;
  try { const roh = await req.text(); if (roh.length <= 320000) daten = JSON.parse(roh); /* ab 3.94 Platz für ein kleines Essensfoto */ if (daten && daten.was !== "essen" && roh.length > 40000) daten = null; } catch (e) { daten = null; }
  const token = (/^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "") || [])[1] || "";
  const r = await ki.bearbeite({ token, daten });
  if (r.log) console.log(JSON.stringify(r.log)); // nur Schritt, Dauer, Modell. Keine Fragen, keine Namen.
  return antwort(r.status, r.body);
};
