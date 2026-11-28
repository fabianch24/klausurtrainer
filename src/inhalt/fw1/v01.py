from hilfe import einheit

E = einheit("fw1", 1)
# Entfallene IDs (nicht neu vergeben): fw1-v1-r01

E.recap("""
### Was ist Sprache?
- **Sprache** ist nach Bußmann (2008) ein Mittel zum Ausdruck und Austausch von Gedanken und zum Weitergeben von Wissen. Sie beruht auf kognitiven Prozessen, ist gesellschaftlich bedingt und verändert sich historisch (F23).
- Das Wort „Sprache“ meint je nach Satz etwas anderes, zum Beispiel Einzelsprache (Fremdsprache), Sprachstil (Sprache Goethes) oder ein künstliches Zeichensystem (Programmiersprache) (F24–25).

:::baum Drei Begriffe nach de Saussure (F26)
Sprache
  Langue :: System einer Einzelsprache: Zeichen und Regeln
  Parole :: das konkrete Sprechen einer Person
  Faculté de langage :: angeborene Sprachfähigkeit des Menschen
:::

- **Wie viele Sprachen?** Keine Einigkeit. Meist werden 4000 bis 5000 genannt, ethnologue.com listet 7170. Die Zahl nimmt ab (F27).
- **Sprache oder Dialekt?** Das entscheiden nicht nur Verständlichkeit, sondern auch politische, historische und andere Faktoren. Beispiel Chinesisch (F28).

### Was macht die Linguistik?
- Gegenstand ist die **natürliche menschliche Sprache**. Die allgemeine Sprachwissenschaft will Phänomene in allen Sprachen erklären, auch in Gebärdensprachen (F31).
- **Generative Linguistik** (Chomsky) fragt: Wie ist sprachliches Wissen im Geist repräsentiert, und wie kommt es dorthin? (F35)

:::vergleich Drei Eigenschaften, die jede Theorie erklären muss (F35–41)
# Kreativität
- unendlich viele Sätze bildbar
- neue Wörter wie *simsen*
- aber mit formalen Grenzen
# Systemcharakter
- Sprache ist ein Regelsystem
- Grammatik = implizites Wissen der Sprecher (Sprachkompetenz)
# Lernbarkeit
- Kinder lernen das System in 3 bis 5 Jahren
- gelernt werden Regeln, keine Satzlisten
:::

:::matrix Weitere Blickwinkel auf Sprache (F43–48)
 | Leitfrage
Pragmalinguistik | Was tun Menschen mit Sprache (bitten, befehlen, danken)?
Soziolinguistik | Wer spricht wie mit wem in welcher Gruppe?
Historische Linguistik | Wie verändert sich Sprache? Woher kommen Wörter (Etymologie)?
Psycholinguistik | Wie wird Sprache erworben und verarbeitet?
Neurolinguistik | Wo sitzt Sprache im Gehirn? Was zeigen Aphasien?
Computerlinguistik | Was davon kann ein Computer modellieren?
:::

### Die Kernbereiche
:::stufen Kernbereiche der Grammatik, vom Laut bis zum Handeln (F51–57)
Phonetik und Phonologie :: Laute, z. B. warum *glak* möglich wäre und *bmakf* nicht
Morphologie :: Wortstruktur, z. B. Dankbar+keit, aber Dumm+heit
Syntax :: Satzstruktur, z. B. die Stellung des Verbs
Semantik :: Bedeutung, z. B. Mehrdeutigkeiten
Pragmatik :: Sprachverwendung, z. B. „Kannst du mir die Butter geben?“
:::
""")

