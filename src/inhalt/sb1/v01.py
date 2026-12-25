from hilfe import einheit

E = einheit("sb1", 1)
# Entfallene IDs (nicht neu vergeben): sb1-v1-k05, sb1-v1-k06, sb1-v1-k07, sb1-v1-k08, sb1-v1-k09, sb1-v1-k10, sb1-v1-k11, sb1-v1-k12, sb1-v1-a01, sb1-v1-a02, sb1-v1-a03, sb1-v1-a06, sb1-v1-a07, sb1-v1-03, sb1-v1-04, sb1-v1-02

E.recap("""
### Klausurrelevant: Das musst du können
- Die vier Bereiche der Bildungswissenschaften nach KMK (2004) nennen und die Definition wiedererkennen.
- Das Berufsbild der Lehrkraft als „Fachleute für das Lernen“ (2001) beschreiben.

### Lehrkräfte als „Fachleute für das Lernen“
- Kernaufgaben: **Planung, Organisation und Reflexion** von Lehr- und Lernprozessen sowie ihre **individuelle Bewertung** und **systematische Evaluation** (Gemeinsame Erklärung KMK und Gewerkschaften, 2001; F12).
- Nötig sind fachwissenschaftliche, pädagogisch-didaktische und soziologisch-psychologische Kompetenzen sowie **kommunikative und soziale Fähigkeiten** (F12).

### Was sind Bildungswissenschaften?
- Die wissenschaftlichen Disziplinen, die sich mit **Bildungs- und Erziehungsprozessen**, mit **Bildungssystemen** und mit deren **Rahmenbedingungen** befassen (KMK, 2004, S. 4; F13).
- Die vier Bereiche der Vorlesungsreihe: **Unterricht**, **Erziehung**, **Diagnostik und Beratung**, **Innovation** (F13).
""")

# ---------------------------------------------------------------- Karten
E.K("k03", "Wie definiert die Kultusministerkonferenz (KMK, 2004) die **Bildungswissenschaften**?", "Als die wissenschaftlichen Disziplinen, die sich mit Bildungs- und Erziehungsprozessen, mit Bildungssystemen und deren Rahmenbedingungen auseinandersetzen.", 13)
E.K("k04", "Welche vier Bereiche umfassen die Bildungswissenschaften?", "Unterricht, Erziehung, Diagnostik und Beratung, Innovation.", 13)
E.K("k01", "Welche Aufgaben haben Lehrkräfte als „Fachleute für das Lernen“?", "Planung, Organisation und Reflexion von Lehr- und Lernprozessen sowie ihre individuelle Bewertung und systematische Evaluation (KMK und Gewerkschaften, 2001).", 12)
E.K("k02", "Welche Kompetenzen nennt die gemeinsame Erklärung von KMK und Lehrergewerkschaften (2001) für den Lehrberuf?", "Fachwissenschaftliche, pädagogisch-didaktische und soziologisch-psychologische Kompetenzen sowie kommunikative und soziale Fähigkeiten.", 12)

# ---------------------------------------------------------------- Aussagen
E.A("a04", "Zur Arbeit von Lehrkräften gehört laut der Erklärung von 2001 auch die systematische Evaluation von Lehr- und Lernprozessen.", True,
    "Genannt werden Planung, Organisation, Reflexion, individuelle Bewertung und systematische Evaluation.", 12)
E.A("a05", "Laut der Erklärung von 2001 genügen für den Lehrberuf fachwissenschaftliche und didaktische Kompetenzen.", False,
    "Genannt werden außerdem soziologisch-psychologische Kompetenzen sowie kommunikative und soziale Fähigkeiten.", 12)

# ---------------------------------------------------------------- Fragen
E.F("01", 1, "Eine Kommilitonin fasst zusammen, welche vier Bereiche die Bildungswissenschaften umfassen. Welche Aufzählung ist richtig?",
    ["Unterricht, Erziehung, Diagnostik und Beratung, Innovation",
     "Unterricht, Erziehung, Diagnostik und Beratung, Inklusion",
     "Unterricht, Fachdidaktik, Diagnostik und Beratung, Innovation",
     "Unterricht, Erziehung, Digitalisierung, Innovation",
     "Unterricht, Erziehung, Schulrecht, Diagnostik und Beratung"],
    "Die vier Bereiche sind Unterricht, Erziehung, Diagnostik und Beratung sowie Innovation. Inklusion und digitale Medien sind Themen innerhalb dieser Bereiche.", 13)
E.F("05", 2, "Welche Aussage passt zum Berufsbild der Lehrkraft als „Fachleute für das Lernen“ (Erklärung von 2001)?",
    ["Lehrkräfte planen, organisieren und reflektieren Lehr-Lernprozesse und bewerten sie individuell.",
     "Lehrkräfte sind vor allem Fachleute ihres Fachs, pädagogische Fähigkeiten erwerben sie im Beruf.",
     "Lehrkräfte vermitteln das Wissen, die Bewertung von Lernprozessen übernimmt die Schulleitung.",
     "Lehrkräfte brauchen vor allem Fachwissen, soziale Fähigkeiten sind dafür zweitrangig.",
     "Lehrkräfte setzen Lehrpläne um, die Evaluation des Lernens leisten externe Stellen."],
    "Die Erklärung nennt Planung, Organisation, Reflexion, individuelle Bewertung und systematische Evaluation. Dazu gehören ausdrücklich auch kommunikative und soziale Fähigkeiten.", 12)
E.F("06", 1, "Welche Beschreibung entspricht der Definition der Bildungswissenschaften durch die KMK (2004)?",
    ["Disziplinen, die sich mit Bildungs- und Erziehungsprozessen, Bildungssystemen und deren Rahmenbedingungen befassen",
     "Die Fachdidaktiken aller Unterrichtsfächer, die sich mit dem Lehren der Fachinhalte befassen",
     "Die Psychologie des Lernens und der Entwicklung, die sich mit Kindern und Jugendlichen befasst",
     "Disziplinen, die Lehrpläne und Bildungsstandards für die einzelnen Länder festlegen",
     "Die praktische Ausbildung, in der Lehrkräfte das Unterrichten in der Schule einüben"],
    "So definiert die KMK (2004, S. 4) die Bildungswissenschaften. Fachdidaktik und Schulpraxis sind eigene Studienanteile.", 13)
