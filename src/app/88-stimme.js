/* ---------- Stimme im KI-Chat (ab 5.30): Vorlesen, Audio fürs Auto, Spracheingabe ----------
   Vorlesen: Sprachausgabe des Browsers (speechSynthesis), kostenlos und ohne Server. Der Text wird bereinigt (ohne Markierungen,
   Quellennummern, Markdown, mit ausgeschriebenen Abkürzungen) und in kurze Stücke geteilt, weil manche Browser lange Texte abbrechen.
   Solange vorgelesen wird, bleibt der Bildschirm an (Wake Lock), sonst stoppt das iPhone beim Sperren.
   Als Audio (iPhone, iPad, Mac): kopiert den bereinigten Text und startet den Kurzbefehl „Klausurtrainer Audio“ der Kurzbefehle-App.
   Er macht daraus eine Audiodatei (Aktionen: Zwischenablage abrufen, gesprochenes Audio aus Text erstellen, Datei sichern).
   Spracheingabe: Aufnahme im Browser (MediaRecorder, höchstens 2 Minuten). Die KI-Zentrale schreibt sie mit Whisper bei Groq ab
   (Schritt „hoeren“, nur Besitzer). Der Text kommt ins Eingabefeld, gesendet wird erst auf Knopfdruck. */
const STIMME_KURZBEFEHL = "Klausurtrainer Audio", STIMME_MAX_S = 120, STIMME_STUECK = 180;
S.stimme = { n: null, lock: null, auf: null, hoert: false, tipp: null };
const stimmeKannVorlesen = () => typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined";
const stimmeApple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent || "");
const stimmeKannHoeren = () => !!(S.ki.status && S.ki.status.hoeren && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
const STIMME_KURZ = [[/\bz\.\s?B\./g, "zum Beispiel"], [/\bd\.\s?h\./g, "das heißt"], [/\bu\.\s?a\./g, "unter anderem"], [/\bbzw\./g, "beziehungsweise"],
  [/\bggf\./g, "gegebenenfalls"], [/\bvgl\./gi, "vergleiche"], [/\bca\./g, "circa"], [/\busw\./g, "und so weiter"], [/\bS\.\s?(?=\d)/g, "Seite "], [/\bNr\.\s?(?=\d)/g, "Nummer "]];

// Text so, wie er gesprochen werden soll
function stimmeText(t) {
  let x = kiOhneMarken(t).replace(/```[\s\S]*?```/g, "\nCode ausgelassen.\n")
    .replace(/\[(\d{1,2}(?:\s*[,;]\s*\d{1,2})*)\]/g, "")
    .replace(/https?:\/\/\S+/g, "Link")
    .replace(/^[ \t]*\|?[ \t:|-]*-{2,}[ \t:|-]*\|?[ \t]*$/gm, "")
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (m, z) => z.split("|").map((s) => s.trim()).filter(Boolean).join(", ") + ".")
    .replace(/^[ \t]*#{1,6}[ \t]*(.+?)[ \t]*$/gm, (m, z) => z + (/[.!?:]$/.test(z) ? "" : "."))
    .replace(/^[ \t]*(?:[-*•]|\d+[.)])[ \t]+/gm, "")
    .replace(/\*\*|__|`|~~|\*/g, "")
    .replace(/\s*(?:→|⇒|->)\s*/g, ", dann ")
    .replace(/[„“”"»«]/g, "");
  for (const [re, neu] of STIMME_KURZ) x = x.replace(re, neu);
  return x.replace(/([^.!?:;,\s])[ \t]*\n/g, "$1.\n").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
}
// Kurze Stücke an Satzgrenzen (ohne Lookbehind, das ältere Safari nicht kennen)
function stimmeTeile(text, max = STIMME_STUECK) {
  const aus = []; let akt = "";
  for (const roh of String(text).match(/[^.!?\n]+(?:[.!?]+|\n|$)/g) || []) {
    const satz = roh.trim(); if (!satz) continue;
    if (akt && (akt + " " + satz).length > max) { aus.push(akt); akt = ""; }
    if (satz.length > max) { for (const st of satz.match(new RegExp(".{1," + max + "}(?:\\s|$)", "g")) || [satz]) if (st.trim()) aus.push(st.trim()); continue; }
    akt = akt ? akt + " " + satz : satz;
  }
  if (akt) aus.push(akt);
  return aus;
}
function stimmeWahl() {
  const punkte = (v) => (/premium|erweitert|enhanced|natural|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/de[-_]DE/i.test(v.lang) ? 1 : 0) + (v.localService ? 0 : 1);
  return window.speechSynthesis.getVoices().filter((v) => /^de([-_]|$)/i.test(v.lang)).sort((a, b) => punkte(b) - punkte(a))[0] || null;
}

/* --- Vorlesen --- */
function stimmeStopp() {
  if (stimmeKannVorlesen()) try { window.speechSynthesis.cancel(); } catch (e) {}
  const war = S.stimme.n; S.stimme.n = null;
  if (S.stimme.lock) { S.stimme.lock.release().catch(() => {}); S.stimme.lock = null; }
  if (war) kiZeichne(false);
  if (war && war.recap && typeof recapStimmeZeichnen === "function") recapStimmeZeichnen(); // Überblick vorlesen (ab 5.78)
  if (war && war.fehlerheft && S.ansicht && ["fehlerheft", "pruefung"].includes(S.ansicht.name)) render(); // Fehlerheft anhören (ab 5.93), Fällige anhören (ab 6.05)
}
function stimmeVorlesen(n) {
  if (!stimmeKannVorlesen()) return;
  const lief = S.stimme.n === n; stimmeStopp(); if (lief) return;
  const teile = stimmeTeile(stimmeText(n.t)); if (!teile.length) return;
  const syn = window.speechSynthesis, stimme = stimmeWahl();
  S.stimme.n = n;
  teile.forEach((t, i) => { // gleich im Klick, sonst lässt das iPhone es nicht zu
    const u = new SpeechSynthesisUtterance(t); u.lang = stimme ? stimme.lang : "de-DE"; if (stimme) u.voice = stimme;
    if (i === teile.length - 1) u.onend = () => { if (S.stimme.n === n) stimmeStopp(); };
    u.onerror = (ev) => { if (!["interrupted", "canceled"].includes(ev.error) && S.stimme.n === n) { stimmeStopp(); toast("Vorlesen geht gerade nicht."); } };
    syn.speak(u);
  });
  if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request("screen").then((l) => { if (S.stimme.n === n) S.stimme.lock = l; else l.release().catch(() => {}); }).catch(() => {});
  kiZeichne(false);
}
// Nach dem Entsperren: Lief nichts mehr, Knopf zurücksetzen
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.stimme.n && stimmeKannVorlesen() && !window.speechSynthesis.speaking) stimmeStopp(); });

/* --- Als Audio über die Kurzbefehle-App --- */
function stimmeAudio(n) {
  const text = stimmeText(n.t), url = "shortcuts://run-shortcut?name=" + encodeURIComponent(STIMME_KURZBEFEHL);
  S.stimme.tipp = ls.get("kt-audio-ok", false) ? null : n; kiZeichne(false);
  (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject(new Error("aus")))
    .then(() => { toast("Text kopiert, der Kurzbefehl macht Audio daraus"); location.href = url; }, () => toast("Kopieren ging nicht."));
}
const stimmeTipp = () => h("div", { class: "ki-tipp blatt klein", "data-k": "ki-audio-tipp" },
  h("p", null, h("strong", null, "Einmal einrichten: "), "Kurzbefehle-App › neuer Kurzbefehl „" + STIMME_KURZBEFEHL + "“ mit drei Aktionen: Zwischenablage abrufen, gesprochenes Audio aus Text erstellen (Suche „Audio“, Sprache Deutsch), Datei sichern."),
  h("button", { class: "knopf klein zweit", type: "button", "data-k": "ki-audio-ok", onclick: () => { ls.set("kt-audio-ok", true); S.stimme.tipp = null; kiZeichne(false); } }, "Ist eingerichtet"));
function stimmeKnoepfe(n) {
  const vor = stimmeKannVorlesen(), audio = stimmeApple(), an = S.stimme.n === n;
  if (!vor && !audio) return null;
  return [h("div", { class: "ki-stimme" },
    vor ? h("button", { class: "ki-stimme-knopf", type: "button", "data-k": "ki-vorlesen", "aria-pressed": an ? "true" : "false", onclick: () => stimmeVorlesen(n) }, ic(an ? "stopp" : "ton"), an ? "Stopp" : "Vorlesen") : null,
    audio ? h("button", { class: "ki-stimme-knopf", type: "button", "data-k": "ki-audio", onclick: () => stimmeAudio(n) }, ic("kopfhoerer"), "Als Audio") : null),
  S.stimme.tipp === n ? stimmeTipp() : null];
}

/* --- Spracheingabe --- */
const stimmeBase64 = (blob) => new Promise((ok, nein) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = nein; r.readAsDataURL(blob); });
async function stimmeAufnahme() {
  const a = S.stimme.auf;
  if (a) { if (a.rec.state !== "inactive") a.rec.stop(); return; }
  if (S.stimme.hoert || S.ki.laeuft) return;
  let strom;
  try { strom = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { toast(e && e.name === "NotAllowedError" ? "Das Mikrofon ist nicht freigegeben." : "Kein Mikrofon gefunden."); return; }
  const typ = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
  let rec;
  try { rec = new MediaRecorder(strom, typ ? { mimeType: typ } : undefined); } catch (e) { strom.getTracks().forEach((t) => t.stop()); toast("Aufnehmen geht hier nicht."); return; }
  const teile = [], start = jetzt();
  rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) teile.push(ev.data); };
  rec.onstop = async () => {
    if (S.stimme.auf) clearInterval(S.stimme.auf.uhr);
    S.stimme.auf = null; strom.getTracks().forEach((t) => t.stop());
    const blob = new Blob(teile, { type: (rec.mimeType || typ || "audio/webm").split(";")[0] });
    if (jetzt() - start < 700 || blob.size < 800) { stimmeMikroZeichnen(); return; }
    S.stimme.hoert = true; stimmeMikroZeichnen();
    try {
      const r = await kiRuf({ was: "hoeren", audio: await stimmeBase64(blob), typ: blob.type });
      const text = String(r.text || "").trim();
      if (!text) toast("Ich habe nichts verstanden.");
      else {
        S.ki.entwurf = (S.ki.entwurf.trim() ? S.ki.entwurf.trim() + " " : "") + text;
        const feld = $app.querySelector('[data-k="ki-frage"]');
        if (feld) { feld.value = S.ki.entwurf; feld.style.height = "auto"; feld.style.height = Math.min(feld.scrollHeight + 4, 150) + "px"; feld.focus(); }
      }
    } catch (e) { toast((e && e.meldung) || "Die Spracheingabe geht gerade nicht."); }
    S.stimme.hoert = false; stimmeMikroZeichnen();
  };
  S.stimme.auf = { rec, start, uhr: setInterval(stimmeMikroZeichnen, 500) };
  rec.start(1000);
  setTimeout(() => { if (S.stimme.auf && S.stimme.auf.rec === rec && rec.state !== "inactive") rec.stop(); }, STIMME_MAX_S * 1000);
  stimmeMikroZeichnen();
}
function stimmeMikroKnopf() {
  const a = S.stimme.auf, sek = a ? Math.max(0, Math.floor((jetzt() - a.start) / 1000)) : 0;
  const name = a ? "Aufnahme beenden" : S.stimme.hoert ? "Sprache wird erkannt" : "Spracheingabe";
  return h("button", { class: "ki-mikro" + (a ? " an" : ""), type: "button", "data-k": "ki-mikro", "aria-label": name, title: name, disabled: S.stimme.hoert || (!a && !!S.ki.laeuft), onclick: stimmeAufnahme },
    S.stimme.hoert ? h("span", { class: "ki-mikro-warte", "aria-hidden": "true" }, "…") : a ? [ic("stopp"), h("span", { class: "ki-mikro-zeit" }, Math.floor(sek / 60) + ":" + String(sek % 60).padStart(2, "0"))] : ic("mikro"));
}
function stimmeMikroZeichnen() { const alt = $app.querySelector('[data-k="ki-mikro"]'); if (alt) alt.replaceWith(stimmeMikroKnopf()); }