# ---------------------------------------------------------------- Karten
E.K("k16", "Was ist der Untersuchungsgegenstand der Linguistik?", "Die natürliche menschliche Sprache.", 31)
E.K("k05", "Was verstehen Linguist:innen unter **Grammatik**?", "Das implizite Wissen, das Sprecher:innen von ihrer Sprache haben (Sprachkompetenz). Kein Regelbuch.", 39)
E.K("k07", "Nenne die fünf linguistischen Kernbereiche.", ["Phonetik und Phonologie (Laute)", "Morphologie (Wortstruktur)", "Syntax (Satzstruktur)", "Semantik (Bedeutung)", "Pragmatik (Sprachverwendung)"], 51)
E.K("k13", "Was ist **Phonotaktik**?", "Die Prinzipien, die festlegen, welche Lautkombinationen in einer Sprache möglich sind.", 52, paar=("Phonotaktik", "erlaubte Lautkombinationen"))
E.K("k14", "Womit befasst sich die **Pragmatik**?", "Mit der Sprachverwendung in konkreten Situationen: mit Sprache handeln (Sprechakte).", 57, paar=("Pragmatik", "Sprachverwendung, Sprechakte"))
E.K("k08", "Womit befasst sich die **Soziolinguistik**?", "Mit Sprache und Gesellschaft: Sprache wird je nach sozialer Gruppe unterschiedlich verwendet.", 44, paar=("Soziolinguistik", "Sprache und Gesellschaft"))
E.K("k09", "Womit befasst sich die **Psycholinguistik**?", "Mit Erwerb und Verarbeitung von Sprache, z. B. Spracherwerb beim Kind und Versprecher.", 46, paar=("Psycholinguistik", "Erwerb und Verarbeitung"))
E.K("k10", "Womit befasst sich die **Neurolinguistik**?", "Mit Sprache im Gehirn: aktive Hirnareale und Sprachverlust (Aphasie).", 47, paar=("Neurolinguistik", "Sprache im Gehirn, Aphasie"))
E.K("k11", "Womit befasst sich die **historische Linguistik**?", "Mit der Entwicklung der Sprache: Lautwandel, Herkunft der Wörter, verwandte Sprachen.", 45, paar=("Historische Linguistik", "Sprachwandel über die Zeit"))
E.K("k12", "Was untersucht die **Etymologie**?", "Die Herkunft der Wörter.", 45, paar=("Etymologie", "Herkunft der Wörter"))
E.K("k01", "Was ist nach de Saussure die **Langue**?", "Das System einer Einzelsprache: Zeichen und Kombinationsregeln (Grammatik).", 26, paar=("Langue", "System einer Einzelsprache"))
E.K("k02", "Was ist nach de Saussure die **Parole**?", "Die „Rede“: der konkrete Sprechvorgang, eine individuelle Tätigkeit.", 26, paar=("Parole", "konkretes Sprechen einer Person"))
E.K("k03", "Was ist nach de Saussure die **Faculté de langage**?", "Die genetisch vorgegebene Fähigkeit des Menschen, mit Sprache zu denken und zu kommunizieren.", 26, paar=("Faculté de langage", "angeborene Sprachfähigkeit"))
E.K("k06", "Welche zwei Fragen stellt die generative Linguistik, und wer steht für sie?", "Wie ist sprachliches Wissen im Geist repräsentiert, und wie wird es erworben? Dafür steht Noam Chomsky.", 35)
E.K("k04", "Welchen drei Eigenschaften der Sprache muss die generative Linguistik gerecht werden?", ["Kreativität", "Systemcharakter", "Lernbarkeit"], 35)
E.K("k15", "Wie viele Sprachen gibt es auf der Welt?", "Keine Einigkeit. Meist werden 4000 bis 5000 genannt, ethnologue.com listet 7170. Tendenz abnehmend.", 27)

# ---------------------------------------------------------------- Aussagen (wahr/falsch)
E.A("a01", "Die Parole ist nach de Saussure das einzelsprachliche System aus Zeichen und Kombinationsregeln.", False,
    "Das beschreibt die Langue. Die Parole ist der konkrete Sprechvorgang einer Person.", 26)
E.A("a02", "Die allgemeine Sprachwissenschaft will Phänomene in allen natürlichen Sprachen erklären, auch in Gebärdensprachen.", True,
    "Die Folie nennt neben Deutsch und Japanisch ausdrücklich die mexikanische Gebärdensprache.", 31)
E.A("a03", "Mit „Grammatik“ meinen Linguist:innen in erster Linie ein Buch, in dem die Regeln einer Sprache aufgelistet sind.", False,
    "Gemeint ist das implizite Wissen der Sprecher:innen über ihre Sprache, die Sprachkompetenz.", 39)
E.A("a04", "Kinder erwerben ihre Muttersprache, indem sie sich alle Sätze merken, die sie in ihrer Umgebung hören.", False,
    "Eine Sprache kann unendlich viele Sätze hervorbringen. Gelernt wird deshalb das System hinter den Sätzen, die Grammatik.", 41)
E.A("a05", "Die Lautfolge „glak“ könnte ein Wort des Deutschen sein, die Lautfolge „bmakf“ wohl kaum.", True,
    "Sprecher:innen wissen, welche Lautkombinationen ihre Sprache zulässt. Das beschreibt die Phonotaktik.", 52)
