## Automatischer Material-Import

Die KI-Plattform kann Vorlesungsfolien und Lernmaterialien automatisch von Moodle und OLAT beziehen:
- **Moodle:** Über die offizielle Moodle-App-API (`/webservice/rest/server.php`). Das dafür notwendige Token wird als geheime Umgebungsvariable `MOODLE_TOKEN` sowie die Kurs-ID als `MOODLE_COURSE_ID` im Netlify-Build bereitgestellt.
- **OLAT:** Über WebDAV-Zugriff (`PROPFIND`/`GET`). Zugangsdaten und Pfad werden über `OLAT_USER`, `OLAT_PASS` und `OLAT_PATH` als Umgebungsvariablen hinterlegt.

Beim Generieren des Wissensspeichers mittels `src/ki_material.py` werden diese externen Quellen automatisch abgerufen und in die KI-Wissensbasis integriert.
