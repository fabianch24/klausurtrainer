from hilfe import einheit

E = einheit("fw1", 3)

E.recap("""
### Phon, Phonem, Allophon
- Ein **Phonem** ist kein Laut, sondern eine abstrakte Einheit: eine **Klasse von Phonen mit derselben Funktion** (F20).
- **Test**: Gibt es ein **Minimalpaar** (Dichter – Richter, Wald – Wand), sind die beiden Laute Phoneme. Die Aussprachen von „China“ ändern die Bedeutung nicht, also sind es keine verschiedenen Phoneme (F21).
- Ein Phonem kann mehrere Phone haben, und einem Phon können mehrere Phoneme zugrunde liegen: `[k]` in Sack `/k/` und Prag `/g/` (F16–17).

:::baum Allophonie am Ich- und Ach-Laut (F23–25)
Phonem `/ç/`
  `[x]` :: nach hinteren Vokalen: Loch, Bach, Buch
  `[ç]` :: sonst überall: Löcher, Milch, China, echt
:::

- Die beiden Laute sind **komplementär verteilt**: Wo der eine steht, kann der andere nicht stehen. Solche Varianten heißen **Allophone** (F25).
- **Kontextuelle** Allophone hängen von der lautlichen Umgebung ab, **freie** nicht (zum Beispiel dialektale Varianten) (F26).

### Phonologische Prozesse
| Prozess | Was passiert | Beispiel |
|---|---|---|
| **Elision** | ein Laut fällt weg | Synkope (innen): `[geːn]` gehen · Apokope (Ende): `[nɪç]` nicht |
| **Epenthese** | ein Laut kommt dazu | `[fʏmpf]` fünf, `[hants]` Hans, `[ʔaʊto]` Auto |
| **Assimilation** | ein Laut gleicht sich an | regressiv: `[baŋk]` · progressiv: `[leːbm̩]` leben |
| **Dissimilation** | Laute werden unähnlich | wischiwaschi, Krimskrams |
| **Metathese** | Laute tauschen den Platz | Roland – Orlando, brennen – burn |
| **Neutralisierung** | ein Kontrast wird aufgehoben | Auslautverhärtung |

- **Regressiv** heißt: Der vordere Laut passt sich dem folgenden an. **Progressiv** heißt: Der hintere passt sich dem vorangehenden an (F38).
- Auch der Ach-Laut ist progressive Assimilation: Nach hinteren Vokalen wird `/ç/` weiter hinten gebildet (F39).

### Auslautverhärtung
:::kette Am Silbenende werden stimmhafte Obstruenten stimmlos (F44–46)
`/hʊnd/` :: zugrundeliegend stimmhaft
-> Silbenende
`[hʊnt]` :: Hund, wie bunt
:::

- Im **Silbenansatz** bleibt der Laut stimmhaft: Hun.de `[hʊndə]`, Mäu.se `[mɔʏzə]`. Stimmhafte Obstruenten gibt es nur im Silbenansatz (F45).
- Zugrunde liegt immer die **stimmhafte** Variante, denn kein Prozess im Deutschen macht stimmlose Obstruenten stimmhaft (F46).
- Deshalb passen Laut und Schrift hier nicht zusammen: geschrieben Hun**d**, gesprochen `[t]` (F44).

### Weitere Folieninhalte
- **Notation:** Phoneme stehen in Schrägstrichen /b/, Phone (Allophone) in eckigen Klammern [b] (F19).
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Was ist in der Phonologie ein **Segment**?", "Ein Einzellaut als Kettenglied des Sprachstroms.", 18, paar=("Segment", "Einzellaut im Sprachstrom"))
E.K("k02", "Was bedeutet **distinktiv**?", "Bedeutungsunterscheidend.", 18, paar=("distinktiv", "bedeutungsunterscheidend"))
E.K("k04", "Warum sind Phoneme „keine Laute“?", "Sie sind abstrakte Beschreibungseinheiten. Ein Phonem ist eine Klasse von Phonen mit derselben Funktion.", 20)
E.K("k03", "Wie testet man, ob ein Laut ein Phonem ist?", "Mit Minimalpaaren. Ändert der Austausch eines Lauts die Bedeutung (Wald – Wand), sind es zwei Phoneme.", 21)
E.K("k05", "Was sind **Allophone**?", "Die verschiedenen Realisierungsvarianten eines Phonems.", 25, paar=("Allophone", "Varianten eines Phonems"))
E.K("k07", "Was heißt **komplementäre Distribution**?", "Wo das eine Allophon steht, kann das andere nicht vorkommen, und umgekehrt.", 25, paar=("komplementäre Distribution", "nie in derselben Umgebung"))
E.K("k08", "Was unterscheidet freie und kontextuelle Allophone?", "Kontextuelle (kombinatorische) Allophone hängen von der lautlichen Umgebung ab. Freie nicht, sie gehen zum Beispiel auf Dialekte zurück.", 26)
E.K("k09", "Was ist eine **Elision**?", "Die Tilgung von Segmenten: Laute fallen in der Aussprache weg.", "32–34", paar=("Elision", "ein Laut fällt weg"))
E.K("k10", "Was ist eine **Synkope**?", "Eine Elision im Wortinneren, zum Beispiel `[geːn]` für „gehen“.", 34, paar=("Synkope", "Ausfall im Wortinneren"))
E.K("k11", "Was ist eine **Apokope**?", "Eine Elision am Wortende, zum Beispiel `[nɪç]` für „nicht“.", 34, paar=("Apokope", "Ausfall am Wortende"))
E.K("k12", "Was ist eine **Epenthese**?", "Die Einfügung eines Stützlauts, zum Beispiel `[fʏmpf]` für „fünf“ oder der Glottisverschluss in `[ʔaʊto]`.", 36, paar=("Epenthese", "ein Laut wird eingefügt"))
E.K("k13", "Was ist eine **Assimilation**?", "Die Angleichung eines Lauts an Laute seiner Umgebung, vor allem im Artikulationsort.", 38, paar=("Assimilation", "Angleichung an Nachbarlaute"))
E.K("k14", "Was unterscheidet regressive und progressive Assimilation?", "Regressiv: Der vorangehende Laut gleicht sich dem folgenden an (`[baŋk]`). Progressiv: Der folgende gleicht sich dem vorangehenden an (`[leːbm̩]`).", 38)
E.K("k15", "Was ist eine **Dissimilation**? Nenne ein Beispiel.", "Das Gegenstück zur Assimilation: Laute werden unähnlich gemacht. Beispiel: wischiwaschi, nicht *wischiwischi.", 40, paar=("Dissimilation", "Laute werden unähnlich"))
E.K("k16", "Was ist eine **Metathese**?", "Eine Lautumstellung innerhalb eines Wortes, zum Beispiel Roland – Orlando oder brennen – burn.", 42, paar=("Metathese", "Laute tauschen den Platz"))
E.K("k17", "Was ist die **Auslautverhärtung**?", "Am Silbenende werden stimmhafte Obstruenten stimmlos gesprochen: Hund `[hʊnt]`, Weg `[veːk]`.", 44, paar=("Auslautverhärtung", "stimmhaft wird am Silbenende stimmlos"))
E.K("k18", "Zu welcher Art von Prozess gehört die Auslautverhärtung?", "Zur Neutralisierung: Ein Kontrast (stimmhaft – stimmlos) wird aufgehoben.", "32–44", paar=("Neutralisierung", "ein Kontrast wird aufgehoben"))
E.K("k20", "Wo können stimmhafte Obstruenten im Deutschen stehen?", "Nur im Silbenansatz, wie in Hun.de. Am Silbenende nicht.", 45)
E.K("k06", "Wann steht der Ach-Laut `[x]`, wann der Ich-Laut `[ç]`?", "`[x]` nach hinteren Vokalen (Loch, Bach, Buch, auch). `[ç]` in allen anderen Kontexten (Löcher, Milch, China, echt).", 25)
E.K("k19", "Welches Phonem liegt dem letzten Laut von „Hund“ zugrunde, und warum?", "`/d/`. Die Auslautverhärtung macht stimmhafte Obstruenten stimmlos. Den umgekehrten Prozess gibt es im Deutschen nicht.", 46)
E.K("k21", "Hase – Häschen: Welche Allophone zeigen sich, und welches Phonem liegt zugrunde?", "`[z]` in Hase, `[s]` in Häschen. Zugrunde liegt `/z/`. Das `[s]` entsteht durch Auslautverhärtung am Silbenrand.", "50 (Lösung in V4, F7)")
E.K("k22", "Warum gibt es zu `[e]` und `[i]` keinen Umlaut?", "Umlaute sind vordere Vokale. `[e]` und `[i]` werden schon vorn artikuliert.", 10)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Phoneme sind abstrakte Beschreibungseinheiten und keine konkreten Laute.", True,
    "Jedem Phonem entspricht eine Klasse von Realisierungen, den Phonen.", 20)
E.A("a02", "Unterscheiden sich zwei Wörter in genau einem Laut und in der Bedeutung, dann sind diese beiden Laute Phoneme.", True,
    "Das ist der Minimalpaartest, zum Beispiel Dichter – Richter oder ab – an.", 21)
E.A("a03", "Die verschiedenen Aussprachen von „China“ belegen, dass `[ç]`, `[k]` und `[ʃ]` hier drei Phoneme sind.", False,
    "Die Bedeutung ändert sich nicht. Es sind Varianten, keine bedeutungsunterscheidenden Einheiten.", 21)
E.A("a04", "`[ç]` und `[x]` sind im Standarddeutschen komplementär verteilt.", True,
    "In der Umgebung von `[x]` kann `[ç]` nicht stehen und umgekehrt. Deshalb sind es Allophone.", 25)
E.A("a05", "Nach hinteren Vokalen wie in „Buch“ steht der Ich-Laut `[ç]`.", False,
    "Nach hinteren Vokalen steht der Ach-Laut `[x]`. `[ç]` steht in allen anderen Kontexten.", 25)
E.A("a06", "Das Fantasiewort „luch“ würden Sprecher:innen des Deutschen mit `[x]` aussprechen.", True,
    "Die Regel gilt auch für erfundene Wörter: Nach dem hinteren Vokal u folgt der Ach-Laut. Das zeigt, dass Allophonie systematisch ist.", "25–28")
E.A("a07", "Bei der Apokope fällt ein Laut im Wortinneren aus.", False,
    "Die Apokope tilgt am Wortende, wie in `[nɪç]`. Der Ausfall im Wortinneren heißt Synkope.", 34)
E.A("a08", "Der Glottisverschluss vor „Auto“ `[ʔaʊto]` ist ein Fall von Epenthese.", True,
    "Vor vokalisch anlautenden Wörtern wird regelmäßig ein glottaler Plosiv eingefügt.", 36)
E.A("a09", "In `[baŋk]` hat sich der Nasal an den folgenden velaren Plosiv angeglichen. Das ist regressive Assimilation.", True,
    "Regressiv heißt: Der vorangehende Laut gleicht sich dem folgenden an.", 38)
E.A("a10", "Der Wechsel von Ich- und Ach-Laut ist ein Fall von progressiver Assimilation.", True,
    "Der Frikativ gleicht sich dem vorangehenden Vokal an und wird nach hinteren Vokalen weiter hinten gebildet.", 39)
E.A("a11", "„Hund“ wird am Ende mit stimmhaftem `[d]` gesprochen, weil das Wort mit d geschrieben wird.", False,
    "Gesprochen wird `[hʊnt]`. Die Auslautverhärtung führt zu einem Unterschied zwischen Laut und Schrift.", 44)
E.A("a12", "In „Hunde“ bleibt das `[d]` stimmhaft, weil es im Ansatz der zweiten Silbe steht.", True,
    "Die Stimmhaftigkeit bleibt bestehen, wenn der Konsonant die nächste Silbe beginnt.", 45)
E.A("a13", "Im Deutschen gibt es einen Prozess, der stimmlose Obstruenten am Silbenende stimmhaft macht.", False,
    "Es gibt nur den umgekehrten Prozess, die Auslautverhärtung. Deshalb ist die stimmhafte Variante die zugrundeliegende.", 46)
E.A("a14", "Bei „nass – Nässe“ ist der Frikativ in beiden Formen stimmlos.", True,
    "`[nas]` und `[nɛsə]`. Hier liegt ein stimmloser Laut zugrunde, anders als bei Maus – Mäuse.", 45)
E.A("a15", "„Salagne“ statt „Lasagne“ ist ein Beispiel für Metathese.", True,
    "Zwei Laute tauschen den Platz. Metathese ist in der Kindersprache häufig.", 42)
E.A("a16", "Einem Phon können mehrere Phoneme zugrunde liegen, zum Beispiel `[k]` in „Sack“ und „Prag“.", True,
    "In Sack liegt `/k/` zugrunde, in Prag `/g/`. Gesprochen wird beide Male `[k]`.", 17)

# ---------------------------------------------------------------- Fragen
E.F("01", 2, "Die Artikulation welcher Laute geht mit einer Vibration der Stimmlippen einher?",
    ["Vokale", "Stimmhafte Frikative", "Stimmhafte Plosive", "Stimmlose Frikative", "Stimmlose Plosive"],
    "Diese Aufgabe steht als Klausurbeispiel auf der Folie, ohne Lösung. Die Lösung folgt aus Vorlesung 2: Stimmhaft heißt, dass die Stimmlippen vibrieren, und Vokale sind immer stimmhaft.", 51, r=3)
E.F("02", 3, "Vergleiche den Spitznamen „Hansi“ `[hanzi]` mit dem Vornamen „Hans“ `[hans]`. Welche Aussagen treffen zu?",
    ["`[s]` ist stimmlos, `[z]` ist stimmhaft.", "Das `[s]` in „Hans“ entsteht durch Auslautverhärtung.", "`[s]` und `[z]` sind hier Allophone eines zugrundeliegenden `/z/`.",
     "`[s]` und `[z]` sind hier Allophone eines zugrundeliegenden `/s/`.", "`[s]` und `[z]` sind glottale Plosive.", "`[z]` hat sich im Artikulationsort an das folgende `[i]` angeglichen."],
    "Aufgabe nach einem alten Klausurbogen. Begründung wie bei Hund und Maus – Mäuse: Am Silbenende wird der stimmhafte Frikativ stimmlos, zugrunde liegt die stimmhafte Variante (eigene Schlussfolgerung aus F44–46).", "44–46", r=3)
E.F("03", 3, "„Loch“ `[lɔx]` und „Löcher“ `[lœçɐ]`: Welche Aussagen treffen zu?",
    ["`[x]` und `[ç]` sind Allophone eines Phonems.", "`[x]` steht, weil ein hinterer Vokal vorangeht.", "Die beiden Laute sind komplementär verteilt.",
     "`[x]` und `[ç]` bilden hier ein Minimalpaar.", "Es handelt sich um freie Allophone.", "`[ç]` steht nur nach hinteren Vokalen."],
    "Der Frikativ richtet sich nach dem vorangehenden Vokal. Die Varianten schließen sich gegenseitig aus, also sind es kontextuelle Allophone.", "23–26", r=3)
E.F("04", 3, "Jemand spricht „fünf“ als `[fʏmpf]`. Welche Prozesse zeigen sich hier?",
    ["Epenthese: Ein `[p]` wird eingefügt.", "Regressive Assimilation: Der Nasal gleicht sich dem folgenden Laut an.", "Metathese: Zwei Laute tauschen den Platz.", "Apokope: Ein Laut fällt am Wortende weg.", "Auslautverhärtung: Ein Laut wird stimmlos."],
    "Zwischen Nasal und Frikativ wird ein Plosiv eingeschoben. Außerdem wird aus `/n/` ein bilabiales `[m]`.", "36–38", r=2)
E.F("05", 3, "In schneller Rede wird „gehen“ zu `[geːn]`. Wie heißt dieser Prozess?",
    ["Synkope", "Apokope", "Epenthese", "Metathese", "Assimilation"],
    "Das Schwa im Wortinneren fällt weg. Die Apokope tilgt dagegen am Wortende.", 34)
E.F("06", 3, "„leben“ wird oft `[leːbm̩]` gesprochen. Was ist mit dem Nasal passiert?",
    ["Er hat sich dem vorangehenden `[b]` angeglichen (progressive Assimilation).", "Er hat sich dem folgenden Laut angeglichen (regressive Assimilation).",
     "Er wurde eingefügt (Epenthese).", "Er hat mit dem `[b]` den Platz getauscht (Metathese).", "Er wurde stimmlos (Auslautverhärtung)."],
    "Das `/n/` wird nach dem bilabialen `[b]` selbst bilabial. Die Angleichung geht vom vorangehenden Laut aus.", 38)
E.F("07", 3, "In welchen Wörtern wirkt die Auslautverhärtung?",
    ["Weg", "Hund", "doof", "Hunde", "Nässe", "Mäuse"],
    "Weg `[veːk]`, Hund `[hʊnt]`, doof `[doːf]`. In Hunde und Mäuse steht der Laut im Silbenansatz und bleibt stimmhaft. Nässe hat ohnehin einen stimmlosen Frikativ.", "44–45", r=3)
E.F("08", 3, "„Weg“ wird `[veːk]` gesprochen, „Wege“ `[veːgə]`. Welches Phonem liegt dem letzten Laut von „Weg“ zugrunde?",
    ["`/g/`, weil nur die Auslautverhärtung aus stimmhaft stimmlos macht.", "`/k/`, weil man am Wortende `[k]` hört.", "`/g/`, weil das Wort mit g geschrieben wird.",
     "`/k/`, weil `[k]` zwischen Vokalen stimmhaft wird.", "`/x/`, weil der Laut velar ist."],
    "Zugrunde liegt die stimmhafte Variante. Die Schreibung ist kein Argument, und einen Prozess, der stimmlos zu stimmhaft macht, gibt es im Deutschen nicht.", 46)
E.F("09", 2, "Wie prüft man, ob `[n]` und `[l]` im Deutschen zwei Phoneme sind?",
    ["Man sucht ein Minimalpaar wie Wand – Wald.", "Man misst, ob sie akustisch verschieden sind.", "Man prüft, ob sie verschieden geschrieben werden.",
     "Man prüft, ob sie nie in derselben Umgebung stehen.", "Man zählt, wie häufig sie vorkommen."],
    "Entscheidend ist die Bedeutungsunterscheidung. Laute, die nie in derselben Umgebung stehen, wären dagegen Allophone.", 21)
E.F("10", 3, "Welche Beispiele zeigen eine Metathese?",
    ["Roland – Orlando", "brennen – engl. burn", "„Salagne“ für Lasagne", "wischiwaschi", "`[nɪç]` für nicht", "`[hants]` für Hans"],
    "Bei der Metathese werden Laute umgestellt. Wischiwaschi ist Dissimilation, `[nɪç]` Apokope und `[hants]` Epenthese.", "34–42", r=3)
E.F("11", 2, "Es heißt Mischmasch, Krimskrams und wischiwaschi, aber nicht *Mischmisch. Wie heißt dieses Phänomen?",
    ["Dissimilation", "Assimilation", "Metathese", "Elision", "Neutralisierung"],
    "Bei der Verdopplung wird der Vokal verändert, damit sich die Teile unterscheiden.", 40)
E.F("12", 3, "„Maus“ `[maʊs]` und „Mäuse“ `[mɔʏzə]`: Welche Aussagen treffen zu?",
    ["Zugrunde liegt das Phonem `/z/`.", "Das `[s]` in „Maus“ steht am Silbenrand.", "In „Mäuse“ steht der Frikativ im Silbenansatz.",
     "Zugrunde liegt `/s/`, das zwischen Vokalen stimmhaft wird.", "`[s]` und `[z]` sind hier freie Allophone."],
    "Die Lösung steht im Rückblick von Vorlesung 4: Zugrunde liegt jeweils `/z/`, das `[s]` entsteht durch Auslautverhärtung am Silbenrand.", "50 (Lösung in V4, F7)", r=3)
