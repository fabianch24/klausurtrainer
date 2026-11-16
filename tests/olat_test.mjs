// Test der OLAT-Hilfe (netlify/functions/ki/olat.mjs) mit nachgestelltem WebDAV. Kein Netz, keine echten Zugangsdaten.
import { olatListe, eintraege } from "../netlify/functions/ki/olat.mjs";
import { readFileSync } from "node:fs";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
const TOR = /const TOR = "([^"]+)"/.exec(readFileSync(new URL("../netlify/functions/ki/olat.mjs", import.meta.url), "utf8"))[1];
const antwort = (href, ordner, extra = "") => `<D:response><D:href>${href}</D:href><D:propstat><D:prop>${ordner ? "<D:resourcetype><D:collection/></D:resourcetype>" : "<D:resourcetype/><D:getcontentlength>1234</D:getcontentlength>"}<D:getlastmodified>Mon, 16 Nov 2026 10:00:00 GMT</D:getlastmodified>${extra}</D:prop></D:propstat></D:response>`;
const BAUM = {
  "/olat/webdav/": [["/olat/webdav/", 1], ["/olat/webdav/coursefolders/", 1], ["/olat/webdav/home/", 1]],
  "/olat/webdav/coursefolders/": [["/olat/webdav/coursefolders/", 1], ["/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/", 1]],
  "/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/": [["/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/", 1], ["/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/Folien/", 1], ["/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/Hinweise%20%26%20Termine.pdf", 0]],
  "/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/Folien/": [["/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/Folien/", 1], ["/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/Folien/V05%20Graphematik.pdf", 0]],
  "/olat/webdav/home/": [["/olat/webdav/home/", 1], ["/olat/webdav/home/privat.pdf", 0]],
};
const anfragen = [];
const holen = async (url, opt) => {
  anfragen.push({ url, opt });
  if (opt.headers.authorization !== "Basic " + Buffer.from("s1234567:geheim").toString("base64")) return new Response("", { status: 401 });
  const pfad = new URL(url).pathname, liste = BAUM[pfad];
  if (!liste) return new Response("", { status: 404 });
  return new Response('<?xml version="1.0"?><D:multistatus xmlns:D="DAV:">' + liste.map(([h, o]) => antwort(h, o)).join("") + "</D:multistatus>", { status: 207 });
};
let r = await olatListe({ schluessel: "falsch", benutzer: "s1234567", passwort: "geheim" }, holen);
ok(r.status === 403 && anfragen.length === 0, "Ohne Torschlüssel: abgelehnt, keine Anfrage an OLAT");
r = await olatListe({ schluessel: TOR, benutzer: "s1234567", passwort: "falsch" }, holen);
ok(r.status === 401 && r.body.fehler === "anmeldung", "Falsches WebDAV-Passwort: 401 anmeldung");
r = await olatListe({ schluessel: TOR, benutzer: "s1234567", passwort: "geheim" }, holen);
const pfade = r.body.dateien.map((d) => d.pfad).sort();
ok(r.status === 200 && pfade.length === 2 && pfade[0] === "coursefolders/Einführung Sprachwissenschaft/Folien/V05 Graphematik.pdf" && pfade[1] === "coursefolders/Einführung Sprachwissenschaft/Hinweise & Termine.pdf", "Kursordner rekursiv gelistet, Pfade lesbar");
ok(r.body.dateien.every((d) => d.href.includes("%20") && d.groesse === 1234 && /2026/.test(d.geaendert)), "href bleibt kodiert, Größe und Datum kommen mit");
ok(!anfragen.some((a) => a.url.includes("/home/")) && !pfade.some((p) => p.includes("privat")), "Persönlicher Ordner (home) wird nicht durchsucht");
ok(anfragen.every((a) => a.opt.method === "PROPFIND" && a.opt.headers.depth === "1" && a.url.startsWith("https://olat-ce.server.uni-frankfurt.de/olat/webdav")), "Nur PROPFIND Tiefe 1, nur der OLAT-Server");
ok(r.body.offen.length === 0, "Alles durchsucht: nichts offen");
ok(r.body.stati["207"] >= 3 && r.body.ordner.includes("coursefolders") && r.body.ordner.includes("home") && r.body.ordner.includes("coursefolders/Einführung Sprachwissenschaft/Folien"), "Diagnose: Antwortcodes und Ordnernamen kommen mit");
anfragen.length = 0;
r = await olatListe({ schluessel: TOR, benutzer: "s1234567", passwort: "geheim", offen: ["/olat/webdav/coursefolders/Einf%C3%BChrung%20Sprachwissenschaft/Folien", "https://boese.example/x", "/olat/webdav/../etc"] }, holen);
ok(r.body.dateien.length === 1 && anfragen.length === 1, "Fortsetzen mit offenen Ordnern, fremde Pfade verworfen");
ok(eintraege('<d:multistatus xmlns:d="DAV:"><d:response><d:href>/olat/webdav/a.pdf</d:href><d:propstat><d:prop><d:resourcetype/></d:prop></d:propstat></d:response></d:multistatus>')[0].pfad === "/olat/webdav/a.pdf", "Kleingeschriebene Namensräume werden erkannt");
console.log(fehler ? `OLAT-Hilfe: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `OLAT-Hilfe: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
