from hilfe import einheit

E = einheit("fw1", 5)

E.recap("""
### Klausurrelevant: Das musst du können
- **Graphematik vs. Orthographie**; Dependenz-, Autonomie- und Interdependenzhypothese (F13–16).
- **Schriftsysteme**: logographisch vs. phonographisch, Silben- und Alphabetschriften, flache vs. tiefe Systeme (F19–24).
- **Graph, Graphem, Allograph**; Wörter in Grapheme zerlegen (z. B. Woche: 4, Häschen: 6) (F27–39).
- **Vokallänge in der Schrift**: Schärfung (Doppelkonsonant) und Dehnung; quantitätsbasierter vs. silbenbasierter Ansatz (F34–38).
- Die **Schreibprinzipien**: phonographisch, morphologisch (Schemakonstanz), etymologisch, ästhetisch, syntaktisch, pragmatisch (F41–46).

### Sprache und Schrift
- **Graphematik**: das Schriftsystem mit seinen Regularitäten, die sich in einer Sprachgemeinschaft spontan herausgebildet haben. **Orthographie**: das „richtige Schreiben“, von Institutionen in amtlichen Regelwerken normiert (F13).

:::vergleich Wie hängen Laut und Schrift zusammen? (F14–16)
# Dependenz
- Schrift ist **sekundär**, sie bildet die Lautsprache ab
- es gibt Sprachen ohne Schrift
- man kann sprechen, ohne schreiben zu können
# Autonomie
- Schrift hat **eigene** Regeln
- Großschreibung von Satzanfängen und Nomen
- Akronyme (ARD, ZDF) spricht man nach der Schrift
# Interdependenz
- **gegenseitige** Abhängigkeit
- mit Vorrang der gesprochenen Sprache (Glück, 2010)
:::

### Schriftsysteme
:::baum Logographisch und phonographisch (F19–23)
Schriftsysteme
  Logographisch :: Zeichen für Konzepte, ohne Lautbezug: Hieroglyphen, chin. 一 二 三, auch & + @
  Phonographisch :: Bezug zur Lautung
    Silbenschrift :: z. B. Vai, Japanisch
    Alphabetschrift :: flach (Türkisch, Finnisch) oder tief (Englisch, Französisch)
:::
- **Tiefe** Systeme waren früher oft **flach**: Die Norm gilt lange, späterer Lautwandel kommt nicht in die Schrift (F24).

### Graph, Graphem, Allograph
:::matrix Parallel zur Phonologie (F27–31)
 | Laut | Schrift
konkrete Einheit | Phon `[a]` | Graph (Buchstabe)
bedeutungsunterscheidend | Phonem `/a/` | Graphem `<a>`, `<sch>`
Variante | Allophon | Allograph `<ü>`/`<ue>`, A/a
:::
- **Grapheme** sind die kleinsten **bedeutungsunterscheidenden** Einheiten der Schrift, nachweisbar mit Minimalpaaren: `<kippen>` – `<wippen>` (F28). Ein Graphem kann aus mehreren Buchstaben bestehen: `<ch>`, `<sch>`, `<qu>` (F27, F32).
- Die Beziehung Phonem–Graphem ist komplex: `/aː/` als `<a>` (Wal), `<aa>` (Saal), `<ah>` (kahl) (F29).
- `<h>` ist in *Sahne* und *Kuh* nur Dehnungszeichen. Als `[h]` spricht man es am Silbenanfang: *Uhu*, *Be-hörde*, *A-horn* (F38).
- Klammern: Phone `[ ]`, Phoneme `/ /`, Grapheme `< >` (F48).

### Vokallänge in der Schrift
- Über 20 Vokalphoneme (mit Diphthongen), aber nur **8 Vokalbuchstaben**. Die Länge zeigt meist der **Kontext** (F34).

:::vergleich Schärfung und Dehnung (F35–38)
# Schärfung (Kurzvokal)
- Doppelkonsonanz: Koppel, Flamme, Waffel
- statt *kk → `<ck>`, statt *zz → `<tz>`
- nie bei `<h>`, `<ch>`, `<sch>`
# Dehnung (Langvokal)
- Vokalverdopplung: Saat, Beet, Boot (nie *ii, *uu)
- Dehnungs-h: Naht, Mohn, kühl
- Dehnungs-e: Sieb, Lied, hier
:::
- **Quantitätsbasiert**: Folgt ein Konsonant, ist der betonte Vokal lang, folgen mehrere (oder eine Schreibgeminate), ist er kurz. Ausnahmen: Job, Chip, ab, mit (F36).
- **Silbenbasiert**: Die Doppelkonsonanz markiert ein **Silbengelenk**, wie `[p]` in Kippe (F37).

### Schreibprinzipien (F41–46)
| Prinzip | Idee | Beispiel |
|---|---|---|
| **phonographisch** | Schrift zeigt die Lautung („Schreib, wie du sprichst“) | Ideal, nie ganz erreicht |
| **morphologisch** | verwandte Formen gleich schreiben (Schemakonstanz) | Kind wegen Kinder, nicht *Kint |
| **etymologisch** | Herkunft bleibt erkennbar | Philosophie, aber Keks aus cakes |
| **ästhetisch** | System einheitlich, keine Mischformen | Fotografie, nicht *Fotographie |
| **syntaktisch** | Wortart und Funktion zeigen | Nomen und Satzanfang groß |
| **pragmatisch** | Anrede zeigen | Sie, Ihnen |
""")