E.A("a06", "Die Semantik beschreibt, welche Satzstrukturen in einer Sprache erlaubt sind.", False,
    "Das ist Aufgabe der Syntax. Die Semantik untersucht die Bedeutung von Wörtern und Sätzen.", "54–56")
E.A("a07", "Die Zahl der Sprachen auf der Welt nimmt nach der Vorlesung zu.", False,
    "Die Tendenz ist abnehmend. Viele Sprachen sind akut vom Aussterben bedroht.", 27)
E.A("a08", "Ob etwas als Sprache oder als Dialekt gilt, hängt allein davon ab, ob sich die Sprecher gegenseitig verstehen.", False,
    "Auch nationale Identität sowie politische, historische, ethnische und religiöse Faktoren spielen hinein. Chinesisch gilt als eine Sprache, obwohl viele Dialekte gegenseitig kaum verständlich sind.", 28)
E.A("a09", "Dass aus mittelhochdeutsch „zimber“ das heutige „Zimmer“ wurde, ist ein Thema der historischen Linguistik.", True,
    "Die historische Linguistik zeichnet Lautwandel nach, hier von mhd. zimber zu nhd. Zimmer.", 45)
E.A("a10", "Sprachliche Kreativität hat nach der Vorlesung keine formalen Grenzen.", False,
    "Der Kreativität sind formale Grenzen gesetzt. Beispiel: Das Präsens von „Der Dirigent hat die Oper uraufgeführt“ lässt sich nicht bilden.", "36–38")
E.A("a11", "Die Linguistik arbeitet auch naturwissenschaftlich: Sie formuliert falsifizierbare Hypothesen und erhebt systematisch Daten.", True,
    "Sprache hat eine naturwissenschaftliche Komponente. An Universitäten ist die Linguistik trotzdem meist bei den Geisteswissenschaften angesiedelt.", 32)

# ---------------------------------------------------------------- Fragen
E.F("01", 3, "„Kannst du mir die Butter geben?“ wird am Tisch als Aufforderung verstanden, nicht als Frage nach einer Fähigkeit. Welcher Kernbereich untersucht so etwas?",
    ["Pragmatik", "Semantik", "Syntax", "Morphologie", "Phonologie"],
    "Die Pragmatik untersucht die situationsgebundene Verwendung von Sprache. Die Folie nennt genau dieses Beispiel für eine Aufforderung in Frageform.", 57)
E.F("02", 3, "Es heißt „Dankbarkeit“ und „Dummheit“, aber nicht „*Dankbarheit“ oder „*Dummkeit“. Welche Teildisziplin beschreibt solche Regelmäßigkeiten?",
    ["Morphologie", "Syntax", "Phonetik", "Pragmatik", "Soziolinguistik"],
    "Die Morphologie beschreibt die Wortstruktur und die Möglichkeiten der Wortbildung, hier die Wahl zwischen -keit und -heit.", 53)
E.F("03", 2, "Welche Aussagen zu de Saussures Begriffen treffen zu?",
    ["Die Langue ist das System einer Einzelsprache.", "Die Parole ist der konkrete Sprechvorgang.", "Die Faculté de langage ist die angeborene Sprachfähigkeit.",
     "Die Parole umfasst die Kombinationsregeln einer Sprache.", "Die Langue ist eine individuelle Tätigkeit.", "Die Faculté de langage wird in der Schule erlernt."],
    "Langue = System aus Zeichen und Regeln, Parole = individuelles Sprechen, Faculté de langage = genetisch vorgegebene Fähigkeit.", 26, r=3)
E.F("04", 3, "„Er hat seine Sprache durch einen Unfall verloren.“ Um welchen Aspekt von Sprache geht es in diesem Satz?",
    ["Die neurophysiologische Grundlage", "Den soziologischen Aspekt", "Die Einzelsprache", "Ein künstliches Zeichensystem", "Den Sprachstil"],
    "Wer nach einem Unfall nicht mehr sprechen kann, hat die körperliche Grundlage der Sprache verloren. Die Folie ordnet den Satz der neurophysiologischen Grundlage zu.", "24–25")
