/* ---------- Claude und ChatGPT über Puter (ab 5.34) ----------
   Puter (puter.com) bietet Claude und ChatGPT direkt im Browser an. Es zahlt jede Person mit ihrem eigenen Puter-Konto, und jedes Konto
   hat ein kostenloses Kontingent pro Monat. Für Fabian und die App entstehen keine Kosten, solange niemand bei Puter etwas kauft.
   puter.js lädt erst, wenn jemand in den Einstellungen des KI-Chats Claude oder ChatGPT wählt. Die Anfrage (System, Verlauf,
   Folienauszüge) baut die KI-Zentrale wie sonst (Schritt antwort mit nurAuftrag), nur das Modell fragt der Browser.
   Ist das Kontingent aufgebraucht oder Puter nicht erreichbar, antworten wieder die Gratis-Modelle (kiSenden in 85-ki.js).
   Sparsam (ab 5.35, Fabian: „test“ kostete 8 % des Kontingents): „Automatisch“ fragt Claude nur bei schweren Fragen (Anwenden,
   Vergleichen, Transfer) und ChatGPT mini nur, wenn die Gratis-Modelle ausfallen. Kleinkram wie „test“ geht nie an Puter.
   Die Anfrage ist knapp (kurze Regeln, 3 Auszüge, kurzer Verlauf, kürzere Antwort). Bleiben weniger als 20 % des Kontingents, fragt „Automatisch“ Claude nicht mehr. */