# ---------------------------------------------------------------- Karten
E.K("k11", "Was ist ein **Graphem**?", "Die kleinste bedeutungsunterscheidende Einheit der Schrift, die schriftliche Entsprechung zum Phonem, in spitzen Klammern: `<sch>`.", 28)
E.K("k13", "Was sind **Allographen**?", "Realisierungsvarianten eines Graphems, die die Bedeutung nicht ändern: `<kühl>` – `<kuehl>`, auch Groß- und Kleinbuchstaben.", 31)
E.K("k01", "Was untersucht die **Graphematik**?", "Das Schriftsystem mit seinen spontan entstandenen Regularitäten.", 13, paar=("Graphematik", "spontan entstandene Schriftregeln"))
E.K("k02", "Was ist **Orthographie**?", "Die institutionell normierte Schreibung in amtlichen Regelwerken.", 13, paar=("Orthographie", "amtlich normiertes Schreiben"))
E.K("k06", "Was ist ein **Logogramm**?", "Ein Zeichen für ein Konzept, ohne Bezug zur Lautung (zum Beispiel &, @, chinesisch 三).", 19, paar=("Logogramm", "Zeichen für ein Konzept"))
E.K("k07", "Was ist ein **Phonogramm**?", "Ein Zeichen mit Bezug zur Lautung (Silben- und Alphabetschriften).", 19, paar=("Phonogramm", "Zeichen mit Lautbezug"))
E.K("k08", "Was ist ein **flaches** Schriftsystem?", "Laut und Buchstabe entsprechen sich sehr eng (Türkisch, Finnisch).", 23, paar=("flaches System", "Laut und Buchstabe passen eng"))
E.K("k09", "Was ist ein **tiefes** Schriftsystem?", "Laut und Buchstabe entsprechen sich unregelmäßig (Englisch, Französisch).", 23, paar=("tiefes System", "Laut und Buchstabe unregelmäßig"))
E.K("k10", "Warum werden flache Schriftsysteme mit der Zeit tief?", "Die Norm gilt über lange Zeiträume, späterer Lautwandel wird nicht in die Schrift übernommen. Außerdem wird nur ein Dialekt zum Standard.", 24)
E.K("k03", "Was besagt die **Dependenzhypothese**?", "Schrift ist ein sekundäres System, das auf der Lautsprache beruht (Primat des Mündlichen).", 14)
E.K("k04", "Woran zeigt sich die **Autonomie** der Schrift?", "An eigenen Regeln, z. B. Großschreibung von Satzanfängen und Nomen oder Akronymen wie ARD, die man nach den Buchstabennamen ausspricht.", 15)
E.K("k05", "Was meint **Interdependenz** von Laut und Schrift?", "Gegenseitige Abhängigkeit, mit synchroner Dominanz der gesprochenen Sprache (Glück, 2010).", 16)
E.K("k16", "Was ist **Schärfungsschreibung**?", "Doppelkonsonanz (Schreibgeminate) markiert den vorangehenden Vokal als kurz: Koppel, Flamme. Statt *kk steht `<ck>`, statt *zz `<tz>`.", 35)
E.K("k17", "Wie wird **Dehnung** geschrieben?", "Durch Vokalverdopplung (Saat, Beet, Boot) oder Dehnungszeichen: `<h>` (Naht), `<e>` (Lied), `<eh>` (Vieh).", 38)
E.K("k18", "Was unterscheidet den quantitätsbasierten vom silbenbasierten Ansatz?", "Quantitätsbasiert: Doppelkonsonanz zeigt den Kurzvokal (mehrere Konsonanten folgen). Silbenbasiert: Sie zeigt einen ambisilbischen Konsonanten (Silbengelenk).", "36–37")
E.K("k19", "Was besagt das **morphologische** Prinzip der Rechtschreibung?", "Verwandte Formen werden gleich geschrieben: Kind wegen Kinder.", 43, paar=("morphologisches Prinzip", "Kind wie Kinder"))
E.K("k20", "Was besagt das **etymologische** Prinzip der Rechtschreibung?", "Die Herkunft eines Wortes bleibt sichtbar: Philosophie.", 44, paar=("etymologisches Prinzip", "Philosophie mit ph"))
E.K("k21", "Was besagt das **ästhetische** Prinzip der Rechtschreibung?", "Das System bleibt einheitlich, ohne Mischformen: nicht *Fotographie.", 45, paar=("ästhetisches Prinzip", "keine Mischformen"))
E.K("k22", "Was besagen das **syntaktische** und das **pragmatische** Prinzip der Rechtschreibung?", "Syntaktisch: Nomen und Satzanfang groß, Zusammen- und Getrenntschreibung. Pragmatisch: Anredepronomen wie Sie groß.", 46)
E.K("k12", "Wie weist man Grapheme nach?", "Mit Minimalpaaren: `<kippen>` – `<wippen>`, `<kippen>` – `<kappen>`.", 28)
E.K("k14", "Welche Mehrbuchstaben-Grapheme hat das Deutsche?", "`<qu>`, `<ch>`, `<sch>`. Dazu `<c>` und `<y>` nur in Fremdwörtern.", 32)
E.K("k15", "Wie viele Vokalphoneme und Vokalbuchstaben hat das Deutsche?", "Über 20 Vokalphoneme (mit Diphthongen), aber nur 8 Vokalbuchstaben.", 34)
E.K("k23", "Wie schrieb man Tag im Mittelhochdeutschen?", "`<tac>`, aber Tage als `<tage>`: Die Auslautverhärtung stand noch in der Schrift. Heute gilt das morphologische Prinzip.", 43)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Das Graphem ist die kleinste bedeutungstragende Einheit der Schrift.", False,
    "Aufgabe vom alten Klausurbogen. Grapheme sind bedeutungsunterscheidend, nicht bedeutungstragend.", 28)
