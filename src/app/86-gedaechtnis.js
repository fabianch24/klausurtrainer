/* ---------- Gedächtnis der KI: ein Wissensnetz wie bei graphify ----------
   Knoten (Personen, Fächer, Projekte, Vorlieben, Ziele …) und Kanten (Beziehungen mit Sicherheit EXTRACTED = selbst gesagt,
   INFERRED = geschlossen, AMBIGUOUS = unsicher). Nach jeder Antwort schlägt die KI-Zentrale neue Knoten und Kanten vor (Schritt
   „merken“), die App führt sie hier zusammen. Vor einer Frage im Bereich „Allgemein“ geht der passende Ausschnitt mit (gdAuszug).
   Nur für den vollen Zugang (Fabian). Gespeichert in Firestore unter nutzer/<uid>/daten/ki-gedaechtnis, Kopie im Browser.
   Gruppen: Label Propagation (graphify nimmt Leiden), Bild: einfache Kräfte-Anordnung, beides ohne fremde Bibliothek. */
const GD_MAX = { knoten: 600, kanten: 1500 };
const gdLeer = () => ({ v: 1, knoten: {}, kanten: [], t: 0, uid: null });
S.gd = { netz: ls.get("kt-ki-netz", null) || gdLeer(), aktiv: ls.get("kt-ki-merken", true), zeig: false, offen: null };
const gdSlug = (x) => String(x || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const GD_RANG = { AMBIGUOUS: 0, INFERRED: 1, EXTRACTED: 2 };
function gdGrad() { const g = {}; for (const e of S.gd.netz.kanten) { g[e.von] = (g[e.von] || 0) + 1; g[e.zu] = (g[e.zu] || 0) + 1; } return g; }
function gdFinde(name) {
  const id = gdSlug(name), N = S.gd.netz; if (!id) return null;
  if (N.knoten[id]) return id;
  for (const [k, v] of Object.entries(N.knoten)) if ((v.a || []).some((a) => gdSlug(a) === id)) return k;
  return null;
}
// Führt einen Vorschlag der Zentrale ein: gleiche Namen und Aliase werden ein Knoten, Fakten und Kanten werden ergänzt.
function gdMerge(vorschlag) {
  const N = S.gd.netz, t = jetzt();
  if (N.uid && S.uid && N.uid !== S.uid) Object.assign(N, gdLeer());
  N.uid = S.uid || N.uid;
  const sicher = (name, typ) => {
    let id = gdFinde(name);
    if (!id) { id = gdSlug(name); if (!id) return null; N.knoten[id] = { n: String(name).slice(0, 60), typ: typ || "ding", a: [], f: [], z: 0, t }; }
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
  gdKuerzen(); N.t = t; gdSichern();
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
  } catch (e) { /* offline: Kopie im Browser bleibt */ }
}
function gdVergessen() { S.gd.netz = gdLeer(); S.gd.offen = null; S.gd.zeig = false; ls.del("kt-ki-netz"); }
// Namen bekannter Knoten für die Zentrale (damit sie gleiche Dinge gleich benennt): die wichtigsten zuerst.
function gdBekannt() {
  const N = S.gd.netz, grad = gdGrad();
  return Object.keys(N.knoten).sort((a, b) => (grad[b] || 0) - (grad[a] || 0) || (N.knoten[b].t || 0) - (N.knoten[a].t || 0)).slice(0, 150).map((id) => N.knoten[id].n);
}
// Ausschnitt für eine Frage: genannte Knoten, ihre Nachbarn, die wichtigsten und die neuesten (wie „graphify query“).
function gdAuszug(text, max = 2400) {
  const N = S.gd.netz, ids = Object.keys(N.knoten); if (!ids.length) return "";
  const t = "-" + gdSlug(text) + "-", grad = gdGrad(), punkte = new Map();
  for (const id of ids) {
    const namen = [id, ...(N.knoten[id].a || []).map(gdSlug)].filter((x) => x.length >= 3);
    if (namen.some((x) => t.includes("-" + x + "-") || (x.length >= 5 && t.includes(x)))) punkte.set(id, 10);
  }
  if (N.knoten.fabian) punkte.set("fabian", Math.max(punkte.get("fabian") || 0, 3));
  for (const e of N.kanten) {
    if ((punkte.get(e.von) || 0) >= 10 && !punkte.has(e.zu)) punkte.set(e.zu, 4);
    if ((punkte.get(e.zu) || 0) >= 10 && !punkte.has(e.von)) punkte.set(e.von, 4);
  }
  [...ids].sort((a, b) => (grad[b] || 0) - (grad[a] || 0)).slice(0, 4).forEach((id) => { if (!punkte.has(id)) punkte.set(id, 2); });
  [...ids].sort((a, b) => (N.knoten[b].t || 0) - (N.knoten[a].t || 0)).slice(0, 3).forEach((id) => { if (!punkte.has(id)) punkte.set(id, 1); });
  const wahl = [...punkte.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 18), drin = new Set(wahl);
  const zeilen = wahl.map((id) => { const k = N.knoten[id]; return "- " + k.n + " (" + k.typ + ")" + ((k.f || []).length ? ": " + k.f.slice(-3).join("; ") : ""); });
  const kanten = N.kanten.filter((e) => drin.has(e.von) && drin.has(e.zu)).slice(-30)
    .map((e) => "- " + N.knoten[e.von].n + " —" + e.rel + "→ " + N.knoten[e.zu].n + (e.k !== "EXTRACTED" ? " [" + e.k + "]" : ""));
  const aus = zeilen.join("\n") + (kanten.length ? "\nBeziehungen:\n" + kanten.join("\n") : "");
  return aus.length > max ? aus.slice(0, max) : aus;
}

/* --- Ansicht: Netz, wichtigste Knoten, Details --- */
function gdGruppen(ids, kanten) { // Label Propagation: jeder Knoten übernimmt die häufigste Gruppe seiner Nachbarn
  const nach = new Map(ids.map((id) => [id, []]));
  for (const e of kanten) if (nach.has(e.von) && nach.has(e.zu)) { nach.get(e.von).push(e.zu); nach.get(e.zu).push(e.von); }
  const lab = new Map(ids.map((id) => [id, id]));
  for (let runde = 0; runde < 12; runde++) {
    let wechsel = false;
    for (const id of ids) {
      const z = new Map(); for (const n of nach.get(id)) z.set(lab.get(n), (z.get(lab.get(n)) || 0) + 1);
      if (!z.size) continue;
      const best = [...z.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
      if (best !== lab.get(id)) { lab.set(id, best); wechsel = true; }
    }
    if (!wechsel) break;
  }
  return lab;
}
function gdAnordnen(ids, kanten, B, H) { // Fruchterman-Reingold, reicht für bis zu 120 Knoten
  const n = ids.length, pos = new Map(), k = Math.sqrt((B * H) / Math.max(1, n)) * 0.8;
  ids.forEach((id, i) => { const w = (2 * Math.PI * i) / Math.max(1, n); pos.set(id, { x: B / 2 + Math.cos(w) * B * 0.32 + (i % 7), y: H / 2 + Math.sin(w) * H * 0.32 + (i % 5) }); });
  let temp = B / 9;
  for (let it = 0; it < 200; it++) {
    const d = new Map(ids.map((id) => [id, { x: 0, y: 0 }]));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = pos.get(ids[i]), b = pos.get(ids[j]); let dx = a.x - b.x, dy = a.y - b.y;
      const dist = Math.max(0.5, Math.hypot(dx, dy)), f = (k * k) / dist; dx /= dist; dy /= dist;
      d.get(ids[i]).x += dx * f; d.get(ids[i]).y += dy * f; d.get(ids[j]).x -= dx * f; d.get(ids[j]).y -= dy * f;
    }
    for (const e of kanten) {
      const a = pos.get(e.von), b = pos.get(e.zu); let dx = a.x - b.x, dy = a.y - b.y;
      const dist = Math.max(0.5, Math.hypot(dx, dy)), f = (dist * dist) / k; dx /= dist; dy /= dist;
      d.get(e.von).x -= dx * f; d.get(e.von).y -= dy * f; d.get(e.zu).x += dx * f; d.get(e.zu).y += dy * f;
    }
    for (const id of ids) {
      const p = pos.get(id), v = d.get(id), len = Math.max(0.01, Math.hypot(v.x, v.y));
      p.x = Math.min(B - 40, Math.max(40, p.x + (v.x / len) * Math.min(len, temp)));
      p.y = Math.min(H - 16, Math.max(26, p.y + (v.y / len) * Math.min(len, temp)));
    }
    temp *= 0.97;
  }
  return pos;
}
const GD_FARBEN = ["var(--blau)", "var(--gruen)", "var(--orange)", "var(--rot)", "var(--radierer)", "var(--gelb-tief)", "var(--tinte-3)"];
const GD_TYP = { person: "Person", ort: "Ort", organisation: "Organisation", projekt: "Projekt", fach: "Fach", konzept: "Begriff", vorliebe: "Vorliebe", ziel: "Ziel", termin: "Termin", aufgabe: "Aufgabe", ding: "Sonstiges" };
function gdAnsicht() {
  const N = S.gd.netz, alle = Object.keys(N.knoten), grad = gdGrad();
  const kopf = h("div", { class: "zeile", style: "justify-content:space-between" },
    h("strong", null, "Gedächtnis"),
    h("span", { class: "mini leise" }, mehrzahl(alle.length, "Knoten", "Knoten") + " · " + mehrzahl(N.kanten.length, "Verbindung", "Verbindungen")));
  const schalter = h("button", { class: "ki-schalter", type: "button", "data-k": "gd-aktiv", "aria-pressed": S.gd.aktiv ? "true" : "false",
    onclick: () => { S.gd.aktiv = !S.gd.aktiv; ls.set("kt-ki-merken", S.gd.aktiv); render(); } }, ic(S.gd.aktiv ? "check" : "x"), "Neues merken");
  if (!alle.length) return h("section", { class: "blatt stapel gd-box", "data-k": "gd-box" }, kopf,
    h("p", { class: "klein leise" }, "Noch leer. Beim Chatten merkt sich die KI, was über dich wichtig ist, und verknüpft es. Nur du siehst es."), schalter);
  const ids = [...alle].sort((a, b) => (grad[b] || 0) - (grad[a] || 0) || (N.knoten[b].t || 0) - (N.knoten[a].t || 0)).slice(0, 120), drin = new Set(ids);
  const kanten = N.kanten.filter((e) => drin.has(e.von) && drin.has(e.zu));
  const gruppen = gdGruppen(ids, kanten), gliste = [...new Set(ids.map((id) => gruppen.get(id)))];
  const farbe = (id) => GD_FARBEN[gliste.indexOf(gruppen.get(id)) % GD_FARBEN.length];
  // Breite wie der Platz auf dem Bildschirm, damit die Schrift im Bild lesbar bleibt (Handy: schmal und höher)
  const platz = Math.max(300, Math.min(640, (($app && $app.clientWidth) || 640) - 40)), B = Math.round(platz), H = B < 500 ? 440 : 400;
  const pos = gdAnordnen(ids, kanten, B, H), sel = S.gd.offen && N.knoten[S.gd.offen] ? S.gd.offen : null;
  const beschriftet = new Set(ids.slice(0, B < 500 ? 10 : 30)); if (sel) beschriftet.add(sel);
  const netz = s("svg", { class: "gd-netz", viewBox: "0 0 " + B + " " + H, role: "img", "aria-label": "Netz mit " + ids.length + " Knoten und " + kanten.length + " Verbindungen" },
    kanten.map((e) => { const a = pos.get(e.von), b = pos.get(e.zu);
      return s("line", { class: "gd-kante" + (e.k !== "EXTRACTED" ? " unsicher" : "") + (sel && (e.von === sel || e.zu === sel) ? " an" : ""), x1: a.x.toFixed(1), y1: a.y.toFixed(1), x2: b.x.toFixed(1), y2: b.y.toFixed(1) }); }),
    ids.map((id) => { const p = pos.get(id), r = 6 + Math.min(10, (grad[id] || 0) * 1.5), name = N.knoten[id].n;
      return s("g", { class: "gd-knoten" + (id === sel ? " an" : ""), "data-id": id, transform: "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")" },
        s("title", null, name), s("circle", { r, fill: farbe(id) }),
        beschriftet.has(id) ? s("text", { y: -r - 5, "text-anchor": p.x < B * 0.22 ? "start" : p.x > B * 0.78 ? "end" : "middle", x: p.x < B * 0.22 ? -r : p.x > B * 0.78 ? r : 0 }, name.length > 20 ? name.slice(0, 19) + "…" : name) : null); }));
  netz.addEventListener("click", (ev) => { const g = ev.target.closest && ev.target.closest("[data-id]"); S.gd.offen = g ? g.getAttribute("data-id") : null; render(); });
  const wichtig = ids.slice(0, 8);
  let detail = null;
  if (sel) {
    const k = N.knoten[sel], beziehungen = N.kanten.filter((e) => e.von === sel || e.zu === sel);
    detail = h("div", { class: "gd-detail", "data-k": "gd-detail" },
      h("div", { class: "zeile", style: "justify-content:space-between" }, h("strong", null, k.n), h("span", { class: "marker leer" }, GD_TYP[k.typ] || k.typ)),
      (k.a || []).length ? h("p", { class: "mini leise" }, "Auch: " + k.a.join(", ")) : null,
      (k.f || []).length ? h("ul", { class: "klein" }, k.f.map((f) => h("li", null, f))) : null,
      beziehungen.length ? h("ul", { class: "klein gd-bez" }, beziehungen.map((e) => h("li", null,
        e.von === sel ? [k.n, " ", h("em", null, e.rel), " ", h("button", { class: "ki-quelle", type: "button", onclick: () => { S.gd.offen = e.zu; render(); } }, N.knoten[e.zu].n)]
          : [h("button", { class: "ki-quelle", type: "button", onclick: () => { S.gd.offen = e.von; render(); } }, N.knoten[e.von].n), " ", h("em", null, e.rel), " ", k.n],
        e.k !== "EXTRACTED" ? h("span", { class: "mini leiser" }, e.k === "INFERRED" ? " (geschlossen)" : " (unsicher)") : null))) : null,
      sel !== "fabian" ? knopf("Vergessen", () => gdLoeschen(sel), "gd-loeschen", "klein zweit") : null);
  }
  return h("section", { class: "blatt stapel gd-box", "data-k": "gd-box" }, kopf,
    h("div", { class: "gd-rahmen" }, netz),
    h("div", { class: "chips" }, wichtig.map((id) => h("button", { class: "ki-vorschlag gd-chip" + (id === sel ? " an" : ""), type: "button", "data-k": "gd-chip-" + id, onclick: () => { S.gd.offen = id === sel ? null : id; render(); } }, N.knoten[id].n))),
    detail, schalter);
}
