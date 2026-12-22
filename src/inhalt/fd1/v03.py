from hilfe import einheit

E = einheit("fd1", 3)

E.recap("""
### Klausurrelevant: Das musst du können
- **Basale Leseprozesse**: Dual Cascaded Route Model, Sichtwortschatz, Graphem-Phonem-Korrespondenz (F4–5).
- **Probleme auf der basalen Ebene**: phonologische Bewusstheit, Wortabruf, Buchstabenerkennung, silbisches Lesen (F7).
- **Blicksteuerung** schwacher Leser: kleine Sakkaden, häufige Fixationen und Regressionen (F12–13).
- **Diagnose und Förderung** auf der basalen Ebene (F15–23).

### Modelle basaler Leseprozesse
- **Dual Cascaded Route Model** (Coltheart et al., 2001): Wörter werden über den **Sichtwortschatz** direkt erkannt oder über die **Graphem-Phonem-Korrespondenz (GPK)** erlesen. Beteiligt sind unter anderem Sehfähigkeit, Buchstabenerkennung, phonologische Bewusstheit (z. B. Silbenerkennen), Wortabrufgeschwindigkeit und Wortschatz (F4).

:::kette Simple View of Reading (Gough & Tunmer, 1986), wie auf der Folie (F5)
Decodierfähigkeit :: Wörter erlesen
-> und
Hörverstehen :: Sprache verstehen
-> ergibt
Leseverstehen
:::
- Auf der Folie steht „Hörverstehen + Decodierfähigkeit“. *Im Original ist es ein Produkt: Fehlt einer der beiden Teile, entsteht kein Leseverstehen (eigene Ergänzung).*

### Probleme auf der basalen Ebene (F7)
- mangelnde **phonologische Bewusstheit**, langsamer **Wortabruf**, Probleme bei der **Buchstabenerkennung**, mangelnde **GPK**, verzögertes **silbisches Lesen**, Probleme beim Aufbau eines **Sichtwortschatzes**.

### Blicksteuerung
:::matrix Entwicklung der Blicksteuerung (Rayner et al., 2006) (F12)
 | 1. Klasse | 4. Klasse | Erwachsene
Fixationsdauer | 355 ms | 266 ms | 233 ms
Fixationen pro 100 Wörter | 191 | 121 | 94
Regressionen | 28 % | 26 % | 14 %
:::
- Leseanfänger und schwache Leser: **kleine Sakkaden, häufige Fixationen, häufige Regressionen**, stark am einzelnen Buchstaben orientiert. Bei flüssigen Lesern (oft schon ab Klasse 2) läuft das unbewusst (F13).

### Diagnose und Förderung
:::matrix Diagnoseverfahren für die basale Ebene (F15)
 | getestetes Konstrukt
ZLT-II: Schnelles Benennen (SB) | Wortabrufgeschwindigkeit
ZLT-II: Pseudowörter nachsprechen (PWN) | phonologisches Rekodieren
ZLT-II: Silbentrennung mündlich (STM) | phonologische Verarbeitung, Silbenerkennung
ZLT-II: Wortlesetest (WLT) | Worterkennung
ZLT-II: Pseudowörter lesen (PWL) | GPK
TEPHOBE-R | phonologische Bewusstheit, Wortabrufgeschwindigkeit
AiDe-L in KOMPASS | Buchstabenerkennung, Worterkennung
:::

:::matrix Passende Förderverfahren (F19–22)
 | als wirksam getestet
phonologische Bewusstheit | Würzburger Sprachtraining (WST)
Buchstabenerkennung und GPK | Lautarium
Silbenlesen | PotsBlitz
Wortschatz und Sprachkenntnisse | Verfahren der DaF/DaZ-Didaktik
:::
- Weitere Materialien: Anlaut-Puzzle, Wortfächer, Silben-Wickelkarten, Wortmaschine, Halli-Galli (F23–28).
""")

