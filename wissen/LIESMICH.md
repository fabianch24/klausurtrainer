# Drive-Wissen der KI

Erzeugt von `werkzeug/wissen/drive.mjs` im Workflow „Neue Vorlesungen“: Text aller Dateien aus Google Drive › Studium
(PDF, Word, PowerPoint, Text, auch Literatur), ohne `Claude/Quiz-App` und ohne Folien, die schon im KI-Material sind.
Scans ohne Textebene bekommen einmal eine Texterkennung (Tesseract, ab 5.44), ab 5.45 auch Folien, deren Textebene nur Aufzählungszeichen hat, und Word-Dateien nur aus Bildern. `stand.json` merkt sich, was schon geholt ist. `src/ki_material.py` macht daraus Stücke der Art „l“, die nur Fabian
(voller Zugang) in der KI bekommt. Nicht von Hand ändern; nie über die Website erreichbar.