E.A("a02", "Das Wort „Asche“ hat bei fünf Buchstaben nur drei Grapheme.", True,
    "Aufgabe vom alten Klausurbogen: `<a>` `<sch>` `<e>`. `<sch>` ist ein Graphem aus drei Buchstaben (eigene Lösung nach F27, F32).", "27, 32")
E.A("a03", "Orthographie bezeichnet die Regularitäten, die sich in einer Sprachgemeinschaft spontan herausgebildet haben.", False,
    "Das ist die Graphematik. Orthographie ist die amtlich normierte Schreibung.", 13)
E.A("a04", "Man kann kompetenter Sprecher einer Sprache sein, ohne ihre Schrift zu beherrschen.", True,
    "Das stützt die Dependenzhypothese: Schrift ist sekundär.", 14)
E.A("a05", "Die Aussprache von Akronymen wie ARD zeigt die Autonomie der Schrift.", True,
    "Hier richtet sich die Aussprache nach den Buchstabennamen.", 15)
E.A("a06", "Englisch und Französisch haben flache Schriftsysteme.", False,
    "Sie gelten als tief: Laut und Buchstabe hängen unregelmäßig zusammen. Flach sind z. B. Türkisch und Finnisch.", 23)
E.A("a07", "Großbuchstaben werden als Allographen der Kleinbuchstaben aufgefasst.", True,
    "Sie sind kontextuell vorhersagbar (Satzanfang, Nomen).", 31)
