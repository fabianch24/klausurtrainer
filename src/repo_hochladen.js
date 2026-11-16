// ⚠️ NOTLÖSUNG (nur historisch, wird künftig nicht mehr im Produktions-Workflow verwendet).
// Lädt die Quellen einmalig ins GitHub-Repository, über die KI-Zentrale (Schritt „repo“, Schlüssel GITHUB_TOKEN liegt bei Netlify).
// Wird NICHT von der Website geladen. Claude führt es in Fabians Browser auf https://prufungstrainer.netlify.app aus (angemeldet):
//   1. Datei-Feld <input type=file id="claude-repo"> einsetzen und repo.zip hineinlegen (file_upload).
//   2. Dieses Skript ausführen, dann  await __repoHochladen("Nachricht")
// Danach übernimmt GitHub Actions das Bauen, Prüfen und Veröffentlichen.
window.__repoHochladen = async (nachricht) => {
  const appM = await import("/firebase/12.19.0/firebase-app.js"), authM = await import("/firebase/12.19.0/firebase-auth.js");
  const nutzer = authM.getAuth(appM.getApp()).currentUser;
  if (!nutzer) return { fehler: "nicht angemeldet" };
  const zip = document.getElementById("claude-repo").files[0];
  const buf = new Uint8Array(await zip.arrayBuffer()), dv = new DataView(buf.buffer);
  let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  const dateien = [];
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
  for (let i = 0, off = dv.getUint32(e + 16, true); i < dv.getUint16(e + 10, true); i++) {
    const methode = dv.getUint16(off + 10, true), gepackt = dv.getUint32(off + 20, true), nlen = dv.getUint16(off + 28, true), elen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true), lokal = dv.getUint32(off + 42, true);
    const name = new TextDecoder().decode(buf.subarray(off + 46, off + 46 + nlen)); off += 46 + nlen + elen + clen;
    if (name.endsWith("/")) continue;
    const start = lokal + 30 + dv.getUint16(lokal + 26, true) + dv.getUint16(lokal + 28, true), roh = buf.subarray(start, start + gepackt);
    const daten = methode === 0 ? roh.slice() : new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    dateien.push({ p: name, b64: b64(daten), n: daten.length });
  }
  // Möglichst ein Commit (sonst prüft GitHub einen halben Stand). Die Funktion nimmt für „repo“ bis 4,5 MB Anfrage, base64 macht 4/3 daraus.
  const pakete = []; let paket = [], groesse = 0;
  for (const d of dateien) { if (groesse + d.n > 3000000 && paket.length) { pakete.push(paket); paket = []; groesse = 0; } paket.push({ p: d.p, b64: d.b64 }); groesse += d.n; }
  if (paket.length) pakete.push(paket);
  const aus = [];
  for (let i = 0; i < pakete.length; i++) {
    const r = await fetch("/.netlify/functions/ki", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + await nutzer.getIdToken() },
      body: JSON.stringify({ was: "repo", dateien: pakete[i], nachricht: nachricht + (pakete.length > 1 ? " (Teil " + (i + 1) + " von " + pakete.length + ")" : "") }) });
    const j = await r.json().catch(() => null);
    aus.push({ teil: i + 1, http: r.status, dateien: j && j.dateien, commit: j && j.commit, fehler: j && j.fehler });
    if (!r.ok) break;
  }
  return { dateien: dateien.length, pakete: pakete.length, aus };
};
"bereit";
