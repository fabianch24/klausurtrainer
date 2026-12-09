/* ---------- Willkommensmail (ab 3.31, Fabian 09.12.2026: „wenn man sich einloggt, bekommt man automatisch eine Mail, wie man die Website als Web-App benutzt“) ----------
   Nach der ersten Anmeldung schickt die Netlify-Funktion „willkommen“ eine Mail an die bestätigte Google-Adresse der Person (Anleitung: zum Home-Bildschirm hinzufügen).
   Dass es erledigt ist, steht in nutzer/<uid>/daten/willkommen (private Daten, keine neue Regel nötig). Klappt der Versand nicht, versucht es der nächste Start (höchstens stündlich). */
// Nur Konten, die ab diesem Zeitpunkt angelegt wurden (2026-12-09 16:30 UTC): Wer vorher schon ein Konto hatte, bekommt stattdessen die einmalige Rundmail (kein doppelter Versand).
const WILLKOMMEN_AB = 1796833800000;
const MAIL_URL = location.origin + "/.netlify/functions/willkommen";
async function willkommenPruefen() {
  if (!S.nutzer || !FB.fs || !S.nutzer.email || !navigator.onLine) return;
  const seit = Date.parse(S.nutzer.metadata && S.nutzer.metadata.creationTime || ""); if (!(seit >= WILLKOMMEN_AB)) return;
  const uid = S.nutzer.uid, schl = "kb-willkommen-" + uid;
  if (ls.get(schl, 0) === 1 || jetzt() - ls.get(schl + "-t", 0) < 3600000) return;
  try {
    const dok = FB.fs.doc(FB.db, "nutzer", uid, "daten", "willkommen");
    if ((await FB.fs.getDoc(dok)).exists()) { ls.set(schl, 1); return; }
    // Solange es das alte Konto noch gibt (FB.alt): Wer Daten übernommen hat (oder noch entscheiden muss), kannte das Kraftbuch schon und bekommt die Rundmail, keine Willkommensmail.
    if (FB.alt) { const u = await FB.fs.getDoc(uebDok()); if (!u.exists() || !u.data().nein) return; }
    ls.set(schl + "-t", jetzt());
    const token = await S.nutzer.getIdToken();
    const r = await fetch(MAIL_URL, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: "{}" });
    const j = await r.json().catch(() => null);
    if (j && j.ok) { await FB.fs.setDoc(dok, { t: jetzt() }); ls.set(schl, 1); }
  } catch (e) { /* nächster Start */ }
}