E.A("a08", "`<draußen>` und `<draussen>` sind ein Minimalpaar.", False,
    "Die Bedeutung ändert sich nicht. Es sind Allographen.", 31)
E.A("a09", "Das Deutsche hat genauso viele Vokalbuchstaben wie Vokalphoneme.", False,
    "Über 20 Vokalphonemen stehen nur 8 Vokalbuchstaben gegenüber.", 34)
E.A("a10", "Doppelkonsonanz in „Waffel“ markiert den vorangehenden Vokal als kurz.", True,
    "Das ist Schärfungsschreibung.", 35)
E.A("a11", "Das `<h>` in „Naht“ ist ein Schärfungszeichen.", False,
    "Es ist ein Dehnungszeichen: Es markiert den Langvokal.", 38)
E.A("a12", "Vor der Rechtschreibreform schrieb man „Schiffahrt“ mit nur zwei `<f>`.", True,
    "Das war eine ästhetische Schreibnorm. Heute: Schifffahrt.", 45)
E.A("a13", "Dass „Philosophie“ mit `<ph>` geschrieben wird, folgt dem morphologischen Prinzip.", False,
    "Die Schreibung des Originals bleibt erhalten: etymologisches Prinzip.", 44)

# ---------------------------------------------------------------- Fragen
E.F("01", 2, "Welches Prinzip der deutschen Orthographie ist verantwortlich dafür, dass das Wort `<Wind>` nicht *`<Wint>` geschrieben wird?",
    ["Das morphologische Prinzip (auch: Stammprinzip)", "Das phonologische Prinzip (auch: phonographisches Prinzip)", "Das silbische Prinzip", "Das analeptische Prinzip"],
    "Aufgabe vom alten Klausurbogen. Die Form wird so geschrieben wie in Winde, obwohl man `[vɪnt]` spricht (Schemakonstanz, wie Kind – Kinder).", 43)
E.F("02", 3, "In welchen der folgenden Wörter kommt das `<e>` als Dehnungszeichen vor?",
    ["lieben", "Papier", "Ferien", "Seele", "beeilen", "edel"],
    "Aufgabe vom alten Klausurbogen (Kreuze dort ungeprüft), gelöst nach F38: Dehnungs-e steht in `<ie>` wie in Lied. In Fe.ri.en gehört das e zu einer eigenen Silbe, Seele hat Vokalverdopplung, be-eilen zwei Wortteile, edel gar keins.", 38, r=2)
E.F("03", 2, "Wie viele Grapheme hat das Wort „Woche“?",
    ["4", "3", "5", "6"],
    "`<w>` `<o>` `<ch>` `<e>`: `<ch>` ist ein Graphem aus zwei Buchstaben.", "32, 50")
E.F("04", 3, "Wie viele Grapheme hat das Wort „Häschen“?",
    ["6", "5", "7", "4"],
    "`<h>` `<ä>` `<s>` `<ch>` `<e>` `<n>`: Hier ist es kein `<sch>`, denn s und ch gehören zu Häs- und -chen.", 39)
E.F("05", 2, "`<draußen>` – `<draussen>`: Was liegt hier vor?",
    ["Allographen eines Graphems", "Ein Minimalpaar zweier Grapheme", "Allophone eines Phonems", "Zwei verschiedene Wörter", "Ein Digraph und ein Trigraph"],
    "Der Austausch ändert die Bedeutung nicht. Es sind Realisierungsvarianten eines Graphems, also Allographen.", 31)
E.F("06", 3, "Im Finnischen entspricht fast jeder Buchstabe genau einem Laut, im Englischen nicht. Welche Aussagen treffen zu?",
    ["Finnisch hat ein flaches, Englisch ein tiefes Schriftsystem.",
     "Tiefe Systeme waren oft früher flach, weil späterer Lautwandel nicht in die Schrift kam.",
     "Englisch hat ein flaches, Finnisch ein tiefes Schriftsystem.",
     "Tiefe Systeme sind logographische Schriften.",
     "Flache Systeme gibt es nur bei Silbenschriften."],
    "Flach heißt enger Laut-Buchstaben-Bezug. Durch lange gültige Normen entsteht mit der Zeit eine Diskrepanz zwischen Lautung und Schreibung.", "23–24", r=2)
