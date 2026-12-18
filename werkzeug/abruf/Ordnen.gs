// Zusatzdatei im Google-Skript „Studium-Abruf“ (18.12.2026): als eigene Datei „Ordnen“ neben Code.gs anlegen, Code.gs bleibt unverändert.
// Hängt sich vor claude_ (Code.gs) und beantwortet {was: "claude-ordnen"}; alles andere geht wie bisher an claude_.
// Gleiche Anmeldung wie die übrige Claude-Ablage (Fabians Firebase-Ausweis, geprüft in tag_). Nur innerhalb von Dokumente/Claude.
var claudeOhneOrdnen_ = claude_;
claude_ = function (d) { return d && d.was === 'claude-ordnen' ? claudeOrdnen_(d) : claudeOhneOrdnen_(d); };

/* claude-ordnen (18.12.2026, Fabian: Drive vom Handy aufräumen, auch Dateien, die der Drive-Connector nicht anfassen darf)
   {was: "claude-ordnen", schritte: [{von, nach} | {ordner} | {weg}], probe?} -> {ok, probe, ergebnisse: [{nr, status, text}]}
   von/nach: Pfade unter Dokumente/Claude, nach mit neuem Namen (verschieben und umbenennen in einem). Fehlende Zielordner werden angelegt.
   weg: in den Papierkorb (30 Tage wiederherstellbar). Sonst wird nichts gelöscht oder überschrieben: fehlt die Quelle oder gibt es das Ziel schon, wird der Schritt übersprungen. probe: nur prüfen. */
function claudeOrdnen_(d) {
  var schritte = Array.isArray(d.schritte) ? d.schritte.slice(0, 50) : [], probe = d.probe === true, aus = [];
  if (!schritte.length) return { ok: false, fehler: 'schritte fehlt' };
  var finde = function (teile) { // Datei oder Ordner, null wenn nicht da
    if (!teile.length) return null;
    var o; try { o = claudeOrdner_(teile.slice(0, -1)); } catch (e) { return null; }
    return claudeKind_(o, teile[teile.length - 1], true) || claudeKind_(o, teile[teile.length - 1], false);
  };
  var ordnerDa = function (teile) { // legt fehlende Ordner an (nicht bei probe)
    var o = DriveApp.getFolderById(CLAUDE);
    for (var i = 0; i < teile.length; i++) { var k = claudeKind_(o, teile[i], false); if (!k) { if (probe) return null; k = o.createFolder(teile[i]); } o = k; }
    return o;
  };
  sperre_(function () {
    schritte.forEach(function (s, i) {
      var r = { nr: i + 1 };
      try {
        if (s && s.weg) { // in den Papierkorb (Fabian 18.12.2026: löschen erlaubt); Drive hebt es 30 Tage auf
          var w = claudeTeile_(s.weg), y = finde(w);
          r.text = 'Papierkorb ' + w.join('/');
          if (!w.length) throw new Error('weg leer');
          if (!y) r.status = 'fehlt'; else if (probe) r.status = 'wuerde'; else { y.setTrashed(true); r.status = 'ok'; }
        } else if (s && s.ordner) {
          var t = claudeTeile_(s.ordner);
          if (!t.length) throw new Error('ordner leer');
          r.text = 'Ordner ' + t.join('/');
          r.status = finde(t) ? 'da' : (probe ? 'wuerde' : 'ok'); if (!probe) ordnerDa(t);
        } else {
          var v = claudeTeile_(s && s.von), n = claudeTeile_(s && s.nach);
          if (!v.length || !n.length) throw new Error('von oder nach fehlt');
          r.text = v.join('/') + ' -> ' + n.join('/');
          var x = finde(v);
          if (!x) r.status = 'fehlt';
          else if (finde(n)) r.status = 'ziel-da';
          else if (probe) r.status = 'wuerde';
          else {
            var zielOrdner = ordnerDa(n.slice(0, -1)), neuName = n[n.length - 1];
            if (zielOrdner.getId() !== claudeOrdner_(v.slice(0, -1)).getId()) x.moveTo(zielOrdner);
            if (x.getName() !== neuName) x.setName(neuName);
            r.status = 'ok';
          }
        }
      } catch (e) { r.status = 'fehler'; r.text = (r.text ? r.text + ': ' : '') + String((e && e.message) || e).slice(0, 160); }
      aus.push(r);
    });
  });
  return { ok: true, probe: probe, ergebnisse: aus };
}