# ---------------------------------------------------------------- Karten
E.K("k03", "Was ist die **Graphem-Phonem-Korrespondenz** (GPK)?", "Die Zuordnung von Schriftzeichen (Graphemen) zu Lauten (Phonemen).", 7)
E.K("k05", "Was ist eine **Sakkade** beim Lesen?", "Ein Blicksprung.", 11, paar=("Sakkade", "Blicksprung"))
E.K("k06", "Was ist eine **Fixation** beim Lesen?", "Der Blick verweilt kurz auf einer Stelle.", 11, paar=("Fixation", "Blick verweilt"))
E.K("k07", "Was ist eine **Regression** beim Lesen?", "Der Blick springt im Text zurück.", 12, paar=("Regression", "Blick springt zurück"))
E.K("k04", "Welche Probleme gibt es auf der basalen Leseebene?", "Mangelnde phonologische Bewusstheit, langsamer Wortabruf, Probleme bei der Buchstabenerkennung, mangelnde GPK, verzögertes silbisches Lesen, Probleme beim Aufbau eines Sichtwortschatzes.", 7)
E.K("k08", "Wie lesen Leseanfänger und schwache Leser mit den Augen?", "Mit kleinen Sakkaden, häufigen Fixationen und häufigen Regressionen, stark am einzelnen Buchstaben orientiert.", 13)
E.K("k01", "Was beschreibt das **Dual Cascaded Route Model** (Coltheart et al., 2001)?", "Zwei Wege der Worterkennung: direkt über den Sichtwortschatz oder über die Graphem-Phonem-Korrespondenz (Erlesen).", 4)
E.K("k02", "Was besagt der **Simple View of Reading** (Gough & Tunmer, 1986)?", "Leseverstehen entsteht aus Decodierfähigkeit und Hörverstehen. Im Original ist es ein Produkt (Decodieren mal Hörverstehen), auf der Folie steht ein Plus.", 5)
E.K("k09", "Wie entwickeln sich die Fixationen pro 100 Wörter von Klasse 1 bis zum Erwachsenen (Rayner et al., 2006)?", "Von 191 auf 94, also etwa auf die Hälfte. Die Fixationsdauer sinkt von 355 auf 233 ms.", 12)
E.K("k10", "Der Zürcher Lesetest (ZLT-II) ist ein Diagnoseverfahren mit mehreren Untertests. Was misst der Untertest **Schnelles Benennen**?", "Die Wortabrufgeschwindigkeit, also wie schnell ein Kind Wörter aus dem Gedächtnis abruft.", 15, paar=("Schnelles Benennen", "Wortabrufgeschwindigkeit"))
E.K("k11", "Zürcher Lesetest (ZLT-II): Was misst der Untertest **Pseudowörter nachsprechen** (erfundene Wörter wiederholen)?", "Das phonologische Rekodieren.", 15, paar=("Pseudowörter nachsprechen", "phonologisches Rekodieren"))
E.K("k12", "Zürcher Lesetest (ZLT-II): Was misst der Untertest **Pseudowörter lesen** (erfundene Wörter vorlesen)?", "Die Graphem-Phonem-Korrespondenz (GPK), also die Zuordnung von Buchstaben zu Lauten.", 15, paar=("Pseudowörter lesen", "Graphem-Phonem-Korrespondenz"))
E.K("k13", "Was prüft der Test **TEPHOBE-R** (Test zur Erfassung der phonologischen Bewusstheit und der Benennungsgeschwindigkeit)?", "Die phonologische Bewusstheit und die Wortabrufgeschwindigkeit.", 15)
E.K("k14", "Was prüft das Diagnoseverfahren **AiDe-L** im Programm KOMPASS?", "Die Buchstabenerkennung und die Worterkennung.", 15)
E.K("k15", "Was fördert das **Würzburger Sprachtraining**?", "Die phonologische Bewusstheit.", 20, paar=("Würzburger Sprachtraining", "phonologische Bewusstheit"))
E.K("k16", "Was fördert das Programm **Lautarium**?", "Die Buchstabenerkennung und die Graphem-Phonem-Korrespondenz (GPK).", 21, paar=("Lautarium", "Buchstaben und GPK"))
E.K("k17", "Was fördert das Programm **PotsBlitz**?", "Das Silbenlesen.", 22, paar=("PotsBlitz", "Silbenlesen"))

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Laut Simple View of Reading hängt Leseverstehen nur von der Decodierfähigkeit ab.", False,
    "Es braucht Decodierfähigkeit und Hörverstehen.", 5)
E.A("a02", "Leseanfänger machen kleine Sakkaden und fixieren häufig.", True,
    "Dazu kommen häufige Regressionen.", 13)
E.A("a03", "Erwachsene machen beim Lesen gar keine Regressionen mehr.", False,
    "Auch Erwachsene springen zurück, aber seltener: 14 % gegenüber 28 % in Klasse 1.", 12)
E.A("a04", "Bei flüssigen Lesern laufen die basalen Prozesse oft schon ab der 2. Klasse unbewusst ab.", True,
    "So beschreibt es die Folie zur Blicksteuerung.", 13)
