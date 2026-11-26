// Studium-Helfer · Moodle-Zugang des Google-Skripts „Studium-Abruf“ frisch halten (ab 1.1, Quelle: werkzeug/olat-helfer/moodle.js).
// Das Skript holt Moodle-Dateien mit einem Token der offiziellen Moodle-App-Schnittstelle. Läuft es ab, holt der Helfer mit Fabians
// Moodle-Anmeldung in Chrome über die App-Anmeldung (launch.php, genau wie die Moodle-App) ein neues und reicht es direkt an das
// Skript weiter. Das Token wird weder gespeichert noch angezeigt oder protokolliert. Das Skript nimmt nur Tokens zu Fabians Konto an.
// Test: tests/olat_helfer_test.mjs (nachgestelltes Chrome, Moodle und Skript).
self.MoodleHelfer = (() => {
  const MOODLE = "https://moodle.studiumdigitale.uni-frankfurt.de/moodle/";
  const START = MOODLE + "admin/tool/mobile/launch.php";
  const BRUECKE = "https://script.google.com/macros/s/AKfycbw8qGL_2ooRcPt2hhEBnpM047w_ORZHtj9-3R-qmagGQlj9CbOYD6IGIU1biz3Vfeib/exec";
  const warten = new Map();
  // Moodle antwortet mit einer Weiterleitung auf moodlemobile://token=…, die Chrome ablehnt. Die Adresse steht im Kopf der Antwort.
  // Ohne „extraHeaders“ meldet Chrome den Kopf erst nach der Weiterleitung, bei dieser also nie (mit Chromium geprüft).
  chrome.webRequest.onHeadersReceived.addListener((d) => {
    const m = /[?&]passport=([0-9a-f]{24})(?:&|$)/.exec(d.url), fertig = m && warten.get(m[1]);
    if (!fertig) return;
    const ort = (d.responseHeaders || []).find((x) => x.name.toLowerCase() === "location");
    fertig({ status: d.statusCode, ort: ort ? String(ort.value || "") : "" });
  }, { urls: [START + "*"] }, ["responseHeaders", "extraHeaders"]);

  async function bruecke(d) {
    const r = await fetch(BRUECKE, { method: "POST", headers: { "content-type": "text/plain;charset=utf-8" }, body: JSON.stringify(d), credentials: "omit", cache: "no-store" });
    if (!r.ok) throw new Error("Google-Skript antwortet mit " + r.status);
    return r.json();
  }
  // Angemeldet? Erst die Startseite, nicht launch.php: Sonst merkt sich Moodle die App-Anmeldung als Ziel nach dem Anmelden.
  async function angemeldet() {
    const r = await fetch(MOODLE + "my/", { credentials: "include", redirect: "manual", cache: "no-store" });
    return r.type !== "opaqueredirect" && r.status === 200;
  }
  async function appAdresse() {
    const pass = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    let uhr = null;
    const antwort = new Promise((ok) => { warten.set(pass, ok); uhr = setTimeout(() => ok(null), 30000); });
    fetch(START + "?service=moodle_mobile_app&passport=" + pass + "&urlscheme=moodlemobile", { credentials: "include", redirect: "manual", cache: "no-store" })
      .catch(() => {}); // erwartet: Chrome lehnt die Weiterleitung auf die App-Adresse ab
    const a = await antwort;
    clearTimeout(uhr); warten.delete(pass);
    return a && /^moodlemobile:\/\/token=/i.test(a.ort) ? a.ort : null;
  }
  // Ein Durchgang. zustand: ok | neu | anmelden | offen (Moodle gerade nicht erreichbar) | fehler
  async function pruefen() {
    try {
      const s = await bruecke({ was: "moodle-stand" });
      if (!s || !s.ok) return { zustand: "fehler", text: "Google-Skript: " + String((s && s.fehler) || "keine Antwort") };
      if (s.gueltig === true) return { zustand: "ok", text: "Zugang gültig" };
      if (s.gueltig === null) return { zustand: "offen", text: "Moodle gerade nicht erreichbar, später noch einmal" };
      if (!(await angemeldet())) return { zustand: "anmelden", text: "Zugang abgelaufen. Bitte in Chrome bei Moodle anmelden, danach verbindet der Helfer von selbst neu." };
      const ort = await appAdresse();
      if (!ort) return { zustand: "fehler", text: "Moodle hat keinen App-Zugang gegeben" };
      const z = await bruecke({ was: "moodle-zugang", wert: ort });
      return z && z.ok ? { zustand: "neu", text: "neu verbunden" } : { zustand: "fehler", text: "neuer Zugang abgelehnt (" + String((z && z.fehler) || "?") + ")" };
    } catch (e) {
      return { zustand: "fehler", text: String((e && e.message) || e).slice(0, 120) };
    }
  }
  return { pruefen, MOODLE };
})();
