// ==UserScript==
// @name         Studium-Helfer (OLAT)
// @namespace    klausurtrainer
// @version      1.0
// @description  Holt neue Dateien aus deinen OLAT-Kursen nach Google Drive › Studium › Eingang, sobald OLAT in Safari offen ist und du angemeldet bist.
// @match        https://olat-ce.server.uni-frankfurt.de/*
// @grant        GM.xmlHttpRequest
// @grant        GM.getValue
// @grant        GM.setValue
// @run-at       document-end
// @noframes
// ==/UserScript==
// Studium-Helfer fürs iPhone (ab 5.31), Quelle werkzeug/olat-helfer/iphone.js. iphone.mjs setzt beim Bauen kern.js davor
// (derselbe Kern wie in der Chrome-Erweiterung). Statt in den Download-Ordner gehen neue Dateien an das Google-Skript
// „Studium-Abruf“ (Schritt olat-datei) und landen in Drive › Studium › Eingang › <Fach>.
// Läuft in Safari mit der App „Userscripts“, höchstens alle 3 Stunden (mit ?helfer in der Adresse sofort), nur lesend in OLAT.
// Der Code kommt aus der App Klausurtrainer (Mein Tag › OLAT-Helfer fürs iPhone) und bleibt nur in diesem Skript auf dem iPhone.
// Beim ersten Lauf merkt sich der Helfer nur, was schon da ist. Älteres hat der Helfer auf dem PC schon geholt.
(function () {
  const BRUECKE = "https://script.google.com/macros/s/AKfycbw8qGL_2ooRcPt2hhEBnpM047w_ORZHtj9-3R-qmagGQlj9CbOYD6IGIU1biz3Vfeib/exec";
  const ABSTAND = 3 * 3600e3, GROESSE = 30 * 1024 * 1024;
  let leiste = null;
  function zeige(text, ms) {
    if (!document.body) return;
    if (!text) { if (leiste) leiste.remove(); leiste = null; return; }
    if (!leiste) {
      leiste = document.createElement("div"); leiste.setAttribute("role", "status");
      leiste.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom, 0px));z-index:2147483647;padding:10px 14px;border-radius:12px;"
        + "background:#1a56c4;color:#fff;font:600 14px/1.35 -apple-system,system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25)";
      document.body.appendChild(leiste);
    }
    leiste.textContent = text;
    if (ms) { const el = leiste; setTimeout(() => { el.remove(); if (leiste === el) leiste = null; }, ms); }
  }
  const senden = (daten) => new Promise((ok, nein) => GM.xmlHttpRequest({ method: "POST", url: BRUECKE, headers: { "Content-Type": "text/plain;charset=utf-8" }, data: JSON.stringify(daten), timeout: 120000,
    onload: (r) => { try { ok(JSON.parse(r.responseText)); } catch (e) { nein(new Error("Antwort " + r.status)); } }, onerror: () => nein(new Error("keine Verbindung")), ontimeout: () => nein(new Error("zu langsam")) }));
  const base64 = (blob) => new Promise((ok, nein) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => nein(new Error("lesen")); r.readAsDataURL(blob); });

  async function lauf() {
    let s = {};
    try { s = JSON.parse(await GM.getValue("stand", "{}")) || {}; } catch (e) { s = {}; }
    if (Date.now() - (s.zuletzt || 0) < ABSTAND && !/helfer/.test(location.search + location.hash)) return;
    let code = await GM.getValue("code", "");
    if (!code) {
      code = String(prompt("Studium-Helfer: Code aus der App Klausurtrainer einfügen (Mein Tag › OLAT-Helfer fürs iPhone)") || "").trim();
      if (!/^[0-9a-f]{40,80}$/i.test(code)) { zeige("Studium-Helfer: Das ist kein gültiger Code.", 6000); return; }
      await GM.setValue("code", code);
    }
    const stand = { bekannt: s.bekannt || {}, start: s.start || null }, erster = !stand.start;
    let falscherCode = false;
    zeige(erster ? "Studium-Helfer: lernt deine Kurse kennen …" : "Studium-Helfer: sucht neue Dateien …");
    const laden = async (d, ziel) => {
      if (erster) return; // beim ersten Mal nur merken
      if (falscherCode) throw new Error("anmeldung");
      const r = await fetch(d.href, { credentials: "include" });
      if (!r.ok) throw new Error("OLAT " + r.status);
      const blob = await r.blob();
      if (blob.size > GROESSE) throw new Error("zu groß");
      const i = ziel.indexOf("/"), a = await senden({ was: "olat-datei", code, fach: ziel.slice(0, i), name: ziel.slice(i + 1), daten: await base64(blob) });
      if (!a || !a.ok) { if (a && a.fehler === "anmeldung") falscherCode = true; throw new Error((a && a.fehler) || "Drive"); }
    };
    const b = await OlatKern.abgleich(stand, laden, (n) => zeige("Studium-Helfer: " + n + " Dateien geprüft …"));
    if (b.abgemeldet) { zeige(null); return; } // noch nicht angemeldet: beim nächsten Seitenaufruf
    if (falscherCode) { await GM.setValue("code", ""); zeige("Studium-Helfer: Der Code passt nicht mehr. Beim nächsten Öffnen von OLAT den neuen Code einfügen.", 9000); return; }
    await GM.setValue("stand", JSON.stringify({ bekannt: stand.bekannt, start: stand.start, zuletzt: Date.now() }));
    const n = b.neu.length - (erster ? b.neu.length : 0);
    zeige(erster ? "Studium-Helfer ist bereit. Neue Dateien landen ab jetzt in Drive › Studium › Eingang."
      : (n ? "Studium-Helfer: " + n + (n === 1 ? " neue Datei" : " neue Dateien") + " in Drive › Studium › Eingang" : "Studium-Helfer: nichts Neues")
        + (b.fehler.length ? " · " + b.fehler.length + " nicht geschafft, nächstes Mal wieder" : ""), 7000);
  }
  lauf().catch((e) => zeige("Studium-Helfer: Fehler (" + ((e && e.message) || e) + ")", 9000));
})();