E.A("a05", "Der Untertest „Pseudowörter lesen“ prüft die Graphem-Phonem-Korrespondenz.", True,
    "Pseudowörter kann man nicht aus dem Sichtwortschatz abrufen, man muss sie erlesen.", 15)
E.A("a06", "Der Untertest „Schnelles Benennen“ prüft das Textverstehen.", False,
    "Er prüft die Wortabrufgeschwindigkeit. Textverstehen prüft der Textabschnitt mit Fragen.", 15)
E.A("a07", "Lautarium trainiert Buchstabenerkennung und Graphem-Phonem-Korrespondenz.", True,
    "Für phonologische Bewusstheit steht das Würzburger Sprachtraining, für Silbenlesen PotsBlitz.", "19–21")
E.A("a08", "Probleme beim Aufbau eines Sichtwortschatzes gehören zu den Problemen auf der basalen Ebene.", True,
    "Ebenso langsamer Wortabruf, mangelnde GPK und verzögertes silbisches Lesen.", 7)
E.A("a09", "Für Wortschatz und Sprachkenntnisse empfiehlt die Vorlesung vor allem PotsBlitz.", False,
    "Dafür nennt sie Verfahren der DaF/DaZ-Didaktik. PotsBlitz fördert das Silbenlesen.", 19)

# ---------------------------------------------------------------- Fragen
E.F("01", 3, "Ein geübter Leser erkennt „Haus“ sofort als Ganzes. Das Kunstwort „Knolf“ muss er dagegen Laut für Laut erlesen. Welches Modell beschreibt diese beiden Wege?",
    ["Dual Cascaded Route Model (Coltheart et al., 2001)", "Simple View of Reading (Gough & Tunmer, 1986)", "Mehrebenenmodell (Rosebrock / Nix, 2025)", "Entwicklungsmodell (Klicpera et al., 2010)"],
    "Das Modell unterscheidet die direkte Worterkennung über den Sichtwortschatz und das Erlesen über die GPK.", 4)
E.F("02", 3, "Mia liest einen Text fehlerfrei vor, versteht ihn aber nicht. Auch vorgelesen würde sie ihn nicht verstehen. Wo liegt ihr Problem nach dem Simple View of Reading?",
    ["Beim Hörverstehen (Sprachverstehen)", "Bei der Decodierfähigkeit (Erlesen)", "Bei der Blicksteuerung (Sakkaden)", "Bei der Buchstabenerkennung (Sehen)"],
    "Decodieren kann sie. Weil sie den Text auch gehört nicht versteht, fehlt das Hörverstehen, der zweite Baustein des Leseverstehens.", 5)
E.F("03", 2, "Welche Blickbewegungen kennzeichnen Leseanfänger und schwache Leser?",
    ["Kleine Sakkaden, häufige Fixationen, häufige Regressionen",
     "Große Sakkaden, seltene Fixationen, kaum Regressionen",
     "Kleine Sakkaden, seltene Fixationen, kaum Regressionen",
     "Große Sakkaden, häufige Fixationen, keine Regressionen"],
    "Anfänger sind stark am einzelnen Buchstaben orientiert. Mit wachsender Flüssigkeit werden die Sakkaden größer und Fixationen seltener.", 13)
E.F("04", 1, "Wie verändert sich die Zahl der Fixationen pro 100 Wörter von der 1. Klasse bis zum Erwachsenenalter (Rayner et al., 2006)?",
    ["Sie sinkt etwa auf die Hälfte, von 191 auf 94.", "Sie bleibt in allen Altersgruppen etwa gleich bei 120.", "Sie steigt auf etwa das Doppelte, von 94 auf 191.", "Sie sinkt sehr stark auf etwa ein Zehntel, auf 19."],
    "191 Fixationen in Klasse 1, 94 bei Erwachsenen.", 12)
E.F("05", 3, "Ein Kind soll im ZLT-II sinnlose Kunstwörter vorlesen (Pseudowörter lesen). Welches Konstrukt wird damit geprüft?",
    ["Graphem-Phonem-Korrespondenz", "Wortabrufgeschwindigkeit", "Textverstehen", "Phonologische Bewusstheit"],
    "Pseudowörter stehen nicht im Sichtwortschatz, sie müssen über die GPK erlesen werden.", 15)
E.F("06", 2, "Welches Verfahren prüft laut Vorlesung phonologische Bewusstheit und Wortabrufgeschwindigkeit?",
    ["TEPHOBE-R", "AiDe-L in KOMPASS", "Salzburger Lese-Screening", "Lautarium"],
    "AiDe-L prüft Buchstaben- und Worterkennung. Lautarium ist ein Förder-, kein Diagnoseverfahren.", 15)
