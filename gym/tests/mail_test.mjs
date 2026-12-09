// Mailversand des Kraftbuchs (gym/mail): SMTP-Dialog gegen einen nachgestellten Server, Texte, Ausweis-Prüfung. Aufruf: node gym/tests/mail_test.mjs
import net from "node:net";
import { sendeMail, baueMail, gueltig } from "../mail/smtp.mjs";
import { willkommen, neuesSymbol, vorname } from "../mail/texte.mjs";
import { pruefeAusweis } from "../mail/ausweis.mjs";
let fehler = 0; const ok = (b, t) => { console.log((b ? "OK   " : "FEHLER ") + t); if (!b) fehler++; };

function fakeServer({ auth = "235 ok", rcpt = "250 ok" } = {}) {
  const log = []; let daten = "";
  const srv = net.createServer((s) => {
    s.write("220 fake ready\r\n"); let puffer = "", inData = false;
    s.on("data", (d) => { puffer += d; let i;
      while ((i = puffer.indexOf("\r\n")) >= 0) { const z = puffer.slice(0, i); puffer = puffer.slice(i + 2);
        if (inData) { if (z === ".") { inData = false; s.write("250 queued\r\n"); } else daten += z + "\r\n"; continue; }
        log.push(z.startsWith("AUTH") ? "AUTH" : z);
        if (z.startsWith("EHLO")) s.write("250-fake\r\n250-AUTH PLAIN\r\n250 8BITMIME\r\n");
        else if (z.startsWith("AUTH")) s.write(auth + "\r\n");
        else if (z.startsWith("MAIL")) s.write("250 ok\r\n");
        else if (z.startsWith("RCPT")) s.write(rcpt + "\r\n");
        else if (z === "DATA") { inData = true; s.write("354 go\r\n"); }
        else if (z === "QUIT") s.end("221 bye\r\n"); } });
  });
  return new Promise((res) => srv.listen(0, "127.0.0.1", () => res({ srv, log, daten: () => daten, port: srv.address().port })));
}
const verb = (port) => () => net.connect(port, "127.0.0.1");

(async () => {
  let f = await fakeServer(); const m = neuesSymbol("Anna Beispiel");
  await sendeMail({ konto: "absender@gmail.com", passwort: "geheim", an: "anna@example.com", betreff: m.betreff, text: m.text, html: m.html, vonName: "Fabians Kraftbuch", verbinde: verb(f.port) });
  await new Promise((r) => setTimeout(r, 100));
  ok(f.log.join("|") === "EHLO kraftbuch|AUTH|MAIL FROM:<absender@gmail.com>|RCPT TO:<anna@example.com>|DATA|QUIT", "SMTP-Ablauf: EHLO, Anmeldung, Absender, Empfänger, Daten");
  const nachricht = f.daten(); ok(/^Subject: Das Kraftbuch hat ein neues App-Symbol/m.test(nachricht) && /multipart\/alternative/.test(nachricht) && !nachricht.includes("geheim"), "Nachricht hat Betreff, Text und HTML, das Passwort steht nicht darin");
  const html = Buffer.from(nachricht.split("text/html; charset=UTF-8")[1].split("\r\n\r\n")[1].split("--kb-")[0].replace(/\s/g, ""), "base64").toString("utf8");
  ok(/icon-512\.png/.test(html) && /Hallo Anna,/.test(html) && /neues App-Symbol/.test(html), "HTML zeigt das Symbol und begrüßt mit Vornamen"); f.srv.close();
  f = await fakeServer({ auth: "535 bad" });
  let e = null; await sendeMail({ konto: "a@gmail.com", passwort: "x", an: "b@example.com", betreff: "t", text: "t", html: "t", verbinde: verb(f.port) }).catch((x) => { e = x; });
  ok(e && /535/.test(e.message), "Falsches Passwort: klarer Fehler statt Absturz"); f.srv.close();
  f = await fakeServer({ rcpt: "550 no" }); e = null;
  await sendeMail({ konto: "a@gmail.com", passwort: "x", an: "b@example.com", betreff: "t", text: "t", html: "t", verbinde: verb(f.port) }).catch((x) => { e = x; });
  ok(e && /550/.test(e.message), "Abgelehnter Empfänger: Fehler"); f.srv.close();
  const roh = baueMail({ von: "a@gmail.com", vonName: "Fabians Kraftbuch", an: "b@example.com", betreff: "Größe\r\nBcc: x@evil.com", text: "Zeile\r\n.Punkt", html: "<p>x</p>" });
  ok(!/^Bcc:/m.test(roh) && /=\?UTF-8\?B\?/.test(roh.split("\r\n")[2]), "Betreff mit Umlauten kodiert, keine Kopfzeilen-Einschleusung");
  ok(!gueltig("a@b") && !gueltig("a b@c.de") && !gueltig("x@y.de\r\nBcc: z@y.de") && gueltig("anna@example.com"), "Adressen werden geprüft");
  const w = willkommen("Max Muster");
  ok(/Hallo Max,/.test(w.text) && /Safari/.test(w.text) && /Chrome/.test(w.text) && /Zum Home-Bildschirm/.test(w.text) && /App installieren/.test(w.text), "Willkommensmail: iPhone und Android, mit Vornamen");
  ok(/Hallo,/.test(willkommen("").text) && !/[<>]/.test(vorname("<b>x")), "Ohne Namen: neutrale Anrede");
  const n = neuesSymbol("Max"); ok(/löschen/.test(n.text) && /neu hinzufügen/.test(n.text) && n.html.includes("icon-512.png"), "Rundmail: Bild, löschen, neu hinzufügen");
  e = null; await pruefeAusweis("x.y.z", { projekte: ["p"], holen: async () => { throw new Error("kein Netz"); } }).catch((x) => { e = x; });
  ok(!!e, "Ungültiger Ausweis wird abgelehnt");
  console.log(fehler ? fehler + " Fehler" : "Mail: alles ok"); process.exit(fehler ? 1 : 0);
})();
