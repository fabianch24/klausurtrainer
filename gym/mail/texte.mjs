// Texte der Kraftbuch-Mails (ab 3.31). Seite und Symbol kommen von der eigenen Kraftbuch-Seite.
export const SEITE = "https://fabians-kraftbuch.netlify.app";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const vorname = (name) => { const v = String(name || "").replace(/[\r\n<>]/g, " ").trim().split(/\s+/)[0] || ""; return v.slice(0, 30); };
const gruss = (name) => { const v = vorname(name); return v ? "Hallo " + v + "," : "Hallo,"; };

const SCHRITTE = {
  iphone: ["Öffne " + SEITE.replace("https://", "") + " in Safari (nicht in einer anderen App).",
    "Tippe auf das Teilen-Symbol (Quadrat mit Pfeil nach oben). Siehst du es nicht, tippe zuerst unten rechts auf die drei Punkte.",
    "Scrolle im Menü nach unten und tippe auf „Zum Home-Bildschirm“.",
    "Tippe oben rechts auf „Hinzufügen“."],
  android: ["Öffne " + SEITE.replace("https://", "") + " in Chrome.",
    "Tippe oben rechts auf die drei Punkte.",
    "Tippe auf „App installieren“ (oder „Zum Startbildschirm hinzufügen“) und bestätige mit „Installieren“."],
};
const liste = (a) => a.map((s, i) => (i + 1) + ". " + s).join("\n");
const listeHtml = (a) => "<ol style=\"margin:6px 0 16px;padding-left:22px\">" + a.map((s) => "<li style=\"margin:4px 0\">" + esc(s) + "</li>").join("") + "</ol>";
const rahmen = (inhalt) => "<!doctype html><html lang=\"de\"><body style=\"margin:0;background:#f5f1ea\"><div style=\"max-width:520px;margin:0 auto;padding:24px 20px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1d1d1f\">" + inhalt
  + "<table role=\"presentation\" style=\"margin-top:28px;border-top:1px solid #ddd6ca;padding-top:14px\"><tr><td style=\"padding-right:10px\"><img src=\"" + SEITE + "/icon-192.png\" width=\"36\" height=\"36\" alt=\"Kraftbuch\" style=\"border-radius:9px;display:block\"></td><td style=\"color:#6e6e73;font-size:13px;line-height:1.4\"><strong style=\"color:#1d1d1f\">Kraftbuch</strong><br>" + esc(SEITE.replace("https://", "")) + "</td></tr></table></div></body></html>";

export function willkommen(name) {
  const text = gruss(name) + "\n\nschön, dass du im Kraftbuch angemeldet bist. Damit es sich wie eine echte App anfühlt (eigenes Symbol, ohne Browserleiste, schneller Start), füge die Seite zum Home-Bildschirm hinzu. Das dauert eine halbe Minute.\n\n"
    + "iPhone (Safari)\n" + liste(SCHRITTE.iphone) + "\n\nAndroid (Chrome)\n" + liste(SCHRITTE.android)
    + "\n\nDanach startest du das Kraftbuch über das neue Symbol. Du bleibst angemeldet und deine Trainings liegen in deinem Konto.\n\nViel Erfolg beim Training!\nFabian\n";
  const html = rahmen("<img src=\"" + SEITE + "/icon-192.png\" width=\"72\" height=\"72\" alt=\"Kraftbuch\" style=\"border-radius:16px;display:block;margin-bottom:16px\">"
    + "<p>" + esc(gruss(name)) + "</p><p>schön, dass du im Kraftbuch angemeldet bist. Damit es sich wie eine echte App anfühlt (eigenes Symbol, ohne Browserleiste, schneller Start), füge die Seite zum Home-Bildschirm hinzu. Das dauert eine halbe Minute.</p>"
    + "<p style=\"margin-bottom:0\"><strong>iPhone (Safari)</strong></p>" + listeHtml(SCHRITTE.iphone) + "<p style=\"margin-bottom:0\"><strong>Android (Chrome)</strong></p>" + listeHtml(SCHRITTE.android)
    + "<p>Danach startest du das Kraftbuch über das neue Symbol. Du bleibst angemeldet und deine Trainings liegen in deinem Konto.</p><p>Viel Erfolg beim Training!<br>Fabian</p>");
  return { betreff: "Willkommen im Kraftbuch: so nutzt du es als App", text, html };
}

export function neuesSymbol(name) {
  const loeschen = ["iPhone: Halte das Kraftbuch-Symbol gedrückt, tippe auf „App entfernen“ und dann auf „Vom Home-Bildschirm entfernen“.", "Android: Halte das Symbol gedrückt und tippe auf „Deinstallieren“ (oder „Entfernen“)."];
  const text = gruss(name) + "\n\ndas Kraftbuch hat ein neues App-Symbol (siehe Bild in der HTML-Ansicht dieser Mail: " + SEITE + "/icon-512.png).\n\n"
    + "Willst du es sehen, musst du die App einmal löschen und neu hinzufügen, denn dein Handy merkt sich das alte Symbol:\n\n1. Öffne das Kraftbuch noch einmal mit Internet, damit alles gespeichert ist.\n2. App löschen:\n   " + loeschen.join("\n   ")
    + "\n3. Seite im Browser öffnen und neu hinzufügen:\n\niPhone (Safari)\n" + liste(SCHRITTE.iphone) + "\n\nAndroid (Chrome)\n" + liste(SCHRITTE.android)
    + "\n\nMelde dich danach wieder an und tippe im Kraftbuch auf „Alte Daten übernehmen“ (auf der Profilseite). Dann kommen deine bisherigen Trainings, dein Essen, deine Posts und deine Freunde mit.\n\nFabian\n";
  const html = rahmen("<p>" + esc(gruss(name)) + "</p><p>das Kraftbuch hat ein <strong>neues App-Symbol</strong>:</p>"
    + "<img src=\"" + SEITE + "/icon-512.png\" width=\"128\" height=\"128\" alt=\"Neues Kraftbuch-Symbol\" style=\"border-radius:28px;display:block;margin:12px 0 18px\">"
    + "<p>Willst du es sehen, musst du die App einmal löschen und neu hinzufügen, denn dein Handy merkt sich das alte Symbol.</p>"
    + "<ol style=\"padding-left:22px\"><li style=\"margin:6px 0\">Öffne das Kraftbuch noch einmal mit Internet, damit alles gespeichert ist.</li>"
    + "<li style=\"margin:6px 0\">App löschen:<ul style=\"padding-left:18px\">" + loeschen.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ul></li>"
    + "<li style=\"margin:6px 0\">Seite im Browser öffnen und neu hinzufügen:</li></ol>"
    + "<p style=\"margin-bottom:0\"><strong>iPhone (Safari)</strong></p>" + listeHtml(SCHRITTE.iphone) + "<p style=\"margin-bottom:0\"><strong>Android (Chrome)</strong></p>" + listeHtml(SCHRITTE.android)
    + "<p>Melde dich danach wieder an und tippe im Kraftbuch auf <strong>„Alte Daten übernehmen“</strong> (auf der Profilseite). Dann kommen deine bisherigen Trainings, dein Essen, deine Posts und deine Freunde mit.</p><p>Fabian</p>");
  return { betreff: "Das Kraftbuch hat ein neues App-Symbol", text, html };
}
