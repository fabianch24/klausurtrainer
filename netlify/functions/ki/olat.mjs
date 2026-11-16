// OLAT-Hilfe für den Studium-Abruf (Google-Skript in Fabians Google-Konto, werkzeug/abruf/).
// Google Apps Script kann kein PROPFIND senden. Diese Hilfe listet deshalb die Dateien im OLAT-WebDAV
// und gibt nur Pfad, Größe und Änderungsdatum zurück. Sie lädt nichts herunter, speichert nichts
// und schreibt keine Zugangsdaten ins Protokoll. Nur der feste OLAT-Server, nur lesend.
const WURZEL = "https://olat-ce.server.uni-frankfurt.de";
const START = "/olat/webdav";
const TOR = "GJz0f_cO_Q8k_fuIrqfLw7haimGKT-4b"; // gemeinsamer Torschlüssel mit dem Google-Skript, damit niemand die Hilfe als Passwort-Tester missbraucht
const KOERPER = '<?xml version="1.0" encoding="utf-8"?><propfind xmlns="DAV:"><prop><resourcetype/><getcontentlength/><getlastmodified/></prop></propfind>';

const ohneSchraeg = (p) => (p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p);
const lesbar = (href) => href.split("/").map((t) => { try { return decodeURIComponent(t).replace(/\//g, "_"); } catch (e) { return t; } }).join("/");
const feld = (xml, tag) => {
  const m = new RegExp("<(?:[\\w-]+:)?" + tag + "\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?" + tag + ">", "i").exec(xml);
  return m ? m[1].trim() : "";
};

// Antwort eines PROPFIND (207 Multi-Status) in Einträge zerlegen. Namensraum-Kürzel (D:, d:, keins) sind egal.
// href bleibt kodiert (für weitere Anfragen und den Download), pfad ist die lesbare Form.
export function eintraege(xml) {
  const aus = [];
  for (const m of String(xml).matchAll(/<(?:[\w-]+:)?response\b[\s\S]*?<\/(?:[\w-]+:)?response>/gi)) {
    const r = m[0], roh = feld(r, "href").replace(/&amp;/g, "&");
    if (!roh) continue;
    let href;
    try { href = ohneSchraeg(new URL(roh, WURZEL).pathname); } catch (e) { continue; }
    aus.push({ href, pfad: lesbar(href), ordner: /collection/i.test(feld(r, "resourcetype")), groesse: Number(feld(r, "getcontentlength")) || 0, geaendert: feld(r, "getlastmodified") });
  }
  return aus;
}

// daten: { was: "olat-liste", schluessel, benutzer, passwort, offen?: [href aus der letzten Antwort] }
// Antwort: { ok, dateien: [{ pfad, href, groesse, geaendert }] (relativ zu /olat/webdav), offen: [noch nicht durchsuchte Ordner] }
export async function olatListe(daten, holen, frist = 21000) {
  if (!daten || daten.schluessel !== TOR) return { status: 403, body: { ok: false, fehler: "schluessel" } };
  const { benutzer, passwort } = daten;
  if (typeof benutzer !== "string" || !/^[\w.@-]{2,64}$/.test(benutzer) || typeof passwort !== "string" || !passwort || passwort.length > 200)
    return { status: 400, body: { ok: false, fehler: "eingabe" } };
  const auth = "Basic " + Buffer.from(benutzer + ":" + passwort, "utf8").toString("base64");
  const ende = Date.now() + frist, dateien = [];
  const offen = Array.isArray(daten.offen) ? daten.offen.filter((p) => typeof p === "string" && p.startsWith(START + "/") && !p.includes("..") && !/[\s<>"]/.test(p)).slice(0, 300) : [];
  const schlange = offen.length ? offen.map((p) => ({ href: ohneSchraeg(p), tiefe: 1 })) : [{ href: START, tiefe: 0 }];
  const gesehen = new Set([START, ...schlange.map((o) => o.href)]);
  let anfragen = 0;
  const stati = {}, ordner = [], hinweise = []; // zur Diagnose: Antwortcodes, Ordnernamen, erste unerwartete Antworten (keine Zugangsdaten)
  const anfrage = (url) => holen(url, { method: "PROPFIND", redirect: "manual", headers: { authorization: auth, depth: "1", "content-type": "application/xml; charset=utf-8" }, body: KOERPER,
    signal: AbortSignal.timeout(Math.max(1500, ende - Date.now())) });
  const propfind = async (href) => {
    anfragen++;
    let r = await anfrage(WURZEL + href + "/");
    if (r.status !== 207 && r.status !== 401 && href === START) { stati["w" + r.status] = 1; r = await anfrage(WURZEL + href); } // Wurzel auch ohne Schrägstrich versuchen
    stati[r.status] = (stati[r.status] || 0) + 1;
    if (r.status === 401) throw new Error("anmeldung");
    if (r.status === 207) return eintraege(await r.text());
    if (hinweise.length < 3) {
      const text = await r.text().catch(() => "");
      hinweise.push({ status: r.status, ziel: (r.headers.get("location") || "").slice(0, 160), typ: (r.headers.get("content-type") || "").slice(0, 60),
        anfang: text.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200) });
    }
    return [];
  };
  if (daten.diagnose === true) {
    // Nur zur Fehlersuche: wie antwortet der Server auf verschiedene Anfragen an die Wurzel?
    const probe = async (name, opt) => {
      try {
        const r = await holen(WURZEL + START + "/", { redirect: "manual", signal: AbortSignal.timeout(8000), ...opt, headers: { authorization: auth, ...(opt.headers || {}) } });
        const text = await r.text().catch(() => "");
        hinweise.push({ probe: name, status: r.status, dav: r.headers.get("dav") || "", typ: (r.headers.get("content-type") || "").slice(0, 40), laenge: text.length, anfang: text.replace(/\s+/g, " ").slice(0, 160) });
      } catch (e) { hinweise.push({ probe: name, fehler: String(e && e.name) }); }
    };
    for (const ua of ["Microsoft-WebDAV-MiniRedir/10.0.22631", "WebDAVFS/3.0.0 (03008000) Darwin/23.0.0 (arm64)", "davfs2/1.7.0 neon/0.32.5", "Cyberduck/9.1.2 (Windows 10/10.0) (x86_64)"])
      await probe("PROPFIND " + ua.split("/")[0], { method: "PROPFIND", headers: { depth: "1", "content-type": "text/xml", "user-agent": ua }, body: KOERPER });
    await probe("GET Windows", { method: "GET", headers: { "user-agent": "Microsoft-WebDAV-MiniRedir/10.0.22631" } });
  }
  try {
    while (schlange.length && Date.now() < ende - 2000 && dateien.length < 3000) {
      const runde = schlange.splice(0, 6);
      const ergebnisse = await Promise.all(runde.map(async (o) => {
        try { return { o, liste: await propfind(o.href) }; }
        catch (e) { if (e.message === "anmeldung") throw e; return { o, liste: [], spaeter: e.name === "TimeoutError" || e.name === "AbortError" }; }
      }));
      for (const { o, liste, spaeter } of ergebnisse) {
        if (spaeter) schlange.push(o); // zu langsam: beim nächsten Aufruf noch einmal
        for (const e of liste) {
          if (gesehen.has(e.href) || !e.href.startsWith(START + "/")) continue;
          gesehen.add(e.href);
          if (e.ordner) {
            // Der persönliche Ordner (home) bleibt privat und wird nicht durchsucht.
            if (ordner.length < 300) ordner.push(e.pfad.slice(START.length + 1));
            if (o.tiefe < 8 && !(o.tiefe === 0 && /^\/olat\/webdav\/home$/i.test(e.href))) schlange.push({ href: e.href, tiefe: o.tiefe + 1 });
          } else dateien.push({ pfad: e.pfad.slice(START.length + 1), href: e.href.slice(START.length + 1), groesse: e.groesse, geaendert: e.geaendert });
        }
      }
      if (ergebnisse.every((x) => x.spaeter)) break;
    }
  } catch (e) {
    if (e.message === "anmeldung") return { status: 401, body: { ok: false, fehler: "anmeldung" } };
    return { status: 502, body: { ok: false, fehler: "olat" } };
  }
  return { status: 200, body: { ok: true, dateien, offen: schlange.map((o) => o.href), anfragen, stati, ordner, hinweise } };
}
