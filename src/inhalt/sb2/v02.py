from hilfe import einheit

E = einheit("sb2", 2)

E.recap("""
### Klausurrelevant: Das musst du können
- **Bildungssystem** definieren (Gefüge aller Bildungsinstitutionen eines Staates, Mehrebenensystem) (F7).
- Die **drei Dimensionen** des Vergleichs: Enrollment, Bildungsausgaben, Bildungsorganisation (Governance) (F8, F54).
- **Bildungsexpansion**: Primar im 19., Sekundar im 20. Jh., Hochschulen in der 2. Hälfte des 20. Jh.; Tertiarisierung; duale Ausbildung (F18).
- **Bildungsausgaben**: öffentlich vs. privat, wo private Ausgaben anfallen (F20–29).
- **Governance**: Tracking (je früher, desto größer der Einfluss des Elternhauses), Dezentralisierung, Föderalismus, Schulautonomie, Privatisierung (F31–46).
- **Governance** heißt Steuerung und Regelung (frz. *gouverner*, lat. *gubernare*) und ergänzt den Begriff des Regierens (F31).
- **Deutschland im Vergleich**: sehr frühes Tracking, Bildungsföderalismus (F47–53).

### Was ist ein Bildungssystem?
- Das **Gefüge aller Bildungsinstitutionen in einem Staat**: frühkindliche Bildung, Primar- und Sekundarschulen, Hochschulen und Fachhochschulen, berufliche Bildung, Weiter- und Erwachsenenbildung (F7).
- In **Mehrebenensystemen** ist das komplexer: Hat Deutschland ein Bildungssystem oder 16? (F7)
- Verglichen wird hier nach **drei Dimensionen** (F8): **Enrollment** (Bildungsexpansion), **Bildungsausgaben**, **Bildungsorganisation (Governance)**. Weitere wären etwa Qualität, Curricula, Lehrerschaft (F54).

### 1. Enrollment: Bildungsexpansion
:::zeit Weltweiter Trend: kontinuierliche Expansion und Höherqualifizierung (F18)
19. Jh. :: Expansion der Primarschulen
20. Jh. :: Expansion der Sekundarschulen
2. Hälfte 20. Jh. :: Expansion der Hochschulen (Vorreiter USA, G.I. Bill)
heute :: Tertiarisierung, häufigster Abschluss ist aber noch die Sekundarschule
:::
- Parallel dazu wandelt sich der Arbeitsmarkt zur **Wissens- und Dienstleistungsgesellschaft** (F18).
- Kontinentaleuropa (z. B. Deutschland) expandierte bei Hochschulen **relativ spät**. Berufliche Bildung ist dort stark, eine **duale Ausbildung** gibt es in Deutschland, Dänemark, Österreich, der Schweiz und den Niederlanden (F18).

### 2. Bildungsausgaben
- Vorteile: einfach vergleichbar, Daten verfügbar. Nachteile: Was sagen Ausgaben allein? Mehr Geld heißt nicht automatisch bessere Bildung (F20).
- **Öffentliche Ausgaben sind überall höher als private**. Private Ausgaben vor allem bei **tertiärer und frühkindlicher** Bildung, vor allem in angelsächsischen Ländern, Asien und Lateinamerika (F29).
- (Fast) alle Länder geben **mehr für Renten als für Bildung** aus (F29).

:::matrix These von Heidenheimer (1973): Bildung oder Sozialpolitik? (F27)
 | Wohlfahrtsstaat | Schwerpunkt
Angelsächsisch | liberal | Bildung > Sozialpolitik
Kontinentaleuropäisch | konservativ | Bildung < Sozialpolitik
Skandinavisch | sozialdemokratisch | Bildung und Sozialpolitik
:::
- Empirisch ist das Bild **weniger eindeutig**, als Heidenheimer erwartete (F29).

### 3. Governance: Wie wird Bildung gesteuert?
:::vergleich Drei Elemente der Bildungsorganisation (F31–42)
# Tracking
- Zuordnung zu Bildungsgängen nach Leistung
- Gegenbegriff: Gesamtschule
- **alle** Länder tracken, aber früh oder spät (10–16 Jahre)
# Privatisierung
- Bildung durch private statt öffentliche Anbieter
- Formen verschieden (NL: privat, aber staatlich reguliert)
# Mehrebenensystem
- Dezentralisierung, Föderalismus, Schulautonomie
- entscheidend: **wer** entscheidet
:::
- **Je früher das Tracking, desto größer der Einfluss des Elternhauses** und desto beständiger die Bildungsungleichheit. Privatisierung kann ähnlich wirken (Segmentierung nach Elternhaus) (F32, F37).
- **Dezentralisierung**: Macht wandert auf untere Ebenen. **Föderalismus**: in der Verfassung verankerte Dezentralisierung, meist zu Regionen. **Schulautonomie**: Selbststeuerung der Schulen (F42).

### Deutschland im Vergleich (F47–53)
- **Enrollment**: Primar- und Sekundarschule quasi universell (Schulpflicht). Tertiär traditionell Fokus auf beruflicher Bildung, heute Akademisierung, aber nur Mittelfeld.
- **Ausgaben**: fast nur öffentlich (Ausnahme berufliche Bildung), international **gering** (besonders tertiär), aber steigend. Sozialausgaben um ein Vielfaches höher. Bildungsbudget 2019: 15 % der öffentlichen Ausgaben.
- **Governance**: **sehr frühes Tracking**, unter 10 % in Gesamtschulen, wenige, aber zunehmend private Anbieter (ca. 9 % in freier Trägerschaft), **Bildungsföderalismus** („Bildung ist Ländersache“), zunehmende Schulautonomie. „Sonderfall Deutschland“?

:::zeit Hochschulzugang in Deutschland (F48)
1908 :: Frauen erhalten in Preußen das allgemeine Studienrecht
1930er :: Hochschulzugang begrenzt, besonders für Frauen
ab 1945 :: Neuordnung unter den Alliierten (entgeltfrei, „demokratisiert“)
ab 1969 :: Hochschulexpansion unter der sozial-liberalen Koalition: Öffnung, Chancengleichheit, Durchlässigkeit
:::
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Was ist ein **Bildungssystem**?", "Das Gefüge aller Bildungsinstitutionen in einem Staat, von der frühkindlichen Bildung bis zur Weiterbildung.", 7)
E.K("k02", "Nach welchen drei Dimensionen lassen sich Bildungssysteme vergleichen?", "1. Bildungsbeteiligung (Enrollment, Bildungsexpansion), 2. Bildungsausgaben, 3. Bildungsorganisation (Governance).", 8)
E.K("k10", "Was bedeutet **Governance**?", "Steuerung und Regelung (von frz. gouverner, lat. gubernare). Der Begriff ergänzt den des Regierens.", 31)
E.K("k11", "**Tracking**", "Zuordnung zu unterschiedlichen Bildungsgängen nach Leistung", 32, paar=("Tracking", "Zuordnung zu Schulzweigen"))
E.K("k12", "**Comprehensive schooling**", "Gesamt- oder Gemeinschaftsschulen, der Gegenbegriff zum Tracking", 32, paar=("comprehensive schooling", "Gesamtschule"))
E.K("k14", "**Privatisierung**", "Bildung wird vom privaten statt vom öffentlichen Sektor bereitgestellt", 37, paar=("Privatisierung", "private statt öffentliche Anbieter"))
E.K("k15", "**Dezentralisierung**", "Macht wird auf untere Ebenen übertragen (Staat → Land → Kommune → Schule)", 42, paar=("Dezentralisierung", "Macht wandert nach unten"))
E.K("k16", "**Föderalismus**", "in der Verfassung verankerte Dezentralisierung, meist zu Regionen", 42, paar=("Föderalismus", "Dezentralisierung in der Verfassung"))
E.K("k17", "**Schulautonomie**", "Selbststeuerung der einzelnen Schulen", 42, paar=("Schulautonomie", "Schulen steuern sich selbst"))
E.K("k18", "Was ist ein **Mehrebenensystem**?", "Nationale Ebene plus substaatliche (Länder, Kommunen, Schulbezirke) und supranationale Ebenen (z. B. EU).", 42)
E.K("k13", "Warum ist der Zeitpunkt des Trackings wichtig?", "Je früher getrackt wird, desto größer ist der Einfluss des Elternhauses und desto beständiger die Bildungsungleichheit.", 32)
E.K("k05", "Bildungssysteme lassen sich über ihre Ausgaben vergleichen. Was spricht für solche Ausgabendaten, was dagegen?", "Vorteile: einfach vergleichbar, Daten verfügbar (zum Beispiel bei der OECD, der Organisation für wirtschaftliche Zusammenarbeit und Entwicklung, und bei der Weltbank). Nachteile: Ausgaben allein sagen wenig, sie schwanken aus vielen Gründen, mehr Geld heißt nicht automatisch bessere Bildung.", 20)
E.K("k07", "These von Heidenheimer (1973): Welche Länder sind **liberale** Wohlfahrtsstaaten, und worauf setzen sie, auf Bildung oder auf Sozialpolitik?", "Angelsächsische Länder. Sie setzen stärker auf Bildung als auf Sozialpolitik (Bildung > Sozialpolitik).", 27, paar=("liberal (angelsächsisch)", "mehr Bildung als Sozialpolitik"))
E.K("k08", "These von Heidenheimer (1973): Welche Länder sind **konservative** Wohlfahrtsstaaten, und worauf setzen sie, auf Bildung oder auf Sozialpolitik?", "Kontinentaleuropäische Länder. Sie setzen stärker auf Sozialpolitik als auf Bildung (Bildung < Sozialpolitik).", 27, paar=("konservativ (kontinental)", "mehr Sozialpolitik als Bildung"))
E.K("k09", "These von Heidenheimer (1973): Welche Länder sind **sozialdemokratische** Wohlfahrtsstaaten, und worauf setzen sie, auf Bildung oder auf Sozialpolitik?", "Skandinavische Länder. Sie setzen auf beides, Bildung und Sozialpolitik.", 27, paar=("sozialdemokratisch (skandinavisch)", "Bildung und Sozialpolitik"))
E.K("k03", "In welcher Reihenfolge expandierten die Bildungsstufen weltweit?", "Primarschulen vor allem im 19. Jh., Sekundarschulen im 20. Jh., Hochschulen in der 2. Hälfte des 20. Jh. Heute: Tertiarisierung.", 18)
E.K("k04", "Wo gibt es eine **duale Ausbildung**?", "In Deutschland, Dänemark, Österreich, der Schweiz und den Niederlanden.", 18)
E.K("k06", "Wo fallen private Bildungsausgaben vor allem an?", "Bei tertiärer und frühkindlicher Bildung, vor allem in angelsächsischen Ländern, Asien und Lateinamerika.", 29)
E.K("k21", "Wie steht Deutschland bei den Bildungsausgaben da?", "Fast nur öffentliche Ausgaben, international gering (besonders tertiär), aber steigend. Sozialausgaben um ein Vielfaches höher. Bildungsbudget 2019: 15 % der öffentlichen Ausgaben.", "50–52")
E.K("k19", "Wie viele Schülerinnen und Schüler besuchen in Deutschland Schulen in freier Trägerschaft?", "Etwa 9 %. Historisch waren es wenige, die Zahl steigt.", 46)
E.K("k20", "Wie ist das deutsche Bildungssystem bei der Governance aufgestellt?", "Sehr frühes Tracking (unter 10 % in Gesamtschulen), wenige private Anbieter, Bildungsföderalismus („Bildung ist Ländersache“), zunehmende Schulautonomie.", 53)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Die Expansion der Primarschulen fand vor allem im 19. Jahrhundert statt.", True,
    "Sekundarschulen folgten im 20. Jahrhundert, Hochschulen vor allem in der zweiten Hälfte des 20. Jahrhunderts.", 18)
E.A("a02", "Der häufigste Bildungsabschluss ist heute weltweit bereits ein Hochschulabschluss.", False,
    "Häufigster Abschluss ist immer noch die Sekundarschule. Aktuell ist von „Tertiarisierung“ die Rede.", 18)
E.A("a03", "Bei der Hochschulexpansion war Deutschland ein Vorreiter.", False,
    "Vorreiter waren die USA (G.I. Bill), Nordeuropa ähnlich. Kontinentaleuropa kam relativ spät.", 18)
E.A("a04", "Öffentliche Bildungsausgaben sind in allen Ländern höher als private.", True,
    "Private Ausgaben spielen vor allem bei tertiärer und frühkindlicher Bildung eine Rolle.", 29)
E.A("a05", "Fast alle Länder geben mehr für Renten aus als für Bildung.", True,
    "Mit weiteren Sozialausgaben ist der Zusammenhang noch deutlicher.", 29)
E.A("a06", "Die Daten bestätigen Heidenheimers These (1973) eindeutig.", False,
    "Die Unterschiede zeigen sich, sind empirisch aber weniger eindeutig als erwartet.", 29)
E.A("a07", "Länder mit Gesamtschulsystem verzichten vollständig auf Tracking.", False,
    "Alle Länder nutzen Tracking, aber zu unterschiedlichen Zeitpunkten, früh oder spät.", 32)
E.A("a08", "Je früher getrackt wird, desto größer ist der Einfluss des Elternhauses auf den Bildungsweg.", True,
    "Frühes Tracking fördert die Beständigkeit von Bildungsungleichheit.", 32)
E.A("a09", "Föderalismus bezeichnet jede Übertragung von Macht auf eine untere Ebene.", False,
    "Das ist Dezentralisierung. Föderalismus ist die in der Verfassung verankerte Dezentralisierung, meist zu Regionen.", 42)
E.A("a10", "In Deutschland besuchen weniger als 10 % der Schülerinnen und Schüler eine Gesamtschule.", True,
    "Zusammen mit dem sehr frühen Tracking macht das Deutschland zu einem „Sonderfall“.", 53)
E.A("a11", "Deutschland hat im internationalen Vergleich besonders hohe private Bildungsausgaben.", False,
    "Öffentliche Ausgaben dominieren, private gibt es kaum (Ausnahme: berufliche Bildung).", 50)
E.A("a12", "Die Hochschulexpansion ab 1969 verfolgte die Ziele Öffnung, Chancengleichheit und Durchlässigkeit.", True,
    "Sie fand vor allem unter der sozial-liberalen Koalition statt.", 48)

# ---------------------------------------------------------------- Fragen
E.F("01", 1, "Welche Beschreibung entspricht der Definition eines Bildungssystems in der Vorlesung?",
    ["Das Gefüge aller Bildungsinstitutionen in einem Staat, von frühkindlicher Bildung bis Weiterbildung",
     "Die Gesamtheit der allgemeinbildenden Schulen eines Landes, ohne Hochschulen und Berufsbildung",
     "Die Gesamtheit der Lehrpläne und Bildungsstandards, die ein Staat für seine Schulen festlegt",
     "Die Gesamtheit der staatlich finanzierten Schulen, ohne private und betriebliche Angebote"],
    "Zum Bildungssystem gehören alle Bildungsinstitutionen, auch berufliche Bildung in Betrieben, Hochschulen und Weiterbildung.", 7)
E.F("02", 2, "Nach welchen drei Dimensionen vergleicht die Vorlesung Bildungssysteme?",
    ["Enrollment, Bildungsausgaben, Bildungsorganisation (Governance)",
     "Tracking, Privatisierung, Zuständigkeiten im Mehrebenensystem",
     "Bildungsausgaben, Schulqualität, Lehrerschaft",
     "Enrollment, Curricula, Lehrergehälter"],
    "Die drei Dimensionen sind Enrollment, Ausgaben und Governance. Tracking, Privatisierung und Mehrebenensystem sind Elemente der Governance. Qualität und Lehrerschaft nennt die Vorlesung als weitere Dimensionen.", "8, 31, 54")
E.F("03", 1, "Wann fand die Expansion der Sekundarschulen vor allem statt?",
    ["Im 20. Jahrhundert", "Im 19. Jahrhundert", "Im 18. Jahrhundert", "Erst seit dem Jahr 2000"],
    "Primarschulen expandierten vor allem im 19. Jahrhundert, Sekundarschulen im 20. Jahrhundert, Hochschulen in dessen zweiter Hälfte.", 18)
E.F("04", 3, "Ein Land gibt viel Geld für Renten und Sozialleistungen aus, aber vergleichsweise wenig für Bildung. Welchem Typ entspricht es nach Heidenheimer (1973) am ehesten?",
    ["Kontinentaleuropäischer, konservativer Wohlfahrtsstaat",
     "Angelsächsischer, liberaler Wohlfahrtsstaat",
     "Skandinavischer, sozialdemokratischer Wohlfahrtsstaat",
     "Wohlfahrtsstaat mit früher Hochschulexpansion wie die USA"],
    "Konservative Wohlfahrtsstaaten setzen mehr auf Sozialpolitik als auf Bildung. Liberale setzen mehr auf Bildung, sozialdemokratische auf beides.", 27)
E.F("05", 2, "Welche Aussage zu Bildungsausgaben trifft laut Vorlesung zu?",
    ["Öffentliche Bildungsausgaben sind in allen Ländern höher als private.",
     "Private Ausgaben fallen vor allem bei Primar- und Sekundarschulen an.",
     "Die meisten Länder geben mehr für Bildung aus als für Renten.",
     "Höhere Ausgaben führen nachweislich immer zu besserer Bildung."],
    "Öffentliche Ausgaben überwiegen überall. Private Ausgaben gibt es vor allem tertiär und frühkindlich, und fast alle Länder geben mehr für Renten aus.", "20, 29")
E.F("06", 2, "Welche Folge hat ein früher Zeitpunkt des Trackings laut Vorlesung?",
    ["Der Einfluss des Elternhauses wächst, und Bildungsungleichheit bleibt eher bestehen.",
     "Der Einfluss des Elternhauses sinkt, weil früh allein die Leistung entscheidet.",
     "Die Leistung spielt für die Zuordnung zu den Schulformen keine Rolle mehr.",
     "Die Länder verzichten später ganz auf eine Zuordnung zu Bildungsgängen."],
    "Je früher getrackt wird, desto größer ist der Einfluss des Elternhauses. Das fördert die Persistenz von Bildungsungleichheit.", 32)
E.F("07", 2, "Was versteht die Vorlesung unter Föderalismus?",
    ["In der Verfassung verankerte Dezentralisierung, meist zu Regionen",
     "Selbststeuerung der einzelnen Schulen bei Personal und Budget",
     "Übertragung von Entscheidungen auf supranationale Ebenen wie die EU",
     "Jede Übertragung von Macht vom Land auf die Kommunen"],
    "Föderalismus ist verfassungsrechtlich verankerte Dezentralisierung. Selbststeuerung der Schulen ist Schulautonomie, jede Machtverlagerung nach unten ist Dezentralisierung.", 42)
E.F("08", 2, "Welche Beschreibung trifft auf das deutsche Bildungssystem im internationalen Vergleich zu?",
    ["Sehr frühes Tracking, unter 10 % in Gesamtschulen, Bildung ist Ländersache",
     "Spätes Tracking, die meisten Kinder lernen bis Klasse 10 gemeinsam",
     "Hohe private Bildungsausgaben, vor allem durch Schulgebühren",
     "Überdurchschnittlich hohe Bildungsausgaben, vor allem für Hochschulen"],
    "Deutschland trackt sehr früh, hat wenige Gesamtschulen und einen Bildungsföderalismus. Die Ausgaben sind fast nur öffentlich und im Vergleich gering.", "50–53")
E.F("09", 1, "Wie viele Schülerinnen und Schüler besuchen in Deutschland ungefähr Schulen in freier Trägerschaft?",
    ["Etwa 9 %", "Etwa 1 %", "Etwa 25 %", "Etwa 50 %"],
    "Historisch waren es wenige, heute sind es etwa 9 %, mit steigender Tendenz.", 46)
E.F("10", 3, "Ein Bundesland erlaubt seinen Schulen, Personal auszuwählen und ihr Budget selbst zu verwalten. Welches Element der Bildungsgovernance wird gestärkt?",
    ["Schulautonomie", "Föderalismus", "Privatisierung", "Tracking"],
    "Selbststeuerung der Schulen ist Schulautonomie. Sie nimmt in vielen Ländern zu („catch-up“).", "42, 46")
E.F("11", 2, "Warum ist Privatisierung für die Frage der Bildungsgleichheit relevant?",
    ["Sie kann wie Tracking Schülerinnen und Schüler nach dem Hintergrund der Eltern trennen.",
     "Privatschulen nehmen vor allem Kinder aus benachteiligten Familien auf.",
     "Private Anbieter senken die öffentlichen Bildungsausgaben auf null.",
     "Privatschulen sind in den meisten Ländern gesetzlich verboten."],
    "Privatisierung hat ähnliche Effekte wie Tracking: Segmentierung, meist nach Elternhaus, und damit Bildungsungleichheit.", 37)
E.F("12", 3, "In Land A lernen alle Kinder bis Klasse 9 gemeinsam und werden dann verschiedenen Bildungsgängen zugeordnet. In Land B geschieht das nach Klasse 4. Welche Aussage trifft zu?",
    ["Beide Länder tracken, Land B allerdings deutlich früher.",
     "Nur Land B trackt, Land A hat ein Gesamtschulsystem ohne Tracking.",
     "Nur Land A trackt, denn Tracking beginnt erst nach der Sekundarstufe I.",
     "Keines der Länder trackt, solange alle Schulen staatlich sind."],
    "Alle Länder nutzen Tracking, aber zu verschiedenen Zeitpunkten (etwa 10 bis 16 Jahre). Entscheidend ist, wie früh.", "32, 46")
E.F("13", 2, "Unter welcher Regierung und mit welchen Zielen begann ab 1969 die Hochschulexpansion in Deutschland?",
    ["Sozial-liberale Koalition: Öffnung, Chancengleichheit, Durchlässigkeit",
     "Alliierte Militärregierung: Entnazifizierung und Gebührenfreiheit",
     "Große Koalition: Elitenbildung und internationale Spitzenforschung",
     "Preußische Regierung: allgemeines Studienrecht für Frauen"],
    "Die Expansion ab 1969 fand vor allem unter der sozial-liberalen Koalition statt. Die Neuordnung unter den Alliierten war ab 1945, das Frauenstudium in Preußen 1908.", 48)

# ---------------------------------------------------------------- Reihenfolgen
E.R("r01", "Bringe die Phasen der weltweiten Bildungsexpansion in die richtige Reihenfolge.",
    ["Primarschulen (19. Jh.)", "Sekundarschulen (20. Jh.)", "Hochschulen (2. Hälfte 20. Jh.)", "Tertiarisierung (heute)"],
    "Die Expansion verlief von unten nach oben durch die Bildungsstufen.", 18)
E.R("r02", "Ordne die Stationen des Hochschulzugangs in Deutschland zeitlich.",
    ["Studienrecht für Frauen in Preußen", "Begrenzter Zugang, besonders für Frauen", "Neuordnung unter den Alliierten", "Hochschulexpansion unter der sozial-liberalen Koalition"],
    "1908, ab 1930, ab 1945, ab 1969.", 48)

# --- Ergänzung 14.12.2026: mehr Prüfungsfragen ---
E.F("z10", 2, 'Welche drei Dimensionen sind beim Vergleich von Bildungssystemen in der Vorlesung zentral?', ['Enrollment (Bildungsexpansion), Bildungsausgaben, Bildungsorganisation (Governance)', 'Qualität, Curricula, Lehrerschaft', 'Lehrpläne, Noten, Abschlüsse', 'Schulform, Schulgeld, Schulweg'], 'Folie 8; Qualität, Curricula, Lehrerschaft wären weitere Dimensionen (F54).', 8)
E.F("z11", 2, 'Welche Aussage zur Bildungsexpansion stimmt?', ['Primarschulen expandierten vor allem im 19. Jh., Sekundarschulen im 20. Jh., Hochschulen in der 2. Hälfte des 20. Jh.', 'Hochschulen expandierten zuerst, Primarschulen zuletzt', 'Die Expansion fand überall gleichzeitig statt', 'Es gab nie eine Expansion'], 'Folie 18.', 18)
E.F("z12", 2, 'Welche Länder waren Vorreiter bei der Hochschulexpansion?', ['Die USA (G.I. Bill) und ähnlich Nordeuropa; Kontinentaleuropa wie Deutschland expandierte relativ spät', 'Deutschland und Österreich', 'Nur Japan', 'Alle Länder gleichzeitig'], 'Folie 18.', 18)
E.F("z13", 2, 'Was ist ein Nachteil, Bildungssysteme nur über Bildungsausgaben zu vergleichen?', ['Ausgaben allein sagen wenig aus; höhere Ausgaben bedeuten nicht automatisch bessere Bildung', 'Es gibt keine Daten', 'Ausgaben sind schwer vergleichbar, weil es keine Indikatoren gibt', 'Ausgaben sind immer identisch'], 'Folie 20: Vorteil: einfach vergleichbarer Indikator, Daten bei OECD, Weltbank, Unesco.', 20)
E.F("z14", 2, 'Was besagt die These von Heidenheimer (1973)?', ['Liberale Wohlfahrtsstaaten: Bildung > Sozialpolitik; konservative: Bildung < Sozialpolitik; sozialdemokratische: beides hoch', 'Alle Wohlfahrtsstaaten geben gleich viel aus', 'Konservative setzen auf Bildung statt Soziales', 'Liberale setzen nur auf Sozialpolitik'], 'Folie 27; empirisch weniger eindeutig als erwartet (F29).', 27)
E.F("z15", 2, 'Was ist School Tracking?', ['Die Zuordnung von Schüler:innen zu unterschiedlichen Bildungsgängen (nach Leistung o. a.), mit unterschiedlichen Schulen und Curricula', 'Die Anwesenheitskontrolle', 'Die Verfolgung von Schulwegen per GPS', 'Die Zusammenlegung aller Schulformen'], 'Folie 32: Gegenbegriff ist „comprehensive schooling“ (Gesamtschulen).', 32)
E.F("z16", 3, 'Warum ist der Zeitpunkt des Trackings wichtig?', ['Je früher getrackt wird, desto größer ist der Einfluss des Elternhauses und desto beständiger die Bildungsungleichheit', 'Früheres Tracking verringert die Ungleichheit', 'Der Zeitpunkt spielt keine Rolle', 'Spätes Tracking erhöht den Einfluss der Eltern'], 'Folie 32 (vgl. Becker in dieser Vorlesung).', 32)
E.F("z17", 2, 'Was ist Privatisierung im Bildungssystem?', ['Die Bereitstellung von Bildung durch den privaten statt den öffentlichen Sektor (z. B. Studiengebühren, private Schulen und Hochschulen)', 'Die Abschaffung der Schulpflicht', 'Der Verkauf von Schulgebäuden an den Bund', 'Die Einführung von Gesamtschulen'], 'Folie 37: ähnliche Effekte wie Tracking (Segmentierung nach Elternhintergrund).', 37)
E.F("z18", 2, 'Wie viele Schüler:innen besuchen in Deutschland heute etwa Schulen in freier Trägerschaft?', ['Etwa 9 %', 'Etwa 50 %', 'Etwa 1 %', 'Etwa 30 %'], 'Folie 46: Privatschulen spielen in den meisten Ländern eine marginale Rolle, aber mit steigenden Zahlen.', 46)
E.F("z19", 2, 'Was bedeutet Dezentralisierung, was Föderalismus und Schulautonomie?', ['Dezentralisierung: Macht geht auf untere Ebenen; Föderalismus: verfassungsrechtlich verankerte Dezentralisierung zu Regionen; Schulautonomie: Selbststeuerung der Schulen', 'Alle drei bedeuten Zentralisierung', 'Föderalismus ist die Macht der Schulen', 'Schulautonomie ist ein Schultyp'], 'Folie 42.', 42)
E.F("z20", 2, 'Was bedeutet Governance?', ['Steuerung und Regelung (von frz. gouverner, lat. gubernare); in Abgrenzung oder Ergänzung zum Regieren', 'Die Finanzierung von Schulen', 'Die Ausstattung von Klassenzimmern', 'Die Notengebung'], 'Folie 31.', 31)
E.F("z21", 2, 'Was gilt für das deutsche Bildungssystem beim Enrollment?', ['Quasi-universell für Primar- und Sekundarschulen (Schulpflicht); tertiär traditionell berufliche Bildung, Verschiebung zur Akademisierung, international im Mittelfeld', 'Hochschulzugang ist weltweit am höchsten', 'Es gibt keine Schulpflicht', 'Berufliche Bildung spielt keine Rolle'], 'Folie 47.', 47)
E.K("kz10", 'Tertiarisierung?', 'Zunehmende Bedeutung tertiärer Bildung (Hochschulen), obwohl der häufigste Abschluss noch die Sekundarschule ist.', 18)
E.K("kz11", 'Wo gibt es duale Ausbildung?', 'Deutschland, Dänemark, Österreich, Schweiz, Niederlande.', 18)
E.K("kz12", 'Heidenheimer: Wohlfahrtsstaatstypen?', 'Liberal (Bildung > Soziales), konservativ (Bildung < Soziales), sozialdemokratisch (beides).', 27)
E.K("kz13", 'Privatschulen in Deutschland?', 'Historisch wenige, heute etwa 9 % der Schüler:innen in freier Trägerschaft.', 46)
E.A("az10", 'Öffentliche Bildungsausgaben sind überall höher als private.', True, 'Folie 29.', 29)
E.A("az11", 'Private Bildungsausgaben fallen vor allem bei tertiärer und frühkindlicher Bildung an.', True, 'Folie 29.', 29)
E.A("az12", 'Frühes Tracking verringert den Einfluss des Elternhauses.', False, 'Es erhöht ihn (F32).', 32)
E.A("az13", 'Fast alle Länder geben mehr für Renten als für Bildung aus.', True, 'Folie 29.', 29)
