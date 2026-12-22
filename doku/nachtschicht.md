# Nachtschicht 21./22.12.2026 (bis 22.12. 10:00 Uhr)

Ausgangsstand: 6.33 (Zweig ba2izt, enthält Pull-to-refresh), `tests/ci.sh voll` grün. Arbeitszweig: claude/project-thread-h21thr.

## Aufgaben nach Nutzen
- [x] A Rundgang iPhone-Größe: Teil-Schalter einzeilig, „Durch sein“-Knöpfe größer, Sprungknöpfe
- [x] B 133 Fragen, bei denen die richtige Antwort klar die längste war: falsche Antworten angeglichen (`src/inhalt/laenge.json`), jetzt 0
- [x] C Blindtest: Gratis-Modell beantwortete alle Fragen und Aussagen nur mit den Folien (ohne Lösung). Abweichungen einzeln geprüft: 4 echte Fehler/Mehrdeutigkeiten behoben (sb2-v5-f07, sb1-v7-f11, fw1-v9-a05, fw1-v9-a07), der Rest Fehler des Modells
- [x] D Sprachwissenschaft: Nach dem gemischten Test geht es mit drei Sätzen im Feldermodell weiter
- [x] E Prüfungsseite: Sprungknöpfe zu jeder Vorlesung (fertige Vorlesungen klappen schon ein)
- [x] F Vergleich mit Lern-Apps (unten); gebaut: Prüfungsformat üben (D, offene Fragen 6.35)
- [x] G Literaturdidaktik: nach dem Test offene Fragen (6.35), Lektüre-Zusammenfassungen vollständig (6.36); Vorlesung 8 bleibt offen (keine Folien-PDF in Drive)

## Geprüft und erledigt
- „Einfach erklärt“, Mitlesen und Semesterüberblick sind für alle Fächer vollständig (auch Sprachwissenschaft); die alte offene Aufgabe im Gedächtnis ist überholt.
- Seit 12.12. keine neuen Vorlesungsfolien der Klausurfächer in Drive außer dem, was schon in der App ist (gesucht über PDF-Änderungsdatum).

## Vergleich mit Lern-Apps (22.12.)
| App | Hilft | Nervt | Quelle |
|---|---|---|---|
| Anki | Wiederholen mit Abstand | Rückstau an fälligen Karten | https://www.iatrox.com/blog/anki-backlog-overwhelm-in-medical-school-a-practical-review-of-what-to-keep-change-or-stop |
| Duolingo | kurze Runden, Serien | Druck durch Serien, Energie-Grenze | https://arxiv.org/pdf/2203.16175 · https://www.androidauthority.com/quitting-duolingo-energy-system-3599842/ |
| Quizlet | Testmodus | Bezahlschranken | https://www.g2.com/products/quizlet/reviews · https://bmgator.org/33901/news/changes-to-quizlet-cause-frustration-among-students/ |
| Forschung | selbst abrufen; mehrfach richtig an verschiedenen Tagen | | https://pmc.ncbi.nlm.nih.gov/articles/PMC12372469/ · https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf |

Zu Knowunity und StudySmarter wurde keine belastbare Quelle festgehalten.
Schon in der App: Abstands-Wiederholen (höchstens 28 pro Runde), Probeklausur mit Zeit (BWA), Schwächen (Baustellen, Fehlerheft, Wissenslandkarte), Lernplan, Vortest.

## Ideen (Nutzen / Aufwand)
1. Üben im echten Prüfungsformat (hoch / klein): gebaut (Feldermodell, offene Fragen)
2. „Sitzt erst, wenn an 2–3 verschiedenen Tagen richtig“ sichtbar machen (hoch / mittel)
3. Probeklausur mit Zeit auch für Literaturdidaktik und Sprachwissenschaft (hoch / mittel; Dauer und Punkte der Klausur vorher klären)
4. Offene Fragen mit Stichwort-Checkliste statt nur Musterlösung (mittel / mittel)
5. Nach Pausen Rückstau sanft verteilen und keinen Serien-Druck aufbauen (mittel / klein; prüfen, was `rueck` schon tut)

## Verlauf
- 6.34, 6.35, 6.36 über Netlify veröffentlicht (Tests grün). Live-Kontrolle: Netzsperre in der Sitzung, Netlify meldet „ready“.
- Nicht live geprüft: Inhalt und Bedienung von 6.34–6.36 auf prufungstrainer.netlify.app (Seite in der Sitzung gesperrt, keine Freigabe nachts). Geprüft sind nur Tests lokal und der Netlify-Status „ready“. Bitte am Handy ansehen.
- Karteikarten aller Klausurfächer mit den Folien abgeglichen (Gratis-KI, grob; FD1 V7 zusätzlich selbst gelesen): keine echten Fehler.
- Zusammenfassungen („Einfach erklärt“) Literatur- und Sprachdidaktik mit den Folien abgeglichen (Gratis-KI, grob; FW1 V9 selbst gelesen): keine echten Fehler.
- 6.37: 14 offene Fragen zum Erklären/Vergleichen für Literaturdidaktik (Idee: Prüfungsformat üben).
- 6.38: drei Feldermodell-Sätze mit Nachfeld (FW1 V9, Folie 55/57).
- 6.39: Stichpunkte beim Selbstvergleich abhakbar.
- Neue Runde: „Einfach erklärt“ Bildungswissenschaften und Lektüre-Zahlen (Fischer, Gold) gegengeprüft: keine Fehler gefunden.
- 6.41: 12 Tippfehler im Semesterüberblick.
- 6.42: 10 Fragen zu Bildungswissenschaften 1, Vorlesung 10 (Folien 14–58).
- 6.43: je 5 Fragen zu Literaturdidaktik V3 und V4; „Wörter pro Sekunde“ (Folienfehler) in Mitlesen V4 berichtigt.
- 6.44: Lautschrift in Mitlesen FW1 V2–V5 (SAMPA aus der PDF-Schrift → IPA), 2 Tippfehler FD1 V5. Fallstrick: Folientexte in material/fw1-* enthalten die Lautschrift so verstümmelt.
- 6.45: 4 Fragen Literaturdidaktik V2.
- 6.46: 9 Fragen Literaturdidaktik V9/V10, 2 Tippfehler BWA-Mitlesen.
- 6.47: 3 offene Fragen Literaturdidaktik (V2, V8). Stand von main eingemischt.