E.F("07", 2, "Welche Zeichen sind Logogramme?",
    ["&", "@", "chin. 三 (drei)", "`<sch>`", "ein Zeichen der Vai-Silbenschrift"],
    "Logogramme stehen für Konzepte ohne Lautbezug. `<sch>` und Silbenzeichen beziehen sich auf die Lautung.", 19, r=3)
E.F("08", 3, "Welche Beispiele zeigen die Autonomie der Schrift gegenüber der Lautsprache?",
    ["Nomen werden im Deutschen großgeschrieben.",
     "Akronyme wie ZDF spricht man nach den Buchstabennamen aus.",
     "Es gibt viele Sprachgemeinschaften ohne eigene Schrift.",
     "Man kann eine Sprache sprechen, ohne sie schreiben zu können.",
     "Schrift dient meist der Abbildung der Lautsprache."],
    "Großschreibung und Akronyme folgen eigenen Regeln der Schrift. Die anderen Aussagen stützen die Dependenzhypothese.", "14–15", r=2)
E.F("09", 2, "Welche Schreibungen markieren einen vorangehenden Kurzvokal?",
    ["`<pp>` in „Koppel“", "`<mm>` in „Flamme“", "`<ck>` statt *`<kk>`", "`<h>` in „Naht“", "`<ie>` in „Lied“", "`<oo>` in „Boot“"],
    "Schreibgeminaten (und `<ck>`, `<tz>`) markieren Schärfung. `<h>`, `<ie>` und Vokalverdopplung markieren Dehnung.", "35, 38", r=3)
E.F("10", 2, "Wie erklärt der silbenbasierte Ansatz das `<pp>` in „Kippe“?",
    ["Es markiert einen ambisilbischen Konsonanten, ein Silbengelenk.",
     "Es zeigt an, dass nur ein Konsonant folgt und der Vokal lang ist.",
     "Es bewahrt die Schreibung aus der Herkunftssprache des Wortes.",
     "Es kennzeichnet das Wort als Substantiv innerhalb des Satzes."],
    "`[p]` ist zugleich Koda der ersten und Ansatz der zweiten Silbe. Der quantitätsbasierte Ansatz erklärt dasselbe über die Vokallänge.", 37)
E.F("11", 2, "„Philosophie“ behält das `<ph>` des Griechischen, „Keks“ (von engl. cakes) wurde ganz angepasst. Welches Prinzip ist hier im Spiel?",
    ["Etymologisches Prinzip", "Morphologisches Prinzip", "Ästhetisches Prinzip", "Pragmatisches Prinzip"],
    "Bei Entlehnungen aus Prestigesprachen bleibt die Schreibung oft erhalten. Je häufiger ein Wort benutzt wird, desto stärker wird es angepasst.", 44)
E.F("12", 3, "Warum wird die Anrede „Sie“ großgeschrieben, warum der Satzanfang?",
    ["Anrede: pragmatisches Prinzip. Satzanfang: syntaktisches Prinzip.",
     "Anrede: syntaktisches Prinzip. Satzanfang: pragmatisches Prinzip.",
     "Beides folgt dem morphologischen Prinzip.",
     "Beides folgt dem etymologischen Prinzip."],
    "Großschreibung der Anredepronomen ist pragmatisch begründet, die von Nomen und Satzanfang syntaktisch.", 46)
E.F("13", 2, "Welche Schreibweisen sind korrekt?",
    ["`[fɪlm]` für eine phonetische Umschrift", "`/z/` für ein Phonem", "`<sch>` für ein Graphem", "`<z>` für ein Phonem", "`/sch/` für ein Graphem"],
    "Phone stehen in eckigen Klammern, Phoneme zwischen Schrägstrichen, Grapheme in spitzen Klammern.", 48, r=3)
E.F("14", 2, "Wie kann das Phonem `/aː/` im Deutschen geschrieben werden?",
    ["`<a>` wie in Wal", "`<aa>` wie in Saal", "`<ah>` wie in kahl", "`<ä>` wie in Wässerchen", "`<ie>` wie in vier"],
    "Ein Phonem kann mehreren Graphemen entsprechen. `<ä>` steht für `/ɛ/`, `<ie>` für `/iː/`.", 29, r=3)
