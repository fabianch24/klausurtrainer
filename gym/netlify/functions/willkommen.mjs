// Netlify-Funktion „willkommen“ (ab 3.31): schickt der angemeldeten Person einmal die Willkommensmail mit der Anleitung „als App hinzufügen“.
// Die Adresse kommt NUR aus dem geprüften Firebase-Ausweis (E-Mail bestätigt), nie aus der Anfrage. Absender: Gmail-Konto aus MAIL_KONTO / MAIL_PASSWORT (Umgebungsvariablen).
import { sendeMail } from "../../mail/smtp.mjs";
import { willkommen } from "../../mail/texte.mjs";
import { pruefeAusweis } from "../../mail/ausweis.mjs";

const env = (k) => (globalThis.Netlify && globalThis.Netlify.env ? globalThis.Netlify.env.get(k) : undefined) ?? process.env[k];
const antwort = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const gesendet = new Map(); // je Instanz: eine Person höchstens einmal pro Stunde (die App merkt sich zusätzlich in Firestore, dass es erledigt ist)

export default async (req) => {
  if (req.method !== "POST") return antwort(405, { ok: false, fehler: "eingabe" });
  const konto = env("MAIL_KONTO"), passwort = env("MAIL_PASSWORT");
  if (!konto || !passwort) return antwort(503, { ok: false, fehler: "mail" });
  const token = (/^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "") || [])[1] || "";
  let nutzer;
  try { nutzer = await pruefeAusweis(token, { projekte: String(env("FIREBASE_PROJEKT") || "fabians-kraftbuch").split(/[\s,;]+/).filter(Boolean) }); } catch (e) { return antwort(401, { ok: false, fehler: "anmeldung" }); }
  if (!nutzer.email) return antwort(422, { ok: false, fehler: "ohne-mail" });
  const t = Date.now(); if (t - (gesendet.get(nutzer.uid) || 0) < 3600000) return antwort(200, { ok: true, schon: true });
  try { const m = willkommen(nutzer.name); await sendeMail({ konto, passwort, an: nutzer.email, betreff: m.betreff, text: m.text, html: m.html, vonName: "Fabians Kraftbuch" }); }
  catch (e) { console.log(JSON.stringify({ was: "willkommen", fehler: String(e && e.message).slice(0, 60) })); return antwort(502, { ok: false, fehler: "senden" }); }
  gesendet.set(nutzer.uid, t); if (gesendet.size > 2000) gesendet.delete(gesendet.keys().next().value);
  return antwort(200, { ok: true });
};