const PUTER_SKRIPT = "https://js.puter.com/v2/";
const PUTER = {
  claude: { name: "Claude", muster: /claude-sonnet-(\d+)(?:[-.](\d+))?$/, notfall: "anthropic/claude-sonnet-5-5" },
  chatgpt: { name: "ChatGPT", muster: /(?:^|\/)gpt-(\d+)(?:\.(\d+))?-mini$/, notfall: "openai/gpt-5.4-mini" }, // mini: ein Bruchteil der Kosten
};
const PUTER_HINWEIS = {
  kontingent: "Dein kostenloses Puter-Kontingent für diesen Monat ist aufgebraucht. Geantwortet haben die Gratis-KIs.",
  anmelden: "Bei Puter bist du noch nicht angemeldet (Einstellungen › Bei Puter anmelden). Geantwortet haben die Gratis-KIs.",
  fehler: "Puter war gerade nicht erreichbar. Geantwortet haben die Gratis-KIs.",
};
S.puter = { laden: null, modelle: {}, hinweis: null, fehler: null, rest: null, restAb: 0 };
// Wahl in den Einstellungen: nur Gratis, automatisch (Standard) oder immer Claude. „chatgpt“ aus 5.34 gilt als automatisch.
const kiWahl = () => (["gratis", "claude"].includes(S.ki.engine) ? S.ki.engine : "auto");
// Kleinkram (Grüße, „test“, ein, zwei Wörter ohne Frage) beantworten immer die Gratis-Modelle
const kiKleinkram = (f) => /^\s*(test\w*|hallo|hi|hey|moin|servus|danke\w*|ok(ay)?|ja|nein|super|cool)\W*$/i.test(f) || (String(f).trim().split(/\s+/).length <= 2 && !/\?/.test(f));
const kiPuterReicht = () => S.puter.rest == null || S.puter.rest > 0.2;
// Rest des Monatskontingents (0 bis 1), wenn Puter ihn verrät, sonst null
async function puterRest() {
  try {
    if (!window.puter || !window.puter.auth || typeof window.puter.auth.getMonthlyUsage !== "function") return null;
    const u = await window.puter.auth.getMonthlyUsage(), a = (u && (u.allowanceInfo || u.allowance_info)) || u || {};
    const gesamt = Number(a.monthUsageAllowance ?? a.month_usage_allowance ?? a.allowance ?? a.total), rest = Number(a.remaining ?? (gesamt - Number(a.used ?? a.usage)));
    return gesamt > 0 && isFinite(rest) ? Math.max(0, Math.min(1, rest / gesamt)) : null;
  } catch (e) { return null; }
}
function puterRestHolen(neu) {
  if (!puterAngemeldet() || (!neu && jetzt() - S.puter.restAb < 10 * 60000)) return;
  S.puter.restAb = jetzt(); puterRest().then((r) => { const alt = S.puter.rest; S.puter.rest = r; if (r !== alt && S.ki.extras) renderWennRuhig(); });
}
function puterHolen() {
  if (window.puter && window.puter.ai) return Promise.resolve(window.puter);
  if (!S.puter.laden) S.puter.laden = new Promise((ok, nein) => {
    const s = document.createElement("script"); s.src = PUTER_SKRIPT; s.async = true;
    s.onload = () => (window.puter && window.puter.ai ? ok(window.puter) : nein(new Error("puter")));
    s.onerror = () => { S.puter.laden = null; s.remove(); nein(new Error("laden")); };
    document.head.append(s);
  });
  return S.puter.laden;
}
function puterAngemeldet() { try { return !!(window.puter && window.puter.auth && window.puter.auth.isSignedIn()); } catch (e) { return false; } }
// Puter öffnet zur Anmeldung ein Fenster. Das erlaubt der Browser nur direkt beim Tippen, deshalb ohne Warten davor.
function puterAnmelden() {
  if (!window.puter || !window.puter.auth) { puterHolen().then(() => render(), () => { S.puter.fehler = "Puter lädt gerade nicht. Bist du online?"; render(); }); return; }
  S.puter.fehler = null;
  window.puter.auth.signIn().then(() => { S.puter.hinweis = null; render(); },
    (e) => { S.puter.fehler = /popup/i.test(JSON.stringify(e || "") + String(e && e.message)) ? "Das Anmeldefenster wurde blockiert. Tippe noch einmal auf „Bei Puter anmelden“." : null; render(); });
}
// Neuestes passendes Modell aus Puters Liste (Claude Sonnet, ChatGPT ohne mini, nano usw.), sonst ein bekannter Name
async function puterModell(art) {
  if (S.puter.modelle[art]) return S.puter.modelle[art];
  const p = await puterHolen(), w = PUTER[art];
  let id = w.notfall;
  try {
    const zahl = (x) => { const m = w.muster.exec(x); return Number(m[1]) * 1000 + Number(m[2] || 0); };
    const liste = ((await p.ai.listModels()) || []).map((m) => String((m && typeof m === "object" ? m.id : m) || "")).filter((x) => w.muster.test(x));
    liste.sort((a, b) => zahl(b) - zahl(a) || a.length - b.length);
    if (liste[0]) id = liste[0];
  } catch (e) { /* Liste nicht erreichbar: bekannter Name */ }
  return (S.puter.modelle[art] = id);
}
const puterArt = (e) => { const s = (() => { try { return JSON.stringify(e) + " " + String((e && e.message) || ""); } catch (x) { return String(e); } })();
  return /insufficient_funds|subscription_required|\b402\b|credit|funds/i.test(s) ? "kontingent" : /auth|sign.?in|\b401\b|not.?logged/i.test(s) ? "anmelden" : "fehler"; };