E.F("05", 3, "„Die Sprache Goethes war prägend für eine ganze Epoche.“ Was meint „Sprache“ hier?",
    ["Sprachstil, ästhetischer Aspekt", "Genetische Veranlagung", "Einzelsprache oder Nationalsprache", "Aktuelle Kommunikationssituation", "Metaphorische Verwendung"],
    "Gemeint ist der persönliche Stil eines Autors. Eine Einzelsprache wäre zum Beispiel „Französisch als Fremdsprache“.", "24–25")
E.F("06", 2, "Welche Aussagen passen zur generativen Linguistik?",
    ["Sie fragt, wie sprachliches Wissen im Geist repräsentiert ist.", "Sie fragt, wie dieses Wissen erworben wird.", "Sie ist eng mit Psychologie und Kognitionswissenschaft verknüpft.",
     "Sie untersucht vor allem, wie Sprache soziale Gruppen unterscheidet.", "Sie zeichnet in erster Linie die Herkunft einzelner Wörter nach."],
    "Die generative Linguistik (Chomsky) fragt nach mentalen Repräsentationen und deren Erwerb. Soziale Gruppen sind Thema der Soziolinguistik, die Wortherkunft ist Thema der Etymologie.", "33–35", r=3)
E.F("07", 3, "Der Satz „Ilona glaubt, dass Heiner weiß, dass Rudi gesagt hat, dass …“ lässt sich beliebig verlängern. Was folgt daraus für den Spracherwerb?",
    ["Man muss das Regelsystem lernen, weil sich unendlich viele Sätze nicht merken lassen.", "Man muss jeden Satz einmal gehört haben, um ihn bilden zu können.",
     "Sehr lange Sätze gehören nicht mehr zur Sprache.", "Sprache folgt keinen Regeln, sondern dem Zufall.", "Nur Erwachsene können solche Sätze verstehen."],
    "Sprecher:innen können unendlich viele Sätze bilden (Kreativität). Deshalb kann Spracherwerb nicht im Merken einzelner Sätze bestehen. Gelernt wird die Grammatik.", "37–41")
E.F("08", 2, "Eine Forscherin misst, welche Hirnareale beim Benennen von Bildern aktiv sind, und untersucht Menschen mit Aphasie. In welchem Gebiet arbeitet sie?",
    ["Neurolinguistik", "Soziolinguistik", "Computerlinguistik", "Historische Linguistik", "Pragmalinguistik"],
    "Die Neurolinguistik fragt nach der Lokalisation der Sprache im Gehirn und danach, was Sprachstörungen über das Sprachsystem verraten.", 47)
E.F("09", 3, "„Ich kaufe Brot.“ – „Kaufst du Brot?“ – „Ich weiß, dass er Brot kauft.“ Welcher Kernbereich erklärt, warum das Verb an verschiedenen Stellen steht?",
    ["Syntax", "Semantik", "Morphologie", "Pragmatik", "Phonologie"],
    "Die Syntax beschreibt die Satzstruktur, also auch die Stellung des Verbs in Aussage-, Frage- und Nebensatz.", 55)
E.F("10", 3, "„Los, mach schon!“ und „Ich möchte Sie dringend bitten, die Sache zeitnah zu erledigen.“ wollen dasselbe erreichen. Welche Disziplin fragt, wer wann wie mit wem spricht?",
    ["Soziolinguistik", "Neurolinguistik", "Phonetik", "Etymologie", "Computerlinguistik"],
    "Die Soziolinguistik untersucht, wie Sprache je nach sozialer Gruppe und Situation verwendet wird und welche Normen dabei gelten.", 44)
E.F("11", 2, "Was untersucht die Psycholinguistik? Kreuze alle zutreffenden Antworten an.",
    ["Die Schritte des Spracherwerbs beim Kind", "Was Versprecher über die Verarbeitung von Sprache verraten", "Wie Sprache produziert und verstanden wird",
     "Die Herkunft einzelner Wörter", "Die Normen einer Sprachgemeinschaft"],
    "Psycholinguistik = Erwerb und Verarbeitung von Sprache. Die Wortherkunft gehört zur historischen Linguistik, Normen gehören zur Soziolinguistik.", 46, r=3)
E.F("12", 2, "„Wir haben gestern die Oma aus Hamburg abgeholt.“ Der Satz hat zwei Lesarten. Welcher Kernbereich fragt, wie sich solche Mehrdeutigkeiten erklären?",
    ["Semantik", "Phonologie", "Morphologie", "Graphematik", "Phonetik"],
    "Die Semantik untersucht, was Wörter und Sätze bedeuten und wie Mehrdeutigkeiten entstehen.", 56)

