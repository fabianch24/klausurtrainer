// ⚠️ NOTLÖSUNG (nur historisch, wird künftig nicht mehr im Produktions-Workflow verwendet).
// Legt bei Netlify einen ENTWURF an (Website + Funktion), ohne Netlify-Zugangsdaten außerhalb des Browsers.
// Wird NICHT von der Website geladen. Läuft in Fabians Browser auf app.netlify.com (dort ist er angemeldet), eingefügt von Claude:
//   1. Auf https://app.netlify.com/projects/prufungstrainer/deploys ein Datei-Feld <input type=file multiple id="claude-zip"> einsetzen
//      und website.zip sowie funktionen/ki.zip hineinlegen.
//   2. Dieses Skript ausführen, dann  await __entwurf({ titel, funktion: <Eintrag aus funktionen/manifest.json> })
//   3. Vorschau prüfen (https://<id>--prufungstrainer.netlify.app), dann auf der Deploy-Seite „Publish deploy“.
// Netlifys eigene Schnittstelle /access-control/bb-api/api/v1/ nimmt die Anmeldung des Browsers.
window.__entwurf = async ({ titel, funktion }) => {
  const SITE = "eac656a9-cb38-4ca3-a80b-2b7acb5c74a2", API = "/access-control/bb-api/api/v1/";
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const feld = [...document.getElementById("claude-zip").files];
  const web = feld.find((f) => f.name === "website.zip"), fn = funktion ? feld.find((f) => f.name === funktion.datei) : null;
  if (!web || (funktion && !fn)) return { fehler: "Datei fehlt", da: feld.map((f) => f.name) };
  // website.zip im Browser entpacken (Verzeichnis am Ende der Datei lesen)
  const buf = new Uint8Array(await web.arrayBuffer()), dv = new DataView(buf.buffer);
  let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  const dateien = {}, sha = {};
  for (let i = 0, off = dv.getUint32(e + 16, true); i < dv.getUint16(e + 10, true); i++) {
    const methode = dv.getUint16(off + 10, true), gepackt = dv.getUint32(off + 20, true), nlen = dv.getUint16(off + 28, true), elen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true), lokal = dv.getUint32(off + 42, true);
    const name = new TextDecoder().decode(buf.subarray(off + 46, off + 46 + nlen));
    off += 46 + nlen + elen + clen;
    if (name.endsWith("/")) continue;
    const start = lokal + 30 + dv.getUint16(lokal + 26, true) + dv.getUint16(lokal + 28, true), roh = buf.subarray(start, start + gepackt);
    const daten = methode === 0 ? roh.slice() : new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    dateien["/" + name] = daten; sha["/" + name] = hex(await crypto.subtle.digest("SHA-1", daten));
  }
  const body = { files: sha, draft: true, title: titel };
  let fnDaten = null;
  if (funktion) {
    fnDaten = await fn.arrayBuffer();
    const s = hex(await crypto.subtle.digest("SHA-256", fnDaten));
    if (s !== funktion.sha256) return { fehler: "Funktion: Prüfsumme passt nicht" };
    body.functions = { [funktion.name]: s }; body.functions_config = { [funktion.name]: funktion.config };
  }
  const ruf = (pfad, opt) => fetch(API + pfad, { credentials: "include", ...opt });
  let r = await ruf("sites/" + SITE + "/deploys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return { fehler: "Entwurf anlegen: HTTP " + r.status, text: (await r.text()).slice(0, 300) };
  const dep = await r.json(), aus = { id: dep.id, dateien: Object.keys(sha).length, noetig: (dep.required || []).length, funktionNoetig: (dep.required_functions || []).length, hoch: [] };
  for (const [pfad, s] of Object.entries(sha)) {
    if (!(dep.required || []).includes(s)) continue;
    r = await ruf("deploys/" + dep.id + "/files" + encodeURI(pfad), { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: dateien[pfad] });
    aus.hoch.push(pfad + " " + r.status);
  }
  if (funktion && (dep.required_functions || []).includes(funktion.sha256)) {
    const q = "?runtime=" + encodeURIComponent(funktion.runtime) + (funktion.invocationMode ? "&invocation_mode=" + funktion.invocationMode : "");
    r = await ruf("deploys/" + dep.id + "/functions/" + funktion.name + q, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: fnDaten });
    aus.funktion = r.status; if (!r.ok) aus.funktionText = (await r.text()).slice(0, 300);
  }
  for (let i = 0; i < 40; i++) {
    const d = await (await ruf("deploys/" + dep.id)).json();
    aus.zustand = d.state; aus.meldung = d.error_message || null;
    if (d.state === "ready" || d.state === "error") { aus.funktionen = (d.available_functions || []).map((f) => f.n + " " + (f.rt || "") + " " + (f.d || "")); break; }
    await new Promise((x) => setTimeout(x, 1500));
  }
  return aus;
};
"bereit";
