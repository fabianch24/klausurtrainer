from hilfe import einheit

E = einheit("sb1", 3)

E.recap("""
### Klausurrelevant: Das musst du können
- **Lernen** definieren (überdauernde Änderung im Verhaltenspotenzial durch Erfahrung) und von Reifung, Fluktuation und Degeneration abgrenzen (F11).
- **Gedächtnisformen** (episodisch, semantisch, prozedural) an Beispielen erkennen (F15).
- **Mehr-Speicher-Modell**: Sensorisches Register, Arbeitsgedächtnis, Langzeitgedächtnis nach Zeit, Kapazität und Fokus unterscheiden (F20–36).
- **Cognitive Load** (Sweller): was die Belastung steuert, reduziert und verstärkt (F27).
- **Aktive Informationsverarbeitung**: Aufmerksamkeit, Lernstrategien (Wiederholen, Organisieren, Elaborieren) bewerten, **Metakognition** (Planung, Überwachung, Bewertung, Regulation) (F39–53).

### Was ist Lernen?
- Lernen ist ein Prozess, bei dem es zu **überdauernden Änderungen im Verhaltenspotenzial als Folge von Erfahrungen** kommt (Hasselhorn & Gold, 2022, S. 35; F11).
- Abgrenzen von **Fluktuation** (kurzfristige Schwankung) und von **Reifung oder Degeneration** (nicht durch Erfahrung). Das Gelernte muss nicht immer im Verhalten sichtbar sein (F11).

### Gedächtnisformen
:::baum Explizites und implizites Gedächtnis (F15–17)
Gedächtnis
  Explizit (deklarativ) :: „Wissen, dass“, sprachlich mitteilbar
    Episodisch :: Ereignisse mit Kontext, z. B. letzter Urlaub
    Semantisch :: Fakten und Regeln ohne Lernkontext, z. B. H₂O = Wasser
  Implizit (nicht-deklarativ) :: „Wissen, wie“
    Prozedural :: Fertigkeiten und Routinen, z. B. Lesen, Radfahren
    Perzeptuell :: Wiedererkennen und Einordnen von Strukturen
:::

### Mehr-Speicher-Modell
:::kette Mehr-Speicher-Modell nach Atkinson & Shiffrin (1968) mit den Phasen der Verarbeitung (F20, F36)
Sensorisches Gedächtnis :: Ikon und Echo
-> Aufmerksamkeit, Selegieren
Arbeitsgedächtnis :: aktive Verarbeitung
-> Integrieren, Speichern
Langzeitgedächtnis :: Abruf zurück ins Arbeitsgedächtnis
:::

:::matrix Merkmale der drei Speicher (F34)
 | Kapazität | Dauer
Sensorisches Register | groß, dem Reiz ähnlich | sehr kurz, unter 5 s
Arbeitsgedächtnis | klein, ca. 7 ± 2 Einheiten | kurz, ca. 30–60 s
Langzeitgedächtnis | praktisch unbegrenzt | bis zu vielen Jahren
:::

- Das Arbeitsgedächtnis ist begrenzt in **Zeit, Kapazität und Fokus**. Ablenkungen und aufgabenirrelevante Informationen kosten Kapazität (F25).
- Im Langzeitgedächtnis liegt Wissen als **semantisches Netzwerk** aus Knoten und Verbindungen (F31). Gut erinnert wird, was **eingebettet** (verknüpft, reorganisiert) und **häufig abgerufen** wird (F33).

### Cognitive Load (Sweller et al., 2011)
:::vergleich Drei Arten kognitiver Belastung und was guter Unterricht tut (F27–28)
# Intrinsisch
- kommt aus der Komplexität des Inhalts
- **steuern**: Vorwissen aufbauen, in Teilschritte zerlegen
# Extrinsisch
- kommt aus Ablenkung, schlechten Erklärungen, irrelevanten Infos
- **reduzieren**
# Lernrelevant
- kommt aus der Denkarbeit zum Verstehen
- **verstärken**: eigene Wiedergabe, Lösungswege vergleichen
:::

### Aktive Informationsverarbeitung
- **Aufmerksamkeit** hängt ab von Vorwissen, Interesse und Motivation und **Bedeutsamkeit** (Cocktailparty-Phänomen) (F39).
- **Lernstrategien** setzen beim Auswählen, Verstehen und Einprägen an (F43):

| Strategie | Was man tut | Bewertung |
|---|---|---|
| **Wiederholen** | mehrmals wiederholen, besser verteilt | erste Strategie von Kindern, relativ ineffektiv |
| **Organisieren** | ordnen, gruppieren, Oberbegriffe, Mindmap | effektiv, wenn eine Struktur herzustellen ist |
| **Elaborieren** | an Vorwissen anknüpfen, Beispiele, sich selbst fragen | am besten für langfristiges Lernen, aber am anstrengendsten |

- **Metakognition** ist „Kognition über Kognition“: **Planung, Überwachung, Bewertung und Regulation** des eigenen Lernens. Deklarativ: Strategien kennen, prozedural: sie anwenden. Metakognitives Wissen **kann vermittelt werden** (F47–48).
- Nach Renkl (2020) eher im **Arbeitsgedächtnis**: Selegieren, Interpretieren, Organisieren. Eher im **Langzeitgedächtnis**: Elaborieren, Stärken, Generieren (F53).
- **Abruf fördern**: an Vorwissen anknüpfen, bis zur Beherrschung und darüber hinaus lernen (Mastery Learning, Überlernen), häufig anwenden, Abrufhinweise geben (F51).
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Wie definieren Hasselhorn und Gold (2022) **Lernen**?", "Als Prozess, bei dem es zu überdauernden Änderungen im Verhaltenspotenzial als Folge von Erfahrungen kommt.", 11)
E.K("k02", "Wovon muss man Lernen abgrenzen?", "Von Fluktuation (kurzfristige Schwankungen) und von Reifung oder Degeneration (Veränderungen ohne Erfahrung).", 11)
E.K("k07", "Was unterscheidet deklaratives und nicht-deklaratives Gedächtnis?", "Deklarativ (explizit): Wissen, dass X, sprachlich mitteilbar (episodisch, semantisch). Nicht-deklarativ (implizit): Wissen, wie man X tut (prozedural, perzeptuell).", "15–17")
E.K("k03", "**Episodisches** Gedächtnis", "Ereignisse mit ihren Umständen, autobiografisch (z. B. der letzte Urlaub)", 16, paar=("episodisch", "Ereignisse mit Kontext"))
E.K("k04", "**Semantisches** Gedächtnis", "Fakten, Regeln und Tatsachen, meist ohne Bezug zur Lerngeschichte", 16, paar=("semantisch", "Fakten ohne Lernkontext"))
E.K("k05", "**Prozedurales** Gedächtnis", "Fertigkeiten, Routinen, Handlungsabläufe (z. B. Lesen, Radfahren, Tanzen)", 17, paar=("prozedural", "Fertigkeiten und Routinen"))
E.K("k06", "**Perzeptuelles** Gedächtnis", "Wiedererkennen und Einordnen von Strukturen", 17, paar=("perzeptuell", "Wiedererkennen von Strukturen"))
E.K("k08", "Welche drei Speicher unterscheidet das Mehr-Speicher-Modell (Atkinson & Shiffrin, 1968)?", "Sensorisches Gedächtnis (Register), Arbeitsgedächtnis, Langzeitgedächtnis.", 20)
E.K("k09", "Was leistet das **sensorische Gedächtnis**?", "Es hält den Reiz sehr kurz fest (unter 5 s), optisch als Ikon, akustisch als Echo. So hat die Wahrnehmung Zeit, sich zu bilden.", "21, 34")
E.K("k10", "Was kennzeichnet das **Arbeitsgedächtnis**?", "Zentrale der Informationsverarbeitung: verarbeitet und bewertet aktiv. Etwa 30–60 Sekunden, etwa 7 ± 2 Einheiten.", 23)
E.K("k11", "In welcher dreifachen Hinsicht ist das Arbeitsgedächtnis begrenzt?", "Zeit (wenige Sekunden), Kapazität (meist sieben Einheiten, Miller 1956), Fokus (Aufmerksamkeit meist nur auf eine Sache).", 25)
E.K("k12", "Was kennzeichnet das **Langzeitgedächtnis**?", "Dauer bis zu vielen Jahren, praktisch unbegrenzte Kapazität, alle Arten von Inhalten. Bewusst über das Arbeitsgedächtnis aktivierbar, unbewusst über Wahrnehmung und Motorik.", 30)
E.K("k13", "Was ist ein **semantisches Netzwerk**?", "Die Darstellung von Wissen im Langzeitgedächtnis als Knoten (Konzepte) und Verbindungen zwischen ihnen.", 31)
E.K("k14", "Was entscheidet darüber, wie gut etwas im Langzeitgedächtnis erinnert wird?", "Die Einbettung (verknüpfen, reorganisieren) und die Häufigkeit des Abrufs (oft abrufen, Abrufhilfen).", 33)
E.K("k15", "**Intrinsische** Belastung", "entsteht durch die Komplexität des Inhalts", 27, paar=("intrinsische Belastung", "Komplexität des Inhalts"))
E.K("k16", "**Extrinsische** Belastung", "entsteht durch unnötige Ablenkung und schlechte Darstellung", 27, paar=("extrinsische Belastung", "unnötige Ablenkung"))
E.K("k17", "**Lernrelevante** Belastung (germane load)", "entsteht durch die Denkarbeit zum Verstehen und Integrieren", 27, paar=("lernrelevante Belastung", "Denkarbeit zum Verstehen"))
E.K("k18", "Wie geht guter Unterricht mit den drei Arten kognitiver Belastung (Cognitive Load) um?", "Intrinsische steuern (Vorwissen aufbauen, in Teilschritte zerlegen), extrinsische reduzieren (Ablenkungen vermeiden), lernrelevante verstärken (eigene Wiedergabe, Lösungswege vergleichen).", 28)
E.K("k24", "Welche Prozesse laufen nach Renkl (2020) eher im Arbeitsgedächtnis, welche eher im Langzeitgedächtnis ab?", "Arbeitsgedächtnis: Selegieren, Interpretieren, Organisieren. Langzeitgedächtnis: Elaborieren, Stärken, Generieren.", 53)
E.K("k20", "Lernstrategie **Wiederholen**", "mehrmals wiederholen; erste Strategie von Kindern, relativ ineffektiv", 44, paar=("Wiederholen", "oft durchgehen, relativ ineffektiv"))
E.K("k21", "Lernstrategie **Organisieren**", "ordnen, gruppieren, Oberbegriffe bilden, Mindmap", 45, paar=("Organisieren", "ordnen und gruppieren"))
E.K("k22", "Lernstrategie **Elaborieren**", "tief verarbeiten, an Vorwissen anknüpfen, Beispiele, sich selbst Fragen stellen", 46, paar=("Elaborieren", "an Vorwissen anknüpfen"))
E.K("k23", "Was ist **Metakognition**?", "Kognition über Kognition: Planung, Überwachung, Bewertung und Regulation des eigenen Lernens. Deklarativ (Strategien kennen) und prozedural (anwenden).", 47)
E.K("k19", "Wovon hängt Aufmerksamkeit ab?", "Von Vorwissen, Interesse und Motivation sowie Bedeutsamkeit (Cocktailparty-Phänomen).", 39)
E.K("k25", "Wodurch lässt sich der **Abruf** fördern?", "Verknüpfung mit Vorwissen, Lernen bis zur Beherrschung und darüber hinaus (Überlernen), häufige Anwendung, Abrufhinweise (cues).", 51)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Das Produkt des Lernens muss nicht immer im Verhalten sichtbar sein.", True,
    "Lernen verändert das Verhaltenspotenzial, nicht unbedingt das gezeigte Verhalten.", 11)
E.A("a02", "Das Kurzzeitgedächtnis umfasst nach Atkinson und Shiffrin (1968) alles, was das sensorische Gedächtnis aufnimmt.", False,
    "Nur was beachtet und ausgewählt wird, gelangt ins Arbeitsgedächtnis. Der Rest wird vergessen (Selbsttest Thema 2).", 20)
E.A("a03", "Passendes Vorwissen erleichtert die Speicherung neuer Informationen.", True,
    "Informationen, die mit anderen verknüpft werden, werden besser erinnert (Selbsttest Thema 2).", 33)
E.A("a04", "Semantisches Wissen ist meist eng an die Situation gebunden, in der es gelernt wurde.", False,
    "Semantisches Wissen ist kontextarm. Den Lernkontext enthält das episodische Gedächtnis.", 16)
E.A("a05", "Das Arbeitsgedächtnis kann Informationen ohne Wiederholung etwa 30 bis 60 Sekunden halten.", True,
    "So nennt es die Vorlesung, bei einer Kapazität von etwa 7 ± 2 Einheiten.", 23)
E.A("a06", "Höhere lernrelevante Belastung geht mit geringerem Lernerfolg einher.", False,
    "Umgekehrt: Lernrelevante Belastung ist die Denkarbeit, die zum Verstehen führt. Sie soll verstärkt werden.", 27)
E.A("a07", "Guter Unterricht soll die extrinsische kognitive Belastung möglichst verringern.", True,
    "Sie entsteht durch Ablenkungen, schlechte Erklärungen und irrelevante Informationen.", 28)
E.A("a08", "Wiederholen ist laut Vorlesung die wirksamste Strategie für langfristiges Lernen.", False,
    "Wiederholen gilt als relativ ineffektiv. Am wirksamsten für langfristiges Lernen ist das Elaborieren.", "44–46")
E.A("a09", "Elaborieren ist besonders wirksam, verlangt aber auch die meiste Anstrengung.", True,
    "So bewertet die Vorlesung das Elaborieren.", 46)
E.A("a10", "Metakognitives Wissen ist eine stabile Begabung und lässt sich kaum vermitteln.", False,
    "Metakognitives Wissen kann vermittelt werden. Gutes metakognitives Wissen geht mit besseren Leistungen einher.", 48)
E.A("a11", "Elaborieren und Generieren finden eher im Langzeitgedächtnis statt, Selegieren eher im Arbeitsgedächtnis.", True,
    "So ordnet Renkl (2020) die Prozesse zu (Selbsttest Thema 2).", 53)
E.A("a12", "Das Langzeitgedächtnis lässt sich nur bewusst über das Arbeitsgedächtnis aktivieren.", False,
    "Es ist auch unbewusst über Wahrnehmung und Motorik aktivierbar (implizites Gedächtnis).", 30)
E.A("a13", "Organisieren durch Mindmaps lohnt sich vor allem, wenn nur einzelne Fakten aufzulisten sind.", False,
    "Organisieren ist effektiv, wenn eine Struktur herzustellen ist, die mehr ist als eine Liste einzelner Fakten.", 45)
E.A("a14", "Lernstoff über die Beherrschung hinaus zu lernen („Überlernen“) fördert den späteren Abruf.", True,
    "Mastery Learning und Überlernen gehören zu den Wegen, den Abruf zu fördern.", 51)

# ---------------------------------------------------------------- Fragen
E.F("01", 2, "Welche der folgenden Veränderungen ist nach Hasselhorn und Gold (2022) Lernen?",
    ["Jana kann nach einem Ferienkurs dauerhaft schwimmen, auch wenn sie es gerade nicht zeigt.",
     "Ein Kleinkind beginnt mit etwa einem Jahr zu laufen, weil seine Muskulatur gereift ist.",
     "Tom löst morgens vor Müdigkeit weniger Aufgaben als am Nachmittag desselben Tages.",
     "Eine ältere Lehrerin sieht ohne Brille kleine Schrift an der Tafel schlechter als früher.",
     "Ein Kind rechnet nach einem süßen Getränk für eine halbe Stunde etwas schneller."],
    "Lernen ist eine überdauernde Änderung des Verhaltenspotenzials durch Erfahrung. Reifung, Degeneration und kurzfristige Schwankungen (Fluktuation) sind kein Lernen.", 11)
E.F("02", 3, "Sandra fährt seit Jahren Auto. Kuppeln, Schalten und Blinken laufen inzwischen ab, ohne dass sie darüber nachdenkt. Welches Gedächtnis ist hier vor allem beteiligt?",
    ["Prozedurales Gedächtnis", "Episodisches Gedächtnis", "Semantisches Gedächtnis", "Perzeptuelles Gedächtnis", "Sensorisches Gedächtnis"],
    "Automatisierte Fertigkeiten und Handlungsabläufe liegen im prozeduralen Gedächtnis („Wissen, wie“).", 17)
E.F("03", 3, "Pierre erinnert sich genau an seine erste Vorlesung: Es war heiß, der Saal war voll und er saß ganz hinten. Welches Gedächtnis ist beteiligt?",
    ["Episodisches Gedächtnis", "Semantisches Gedächtnis", "Prozedurales Gedächtnis", "Perzeptuelles Gedächtnis", "Arbeitsgedächtnis"],
    "Ein Ereignis mit seinen Umständen (Kontext) ist im episodischen Gedächtnis gespeichert. Das semantische Gedächtnis enthält Fakten ohne Lernkontext.", 16)
E.F("04", 1, "Welche Angabe zum Arbeitsgedächtnis entspricht der Vorlesung?",
    ["Etwa 7 ± 2 Einheiten für etwa 30 bis 60 Sekunden",
     "Etwa 7 ± 2 Einheiten für mehrere Stunden",
     "Praktisch unbegrenzte Kapazität für etwa 30 bis 60 Sekunden",
     "Etwa 3 ± 1 Einheiten für weniger als eine Sekunde",
     "Große Kapazität, dem Reiz ähnlich, unter 5 Sekunden"],
    "Das Arbeitsgedächtnis ist klein (ca. 7 ± 2 Einheiten) und kurz (ca. 30–60 s). Groß und unter 5 Sekunden beschreibt das sensorische Register.", "23, 34")
E.F("05", 3, "Ein Arbeitsblatt zur Uhrzeit ist voller bunter Bilder, Randwitze und Zusatzinfos, die mit der Aufgabe nichts zu tun haben. Welche Belastung erhöht das, und was sollte die Lehrkraft tun?",
    ["Extrinsische Belastung, die sie reduzieren sollte",
     "Intrinsische Belastung, die sie reduzieren sollte",
     "Lernrelevante Belastung, die sie reduzieren sollte",
     "Extrinsische Belastung, die sie verstärken sollte",
     "Lernrelevante Belastung, die sie verstärken sollte"],
    "Irrelevante Informationen erzeugen extrinsische Belastung und kosten Kapazität. Sie soll reduziert werden. Lernrelevante Belastung soll dagegen verstärkt werden.", "27–28")
E.F("06", 3, "Herr Kaya lässt die Kinder zwei Rechenwege vergleichen und das Ergebnis in eigenen Worten erklären. Welche Form der kognitiven Belastung steuert er damit?",
    ["Er verstärkt die lernrelevante Belastung.",
     "Er reduziert die lernrelevante Belastung.",
     "Er reduziert die intrinsische Belastung.",
     "Er verstärkt die extrinsische Belastung.",
     "Er reduziert die extrinsische Belastung."],
    "Eigene Wiedergabe und der Vergleich von Lösungswegen sind die Beispiele der Vorlesung dafür, lernrelevante Belastung zu verstärken.", 28)
E.F("07", 3, "Lisa will sich die Photosynthese für die Klausur langfristig merken. Sie überlegt, wo ihr der Vorgang im Alltag begegnet, und stellt sich selbst Warum-Fragen. Welche Lernstrategie nutzt sie?",
    ["Elaborieren", "Wiederholen", "Organisieren", "Selegieren", "Stärken"],
    "Bezüge zum Vorwissen herstellen und sich selbst Fragen stellen ist Elaborieren, die wirksamste Strategie für langfristiges Lernen.", 46)
E.F("08", 3, "Vor dem Lernen plant Emre, welche Aufgaben er schafft. Unterwegs prüft er, ob er noch alles versteht, und wechselt die Strategie, wenn nicht. Was zeigt Emre damit?",
    ["Metakognition", "Elaboration", "Organisation", "Selektive Aufmerksamkeit", "Überlernen"],
    "Planen, Überwachen, Bewerten und Regulieren des eigenen Lernens ist Metakognition, also Kognition über Kognition.", 47)
E.F("09", 2, "Welche Aussage zur Metakognition trifft laut Vorlesung zu?",
    ["Metakognitives Wissen kann Schülerinnen und Schülern vermittelt werden.",
     "Metakognition meint das Wiederholen von Lernstoff im Arbeitsgedächtnis.",
     "Metakognitives Wissen hängt nicht mit der Lernleistung zusammen.",
     "Metakognition ist bei allen Kindern einer Altersstufe gleich ausgeprägt.",
     "Metakognition betrifft nur das Wissen über Strategien, nicht deren Anwendung."],
    "Metakognitives Wissen ist vermittelbar und geht mit besseren Leistungen einher. Es gibt individuelle und Entwicklungsunterschiede, und es umfasst Kennen (deklarativ) und Anwenden (prozedural).", "47–48")
E.F("10", 3, "Peter unterhält sich auf einer lauten Party. Am Nebentisch fällt sein Name, und er hört sofort hin. Wie erklärt die Vorlesung das?",
    ["Der Name ist bedeutsam und gelangt deshalb aus dem sensorischen Gedächtnis ins Arbeitsgedächtnis.",
     "Der Name ist im prozeduralen Gedächtnis gespeichert und wird deshalb automatisch ausgeführt.",
     "Alles, was das sensorische Gedächtnis aufnimmt, gelangt ohnehin ins Arbeitsgedächtnis.",
     "Der Name gelangt direkt ins Langzeitgedächtnis, ohne das Arbeitsgedächtnis zu durchlaufen.",
     "Laute Umgebungen erhöhen die Kapazität des Arbeitsgedächtnisses für vertraute Wörter."],
    "Aufmerksamkeit hängt von Bedeutsamkeit ab (Cocktailparty-Phänomen). Nur Beachtetes gelangt ins Arbeitsgedächtnis.", "20, 39")
E.F("11", 3, "Marco stellt morgens den Code 7777 an seinem Fahrradschloss ein und weiß ihn am Abend noch, ohne ihn zwischendurch wiederholt zu haben. Wo ist der Code gespeichert?",
    ["Im Langzeitgedächtnis", "Im Arbeitsgedächtnis", "Im sensorischen Register", "Im perzeptuellen Gedächtnis", "Im prozeduralen Gedächtnis"],
    "Das Arbeitsgedächtnis hält Informationen nur etwa 30–60 Sekunden. Was nach Stunden noch da ist, liegt im Langzeitgedächtnis.", "23, 30")
E.F("12", 3, "Paula weiß, dass Oslo die Hauptstadt Norwegens ist. Wann und wo sie das gelernt hat, weiß sie nicht mehr. Welches Gedächtnis ist beteiligt?",
    ["Semantisches Gedächtnis", "Episodisches Gedächtnis", "Prozedurales Gedächtnis", "Perzeptuelles Gedächtnis", "Sensorisches Gedächtnis"],
    "Fakten ohne Bezug zur Lerngeschichte liegen im semantischen Gedächtnis. Das episodische Gedächtnis speichert gerade den Kontext.", "15–16")
E.F("13", 3, "Bruchrechnen fällt vielen Kindern schwer, weil viele Elemente zusammenhängen. Frau Lenz wiederholt deshalb zuerst die Grundlagen und zerlegt den Stoff in kleine Schritte. Was tut sie im Sinne der Cognitive Load Theory?",
    ["Sie steuert die intrinsische Belastung.",
     "Sie verstärkt die intrinsische Belastung.",
     "Sie reduziert die lernrelevante Belastung.",
     "Sie verstärkt die extrinsische Belastung.",
     "Sie erhöht die Kapazität des Arbeitsgedächtnisses."],
    "Die Komplexität des Inhalts erzeugt intrinsische Belastung. Vorwissen aufbauen und zerlegen sind die Beispiele der Vorlesung, sie zu steuern.", "27–28")
E.F("14", 2, "Ben ordnet seinen Lernstoff in einer Mindmap unter Oberbegriffen und verbindet verwandte Begriffe. Welche Lernstrategie nutzt er?",
    ["Organisieren", "Elaborieren", "Wiederholen", "Generieren", "Interpretieren"],
    "Ordnen, Gruppieren und Oberbegriffe bilden ist Organisieren. Beim Elaborieren knüpft man an das eigene Vorwissen an.", 45)
E.F("15", 2, "Tim liest seine Vokabeln zwanzigmal laut vor. Wie bewertet die Vorlesung diese Strategie?",
    ["Kinder nutzen sie als erste, sie ist aber relativ ineffektiv.",
     "Sie ist die wirksamste Strategie für langfristiges Lernen.",
     "Sie ist nur dann wirksam, wenn eine Struktur herzustellen ist.",
     "Sie ist besonders anstrengend und deshalb besonders nachhaltig.",
     "Sie wirkt erst, wenn sie ohne Pausen am Stück durchgeführt wird."],
    "Wiederholen ist die erste Strategie, die Kinder anwenden, aber relativ ineffektiv. Wenn schon, dann verteilt und mit Pausen.", 44)
E.F("16", 2, "Welcher Prozess der Informationsverarbeitung findet nach Renkl (2020) eher im Arbeitsgedächtnis statt?",
    ["Selegieren", "Elaborieren", "Generieren", "Stärken", "Überlernen"],
    "Selegieren, Interpretieren und Organisieren finden eher im Arbeitsgedächtnis statt, Elaborieren, Stärken und Generieren eher im Langzeitgedächtnis.", 53)
E.F("17", 2, "Eine Lehrerin will, dass ihre Klasse ein Thema auch nach den Ferien noch abrufen kann. Was empfiehlt die Vorlesung dafür?",
    ["Den Stoff bis zur Beherrschung und darüber hinaus üben und häufig anwenden",
     "Den Stoff einmal sehr gründlich lesen lassen und danach nicht mehr anfassen",
     "Den Stoff bewusst ohne Bezug zum Vorwissen lernen, damit nichts verwechselt wird",
     "Abrufhinweise vermeiden, damit die Kinder nicht von ihnen abhängig werden",
     "Den Stoff in einer einzigen langen Sitzung ohne Pausen wiederholen"],
    "Den Abruf fördern: Vorwissen verknüpfen, Mastery Learning und Überlernen, häufige Anwendung und Abrufhinweise.", 51)

# ---------------------------------------------------------------- Reihenfolgen
E.R("r01", "Bringe die Speicher des Mehr-Speicher-Modells in die Reihenfolge, in der eine Information sie durchläuft.",
    ["Sensorisches Gedächtnis", "Arbeitsgedächtnis", "Langzeitgedächtnis"],
    "Aus dem sensorischen Register gelangt nur Beachtetes ins Arbeitsgedächtnis und von dort durch Integrieren und Speichern ins Langzeitgedächtnis (Atkinson & Shiffrin, 1968).", 20)