E.F("15", 2, "Fotografie, aber nicht *Fotographie: Welches Prinzip vermeidet solche Mischformen?",
    ["Ästhetisches Prinzip", "Etymologisches Prinzip", "Phonographisches Prinzip", "Syntaktisches Prinzip"],
    "Das ästhetische Prinzip will ein einheitliches System. Es ist eine Triebfeder für Rechtschreibreformen.", 45)

# --- Ergänzung 14.12.2026: mehr Prüfungsfragen ---
E.F("z10", 2, 'Was unterscheidet Graphematik von Orthographie?', ['Graphematik: Schriftsystem mit spontan entstandenen Regularitäten; Orthographie: durch Institutionen normiertes „richtiges Schreiben“ in amtlichen Regelwerken', 'Beides bezeichnet dasselbe', 'Orthographie beschreibt Laute, Graphematik beschreibt Wörter', 'Graphematik ist die Lehre vom Handschreiben'], 'Folie 13.', 13)
E.F("z11", 2, 'Was besagt die Dependenzhypothese?', ['Schrift ist ein sekundäres System, das von der Lautsprache abhängt (Primat des Mündlichen)', 'Schrift ist völlig unabhängig von Lautsprache', 'Lautsprache hängt von der Schrift ab', 'Beide Systeme sind identisch'], 'Folie 14: Es gibt Sprachgemeinschaften ohne Schrift; man kann Sprecher sein, ohne die Schrift zu beherrschen.', 14)
E.F("z12", 2, 'Welches Beispiel spricht für die Autonomie der Graphematik?', ['Großschreibung von Nomen und Satzanfängen (hat keine Entsprechung in der Lautung)', 'Die Aussprache von Dialekten', 'Der Plural mit -en', 'Die Betonung auf der ersten Silbe'], 'Folie 15: auch Akronyme wie ARD oder ZDF, deren Aussprache sich nach der Schrift richtet.', 15)
E.F("z13", 2, 'Was meint Interdependenz von Laut- und Schriftsprache?', ['Gegenseitige Abhängigkeit, bei synchroner Dominanz der gesprochenen Sprachform', 'Die Schrift dominiert immer', 'Es besteht keinerlei Beziehung', 'Nur die Schrift beeinflusst die Lautung'], 'Folie 16 (Glück 2010).', 16)
E.F("z14", 2, 'Was sind Logogramme, was Phonogramme?', ['Logogramme repräsentieren Konzepte ohne Bezug zur Lautebene; Phonogramme (Silben- und Alphabetschriften) beziehen sich auf die Lautung', 'Logogramme stehen für Laute, Phonogramme für Wörter', 'Beides sind Alphabetschriften', 'Logogramme gibt es nur im Chinesischen'], 'Folie 19: Auch in unserer Schrift: & + @ ×.', 19)
E.F("z15", 2, 'Welches Schriftsystem ist die Vai-Schrift?', ['Eine Silbenschrift (Liberia)', 'Eine Alphabetschrift', 'Eine Bilderschrift', 'Eine Konsonantenschrift'], 'Folie 20; auch das Japanische nutzt Silbenschriften (F21).', 20)
E.F("z16", 2, 'Was kennzeichnet flache und tiefe Alphabetsysteme?', ['Flach: enger Bezug Laut–Buchstabe (z. B. Türkisch, Finnisch); tief: unregelmäßiger Bezug (z. B. Französisch, Englisch)', 'Flach sind Silbenschriften, tief Bilderschriften', 'Flach: viele Buchstaben, tief: wenige', 'Das Deutsche ist das flachste System der Welt'], 'Folie 23.', 23)
E.F("z17", 3, 'Warum gelten heute „tiefe“ Systeme als tief, obwohl sie früher flach waren?', ['Die Schrift wurde normiert und blieb konstant, während spätere Lautwandelprozesse nicht mehr abgebildet wurden', 'Die Sprecher haben die Schrift vergessen', 'Die Buchstaben wurden vermehrt', 'Dialekte wurden in der Schrift ergänzt'], 'Folie 24: Normierung über Dialektgrenzen hinweg nivelliert Unterschiede.', 24)
E.F("z18", 2, 'Wie verhalten sich Graph und Graphem zueinander?', ['Wie Phon und Phonem: Graph = Buchstabe, Graphem = kleinste bedeutungsunterscheidende Einheit der Schrift', 'Graph = Laut, Graphem = Wort', 'Graphem ist die Handschrift', 'Beide sind identisch'], 'Folien 27–28; Nachweis über Minimalpaare, z. B. <kippen> – <wippen>.', 28)
E.F("z19", 2, 'In welchen Klammern stehen Grapheme?', ['In spitzen Klammern <…>', 'In eckigen Klammern […]', 'In Schrägstrichen /…/', 'In runden Klammern (…)'], 'Folie 48: Phone in eckigen, Phoneme in Schrägstrichen, Grapheme in spitzen Klammern.', 48)
E.F("z20", 2, 'Welche Einheiten zählen zu den Graphemen des Deutschen?', ['<sch>, <ch>, <qu> und <ß>', '<tz>, <ng>, <pf>', '<st>, <sp>, <ck>', '<eu>, <au>, <ei>'], 'Folie 32: Die Mehrbuchstaben-Grapheme sind <qu>, <ch>, <sch>.', 32)
E.F("z21", 3, 'Wie viele Grapheme hat das Wort „Fläche“?', ['5: <f> <l> <ä> <ch> <e>', '6', '7', '4'], 'Folie 39: <ch> ist ein Graphem.', 39)
E.F("z22", 2, 'Wie viele Grapheme hat das Wort „schief“?', ['4: <sch> <i> <e> <f>', '5', '6', '3'], 'Folie 39.', 39)
E.F("z23", 2, 'Was sind Allographen?', ['Verschiedene Realisierungsvarianten eines Graphems ohne Bedeutungsunterschied, z. B. <draußen> – <draussen>', 'Buchstaben mit unterschiedlicher Bedeutung', 'Fremdwörter', 'Zwei Wörter mit gleicher Aussprache'], 'Folie 31.', 31)
E.F("z24", 2, 'Wie viele Vokalphoneme und wie viele Vokalbuchstaben hat das Deutsche (mit Diphthongen)?', ['Über 20 Vokalphoneme, aber nur 8 Vokalbuchstaben', '8 Phoneme und über 20 Buchstaben', 'Genau 5 und 5', '12 und 12'], 'Folie 34: Die Vokalgespanntheit wird nur mangelhaft abgebildet; Kurz/Lang zeigt der Kontext an.', 34)
E.F("z25", 2, 'Was ist Schärfungsschreibung?', ['Doppelkonsonanz (Schreibgeminate) markiert den vorangehenden Vokal als kurz/ungespannt, z. B. Kittel, Halle', 'Doppelvokal markiert Länge', '<h> nach dem Vokal', 'Großschreibung der Nomen'], 'Folie 35. Ausnahmen: kein *Ehhe, *Bechcher.', 35)
E.F("z26", 3, 'Wie erklärt der quantitätsbasierte Ansatz die Doppelkonsonanz?', ['Folgt nur ein Konsonant, wird der betonte Vokal lang gesprochen; bei mehreren (auch Geminate) kurz', 'Sie zeigt eine Betonung an', 'Sie kennzeichnet Fremdwörter', 'Sie markiert Wortgrenzen'], 'Folie 36. Ausnahmen: Fremdwörter (Job, Chip) und Funktionswörter (ab, mit, das).', 36)
E.F("z27", 2, 'Welche Beispiele sind Dehnungsschreibungen?', ['<Boot>, <Mohn>, <Fee>', '<Wanne>, <Koppel>, <Egge>', '<Bett>, <Mitte>, <Post>', '<Flamme>, <Halle>, <Kittel>'], 'Folie 38: Vokalverdoppelung (aa, ee, oo) und Dehnungszeichen (h, e in ie).', 38)
E.F("z28", 3, 'Warum gibt es kein *<ii> oder *<üü> als Dehnung?', ['Vokalverdoppelung kommt nur bei <aa>, <ee>, <oo> vor', 'Weil diese Vokale nie lang sind', 'Weil sie ungespannt sind', 'Weil sie Fremdwörter sind'], 'Folie 38.', 38)
E.F("z29", 2, 'Welches Prinzip steht hinter „Kind – Kinder“ (statt *<kint>)?', ['Morphologisches Prinzip (Schemakonstanz) trotz Auslautverhärtung', 'Phonologisches Prinzip', 'Ästhetisches Prinzip', 'Syntaktisches Prinzip'], 'Folie 43: Im Mittelhochdeutschen wurde die Auslautverhärtung noch geschrieben.', 43)
E.F("z30", 2, 'Was bedeutet „Schemakonstanz“?', ['Verschiedene Vorkommen eines Wortes (Wortformen) sollen gleich geschrieben werden', 'Jedes Wort hat genau einen Laut', 'Wörter werden getrennt geschrieben', 'Fremdwörter werden eingedeutscht'], 'Folie 43.', 43)
E.F("z31", 2, 'Was fordert das etymologische Prinzip?', ['Bei Entlehnungen aus Prestigesprachen wird die Originalschreibung übernommen (Philosophie, Phänotyp)', 'Schreib, wie du sprichst', 'Gleiche Wörter gleich schreiben', 'Großschreibung der Nomen'], 'Folie 44: mit der Zeit Anpassung (engl. cakes → Keks).', 44)
E.F("z32", 2, 'Welches Prinzip steckt hinter der Großschreibung von Nomen und Satzanfängen sowie der Getrennt-/Zusammenschreibung?', ['Syntaktisches Prinzip', 'Morphologisches Prinzip', 'Etymologisches Prinzip', 'Ästhetisches Prinzip'], 'Folie 46: Bezug auf Wortarten und Funktionen im Satz; die Anrede „Sie“ gehört zu den pragmatischen Fällen.', 46)
E.F("z33", 2, 'Warum erreicht die Schrift nie das Ideal „Schreib wie du sprichst“?', ['Weil andere Prinzipien entgegenstehen und Schrift konservativ ist, während sich Sprache wandelt', 'Weil das Deutsche zu viele Laute hat', 'Weil Buchstaben zu klein sind', 'Weil Wörter zu lang sind'], 'Folie 42.', 42)
E.K("kz10", 'Dependenzhypothese vs. Autonomie?', 'Dependenz: Schrift sekundär zur Lautsprache. Autonomie: Schrift hat eigene Gesetze (Großschreibung, Akronyme).', 15)
E.K("kz11", 'Logogramm vs. Phonogramm?', 'Logogramm: Bild/Konzept, kein Lautbezug. Phonogramm: Bezug zur Lautung (Silben-, Alphabetschrift).', 19)
E.K("kz12", 'Flaches vs. tiefes System?', 'Flach: Türkisch, Finnisch. Tief: Französisch, Englisch.', 23)
E.K("kz13", 'Schärfung vs. Dehnung?', 'Schärfung: Doppelkonsonant = kurzer Vokal. Dehnung: <aa/ee/oo>, <h>, <ie> = langer Vokal.', 35)
E.K("kz14", 'Schreibprinzipien (Überblick)?', 'Phonographisch, morphologisch (Schemakonstanz), etymologisch, ästhetisch, syntaktisch, pragmatisch.', 41)
E.K("kz15", 'Graphem vs. Allograph?', 'Graphem: bedeutungsunterscheidend (<k> – <w>). Allograph: Variante ohne Bedeutungsunterschied (<ß> – <ss>).', 31)
E.A("az10", 'Die Orthographie ist amtlich normiert, die Graphematik hat sich spontan herausgebildet.', True, 'Folie 13.', 13)
E.A("az11", 'Grapheme stehen in Schrägstrichen.', False, 'Grapheme in spitzen Klammern, Phoneme in Schrägstrichen (F48).', 48)
E.A("az12", 'Das Deutsche hat mehr Vokalbuchstaben als Vokalphoneme.', False, 'Über 20 Vokalphoneme, nur 8 Vokalbuchstaben (F34).', 34)
E.A("az13", '<ch> ist im Deutschen ein einzelnes Graphem.', True, 'Folie 32.', 32)
E.A("az14", 'Die Vai-Schrift ist eine Alphabetschrift.', False, 'Sie ist eine Silbenschrift (F20).', 20)
