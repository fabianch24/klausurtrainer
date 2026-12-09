// Mailversand des Kraftbuchs (ab 3.31): kleiner SMTP-Client ohne Zusatzpakete, gedacht für Gmail (smtp.gmail.com:465 mit App-Passwort, kostenlos).
// Wird von der Netlify-Funktion „willkommen“ und vom Ablauf „Rundmail“ benutzt. Nichts wird gespeichert, das Passwort kommt aus Umgebungsvariablen.
import tls from "node:tls";

const kopf = (t) => String(t == null ? "" : t).replace(/[\r\n]+/g, " ").trim();
const b64 = (t) => Buffer.from(t, "utf8").toString("base64");
const umbruch = (s) => s.replace(/(.{76})/g, "$1\r\n").replace(/\r\n$/, "");
const wort = (t) => (/^[\x20-\x7e]*$/.test(t) ? t.replace(/(["\\])/g, "\\$1") : "=?UTF-8?B?" + b64(t) + "?=");
export const gueltig = (a) => /^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\]+$/.test(a) && a.length <= 254;

export function baueMail({ von, vonName, an, betreff, text, html, jetzt = new Date(), id = Math.random().toString(36).slice(2) }) {
  if (!gueltig(von) || !gueltig(an)) throw new Error("Adresse ungültig");
  const grenze = "kb-" + id + "-" + Math.random().toString(36).slice(2), dom = von.split("@")[1];
  const teil = (typ, inhalt) => "--" + grenze + "\r\nContent-Type: " + typ + "; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" + umbruch(b64(inhalt)) + "\r\n";
  return [
    "From: " + (vonName ? '"' + wort(kopf(vonName)).replace(/^"|"$/g, "") + '" ' : "") + "<" + von + ">",
    "To: <" + an + ">",
    "Subject: " + (/^[\x20-\x7e]*$/.test(kopf(betreff)) ? kopf(betreff) : "=?UTF-8?B?" + b64(kopf(betreff)) + "?="),
    "Date: " + jetzt.toUTCString().replace("GMT", "+0000"),
    "Message-ID: <" + id + "@" + dom + ">",
    "MIME-Version: 1.0",
    "Content-Type: multipart/alternative; boundary=\"" + grenze + "\"",
    "", teil("text/plain", text) + teil("text/html", html) + "--" + grenze + "--", ""].join("\r\n");
}

// Spricht SMTP über eine bestehende Verbindung. verbinde() liefert einen Socket (Standard: TLS zu Gmail), in den Tests ein nachgestellter Server.
export async function sendeMail({ konto, passwort, an, betreff, text, html, vonName = "Kraftbuch", host = "smtp.gmail.com", port = 465, verbinde = null, zeit = 20000 }) {
  const nachricht = baueMail({ von: konto, vonName, an, betreff, text, html });
  const sock = verbinde ? verbinde() : tls.connect({ host, port, servername: host });
  sock.setEncoding("utf8");
  let puffer = "", wartend = null, fehler = null;
  const pruefen = () => {
    if (!wartend) return;
    const z = puffer.split("\r\n"); z.pop(); // letzte, unvollständige Zeile bleibt
    const ende = z.findIndex((l) => /^\d{3} /.test(l));
    if (ende < 0) return;
    const antwort = z.slice(0, ende + 1); puffer = puffer.split("\r\n").slice(ende + 1).join("\r\n");
    const w = wartend; wartend = null; w(antwort[antwort.length - 1]);
  };
  sock.on("data", (d) => { puffer += d; pruefen(); });
  sock.on("error", (e) => { fehler = e; if (wartend) { const w = wartend; wartend = null; w(null); } });
  sock.on("close", () => { if (wartend) { const w = wartend; wartend = null; w(null); } });
  const lies = () => new Promise((res) => { wartend = res; pruefen(); setTimeout(() => { if (wartend === res) { wartend = null; res(null); } }, zeit).unref?.(); });
  const schritt = async (zeile, erwartet) => {
    if (zeile != null) sock.write(zeile + "\r\n");
    const a = await lies();
    if (!a || !erwartet.includes(a.slice(0, 3))) { const e = new Error("SMTP " + (a ? a.slice(0, 3) : fehler ? fehler.code || "Verbindung" : "Zeit")); e.antwort = a; throw e; }
    return a;
  };
  try {
    await schritt(null, ["220"]);
    await schritt("EHLO kraftbuch", ["250"]);
    await schritt("AUTH PLAIN " + b64("\0" + konto + "\0" + passwort), ["235"]);
    await schritt("MAIL FROM:<" + konto + ">", ["250"]);
    await schritt("RCPT TO:<" + an + ">", ["250", "251"]);
    await schritt("DATA", ["354"]);
    sock.write(nachricht.replace(/\r\n\./g, "\r\n..") + "\r\n.\r\n");
    const fertig = await lies();
    if (!fertig || fertig.slice(0, 3) !== "250") throw new Error("SMTP " + (fertig ? fertig.slice(0, 3) : "Zeit"));
    try { sock.write("QUIT\r\n"); } catch (e) { /* egal */ }
    return true;
  } finally { try { sock.end(); } catch (e) { /* egal */ } }
}
