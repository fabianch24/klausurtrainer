/* ---------- Gedächtnis der KI: ein Wissensnetz wie bei graphify ----------
   Knoten (Personen, Fächer, Projekte, Vorlieben, Ziele …) und Kanten (Beziehungen mit Sicherheit EXTRACTED = selbst gesagt,
   INFERRED = geschlossen, AMBIGUOUS = unsicher). Nach jeder Antwort schlägt die KI-Zentrale neue Knoten und Kanten vor (Schritt
   „merken“), die App führt sie hier zusammen. Vor einer Frage im Bereich „Allgemein“ geht der passende Ausschnitt mit (gdAuszug).
   Nur für den vollen Zugang (Fabian). Gespeichert in Firestore unter nutzer/<uid>/daten/ki-gedaechtnis, Kopie im Browser.
   Ordnung (ab 5.26): Nichts hängt lose in der Luft. Knoten ohne Weg zu Fabian bekommen eine geschlossene Kante zur Vorlesung, in der
   sie vorkommen, sonst zu ihrem Fach (gdOrdnen). Farben nach Fach. Bild: Kräfte-Anordnung in 3D, drehbar, mit Pfad, ohne fremde Bibliothek. */
const GD_MAX = { knoten: 600, kanten: 1500 };
const gdLeer = () => ({ v: 1, knoten: {}, kanten: [], t: 0, uid: null });
S.gd = { netz: ls.get("kt-ki-netz", null) || gdLeer(), aktiv: ls.get("kt-ki-merken", true), ordner: ls.get("kt-ki-ordner", false), zeig: false, offen: null };
const gdSlug = (x) => String(x || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const gdNorm = (x) => "-" + String(x || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") + "-"; // wie gdSlug, aber ungekürzt, für Wortsuche
const GD_RANG = { AMBIGUOUS: 0, INFERRED: 1, EXTRACTED: 2 };
// Kein Knoten (ab 5.26): Folien- und Seitennummern. „Vorlesung 6“ allein ist mehrdeutig und wird zur Vorlesung aus den Quellen der Antwort.
const GD_UNSINN = /^(folie|seite|slide|abschnitt|kapitel)\s*\d+$/i, GD_NUMMER = /^(vorlesung|sitzung)\s*(\d{1,2})$/i;
function gdGrad() { const g = {}; for (const e of S.gd.netz.kanten) { g[e.von] = (g[e.von] || 0) + 1; g[e.zu] = (g[e.zu] || 0) + 1; } return g; }
function gdFinde(name) {
  const id = gdSlug(name), N = S.gd.netz; if (!id) return null;
  if (N.knoten[id]) return id;
  for (const [k, v] of Object.entries(N.knoten)) if ((v.a || []).some((a) => gdSlug(a) === id)) return k;
  return null;
}
// Führt einen Vorschlag der Zentrale ein: gleiche Namen und Aliase werden ein Knoten, Fakten und Kanten werden ergänzt.
// kontext.stellen: Quellen der Antwort ({m, v}); sie sagen, zu welcher Vorlesung ein neuer Begriff gehört.
function gdMerge(vorschlag, kontext) {
  const N = S.gd.netz, t = jetzt(), roh = ((kontext && kontext.stellen) || []).filter(Boolean), stellen = roh.filter((x) => x.m && x.v && S.module[x.m]);
  if (N.uid && S.uid && N.uid !== S.uid) Object.assign(N, gdLeer());
  const fq = [...new Set(roh.map((x) => gdFinde(String(x.name || "").split(" · ")[0])).filter((id) => id && N.knoten[id].typ === "fach"))]; // „Arithmetik · Vorlesung 6 · Folie 3“
  N.uid = S.uid || N.uid;
  const sicher = (name, typ) => {
    const roh = String(name || "").trim(), nr = roh.match(GD_NUMMER); if (GD_UNSINN.test(roh)) return null;
    if (nr) { const q = stellen.find((x) => x.v === Number(nr[2])); return q ? gdVorlesung(q.m, q.v) : null; }
    let id = gdFinde(roh);
    if (!id) { id = gdSlug(roh); if (!id) return null; N.knoten[id] = { n: roh.slice(0, 60), typ: typ || "ding", a: [], f: [], z: 0, t }; }
    return id;
  };
  for (const k of (vorschlag && vorschlag.knoten) || []) {
    const id = sicher(k.n, k.typ); if (!id) continue;
    const x = N.knoten[id];
    if (x.typ === "ding" && k.typ) x.typ = k.typ;
    x.a = [...new Set([...(x.a || []), ...(k.a || [])])].filter((a) => gdSlug(a) !== id).slice(0, 8);
    x.f = [...new Set([...(x.f || []), ...(k.f || [])])].slice(-12);
    x.z = (x.z || 0) + 1; x.t = t;
  }
  for (const e of (vorschlag && vorschlag.kanten) || []) {
    const von = sicher(e.von), zu = sicher(e.zu); if (!von || !zu || von === zu) continue;
    const rel = String(e.rel || "").slice(0, 40), alt = N.kanten.find((x) => x.von === von && x.zu === zu && x.rel === rel);
    if (alt) { alt.t = t; alt.z = (alt.z || 1) + 1; if ((GD_RANG[e.k] || 0) > (GD_RANG[alt.k] || 0)) alt.k = e.k; }
    else N.kanten.push({ von, zu, rel, k: GD_RANG[e.k] != null ? e.k : "INFERRED", t, z: 1 });
  }
  gdOrdnen({ stellen, fach: fq.length === 1 ? fq[0] : null }, t); gdKuerzen(); N.t = t; gdSichern();
}
// Bleibt unter der Größe eines Firestore-Dokuments: zuerst alte, kaum verbundene Knoten weg.
function gdKuerzen() {
  const N = S.gd.netz, ids = Object.keys(N.knoten);
  if (ids.length > GD_MAX.knoten) {
    const grad = gdGrad();
    const weg = new Set(ids.filter((id) => id !== "fabian").sort((a, b) => (grad[a] || 0) - (grad[b] || 0) || (N.knoten[a].t || 0) - (N.knoten[b].t || 0)).slice(0, ids.length - GD_MAX.knoten));
    for (const id of weg) delete N.knoten[id];
    N.kanten = N.kanten.filter((e) => !weg.has(e.von) && !weg.has(e.zu));
  }
  if (N.kanten.length > GD_MAX.kanten) N.kanten = N.kanten.sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, GD_MAX.kanten);
}
function gdLoeschen(id) {
  const N = S.gd.netz; delete N.knoten[id];
  N.kanten = N.kanten.filter((e) => e.von !== id && e.zu !== id);
  N.t = jetzt(); S.gd.offen = null; gdSichern(); render();
}
let gdZeit = null;
function gdSichern() {
  ls.set("kt-ki-netz", S.gd.netz);
  clearTimeout(gdZeit);
  gdZeit = setTimeout(() => { if (S.fb && S.fb.kiNetzSchreiben) S.fb.kiNetzSchreiben(JSON.parse(JSON.stringify(S.gd.netz))).catch(() => {}); }, 1500);
}
async function gdLaden() {
  if (!S.fb || !S.fb.kiNetzLesen) return;
  if (S.gd.netz.uid && S.gd.netz.uid !== S.uid) S.gd.netz = gdLeer();
  try {
    const r = await S.fb.kiNetzLesen();
    if (r && r.knoten && (r.t || 0) > (S.gd.netz.t || 0)) { S.gd.netz = { ...gdLeer(), ...r, uid: S.uid }; ls.set("kt-ki-netz", S.gd.netz); if ((S.ansicht || {}).name === "ki") renderWennRuhig(); }
    else if ((S.gd.netz.t || 0) > ((r && r.t) || 0)) gdSichern();
    if (gdOrdnen()) { S.gd.netz.t = jetzt(); gdSichern(); if ((S.ansicht || {}).name === "ki") renderWennRuhig(); } // auch, was Claude über den Anschluss eingetragen hat
  } catch (e) { /* offline: Kopie im Browser bleibt */ }
}
/* --- Ordnung (ab 5.26, Fabians Wunsch: keine Vorlesungen und Begriffe, die ohne Sinn in der Luft hängen) ---
   Teile des Netzes ohne Weg zu Fabian (lose Knoten und Inseln) bekommen genau eine geschlossene Kante (INFERRED): zuerst zur Vorlesung,
   in deren Überblick, Karten und Fragen der Begriff am häufigsten vorkommt (Quellen der Antwort zählen mit), sonst zum Fach aus Name,
   Alias oder Fakt (Ordner wie „BW-A Sb1/Aufgaben“ hängen am Fach), ein Fach an Fabian, Personen, Vorlieben, Ziele, Termine und Aufgaben
   an Fabian. Vorlesungsknoten heißen wie die Vorlesung, tragen „<Fach> Vorlesung N“ als Alias und hängen an ihrem Fach. */
function gdTeile(nur, ohne) { // nur: nur diese Knoten; ohne: Knoten, über die kein Weg führt (zum Beispiel Fabian)
  const N = S.gd.netz, nach = new Map(Object.keys(N.knoten).filter((id) => (!nur || nur.has(id)) && id !== ohne).map((id) => [id, []])), teile = [], drin = new Set();
  for (const e of N.kanten) if (nach.has(e.von) && nach.has(e.zu)) { nach.get(e.von).push(e.zu); nach.get(e.zu).push(e.von); }
  for (const id of nach.keys()) {
    if (drin.has(id)) continue; const teil = [id], offen = [id]; drin.add(id);
    while (offen.length) for (const x of nach.get(offen.pop())) if (!drin.has(x)) { drin.add(x); teil.push(x); offen.push(x); }
    teile.push(teil);
  }
  teile.sort((a, b) => b.includes("fabian") - a.includes("fabian") || b.length - a.length);
  return { haupt: new Set(teile[0] || []), inseln: teile.slice(1), grad: new Map([...nach].map(([id, x]) => [id, x.length])) };
}
// Fächer: aus den Modulen der App (Knoten mit passendem Namen oder Alias, sonst noch keiner) und Knoten vom Typ Fach
function gdFaecher() {
  const N = S.gd.netz, aus = [], belegt = new Set();
  for (const m of Object.values(S.module || {})) {
    const p = ((S.index && S.index.pruefungen) || []).find((x) => (x.module || []).includes(m.id));
    const name = p && (p.module || []).length === 1 ? p.kurz : m.kurz, namen = [name, m.kurz, m.code, m.teil, m.titel].filter(Boolean);
    let id = null; for (const n of namen) { id = gdFinde(n); if (id) break; }
    const k = id && N.knoten[id];
    aus.push({ id, mid: m.id, name, namen: [...new Set([...namen, ...(k ? [k.n, ...(k.a || [])] : [])].map(gdSlug))].filter((x) => x.length >= 3), roh: [m.code, m.teil].filter(Boolean) });
    if (id) belegt.add(id);
  }
  for (const [id, x] of Object.entries(N.knoten)) if (x.typ === "fach" && !belegt.has(id)) aus.push({ id, mid: null, name: x.n, namen: [id, ...(x.a || []).map(gdSlug)].filter((y) => y.length >= 3), roh: [] });
  return aus;
}
function gdKante(von, zu, rel, k) { // nur, wenn die beiden noch nicht verbunden sind
  const N = S.gd.netz; if (!von || !zu || von === zu || !N.knoten[von] || !N.knoten[zu]) return false;
  if (N.kanten.some((e) => (e.von === von && e.zu === zu) || (e.von === zu && e.zu === von))) return false;
  N.kanten.push({ von, zu, rel, k: k || "INFERRED", t: jetzt(), z: 1 }); return true;
}
function gdFachKnoten(f) {
  const N = S.gd.netz; if (!f) return null; if (f.id && N.knoten[f.id]) return f.id;
  const id = gdSlug(f.name); if (!id) return null;
  if (!N.knoten[id]) N.knoten[id] = { n: f.name.slice(0, 60), typ: "fach", a: f.roh.filter((a) => gdSlug(a) !== id).slice(0, 8), f: [], z: 0, t: jetzt() };
  f.id = id; if (N.knoten.fabian) gdKante("fabian", id, "belegt"); return id;
}
// Text jeder Vorlesung (Titel, Überblick, Karten, Fragen, Aussagen, Reihen) für die Wortsuche, neu nach jedem Datenstand
let gdTexteSpeicher = null;
function gdTexte() {
  const sig = (S.index && (S.index.daten || S.index.stand)) || "-"; if (gdTexteSpeicher && gdTexteSpeicher.sig === sig) return gdTexteSpeicher.liste;
  const liste = [];
  for (const m of Object.values(S.module || {})) for (const v of m.vorlesungen || []) {
    const teile = [v.titel, v.recap];
    for (const feld of ["karten", "fragen", "aussagen", "reihen"]) for (const d of m[feld] || []) if (d.vl === v.nr) teile.push(d.vorne, d.hinten, d.frage, d.text, d.erklaerung, ...(d.antworten || []), ...(d.schritte || []));
    liste.push({ mid: m.id, nr: v.nr, t: gdNorm(teile.filter((x) => typeof x === "string").join(" ")) });
  }
  gdTexteSpeicher = { sig, liste }; return liste;
}
const GD_STOPP = new Set(["vorlesung", "vorlesungen", "verschiedene", "unterschiedliche", "beschreibt", "bezeichnet", "darstellung", "zusammenhang", "beispielsweise"]);
function gdBesteVorlesung(x, stellen, frisch) { // Vorlesung der App, in deren Inhalt der Begriff am deutlichsten vorkommt
  const T = gdTexte(), name = gdSlug(x.n), begriffe = [...new Set([name, ...(x.a || []).map(gdSlug)])].filter((b) => b.length >= 4);
  const woerter = [...new Set(gdNorm((x.f || []).join(" ")).split("-"))].filter((w) => w.length >= 9 && !GD_STOPP.has(w)).slice(0, 30);
  const quelle = new Set((stellen || []).map((q) => q.m + "|" + q.v));
  const liste = T.map((L) => {
    let p = 0;
    for (const b of begriffe) { const c = L.t.split("-" + b + "-").length - 1; if (c) p += Math.min(c, 5) * (b === name ? 3 : 2); }
    p += Math.min(4, woerter.filter((w) => L.t.includes("-" + w + "-")).length);
    if (quelle.has(L.mid + "|" + L.nr) && (p || frisch)) p += 3;
    return { mid: L.mid, nr: L.nr, p };
  }).sort((a, b) => b.p - a.p);
  return liste[0] && liste[0].p >= 3 && (!liste[1] || liste[0].p > liste[1].p) ? liste[0] : null;
}
function gdVorlesung(mid, nr) {
  const N = S.gd.netz, m = S.module[mid], v = m && (m.vorlesungen || []).find((x) => x.nr === nr); if (!v) return null;
  const f = gdFaecher().find((x) => x.mid === mid), fname = f ? f.name : m.kurz, marke = fname + " Vorlesung " + nr, fakt = "Vorlesung " + nr + " in " + fname + (v.datum ? " am " + v.datum : "");
  let id = gdFinde(marke);
  if (!id) {
    const da = gdFinde(v.titel), x = da && N.knoten[da], gleich = x && (x.typ !== "vorlesung" || (x.f || []).some((s) => s.startsWith("Vorlesung " + nr + " in " + fname)));
    id = gleich ? da : gdSlug(da ? v.titel + " (" + fname + ")" : v.titel); if (!id) return null;
    if (!N.knoten[id]) N.knoten[id] = { n: (da && !gleich ? v.titel + " (" + fname + ")" : v.titel).slice(0, 60), typ: "vorlesung", a: [], f: [], z: 0, t: jetzt() };
    const y = N.knoten[id]; if (["ding", "konzept"].includes(y.typ)) y.typ = "vorlesung";
    y.a = [...new Set([...(y.a || []), marke])].filter((a) => gdSlug(a) !== id).slice(0, 8);
    if (!(y.f || []).includes(fakt)) y.f = [...(y.f || []), fakt].slice(-12);
  }
  gdKante(id, gdFachKnoten(f), "Vorlesung in", "EXTRACTED");
  return id;
}
const GD_AN_FABIAN = { person: "kennt", vorliebe: "mag", ziel: "will", termin: "hat den Termin", aufgabe: "muss" };
function gdAnker(id, q, frisch, ohneFabian) { // q: { stellen, fach } aus den Quellen der Antwort
  const N = S.gd.netz, x = N.knoten[id], F = gdFaecher(), selbst = [id, ...(x.a || []).map(gdSlug)];
  if (id === "fabian") return null;
  if (x.typ === "fach" || F.some((f) => f.id === id || selbst.some((s) => f.namen.includes(s)))) return N.knoten.fabian && !ohneFabian ? { von: "fabian", zu: id, rel: "belegt" } : null;
  if (["konzept", "ding", "vorlesung", "person"].includes(x.typ)) {
    const v = gdBesteVorlesung(x, q.stellen, frisch), vid = v && gdVorlesung(v.mid, v.nr);
    if (vid && vid !== id) return { von: id, zu: vid, rel: "kommt vor in" };
    if (frisch && q.fach && q.fach !== id && N.knoten[q.fach]) return { von: id, zu: q.fach, rel: "gehört zu" }; // Kurs ohne Lektionen (Arithmetik)
  }
  const text = gdNorm([x.n, ...(x.a || []), ...(x.f || [])].join(" ")), treffer = F.filter((f) => f.namen.some((s) => text.includes("-" + s + "-")));
  if (treffer.length === 1) {
    const fid = gdFachKnoten(treffer[0]); if (!fid || fid === id) return null;
    return x.typ === "ordner" && x.n.includes("/") ? { von: fid, zu: id, rel: x.n.split("/").pop().trim().slice(0, 30) + " in" } : { von: id, zu: fid, rel: "gehört zu" };
  }
  return N.knoten.fabian && !ohneFabian && GD_AN_FABIAN[x.typ] ? { von: "fabian", zu: id, rel: GD_AN_FABIAN[x.typ] } : null;
}
// Gibt die Zahl der neuen Kanten zurück. frisch: Zeit des eben eingeführten Vorschlags (dessen Quellen gelten auch ohne Wortfund).
// Zwei Durchgänge: Inseln ohne Weg zu Fabian, dann Fachinhalte, die nur über Fabian am Netz hängen (Vokaltrapez an Fabian, aber an keiner
// Vorlesung): Ohne Fabian betrachtet hat ihr Teil kein Fach. Sie kommen an ihre Vorlesung oder ihr Fach, nie nur an Fabian.
function gdOrdnen(q, frisch) {
  const N = S.gd.netz; if (!S.index || !N.knoten || !Object.keys(N.knoten).length) return 0;
  q = { stellen: [], fach: null, ...(q || {}) }; let neu = 0;
  const anbinden = (teil, grad, ohneFabian) => {
    const reihe = [...teil].sort((a, b) => (grad.get(b) || 0) - (grad.get(a) || 0)).slice(0, 12);
    for (const id of reihe) { if (!N.knoten[id]) continue; const a = gdAnker(id, q, frisch && N.knoten[id].t === frisch, ohneFabian); if (a && gdKante(a.von, a.zu, a.rel)) return 1; }
    return 0;
  };
  for (let runde = 0; runde < 3; runde++) {
    let jetztNeu = 0;
    const { inseln, grad } = gdTeile(); for (const insel of inseln) jetztNeu += anbinden(insel, grad, false);
    if (N.knoten.fabian) {
      const faecher = new Set(gdFaecher().map((f) => f.id).filter(Boolean)), t = gdTeile(null, "fabian");
      for (const teil of [t.haupt, ...t.inseln].map((x) => [...x])) if (!teil.some((id) => faecher.has(id) || N.knoten[id].typ === "fach")) jetztNeu += anbinden(teil, t.grad, true);
    }
    neu += jetztNeu; if (!jetztNeu) break;
  }
  return neu;
}
function gdVergessen() { S.gd.netz = gdLeer(); S.gd.offen = null; S.gd.zeig = false; ls.del("kt-ki-netz"); }
// Namen bekannter Knoten für die Zentrale (damit sie gleiche Dinge gleich benennt): die wichtigsten zuerst.
function gdBekannt() {
  const N = S.gd.netz, grad = gdGrad();
  return Object.keys(N.knoten).sort((a, b) => (grad[b] || 0) - (grad[a] || 0) || (N.knoten[b].t || 0) - (N.knoten[a].t || 0)).slice(0, 150).map((id) => N.knoten[id].n);
}
// Ausschnitt für eine Frage: genannte Knoten, ihre Nachbarn, die wichtigsten und die neuesten (wie „graphify query“).
// Knoten, deren Name oder Alias im Text vorkommt
function gdGenannt(text) {
  const N = S.gd.netz, t = "-" + gdSlug(text) + "-", an = new Set();
  for (const id of Object.keys(N.knoten)) {
    const namen = [id, ...(N.knoten[id].a || []).map(gdSlug)].filter((x) => x.length >= 3);
    if (namen.some((x) => t.includes("-" + x + "-") || (x.length >= 5 && t.includes(x)))) an.add(id);
  }
  return an;
}
// Wie im Gehirn (ab 5.23): Verbindungen zwischen Knoten, die in Frage und Antwort zusammen vorkommen, werden stärker (Feld z).
function gdAktivieren(text) {
  const N = S.gd.netz, an = gdGenannt(text); if (an.size < 2) return 0;
  let n = 0; const t = jetzt();
  for (const e of N.kanten) if (an.has(e.von) && an.has(e.zu)) { e.z = (e.z || 1) + 1; e.t = t; n++; }
  if (n) { N.t = t; gdSichern(); }
  return n;
}
function gdAuszug(text, max = 2400) {
  const N = S.gd.netz, ids = Object.keys(N.knoten); if (!ids.length) return "";
  const grad = gdGrad(), punkte = new Map();
  for (const id of gdGenannt(text)) punkte.set(id, 10);
  if (N.knoten.fabian) punkte.set("fabian", Math.max(punkte.get("fabian") || 0, 3));
  for (const e of N.kanten) { // Nachbarn: je stärker die Verbindung, desto eher im Auszug
    const p = 4 + Math.min(4, Math.log2(e.z || 1));
    if ((punkte.get(e.von) || 0) >= 10 && (punkte.get(e.zu) || 0) < p) punkte.set(e.zu, p);
    if ((punkte.get(e.zu) || 0) >= 10 && (punkte.get(e.von) || 0) < p) punkte.set(e.von, p);
  }
  for (const e of N.kanten) if ((e.z || 1) >= 2) { // gut eingeübte Wege einen Schritt weiter
    const a = punkte.get(e.von) || 0, b = punkte.get(e.zu) || 0;
    if (a >= 4 && a < 10 && !punkte.has(e.zu)) punkte.set(e.zu, 3);
    if (b >= 4 && b < 10 && !punkte.has(e.von)) punkte.set(e.von, 3);
  }
  [...ids].sort((a, b) => (grad[b] || 0) - (grad[a] || 0)).slice(0, 4).forEach((id) => { if (!punkte.has(id)) punkte.set(id, 2); });
  [...ids].sort((a, b) => (N.knoten[b].t || 0) - (N.knoten[a].t || 0)).slice(0, 3).forEach((id) => { if (!punkte.has(id)) punkte.set(id, 1); });
  const wahl = [...punkte.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 18), drin = new Set(wahl);
  const zeilen = wahl.map((id) => { const k = N.knoten[id]; return "- " + k.n + " (" + k.typ + ")" + ((k.f || []).length ? ": " + k.f.slice(-3).join("; ") : ""); });
  const kanten = N.kanten.filter((e) => drin.has(e.von) && drin.has(e.zu)).sort((a, b) => (b.z || 1) - (a.z || 1) || (b.t || 0) - (a.t || 0)).slice(0, 30)
    .map((e) => "- " + N.knoten[e.von].n + " —" + e.rel + "→ " + N.knoten[e.zu].n + ((e.z || 1) >= 2 ? " (Stärke " + e.z + ")" : "") + (e.k !== "EXTRACTED" ? " [" + e.k + "]" : ""));
  const aus = zeilen.join("\n") + (kanten.length ? "\nBeziehungen:\n" + kanten.join("\n") : "");
  return aus.length > max ? aus.slice(0, max) : aus;
}

/* --- Ansicht: Netz, wichtigste Knoten, Details --- */
// Farben nach Fach (ab 5.26): Jeder Knoten hat die Farbe des nächsten Fachs (höchstens drei Schritte, nicht über Fabian oder ein
// anderes Fach; Projekte, Organisationen, Orte, Personen und Aufgaben geben die Farbe nicht weiter). Gleich nah an zwei Fächern
// oder ohne Fach: grau.
function gdFachFarben(ids, kanten) {
  const N = S.gd.netz, nach = new Map(ids.map((id) => [id, []])), abstand = new Map(), zu = new Map();
  for (const e of kanten) if (nach.has(e.von) && nach.has(e.zu)) { nach.get(e.von).push(e.zu); nach.get(e.zu).push(e.von); }
  const faecher = ids.filter((id) => N.knoten[id].typ === "fach").sort((a, b) => N.knoten[a].n.localeCompare(N.knoten[b].n, "de"));
  const frei = ["var(--gd-x1)", "var(--gd-x2)"], farben = new Map(faecher.map((f) => [f, gdFachFarbe(f, frei)]));
  for (const f of faecher) {
    const d = new Map([[f, 0]]), offen = [f];
    while (offen.length) { const a = offen.shift(); if (d.get(a) >= 3 || (a !== f && GD_NABE.has(N.knoten[a].typ))) continue; for (const b of nach.get(a)) if (!d.has(b) && b !== "fabian" && N.knoten[b].typ !== "fach") { d.set(b, d.get(a) + 1); offen.push(b); } }
    for (const [id, x] of d) abstand.set(id, [...(abstand.get(id) || []), [f, x]]);
  }
  for (const id of ids) { const l = (abstand.get(id) || []).sort((a, b) => a[1] - b[1]); if (l.length && (l.length === 1 || l[0][1] < l[1][1])) zu.set(id, l[0][0]); }
  return { zu, faecher, farben };
}
// Feste Fachfarben wie die Hefte der App (Bildungswissenschaften blau, Literaturdidaktik pink, Sprachwissenschaft türkis, Arithmetik orange)
const GD_FACHFARBE = [[/-sb1-|unterricht-diagnostik/, "--gd-sb1"], [/-sb2-|erziehung-und-innovation/, "--gd-sb2"], [/bildungswissenschaft|-bw-a-/, "--gd-bw"], [/literaturdidaktik|-fd1-/, "--gd-fd1"],
  [/sprachwissenschaft|-fw1-/, "--gd-fw1"], [/arithmetik|-g1-/, "--gd-g1"], [/mathe/, "--gd-mathe"], [/aesthetisch/, "--gd-ae"]];
function gdFachFarbe(id, frei) {
  const x = S.gd.netz.knoten[id], t = gdNorm([x.n, ...(x.a || [])].join(" "));
  for (const [re, v] of GD_FACHFARBE) if (re.test(t)) return "var(" + v + ")";
  return frei.shift() || "var(--tinte-3)";
}
function gdAnordnen3(ids, kanten) { // Fruchterman-Reingold in drei Dimensionen, Würfel von -1 bis 1, reicht für bis zu 120 Knoten
  const n = ids.length, pos = new Map(), k = 2.4 / Math.cbrt(Math.max(1, n)), gold = Math.PI * (3 - Math.sqrt(5));
  ids.forEach((id, i) => { const y = 1 - (2 * (i + 0.5)) / Math.max(1, n), r = Math.sqrt(Math.max(0, 1 - y * y)), w = gold * i; pos.set(id, { x: Math.cos(w) * r, y, z: Math.sin(w) * r }); });
  let temp = 0.3;
  for (let it = 0; it < 220; it++) {
    const d = new Map(ids.map((id) => [id, { x: 0, y: 0, z: 0 }]));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = pos.get(ids[i]), b = pos.get(ids[j]); let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
      const dist = Math.max(0.01, Math.hypot(dx, dy, dz)), f = (k * k) / dist; dx /= dist; dy /= dist; dz /= dist;
      const p = d.get(ids[i]), q = d.get(ids[j]); p.x += dx * f; p.y += dy * f; p.z += dz * f; q.x -= dx * f; q.y -= dy * f; q.z -= dz * f;
    }
    for (const e of kanten) {
      const a = pos.get(e.von), b = pos.get(e.zu); let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
      const dist = Math.max(0.01, Math.hypot(dx, dy, dz)), f = (dist * dist) / k; dx /= dist; dy /= dist; dz /= dist;
      const p = d.get(e.von), q = d.get(e.zu); p.x -= dx * f; p.y -= dy * f; p.z -= dz * f; q.x += dx * f; q.y += dy * f; q.z += dz * f;
    }
    for (const id of ids) {
      const p = pos.get(id), v = d.get(id), len = Math.max(0.0001, Math.hypot(v.x, v.y, v.z)), m = Math.min(len, temp) / len;
      p.x += v.x * m; p.y += v.y * m; p.z += v.z * m;
    }
    temp *= 0.965;
  }
  const mitte = { x: 0, y: 0, z: 0 }; for (const p of pos.values()) { mitte.x += p.x / n; mitte.y += p.y / n; mitte.z += p.z / n; }
  const radien = []; for (const p of pos.values()) { p.x -= mitte.x; p.y -= mitte.y; p.z -= mitte.z; radien.push(Math.hypot(p.x, p.y, p.z)); }
  radien.sort((a, b) => a - b);
  const mass = Math.max(0.0001, radien[Math.floor((radien.length - 1) * 0.85)]); // Ausreißer sollen nicht alles in die Mitte drücken
  for (const p of pos.values()) { const r = Math.hypot(p.x, p.y, p.z) / mass, f = r > 1.15 ? 1.15 / r : 1; p.x *= f / mass; p.y *= f / mass; p.z *= f / mass; }
  return pos;
}
// 3D-Netz auf einer Zeichenfläche: Ziehen dreht (auf dem Handy waagerecht, damit die Seite senkrecht scrollen kann),
// langsames Kreisen (nicht bei „Bewegung reduzieren“), Antippen wählt den nächsten Knoten. Der gewählte Pfad leuchtet.
function gdNetz3(ids, kanten, farbe, grad, sel, beschriftet, B, H) {
  const N = S.gd.netz, sig = ids.join(",") + "|" + kanten.map((e) => e.von + ">" + e.zu).join(",");
  if (!S.gd.lage3 || S.gd.lage3.sig !== sig) S.gd.lage3 = { sig, pos: gdAnordnen3(ids, kanten) };
  const pos = S.gd.lage3.pos, blick = S.gd.blick || (S.gd.blick = { yaw: 0.6, pitch: -0.3 }), dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = h("canvas", { class: "gd-netz gd-3d", role: "img", "data-k": "gd-3d", width: Math.round(B * dpr), height: Math.round(H * dpr),
    "aria-label": "Netz mit " + ids.length + " Knoten und " + kanten.length + " Verbindungen, drehbar. Knoten auswählen über die Liste darunter." });
  const pfad = (S.gd.pfad || []).filter((id) => N.knoten[id]), pfadKante = new Set(); for (let i = 1; i < pfad.length; i++) { pfadKante.add(pfad[i - 1] + ">" + pfad[i]); pfadKante.add(pfad[i] + ">" + pfad[i - 1]); }
  const nachbarn = new Set(); if (sel) for (const e of kanten) { if (e.von === sel) nachbarn.add(e.zu); if (e.zu === sel) nachbarn.add(e.von); }
  const css = getComputedStyle(document.documentElement), wert = (v) => (String(v).startsWith("var(") ? css.getPropertyValue(String(v).slice(4, -1)).trim() : v) || "#888";
  const F = { linie: wert("var(--linie-2)"), blau: wert("var(--blau)"), tinte: wert("var(--tinte)"), papier: wert("var(--papier)"), blatt: wert("var(--blatt)") }, fc = new Map(ids.map((id) => [id, wert(farbe(id))]));
  const schrift = "600 11px " + (css.getPropertyValue("--font-body").trim() || "sans-serif");
  let proj = new Map();
  const zeichne = () => {
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, B, H);
    const cy = Math.cos(blick.yaw), sy = Math.sin(blick.yaw), cp = Math.cos(blick.pitch), sp = Math.sin(blick.pitch), R = Math.min(B, H) * 0.4, D = 3.4;
    proj = new Map();
    for (const id of ids) {
      const p = pos.get(id), x1 = p.x * cy + p.z * sy, z1 = -p.x * sy + p.z * cy, y2 = p.y * cp - z1 * sp, z2 = p.y * sp + z1 * cp, f = D / (D - z2);
      proj.set(id, { x: B / 2 + x1 * R * f, y: H / 2 + y2 * R * f, f, z: z2, r: 0 });
    }
    const tiefe = (z) => Math.min(1, Math.max(0, (z + 1) / 2));
    for (const e of kanten) {
      const a = proj.get(e.von), b = proj.get(e.zu), aufPfad = pfadKante.has(e.von + ">" + e.zu), an = aufPfad || (sel && (e.von === sel || e.zu === sel));
      ctx.globalAlpha = an ? 1 : 0.25 + 0.45 * tiefe((a.z + b.z) / 2); ctx.strokeStyle = an ? F.blau : F.linie; ctx.lineWidth = (aufPfad ? 3.2 : an ? 2.2 : 1.2) + Math.min(2, Math.log2(e.z || 1) * 0.5); // starke Verbindungen dicker
      ctx.setLineDash(e.k !== "EXTRACTED" ? [4, 4] : []); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    const reihe = [...ids].sort((a, b) => proj.get(a).z - proj.get(b).z);
    for (const id of reihe) {
      const q = proj.get(id); q.r = (5 + Math.min(9, (grad[id] || 0) * 1.3)) * q.f;
      ctx.globalAlpha = id === sel || nachbarn.has(id) ? 1 : 0.4 + 0.6 * tiefe(q.z);
      ctx.fillStyle = fc.get(id); ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 2 * Math.PI); ctx.fill();
      ctx.lineWidth = id === sel ? 3 : 1.5; ctx.strokeStyle = id === sel ? F.tinte : F.blatt; ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.font = schrift; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
    const rang = (id) => (id === sel ? 0 : pfad.includes(id) ? 1 : nachbarn.has(id) ? 2 : 3), belegt = [];
    const kandidaten = ids.filter((id) => id === sel || pfad.includes(id) || nachbarn.has(id) || beschriftet.has(id)).sort((a, b) => rang(a) - rang(b) || proj.get(b).z - proj.get(a).z);
    for (const id of kandidaten) {
      const q = proj.get(id), name = N.knoten[id].n, t = name.length > 20 ? name.slice(0, 19) + "…" : name, w = ctx.measureText(t).width;
      const x = Math.min(B - w / 2 - 4, Math.max(w / 2 + 4, q.x)), y = Math.max(14, q.y - q.r - 5), box = { l: x - w / 2 - 2, r: x + w / 2 + 2, o: y - 11, u: y + 3 };
      if (id !== sel && belegt.some((b) => box.l < b.r && box.r > b.l && box.o < b.u && box.u > b.o)) continue; // keine Schrift über Schrift
      belegt.push(box);
      ctx.lineWidth = 3; ctx.strokeStyle = F.papier; ctx.strokeText(t, x, y); ctx.fillStyle = F.tinte; ctx.fillText(t, x, y);
    }
  };
  let zug = null;
  const ruhe = () => { S.gd.ruhe = Date.now() + 5000; };
  c.addEventListener("pointerdown", (ev) => { zug = { x: ev.clientX, y: ev.clientY, yaw: blick.yaw, pitch: blick.pitch, weit: false }; ruhe(); });
  c.addEventListener("pointermove", (ev) => {
    if (!zug) return;
    const dx = ev.clientX - zug.x, dy = ev.clientY - zug.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) zug.weit = true;
    blick.yaw = zug.yaw + dx * 0.01; if (ev.pointerType === "mouse") blick.pitch = Math.max(-1.3, Math.min(1.3, zug.pitch + dy * 0.01));
    ruhe(); zeichne();
  });
  c.addEventListener("pointercancel", () => { zug = null; });
  c.addEventListener("pointerup", (ev) => {
    const war = zug; zug = null; if (!war || war.weit) return;
    const box = c.getBoundingClientRect(), x = ((ev.clientX - box.left) * B) / box.width, y = ((ev.clientY - box.top) * H) / box.height;
    let best = null, bd = 1e9; for (const [id, q] of proj) { const dd = Math.hypot(q.x - x, q.y - y); if (dd < Math.max(16, q.r + 6) && dd < bd) { bd = dd; best = id; } }
    gdWaehle(best === S.gd.offen ? null : best, false);
  });
  zeichne();
  const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const schritt = () => {
    if (!c.isConnected) return;
    if (!still && !zug && Date.now() > (S.gd.ruhe || 0) && document.visibilityState === "visible") { blick.yaw += 0.0025; zeichne(); }
    requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
  return c;
}
// Auswählen: über eine Beziehung geht der Pfad weiter (zurück, wenn der Knoten schon darin ist), sonst beginnt er neu.
function gdWaehle(id, weiter) {
  if (!id) { S.gd.offen = null; S.gd.pfad = []; render(); return; }
  const pfad = S.gd.pfad || [], i = pfad.indexOf(id);
  S.gd.pfad = !weiter ? [id] : i >= 0 ? pfad.slice(0, i + 1) : [...pfad, id].slice(-8);
  S.gd.offen = id; render();
}
const GD_ARBEIT = new Set(["ordner", "datei"]), GD_NABE = new Set(["projekt", "organisation", "ort", "person", "aufgabe"]); // Arbeitswissen nur auf Wunsch; Naben färben nicht weiter
const GD_TYP = { person: "Person", ort: "Ort", organisation: "Organisation", projekt: "Projekt", fach: "Fach", vorlesung: "Vorlesung", literatur: "Literatur", konzept: "Begriff", vorliebe: "Vorliebe", ziel: "Ziel", termin: "Termin", aufgabe: "Aufgabe", ordner: "Ordner", datei: "Datei", regel: "Regel", ding: "Sonstiges" };
function gdAnsicht() {
  const N = S.gd.netz, alle = Object.keys(N.knoten), grad = gdGrad();
  const kopf = h("div", { class: "zeile", style: "justify-content:space-between" },
    h("strong", null, "Gedächtnis"),
    h("span", { class: "mini leise" }, mehrzahl(alle.length, "Knoten", "Knoten") + " · " + mehrzahl(N.kanten.length, "Verbindung", "Verbindungen")));
  const schalter = h("button", { class: "ki-schalter", type: "button", "data-k": "gd-aktiv", "aria-pressed": S.gd.aktiv ? "true" : "false",
    onclick: () => { S.gd.aktiv = !S.gd.aktiv; ls.set("kt-ki-merken", S.gd.aktiv); render(); } }, ic(S.gd.aktiv ? "check" : "x"), "Neues merken");
  if (!alle.length) return h("section", { class: "blatt stapel gd-box", "data-k": "gd-box" }, kopf,
    h("p", { class: "klein leise" }, "Noch leer. Beim Chatten merkt sich die KI, was über dich wichtig ist, und verknüpft es. Nur du siehst es."), schalter);
  // Im Bild nur der Teil mit Fabian (ab 5.26), Ordner und Dateien nur auf Wunsch. Was noch ohne Verbindung ist, steht darunter.
  const { haupt } = gdTeile(), lose = alle.filter((id) => !haupt.has(id)).sort((a, b) => (N.knoten[b].t || 0) - (N.knoten[a].t || 0));
  const arbeit = alle.filter((id) => GD_ARBEIT.has(N.knoten[id].typ)).length;
  const { haupt: bild } = gdTeile(new Set(alle.filter((id) => haupt.has(id) && (S.gd.ordner || !GD_ARBEIT.has(N.knoten[id].typ)))));
  const ids = [...bild].sort((a, b) => (grad[b] || 0) - (grad[a] || 0) || (N.knoten[b].t || 0) - (N.knoten[a].t || 0)).slice(0, 120), drin = new Set(ids);
  const kanten = N.kanten.filter((e) => drin.has(e.von) && drin.has(e.zu));
  const { zu, faecher, farben } = gdFachFarben(ids, kanten);
  const farbe = (id) => (zu.has(id) ? farben.get(zu.get(id)) : id === "fabian" ? "var(--tinte)" : "var(--tinte-3)");
  // Breite wie der Platz auf dem Bildschirm, damit die Schrift im Bild lesbar bleibt (Handy: schmal und höher)
  const platz = Math.max(300, Math.min(640, (($app && $app.clientWidth) || 640) - 40)), B = Math.round(platz), H = B < 500 ? 440 : 400;
  const sel = S.gd.offen && N.knoten[S.gd.offen] ? S.gd.offen : null;
  const beschriftet = new Set(ids.slice(0, B < 500 ? 8 : 20)); if (sel) beschriftet.add(sel);
  const netz = gdNetz3(ids, kanten, farbe, grad, sel, beschriftet, B, H);
  const wichtig = ids.slice(0, 8);
  let detail = null;
  if (sel) {
    const k = N.knoten[sel], beziehungen = N.kanten.filter((e) => e.von === sel || e.zu === sel);
    detail = h("div", { class: "gd-detail", "data-k": "gd-detail" },
      h("div", { class: "zeile", style: "justify-content:space-between" }, h("strong", null, k.n), h("span", { class: "marker leer" }, GD_TYP[k.typ] || k.typ)),
      (k.a || []).length ? h("p", { class: "mini leise" }, "Auch: " + k.a.join(", ")) : null,
      (k.f || []).length ? h("ul", { class: "klein" }, k.f.map((f) => h("li", null, f))) : null,
      beziehungen.length ? h("ul", { class: "klein gd-bez" }, beziehungen.map((e) => h("li", null,
        e.von === sel ? [k.n, " ", h("em", null, e.rel), " ", h("button", { class: "ki-quelle", type: "button", onclick: () => gdWaehle(e.zu, true) }, N.knoten[e.zu].n)]
          : [h("button", { class: "ki-quelle", type: "button", onclick: () => gdWaehle(e.von, true) }, N.knoten[e.von].n), " ", h("em", null, e.rel), " ", k.n],
        e.k !== "EXTRACTED" ? h("span", { class: "mini leiser" }, e.k === "INFERRED" ? " (geschlossen)" : " (unsicher)") : null))) : null,
      sel !== "fabian" ? knopf("Vergessen", () => gdLoeschen(sel), "gd-loeschen", "klein zweit") : null);
  }
  return h("section", { class: "blatt stapel gd-box", "data-k": "gd-box" }, kopf,
    h("div", { class: "gd-rahmen" }, netz),
    h("p", { class: "mini leise gd-hinweis" }, "Ziehen dreht das Netz · Antippen wählt einen Knoten · über die Beziehungen gehst du einen Pfad entlang"),
    (S.gd.pfad || []).filter((id) => N.knoten[id]).length > 1 ? h("div", { class: "gd-pfad", "data-k": "gd-pfad" }, h("span", { class: "mini leise" }, "Pfad:"),
      S.gd.pfad.filter((id) => N.knoten[id]).map((id, i, liste) => [h("button", { class: "ki-quelle" + (id === sel ? " an" : ""), type: "button", onclick: () => gdWaehle(id, true) }, N.knoten[id].n),
        i < liste.length - 1 ? h("span", { class: "mini leiser", "aria-hidden": "true" }, "›") : null])) : null,
    faecher.length ? h("div", { class: "gd-legende mini leise", "data-k": "gd-legende" }, faecher.map((f) => h("span", null, h("i", { style: "background:" + farbe(f), "aria-hidden": "true" }), N.knoten[f].n)),
      h("span", null, h("i", { style: "background:var(--tinte-3)", "aria-hidden": "true" }), "ohne Fach")) : null,
    h("div", { class: "chips" }, wichtig.map((id) => h("button", { class: "ki-vorschlag gd-chip" + (id === sel ? " an" : ""), type: "button", "data-k": "gd-chip-" + id, onclick: () => gdWaehle(id === sel ? null : id, false) }, N.knoten[id].n))),
    lose.length ? h("div", { class: "gd-lose", "data-k": "gd-lose" }, h("p", { class: "mini leise" }, mehrzahl(lose.length, "Knoten hat", "Knoten haben") + " noch keine Verbindung zum Netz. " + (lose.length === 1 ? "Antippen zeigt ihn, dort kannst du ihn vergessen." : "Antippen zeigt sie, dort kannst du sie vergessen.")),
      h("div", { class: "chips" }, lose.slice(0, 24).map((id) => h("button", { class: "ki-vorschlag gd-chip" + (id === sel ? " an" : ""), type: "button", "data-k": "gd-lose-" + id, onclick: () => gdWaehle(id === sel ? null : id, false) }, N.knoten[id].n)))) : null,
    detail, h("div", { class: "zeile gd-schalter" }, schalter, arbeit ? h("button", { class: "ki-schalter", type: "button", "data-k": "gd-ordner", "aria-pressed": S.gd.ordner ? "true" : "false",
      onclick: () => { S.gd.ordner = !S.gd.ordner; ls.set("kt-ki-ordner", S.gd.ordner); render(); } }, ic(S.gd.ordner ? "check" : "x"), "Ordner und Dateien (" + arbeit + ")") : null));
}
