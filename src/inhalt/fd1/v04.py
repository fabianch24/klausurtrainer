from hilfe import einheit

E = einheit("fd1", 4)

E.recap("""
### Klausurrelevant: Das musst du können
- **Leseflüssigkeit** besteht aus Geschwindigkeit, Genauigkeit (bis ca. 5 Verlesungen auf 100 Wörter) und Prosodie (F3).
- Warum sie fürs **Verstehen** zählt: Wortüberlegenheitseffekt, Sichtwortschatz (F6–17).
- **Diagnose**: standardisiert (Lesequotient, 100 = Durchschnitt) vs. informell (Lautleseprotokoll) (F10–14).
- **Förderung**: Wiederholtes Lesen, Modell, Kontrolle und Korrektur; Lautlesetandem (F17–20).
- **Lesbarkeit** von Texten: Wortlänge, Satzlänge, Wortfrequenz, LIX; Texte auswählen, vereinfachen, vorentlasten (F21–28).

### Was Leseflüssigkeit ausmacht
:::dreieck Drei Dimensionen der Leseflüssigkeit nach Rasinski (2004) (F3–5)
Geschwindigkeit
Genauigkeit
Prosodie
Leseflüssigkeit
:::
- **Geschwindigkeit**: flüssig ab über 100 Wörtern pro Minute. *Auf der Folie steht „pro Sekunde“, gemeint ist sicher die Minute (eigene Anmerkung).*
- **Genauigkeit**: weniger als **5 Verlesungen auf 100 Wörter**.
- **Prosodie**: **sinngebende Betonung**.

### Warum Flüssigkeit fürs Verstehen zählt
- **Wortüberlegenheitseffekt**: Geübte lesen nicht Buchstabe für Buchstabe, sondern Wörter als Ganzes. Deshalb lässt sich sogar ein Text mit vertauschten Buchstaben lesen. Dafür braucht es **Sichtwortschatz** und **Wortschatz** (F6–8).
- Ohne basale Probleme hängt Flüssigkeit am größeren Sichtwortschatz, am Sprung zum worterkennenden Lesen (größere Sakkaden) und an morphosyntaktischen Sprachkenntnissen (F17).

### Diagnose
- **Standardisiert**: Salzburger Lese-Screening (SLS 1–4 oder 2–9). Beispiel Lauri, 4. Klasse: 50 Items in 3 Minuten, **Lesequotient 103 = durchschnittlich** (F10–13).
- **Informell**: **Lautleseprotokoll**, ausgewertet nach Rasinski (Abgabeaufgabe „Jan und Lisa“) (F14–16).

### Förderung
:::vergleich Viel lesen oder laut lesen? (F17–19)
# Vielleseverfahren
- z. B. sustained silent reading
- Metastudie USA (2000): **kaum Effekte beim schwächeren Drittel**
# Lautleseverfahren
- deutlich wirksamer (Kuhn & Stahl, 2003; Frankfurter Hauptschulstudie; Walter et al., 2012)
- **Wiederholung, Modell, Kontrolle, Korrektur**
- wiederholtes Lesen, chorisches Lesen, Lesetheater, **Lautlesetandem**
:::
- Im **Lautlesetandem** liest ein Tutor („Trainer“) mit einem Tutanden („Sportler“) (F20).

### Lesbarkeit
- Ein Maß für **sprachliche Oberflächenmerkmale**, die flüssiges Lesen erleichtern oder erschweren: Typografie, **Wortlänge**, **Satzlänge**, **lexikalische Frequenz** (F21).
- Der **LIX** (Lesbarkeitsindex) misst Wort- und Satzlänge, die Frequenz zeigt z. B. das Online-Frequenzlexikon der Uni Leipzig (F22, F25).
- Für heterogene Klassen: Texte **gezielt auswählen oder generieren**, **vereinfachen** (Diederichs, 2025), **lexikalisch vorentlasten**. KI-Variante: TRILL-Projekt (Bay & Jünger, 2025) (F28–31).
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Welche drei Dimensionen hat **Leseflüssigkeit** (nach Rasinski, 2004)?", "Geschwindigkeit, Genauigkeit, Prosodie.", 5)
E.K("k12", "Was ist **Lesbarkeit**?", "Ein Maß für sprachliche Oberflächenmerkmale, die flüssiges Lesen erleichtern oder erschweren: Typografie, Wortlänge, Satzlänge, lexikalische Frequenz.", 21)
E.K("k09", "Was zeichnet **Lautleseverfahren** aus?", "Wiederholung, Modell, Kontrolle und Korrektur. Sie sind deutlich wirksamer als Vielleseverfahren.", 18)
E.K("k05", "Was ist der **Wortüberlegenheitseffekt**?", "Geübte Leser erkennen Wörter als Ganzes statt Buchstabe für Buchstabe. Das setzt einen Sichtwortschatz voraus.", "6–8")
E.K("k02", "Woran misst man die **Genauigkeit** als Teil der Leseflüssigkeit?", "Weniger als 5 Verlesungen auf 100 Wörter gelten als flüssig.", 3, paar=("Genauigkeit", "unter 5 Fehler pro 100 Wörter"))
E.K("k03", "Welches Tempo gilt bei der **Geschwindigkeit** als Teil der Leseflüssigkeit als flüssig?", "Über 100 Wörter pro Minute (auf der Folie steht „pro Sekunde“, gemeint ist die Minute).", 3, paar=("Geschwindigkeit", "über 100 Wörter pro Minute"))
E.K("k04", "Was meint **Prosodie** als Teil der Leseflüssigkeit?", "Eine sinngebende Betonung beim Vorlesen.", 4, paar=("Prosodie", "sinngebende Betonung"))
E.K("k10", "Welche Lautleseverfahren gibt es?", "Wiederholtes Lesen, chorisches Lesen, Lesetheater, Tandemlesen (paired reading).", 19)
E.K("k11", "Welche Rollen gibt es im Lautlesetandem?", "Der Tutor ist der „Trainer“, der Tutand der „Sportler“.", 20)
E.K("k13", "Was misst der **LIX** (Lesbarkeitsindex)?", "Die Wort- und Satzlänge eines Textes.", 22, paar=("LIX", "misst Wort- und Satzlänge"))
E.K("k14", "Was zeigt das **Frequenzlexikon** der Universität Leipzig?", "Wie häufig ein Wort ist.", 25, paar=("Frequenzlexikon", "Häufigkeit von Wörtern"))
E.K("k06", "Wie kann man Leseflüssigkeit diagnostizieren?", "Standardisiert, z. B. mit dem Salzburger Lese-Screening (SLS 1–4, 2–9), oder informell mit einem Lautleseprotokoll.", 10)
E.K("k07", "Was sagt ein Lesequotient von 103 im Salzburger Lese-Screening (SLS)?", "Durchschnittliche Leseleistung (Beispiel Lauri, 4. Klasse).", 13)
E.K("k08", "Was zeigte die Metastudie von 2000 zu Vielleseverfahren?", "Verfahren wie sustained silent reading haben kaum Effekte auf die Leseflüssigkeit, gerade beim schwächeren Drittel.", 18)
E.K("k15", "Wie bekommt man in heterogenen Klassen passende Texte?", "Texte gezielt auswählen oder generieren, bestehende Texte vereinfachen, lexikalisch vorentlasten.", 28)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Wer sehr schnell und fehlerfrei, aber monoton liest, liest im Sinne aller drei Dimensionen flüssig.", False,
    "Es fehlt die Prosodie, die sinngebende Betonung.", 5)
E.A("a02", "Flüssiges Lesen erlaubt weniger als 5 Verlesungen auf 100 Wörter.", True,
    "Das ist das Kriterium für Genauigkeit.", 3)
E.A("a03", "Geübte Leser lesen Wort für Wort, indem sie jeden Buchstaben einzeln erlesen.", False,
    "Sie erkennen Wörter als Ganzes (Wortüberlegenheitseffekt).", 8)
E.A("a04", "Vielleseverfahren wie sustained silent reading verbessern die Leseflüssigkeit schwacher Leser besonders stark.", False,
    "Die Metastudie von 2000 fand gerade beim schwächeren Drittel kaum Effekte.", 18)
E.A("a05", "Lautleseverfahren haben sich international und in Deutschland als wirksam erwiesen.", True,
    "Z. B. Kuhn & Stahl (2003), Frankfurter Hauptschulstudie (Rosebrock et al., 2010), Walter et al. (2012).", 18)
E.A("a06", "Das Lautleseprotokoll ist ein standardisierter Test.", False,
    "Es ist ein informelles Verfahren. Standardisiert ist z. B. das Salzburger Lese-Screening.", 10)
E.A("a07", "Der LIX berücksichtigt die lexikalische Frequenz der Wörter.", False,
    "Der LIX misst Wort- und Satzlänge. Für die Frequenz gibt es z. B. das Frequenzlexikon der Uni Leipzig.", "22, 25")
E.A("a08", "Ein Lesequotient von 103 im Salzburger Lese-Screening entspricht einer durchschnittlichen Leseleistung.", True,
    "So ordnet die Folie das Beispiel Lauri ein.", 13)
E.A("a09", "Lexikalische Vorentlastung ist ein Weg, Texte für heterogene Klassen zugänglich zu machen.", True,
    "Daneben gezielte Auswahl oder Generierung und Vereinfachung.", 28)

# ---------------------------------------------------------------- Fragen
E.F("01", 3, "Jonas liest schnell und fast fehlerfrei vor, aber monoton und ohne auf Satzzeichen zu achten. Welche Dimension der Leseflüssigkeit ist bei ihm schwach?",
    ["Prosodie", "Geschwindigkeit", "Genauigkeit", "Decodierfähigkeit"],
    "Prosodie ist die sinngebende Betonung. Geschwindigkeit und Genauigkeit erfüllt Jonas.", 5)
E.F("02", 2, "Ab wann gilt Lesen laut Vorlesung als genau?",
    ["Bei weniger als 5 Verlesungen auf 100 Wörter", "Bei weniger als 15 Verlesungen auf 100 Wörter", "Bei weniger als 5 Verlesungen auf 10 Wörter", "Erst bei völlig fehlerfreiem Lesen"],
    "Das Kriterium für Genauigkeit sind weniger als 5 Verlesungen auf 100 Wörter.", 3)
E.F("03", 3, "Einen Text mit vertauschten Buchstaben im Wortinneren („Lsenesreeitr“) können geübte Leser trotzdem lesen. Was erklärt das?",
    ["Der Wortüberlegenheitseffekt: Wörter werden als Ganzes erkannt.", "Die Graphem-Phonem-Korrespondenz: Jeder Buchstabe wird erlesen.", "Die Prosodie: Betonung macht Fehler unhörbar.", "Die Lesbarkeit: Kurze Sätze gleichen Fehler aus."],
    "Geübte Leser greifen auf den Sichtwortschatz zu und erkennen Wörter als Ganzes, nicht Buchstabe für Buchstabe.", "6–8")
E.F("04", 2, "Lauri (4. Klasse) erreicht im Salzburger Lese-Screening einen Lesequotienten von 103. Wie ist das einzuordnen?",
    ["Als durchschnittliche Leseleistung", "Als weit überdurchschnittliche Leseleistung", "Als 103 gelesene Wörter pro Minute", "Als Hinweis auf eine Leseschwäche"],
    "Der Lesequotient ist um 100 normiert. 103 liegt im Durchschnitt.", 13)
E.F("05", 3, "Eine Schule führt täglich 15 Minuten stilles Lesen ein, um gerade die schwächsten Leser flüssiger zu machen. Was ist laut Forschungsstand zu erwarten?",
    ["Kaum Effekte beim schwächeren Drittel, Lautleseverfahren wären wirksamer.",
     "Große Effekte, weil schwache Leser vom Viellesen am stärksten profitieren.",
     "Effekte nur bei der Prosodie, nicht bei Tempo und Genauigkeit.",
     "Negative Effekte, weil stilles Lesen den Sichtwortschatz verkleinert."],
    "Die Metastudie von 2000 fand für Vielleseverfahren wie sustained silent reading kaum Effekte beim schwächeren Drittel. Lautleseverfahren sind deutlich wirksamer.", 18)
E.F("06", 2, "Was haben Lautleseverfahren den Vielleseverfahren voraus?",
    ["Wiederholung, Modell, Kontrolle und Korrektur", "Freie Textwahl und stilles Lesen ohne Unterbrechung", "Möglichst viele verschiedene Texte in kurzer Zeit", "Lesen ohne Rückmeldung, damit niemand bloßgestellt wird"],
    "Diese vier Merkmale nennt die Folie als Grund für die höhere Wirksamkeit.", 18)
E.F("07", 3, "Ein guter Leser und ein schwächerer Leser lesen gemeinsam halblaut denselben Text. Der Stärkere gibt das Tempo vor und hilft bei Fehlern. Welches Verfahren ist das?",
    ["Lautlesetandem", "Sustained silent reading", "Lesetheater", "Lautleseprotokoll"],
    "Im Tandem liest ein Tutor („Trainer“) mit einem Tutanden („Sportler“). Das Lautleseprotokoll ist ein Diagnoseverfahren.", "19–20")
E.F("08", 2, "Welche Merkmale eines Textes misst der Lesbarkeitsindex LIX?",
    ["Wortlänge und Satzlänge", "Lexikalische Frequenz und Typografie", "Inhaltliche Komplexität und Textsorte", "Anzahl der Bilder und Absätze"],
    "Der LIX misst Wort- und Satzlänge. Lexikalische Frequenz und Typografie sind weitere Lesbarkeitsmerkmale.", 22)
E.F("09", 2, "Welches Verfahren zur Diagnose der Leseflüssigkeit ist informell?",
    ["Lautleseprotokoll", "Salzburger Lese-Screening 1–4", "Salzburger Lese-Screening 2–9", "ZLT-II"],
    "Das Lautleseprotokoll ist informell. Die SLS-Versionen sind standardisierte Tests.", 10)
E.F("10", 3, "In einer Klasse lesen manche Kinder auf dem Niveau der 1., andere auf dem der 4. Klasse. Was empfiehlt die Vorlesung, damit alle flüssig lesbare und trotzdem neue Texte bekommen?",
    ["Texte gezielt auswählen, vereinfachen oder lexikalisch vorentlasten",
     "Allen denselben Originaltext geben, damit niemand benachteiligt wird",
     "Nur Texte ohne unbekannte Wörter verwenden",
     "Leseschwache Kinder vom Lesen längerer Texte befreien"],
    "Passende Texte sind flüssig lesbar, bieten aber hinreichend neuen Input: auswählen oder generieren, vereinfachen, lexikalisch vorentlasten.", "28–31")
E.F("11", 2, "Welche drei Dimensionen machen Leseflüssigkeit nach Rasinski (2004) aus?",
    ["Geschwindigkeit, Genauigkeit und Prosodie", "Motivation, Verstehen und Anschlussgespräch", "Wortschatz, Weltwissen und Textsorte", "Blicksteuerung, Vorwissen und Selbstbild"],
    "Flüssiges Lesen ist schnell, genau und sinngebend betont.", 5)
E.F("12", 1, "Welches standardisierte Verfahren nennt die Vorlesung zur Diagnose der Leseflüssigkeit?",
    ["Salzburger Lese-Screening (SLS)", "Lautleseprotokoll nach Rasinski", "Würzburger Sprachtraining", "Lesbarkeitsindex LIX"],
    "Das SLS ist ein standardisierter Test, das Lautleseprotokoll ein informelles Verfahren.", 10)
E.F("13", 3, "Wovon hängt der Erwerb der Leseflüssigkeit laut Vorlesung ab, wenn keine basalen Probleme vorliegen?",
    ["Vom Sichtwortschatz, größeren Sakkaden und Sprachkenntnissen", "Allein von der Zahl der gelesenen Bücher zu Hause", "Vor allem vom Weltwissen zum Thema des Textes", "Von der Fähigkeit, Buchstaben einzeln zu benennen"],
    "Genannt werden größerer Sichtwortschatz, worterkennendes Lesen mit größeren Sakkaden und gefestigte Sprachkenntnisse, abhängig auch von der Lesemenge.", 17)
E.F("14", 2, "Welches gehört nicht zu den Lautleseverfahren, die die Vorlesung nennt?",
    ["Stille Lesezeiten", "Chorisches Lesen", "Lesetheater", "Tandemlesen"],
    "Lautleseverfahren sind wiederholtes Lesen, chorisches Lesen, Lesetheater und Tandemlesen. Stille Lesezeiten sind ein Vielleseverfahren.", 19)
E.F("15", 1, "Welche Merkmale gehören laut Vorlesung zur Lesbarkeit eines Textes?",
    ["Typografie, Wort- und Satzlänge, Häufigkeit der Wörter", "Thema, Gattung und Beliebtheit bei den Kindern", "Vorwissen, Motivation und Lesestrategien", "Reim, Erzählperspektive und Figurenzahl"],
    "Lesbarkeit beschreibt sprachliche Oberflächenmerkmale wie Typografie, Wortlänge, Satzlänge und lexikalische Frequenz.", 21)