E.F("07", 3, "Bei Finn zeigt die Diagnose eine geringe phonologische Bewusstheit. Welches Förderverfahren nennt die Vorlesung dafür?",
    ["Würzburger Sprachtraining", "Lautarium-Förderprogramm", "PotsBlitz-Silbentraining", "Lautlesetandem mit Tutor"],
    "Phonologische Bewusstheit fördert das Würzburger Sprachtraining. Lautarium zielt auf Buchstaben und GPK, PotsBlitz auf Silbenlesen.", "19–20")
E.F("08", 3, "Lena verwechselt Buchstaben und ordnet den Zeichen noch unsicher Laute zu. Welches Förderverfahren passt laut Vorlesung?",
    ["Lautarium", "PotsBlitz", "Würzburger Sprachtraining", "Verfahren der DaF/DaZ-Didaktik"],
    "Lautarium trainiert Buchstabenerkennung und Graphem-Phonem-Korrespondenz.", "19, 21")
E.F("09", 3, "Tom kann Buchstaben sicher zuordnen, liest Wörter aber noch stockend Silbe für Silbe. Welches Förderverfahren nennt die Vorlesung für das Silbenlesen?",
    ["PotsBlitz", "Lautarium", "Würzburger Sprachtraining", "Salzburger Lese-Screening"],
    "PotsBlitz fördert das Silbenlesen. Das Salzburger Lese-Screening ist ein Diagnoseverfahren.", "19, 22")
E.F("10", 2, "Welches Problem gehört laut Vorlesung zur basalen Leseebene?",
    ["Langsamer Wortabruf", "Fehlende Lesemotivation", "Superstrukturen nicht erkennen", "Keine Gespräche über Bücher zu Hause"],
    "Basale Probleme betreffen Wortabruf, Buchstaben, GPK, Silben und Sichtwortschatz. Motivation, Superstrukturen und Anschlusskommunikation gehören zu anderen Ebenen.", 7)
E.F("11", 2, "Nach dem Dual Cascaded Route Model gibt es zwei Wege zum Wort. Was braucht man vor allem für den direkten Weg?",
    ["Einen Sichtwortschatz gespeicherter Wörter", "Das Erlesen Laut für Laut über die GPK", "Das Verstehen des ganzen Satzes", "Ein Gespräch über den gelesenen Text"],
    "Bekannte Wörter werden direkt aus dem Sichtwortschatz erkannt, unbekannte über Graphem-Phonem-Zuordnung erlesen.", 4)
E.F("12", 2, "Welche Rechnung beschreibt das Simple View of Reading (Gough & Tunmer, 1986)?",
    ["Leseverstehen = Hörverstehen + Decodierfähigkeit", "Leseverstehen = Motivation + Sichtwortschatz", "Leseverstehen = Blicksteuerung + Lesemenge", "Leseverstehen = Wortschatz + Textsortenwissen"],
    "Nach der Vorlesung setzt sich Leseverstehen aus Hörverstehen und Decodierfähigkeit zusammen.", 5)
E.F("13", 2, "Wie verändert sich laut der Tabelle von Rayner et al. (2006) die Fixationsdauer von der 1. Klasse bis zum Erwachsenenalter?",
    ["Sie sinkt von etwa 355 auf etwa 233 Millisekunden", "Sie steigt von etwa 233 auf etwa 355 Millisekunden", "Sie bleibt in allen Klassen gleich bei 300 Millisekunden", "Sie sinkt von etwa 191 auf etwa 94 Millisekunden"],
    "Die Fixationsdauer sinkt von 355 auf 233 ms. 191 und 94 sind die Fixationen pro 100 Wörter.", 12)
E.F("14", 3, "Welches Konstrukt prüft der Untertest „Pseudowörter nachsprechen“ im ZLT-II?",
    ["Phonologisches Rekodieren", "Lokale und globale Kohärenz", "Wortabrufgeschwindigkeit", "Silbenerkennung beim Trennen"],
    "PWN prüft phonologisches Rekodieren. Die Wortabrufgeschwindigkeit prüft das schnelle Benennen, die Silbenerkennung die mündliche Silbentrennung.", 15)
E.F("15", 2, "Welche Förderung nennt die Vorlesung für Buchstabenerkennung und Graphem-Phonem-Korrespondenz?",
    ["Lautarium", "PotsBlitz", "Würzburger Sprachtraining", "Lesetandems"],
    "Lautarium trainiert Buchstaben und GPK, PotsBlitz das Silbenlesen, das Würzburger Training die phonologische Bewusstheit.", 19)