// Fragt Claude oder ChatGPT mit der fertigen Anfrage der KI-Zentrale. zeige(text) bekommt den Text, während er entsteht.
async function puterAntwort(art, auftrag, zeige) {
  const p = await puterHolen();
  if (!puterAngemeldet()) throw { puter: "anmelden" };
  const modell = await puterModell(art);
  const nachrichten = [{ role: "system", content: auftrag.system }, ...auftrag.nachrichten.map((n) => ({ role: n.rolle === "assistant" ? "assistant" : "user", content: n.text }))];
  let text = "";
  try {
    const strom = await p.ai.chat(nachrichten, false, { model: modell, stream: true, max_tokens: Math.min(8000, (auftrag.max || 1500) + 600) });
    for await (const teil of strom) {
      if (teil && teil.type === "error") throw teil;
      if (teil && typeof teil.text === "string") { text += teil.text; zeige(text); }
    }
  } catch (e) { throw { puter: puterArt(e) }; }
  return { text: text.replace(/<think>[\s\S]*?<\/think>/g, "").trim(), modell };
}
// Der Weg über Puter für eine Frage im KI-Chat. Gibt null zurück, wenn die Gratis-Modelle übernehmen sollen (Grund in S.puter.hinweis).
async function kiMitPuter(art, { bereich, basis, zeige, spur, anmeldung, lernstand, p: plan }) {
  const w = PUTER[art];
  S.puter.hinweis = null;
  try {
    zeige(w.name + " wird gefragt");
    await puterHolen();
    if (anmeldung) await anmeldung;
    if (!puterAngemeldet()) { S.puter.hinweis = "anmelden"; return null; }
    let stellen = [], d = { was: "antwort", ...basis(), nurAuftrag: true, knapp: true, ...(lernstand ? { lernstand } : {}) };
    if (bereich !== "allgemein") {
      const p = plan || await kiRuf({ was: "plan", ...basis() }); // den Plan der Zentrale nur einmal holen
      if (!plan && p.spur && p.spur.name) spur.push({ rolle: "Zentrale", name: p.spur.name, anbieter: p.spur.anbieter, ms: p.spur.ms });
      stellen = (p.stellen || []).slice(0, 3); d = { ...d, plan: p.plan, stellen: stellen.map((s) => s.i) }; // knapp: 3 Auszüge
    }
    const a = await kiRuf(d), start = jetzt();
    if (!stellen.length && a.stellen) stellen = a.stellen;
    const r = await puterAntwort(art, a.auftrag, (text) => zeige(w.name + " schreibt … " + mehrzahl(text.split(/\s+/).filter(Boolean).length, "Wort", "Wörter")));
    if (!r.text) { S.puter.hinweis = "fehler"; return null; }
    spur.push({ rolle: "Antwort", name: w.name + " (" + r.modell.replace(/^.*\//, "") + ")", anbieter: "Puter", ms: jetzt() - start });
    puterRestHolen(true);
    return { t: r.text, stellen, puter: w.name };
  } catch (e) {
    if (e && e.puter) { S.puter.hinweis = e.puter; return null; }
    if (e && e.meldung) throw e; // Fehler der KI-Zentrale (z. B. Anmeldung): wie sonst als Fehlermeldung
    S.puter.hinweis = "fehler"; return null;
  }
}
// Auswahl in den Einstellungen des KI-Chats: wer antwortet, und die Anmeldung bei Puter
function puterWahl() {
  const art = kiWahl(), an = puterAngemeldet();
  if (an) puterRestHolen();
  const text = art === "auto" ? "Claude hilft bei schweren Fragen, ChatGPT, wenn die Gratis-KIs nicht können. Das spart dein Puter-Kontingent." : "Claude beantwortet jede Frage. Das kostet am meisten Kontingent.";
  return [h("p", { class: "mini leise" }, "Claude und ChatGPT"),
    h("div", { class: "segment ki-modi", role: "group", "aria-label": "Claude und ChatGPT" }, [["gratis", "Nie"], ["auto", "Automatisch"], ["claude", "Immer Claude"]].map(([k, t]) =>
      h("button", { type: "button", "data-k": "ki-engine-" + k, "aria-pressed": art === k ? "true" : "false", disabled: !!S.ki.laeuft,
        onclick: () => { S.ki.engine = k; ls.set("kt-ki-engine", k); if (k !== "gratis") puterHolen().then(() => render(), () => {}); render(); } }, t))),
    art !== "gratis" ? h("div", { class: "zeile ki-zeile", "data-k": "puter-zeile" },
      h("p", { class: "mini leise dehn" }, (an ? text : "Einmal kostenlos bei Puter anmelden. " + text) + (an && S.puter.rest != null ? " Kontingent diesen Monat: noch " + Math.round(S.puter.rest * 100) + " %." : "")),
      an ? null : knopf("Bei Puter anmelden", puterAnmelden, "puter-anmelden", "klein zweit")) : null,
    S.puter.fehler ? h("p", { class: "mini fehler" }, S.puter.fehler) : null];
}
