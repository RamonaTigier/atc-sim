# Änderungen

Versionen folgen dem Muster Major.Minor.Patch. Nach 0.3.0 erhöht jede neue Version wieder nur den Patch. Die Nummer steht in `atc-sim/package.json`.

## 0.3.12 (2026-12-30)

- Neu: Die Monitore nutzen die linke Seite in voller Höhe, Traffic hat dadurch viel mehr Platz. Das Fenster zum gewählten Flug beginnt rechts daneben. Sind alle Monitore ausgeschaltet, geht es wieder über die ganze Breite.
- Neu: Du wählst, in welchem Fach ein Streifen im Endanflug liegt, sobald die Piste für ihn reserviert ist: „In der Luft“ bis zum Aufsetzen (voreingestellt) oder schon „Piste“. Umschalten in den Optionen unter „Kontrollstreifen“ oder mit der Taste B. Es ändert sich nur die Anzeige.
- Vorbereitet für itch.io: Im Rahmen einer anderen Seite bewegen Pfeiltasten und Mausrad nicht mehr diese Seite. Verbietet der Browser dem Rahmen jeden Speicher, startet das Spiel trotzdem, merkt sich dann aber nichts.
- Die Spielstanddatei enthält jetzt auch den Filter im Offenen Sektor und das Fach im Endanflug.
- Neu: `npm run itch:test` prüft den fertigen Build aus `build:itch` unter Bedingungen von itch.io.
- Die ZIP für itch.io enthält immer nur die öffentlichen Flugplätze. `build:itch` bricht ab, falls doch ein anderer hineingerät.

## 0.3.11 (2026-12-30)

- Neu: Mönchengladbach (EDLN) mit Piste 13/31 und Niederrhein (EDLV) mit Piste 09/27, die ersten echten Plätze mit Turm. Du gibst Pushback, Rollen, Starts und Landungen frei. In Mönchengladbach mischen sich Turboprops mit Kleinflugzeugen, am Niederrhein kommen Ferienflieger dazu. Den Anflug lotst eine Stelle von außen. Beide haben Seed-Modus, eigene Szenarien, aktuelles Wetter und Umgebung aus OpenStreetMap. Kleinflugzeuge kommen dort im direkten Anflug, eine Platzrunde gibt es noch nicht. Parkpositionen, Lage und Höhe der Türme und Gebäudehöhen sind zum Teil geschätzt.
- Neu: Jeder echte Platz hat jetzt zehn feste Schichten, insgesamt 60. Dazu kommen wie bisher Seed-Modus und eigenes Szenario.
- Neu: Filter im Offenen Sektor: alle Schichten, noch kein S, noch kein A, noch kein B oder nur ungespielte. Die Wahl bleibt gemerkt.
- Neu: Wo ein Kleinflugzeug beteiligt ist, gilt an Plätzen mit Turm ein kleinerer Mindestabstand.
- Behoben (GitHub Nr. 54): Im Offenen Sektor fehlte den Flugplatzknöpfen der letzten Spalte der rechte Rand.
- Behoben (GitHub Nr. 55): Kontrollstreifen sind nur noch zwei Zeilen hoch: Kennzeichen und was der Flug gerade tut, mit neuen Zeichen für neun Flugphasen. Strecke, Transpondercode und alle Funksprüche stehen im Fenster unten.
- Behoben (GitHub Nr. 56): Der Knopf unter den Monitoren schaltet weiter wie die Taste V und nennt den nächsten Schritt.
- Behoben (GitHub Nr. 57): In Siegerland rollten Flugzeuge über das Gras und hielten weit vor der Markierung. Die Rollwege in Siegerland und Essen-Mülheim folgen jetzt der Karte, und gehalten wird an der Markierung. Laufende Schichten auf diesen beiden Plätzen lassen sich nicht fortsetzen, Bestwerte bleiben.
- Behoben (GitHub Nr. 58): Der Hinweis auf OpenStreetMap und das Wetter steht unten rechts im 3D-Bild.
- Behoben (GitHub Nr. 59): Namensschilder verschwinden nicht mehr halb hinter Wetterleiste, Funk oder PPR-Liste. Sie rücken an den Rand oder werden ausgeblendet.
- Behoben (GitHub Nr. 60): Beim Verfolgen beendet ein Klick neben ein Flugzeug die Auswahl nicht mehr. Der gewählte Streifen bleibt beim Wechsel in ein anderes Fach sichtbar. Hat ein verfolgtes Flugzeug den Sektor verlassen, verfolgt die Kamera das nächste, das du auswählst.
- Behoben (GitHub Nr. 61): In Essen-Mülheim berührte der Rollweg am Ostende nur eine Ecke der Piste. Der Belag schließt jetzt an allen echten Plätzen bis an die Piste an.
- Behoben: Startete ein Kleinflugzeug an einem Platz mit Turm im Endanflug durch, flog es mitunter geradeaus davon statt zurück zum Anflug.
- Rollende Flugzeuge lassen sich an engen Kreuzungen eher vorbei, und beim Pushback wartet, wer noch nicht losgerollt ist.
- Prüfungen: Türme in `airfield:test` mit je 60 Zufallsschichten, Rollwege in `ground:test` gegen die Karte statt gegen die eigenen Rollspuren, dazu Filter, Streifen, Schilder und Monitor-Knopf in den Browsertests.

## 0.3.10 (2026-12-30)

- Die Werkzeuge zum Erstellen neuer Flugplätze samt Profilen, Platzregeln und Tests gehören nicht mehr zu diesem Repository. Die Befehle `airport:*`, `sources:test` und `profile:test`, `create-airport-JSONs.ps1` und `Flugplatz-Profile.ps1` entfallen hier, ebenso die Flugplatzpunkte im Menü von `Start_ATC-Sim.ps1`. Kestrel, Kestrel Airpark, Schwarze Heide, Essen-Mülheim und Siegerland bleiben im Spiel.
- Neu: Das Spiel nimmt weitere Flugplätze aus `atc-sim-json/spiel/` neben dem Repository auf, falls der Ordner da ist. Ohne ihn baut und testet es wie bisher. `npm run build:public` und `npm run dev:public` lassen sie immer weg, die CI baut damit.
- Neu: `npm run public:check` bricht ab, wenn ein nicht freigegebener Platz, ein Profil, Rohdaten oder ein Schlüssel im Repository liegt. Die Prüfung läuft in `accept`, in jedem Build und als Hook vor dem Commit (`.githooks`).
- Neu: Die Credits nennen für jeden Flugplatz mit Kartendaten Quelle und Lizenz. Builds mit weiteren Plätzen legen deren Daten und Lizenz unter `airport-data/` ab.
- Lizenzhinweise klargestellt: Alle Flughafendateien mit Kartendaten stehen unter der ODbL, auch künftige.
- Auf niedrigen Bildschirmen bleibt der Startknopf auch bei mehr als vier Flugplätzen im Bild.

## 0.3.9 (2026-12-30)

- Neu: Flugplatz Essen-Mülheim (EDLE) mit Piste 06/24, Platzrunde nördlich der Piste, Info-Funk auf 119,755 MHz und 259 Gebäuden. Drei Schichten: morgens, zur Mittagszeit und am Abend.
- Neu: Flugplatz Siegerland (EDGS) mit Piste 13/31, Platzrunde südwestlich der Piste, Info-Funk auf 120,380 MHz, ATIS auf 128,705 MHz und 61 Gebäuden. Drei Schichten, eine davon auf Piste 13. Ultraleichte fliegen dort nicht, weil sie eine Genehmigung brauchen.
- Beide Plätze haben Seed-Modus, eigene Szenarien, aktuelles Wetter und Umgebung aus OpenStreetMap wie Schwarze Heide. Geschätzt oder berechnet sind Parkpositionen, Turm- und Gebäudehöhen, die Zeitfenster für angemeldete Landungen und in Siegerland die Höhe der Platzrunde.
- Neu: Hinweis in den Optionen unter „Ton“, wenn weniger als vier Stimmen in der Funksprache installiert sind. Die Anleitung dazu gibt es für Windows, macOS, Linux, Android und iPhone/iPad, das eigene System ist vorausgewählt.
- Neu: Drei Boxen im Hauptmenü: das nächste geplante Feature, die Neuigkeiten dieser Version und die bekannten Fehler, mit Verweisen zum Melden auf GitHub.
- Prüfungen: beide Plätze in `airfield:test` mit je 40 Zufallsschichten, Menü und Stimmen-Anleitung in `layout:ui:test`. `i18n:test` verlangt, dass die Boxen zur Version passen.

## 0.3.8 (2026-12-30)

- Neu: Aufteilung der Monitore. Links stehen Boden, Radar und der neue Monitor „Traffic“ mit Anflügen, Abflügen und Meldungen. V schaltet durch: alle, jeden einzeln, keinen. Drei Tasten stellen sie frei zusammen, „Alle Monitore (V)“ darunter ist immer da. Ist Traffic zu sehen, bleibt das 3D-Bild oben frei von Meldungen. Die Wahl bleibt gemerkt.
- Neu: Der Funk steht als eigenes Fenster unten rechts über dem 3D-Bild. R oder sein Knopf blenden ihn ein und aus, die Taste lässt sich ändern.
- Neu: Umgebungsleiste mit Wind samt Kompassrose, Seitenwind, Sicht, nächstem Wetterwechsel mit Uhr, Temperatur, QNH, Wolken, Sonnenstand und Restzeit. „Aktuelles Wetter“ übernimmt den gemessenen Luftdruck. Der Sonnenstand ist geschätzt, das Spiel kennt keine Jahreszeiten.
- Neu: Kontrollstreifen in vier Fächern: In der Luft, Piste, Parkposition, Rollen. Sie wandern von selbst weiter. Jeder zeigt Kennzeichen, Typ, Transpondercode, Start und Ziel, Strecke, Piste, Höhe und den Knopf für den nächsten Schritt. Oben steht die Platzinformation, unten ein Feld für eigene Notizen. Der Bereich ist um die Hälfte breiter. Start- und Zielorte sind vom Spiel ausgesucht, kein Flug folgt einem echten Flugplan.
- Neu: Unter jedem Streifen läuft ein Balken für die Zeit bis zur Antwort, grün bis zur Hälfte, gelb bis zu einem Viertel, danach rot blinkend, höchstens einmal je Sekunde und bei „weniger Bewegung“ gar nicht. Er zählt nur, solange der nächste Schritt möglich ist. Läuft er an Plätzen mit Lotsen ab, kostet das 5 Punkte, in Übungen nichts. Die Fristen sind für das Spiel gewählt.
- Behoben (GitHub Nr. 43, 45): Die PPR-Liste steht oben rechts und wirkt handgeschrieben. Die Schrift Caveat steht unter der SIL Open Font License 1.1 und liegt dem Spiel bei.
- Behoben (GitHub Nr. 44): Segler rutschten das letzte Stück zum Start ohne Schlepper. Der Schlepper zieht jetzt bis zum Schluss, ist orange und mit 9 km/h langsamer unterwegs.
- Behoben (GitHub Nr. 46, 50): Zustandsbalken und Lärmzeugnis haben im neuen Streifen einen festen Platz und verdecken nichts mehr.
- Behoben (GitHub Nr. 47): Das Windenseil fiel zu schnell. Mit offenem Schirm sinkt es jetzt mit 13 m/s, aus 390 m Höhe also in rund 30 Sekunden. Grundlage sind veröffentlichte Fallversuche mit 12 bis 16 m/s.
- Behoben (GitHub Nr. 48): Das Seil hing beim Windenstart zu stark durch. Unter Zug ist es jetzt fast gerade, mit 1 bis 2 % Durchhang.
- Behoben (GitHub Nr. 49): Der Windsack hängt bei Flaute und steht ab 15 Knoten waagerecht, je 3 Knoten hebt sich ein Streifen. Auf kleinen Plätzen ist er 3,6 m lang. Am Kestrel Airpark hat er einen neuen Platz.
- Behoben (GitHub Nr. 51): Die Linien der Namensschilder liefen über andere Schilder. Sie liegen jetzt alle darunter.
- Behoben (GitHub Nr. 52): Die Verfolgerkamera ruckelte in Kurven. Sie dreht jetzt mit jedem Bild statt mit jedem Rechenschritt.
- Behoben (GitHub Nr. 53): Der Helfer am Flügel glitt über das Gras. Er geht jetzt in Schritttempo mit, die Schritte passen zum Weg.
- Neues Prüfkriterium: Texte dürfen sich nie überlappen. `layout:ui:test` prüft das in fünf Fenstergrößen, drei Schriftgrößen und jeder Wahl der Monitore.
- Laufende Schichten mit Segelflug aus 0.3.7 lassen sich nicht fortsetzen. Bestwerte bleiben.

## 0.3.7 (2026-12-29)

- Neu: Flugstreifen mit Farblogik. Ein Balken links zeigt den Zustand: magenta Notfall, rot Gefahr, blau wartet auf Funk, gelb verspätet (mehr als 3 Minuten), weiß Anweisung läuft, türkis Boarding oder Deboarding, grün im Plan, grau übergeben oder erledigt. Jede Farbe hat ihr eigenes Zeichen. Trifft mehreres zu, wechselt der Balken ruhig die Farben, höchstens einmal je Sekunde, bis du den Streifen anklickst. Bei „weniger Bewegung“ stehen die Farben nebeneinander. Einen Notfall erklärt bisher kein Flug, die Anzeige dafür ist vorbereitet.
- Neu: Piktogramme für 16 Arten von Fluggeräten, vom Ultraleichtflugzeug über den vierstrahligen Großraumjet bis zum Ballon. Farben und Zeichen erklärt die Hilfe.
- Neu: Notizzettel „PPR-Liste“ oben links über dem 3D-Bild an Plätzen mit Betriebszeiten. Er nennt angemeldete Kennzeichen, Start- und Landezeiten und Verbote. Gelandete Flüge sind durchgestrichen, zu Unrecht abgelehnte rosa markiert, ohne Genehmigung erlaubte Landungen stehen unten in Rot. Ein Klick auf den Titel klappt ihn ein.
- Neu: Lärmzeugnis als Zeichen im Flugstreifen und in der Anfrage nach Platzrunden, grüner Haken oder rotes X.
- Neu: Zufallskennzeichen sind aufgebaut wie echte. In Deutschland richtet sich der erste Buchstabe nach Startmasse und Motoren (LuftVZO, Anlage 1), Zweimotorige über 2 t tragen deshalb D-I. In den USA gibt es alle üblichen Formen von N100 bis N99999. Auch Linienflüge haben ein Kennzeichen, es steht im Flugstreifen. In einer Schicht enden keine zwei gleich. Alle sind frei erfunden, das steht auch in den Credits.
- Neu: Flugplatzauswahl mit Suchfeld für ICAO-Code und Name und Filtern für Land und Bundesland. Umlaute sind egal: „düss“, „duess“ und „duss“ finden dasselbe.
- Behoben (GitHub Nr. 39): Flugstreifen in der Liste und der große Streifen unten sind jetzt immer gleich hoch und haben Platz für alles, was sie zeigen können. Bisher wuchsen sie kurz, wenn eine Meldung kam. Die Knöpfe bleiben an ihrer Stelle.
- Behoben (GitHub Nr. 2): Rollende Flugzeuge blockierten sich, wenn sie sich auf demselben Rollweg entgegenkamen. Wer eine Freigabe zum Rollen bekommt, nimmt jetzt einen freien Weg, wenn der Umweg nicht zu lang ist. Sonst wartet einer, bevor das gemeinsame Stück beginnt. Ein Pushback in den Gegenverkehr wird mit Grund abgelehnt. Im Probelauf schaffen Düsseldorf 23L und Köln/Bonn 31R jetzt 6 von 6 Flügen.
- Behoben (GitHub Nr. 37): Der Fallschirm am Windenseil hing neben dem Seil und stand beim Fallen starr. Seil und Schirm folgen jetzt derselben Linie, der offene Schirm neigt sich von der Winde weg.
- Behoben (GitHub Nr. 38): Segler stiegen beim Windenstart zu schnell und zu steil, vier Sekunden nach dem Abheben mit 58°. Jetzt heben sie flach ab, gehen in rund sieben Sekunden weich in den Steigflug über und steigen mit höchstens 40°. Die Fahrt bleibt gleichmäßig bei rund 100 km/h, ausgeklinkt wird nach 30 Sekunden in gut 300 m Höhe. Grundlage sind die Empfehlungen der britischen Segelflugvereinigung.
- Behoben (GitHub Nr. 40): Beim Verfolgen fiel die Kamera hinter kreisenden Seglern zurück und schwang dann zurück, sobald die Zeit schneller lief. Sie dreht jetzt in Spielzeit mit und bleibt bei jeder Geschwindigkeit gleich dicht dahinter.
- Behoben (GitHub Nr. 41): Der Schlepper sprang in Kurven seitlich herum. Er lenkt jetzt wie ein Fahrzeug mit festem Wendekreis, und der Segler läuft am Seil hinter ihm her.
- Behoben (GitHub Nr. 42): Der Ring um das gewählte Flugzeug am Boden erscheint nur noch, wenn er beim Finden hilft. Beim Verfolgen und aus der Nähe ist er ausgeblendet.
- Neue Prüfungen `strips:test` (Teil von `accept`) und `strips:ui:test`, dazu eine für Gegenverkehr am Boden und eine für Seil und Schirm.
- Eigene Szenarien und Seeds der echten Plätze haben neue Regeln (Version 2). Derselbe Code ergibt andere Flüge als bisher, Bestwerte beginnen dort neu, und laufende Schichten daraus lassen sich nicht fortsetzen. Die festen Schichten und Kestrel Klassik bleiben, wie sie waren, nur laufende Schichten mit Segelflug lassen sich nicht fortsetzen.

## 0.3.6 (2026-12-29)

- Neu: Beim Verfolgen dreht die Kamera weich mit dem Flugzeug mit. Das Kontrollkästchen „Mitdrehen“ oben im Bild oder die Taste G schaltet es ab, die Wahl bleibt gemerkt. Abstand und Blickwinkel, die du eingestellt hast, bleiben erhalten. Wer weniger Bewegung eingestellt hat, startet ohne Mitdrehen. Die Ansicht vom Turm bleibt, wie sie war.
- Neu: Bodenbetrieb am Segelflugstart. Rund drei Minuten vor dem Start fährt der Schlepper zum nächsten Segler, zieht ihn von hinten gerade an den Start und fährt außen herum zurück. Ein Helfer in Warnweste geht an der Fläche mit, trägt das Seilende zum Segler, hängt es ein und hält beim Anziehen die Fläche.
- Wartende Segler stehen jetzt in einer Reihe hinter dem Start. Bisher standen einzelne außerhalb des Zauns. Abgestellt legen sie eine Fläche ins Gras.
- Der Schlepper hat Kabine, Rundumlicht, drehende Räder und lenkt in die Kurve. Er fährt gelandete Segler um die Flächenspitze herum an und quert nie das Seil.
- Verlässt das verfolgte Fluggerät den Luftraum, wechselt die Ansicht zum Turm, an Plätzen ohne Turm zum Überblick.
- Behoben: Kleinflugzeuge beschleunigten nach dem Abheben sofort auf Reisegeschwindigkeit. Die Einmotorige hebt jetzt mit 55 KIAS ab, steigt bis 50 ft mit 62 KIAS und danach mit 74 KIAS, erst ab 1000 ft wird sie schneller. Die anderen Kleinflugzeuge haben eigene, typische Werte.
- Der Flugstreifen zeigt bei Kleinflugzeugen neben dem Tempo über Grund auch die angezeigte Fluggeschwindigkeit (KIAS). Bei Gegenwind ist das Tempo über Grund kleiner, das sah bisher nach zu langsamem Abheben aus.
- Behoben: Beim Aufsetzen und Durchstarten blieb der Wind beim Abheben unberücksichtigt.
- Behoben: PAX, Fracht, Post und PLD zählen beim Boarding hoch und beim Aussteigen herunter. Ein Kleinflugzeug ohne Gäste zeigt „(nur Pilot)“.
- Behoben: Die Positionslichter des Hubschraubers schwebten neben ihm in der Luft. Sie sitzen jetzt an der Kabine und am Leitwerk.
- Der Knopf für Lautstärken und Stimmen neben „Ton an/aus“ zeigt Noten statt eines Pfeils.
- Neue Prüfungen für Schlepper, Helfer, Mitdrehen, Steiggeschwindigkeiten, Boarding, Hubschrauberlichter und den Wechsel zum Turm.
- Laufende Schichten mit Kleinflugzeugen oder Segelflug aus 0.3.5 lassen sich nicht fortsetzen. Bestwerte bleiben.

## 0.3.5 (2026-12-29)

- Neu: Beladung und Sitzplätze. Jeder Flug bekommt Passagiere, Treibstoff und je nach Typ Fracht und Post. Der Flugstreifen zeigt PAX, FRT, MAIL, PLD, Start- oder Landegewicht und die nötige Strecke. Überladen fliegt niemand: Passagiere passen auf die Sitze, das Gewicht mit Treibstoff bleibt unter dem Höchstgewicht. Post fliegt nur mit Verkehrsflugzeugen. Alles kommt aus dem Seed, derselbe Code ergibt dieselbe Beladung.
- Neu: Start- und Landestrecken hängen von Gewicht, Temperatur, Wind und Belag ab. 10 % mehr Gewicht verlängern den Start um 20 % und die Landung um 10 %, 10 °C mehr um 10 % und 5 %, trockenes Gras um 20 % und 15 %, nasses Gras um 30 % und 35 %, nasser Asphalt nur die Landung um 15 %. Die Werte folgen den Empfehlungen der britischen Luftfahrtbehörde CAA. Reicht die Piste nicht, wartet die Crew und nennt den Grund.
- Neu: Boarding und Aussteigen, kurz, normal oder lang. Vorher gibt es weder Pushback noch Funkruf. Verspätung durch langes Boarding kostet keine Punkte. Wer den ursprünglichen Flugplan trotzdem auf 3 Minuten hält, bekommt 10 Extrapunkte. In den Übungen steigen alle sofort ein.
- Neu: Jede Schicht hat eine Temperatur. Sie steht in der Wetterzeile und in der ATIS. „Aktuelles Wetter“ übernimmt die gemessene, sie steckt im Szenario-Code. Ältere Codes gelten weiter.
- Behoben: An Plätzen ohne Lotsen verschwindet der Kasten „Startfreigabe“, dort wird keine erteilt. Stattdessen steht dort die nächste Landung.
- Behoben: „Wartet auf Warnlicht“ stand auch dann am Rollhalt, wenn das Flugzeug auf etwas anderes wartete, etwa auf einen landenden Segler. Jetzt steht der wirkliche Grund da.
- Behoben: Das Windenseil hing hinter und unter dem Rad der Segelflugzeuge. Es sitzt jetzt am Haken vor dem Rad, liegt sonst im Gras und bleibt auch im steilen Start am Haken.
- Neuer Seilfallschirm mit zwölf Stoffbahnen, Öffnung im Scheitel und Fangleinen. Im Schlepp hängt er gefaltet am Seil, nach dem Ausklinken öffnet er sich und bringt das Seil herunter.
- Behoben: Gelandete Segler rutschten quer über den Rasen zum Start zurück. Jetzt holt sie ein Schlepper ab und zieht sie an der Nase zwischen den Bahnen zurück, nie über das Seil.
- Behoben: Ein Segler stand mit Seil am Start, obwohl kein Start anstand. Segler warten jetzt neben der Bahn und kommen erst drei Minuten vor ihrem Start ans Seil.
- Behoben: Wälder waren grüne Klötze mit Wänden, aus denen Bäume ragten. Jetzt stehen dort echte Bäume rund um die Kamera, dicht in der Nähe und lichter in der Ferne, auf einem Waldboden mit Baumkronen. Wege und Häuser bleiben frei.
- Behoben: Kein Flugzeug mehr auf Kollisionskurs, wenn zwei hintereinander durchstarten. Jedes bekommt eine eigene Höhe.
- Neue Prüfung `load:test` (Teil von `accept`), dazu Prüfungen für Seil, Schirm, Schlepper, Wälder und Wartegründe.
- Laufende Schichten aus 0.3.4 lassen sich nicht fortsetzen, weil sich Beladung und Strecken ändern. Bestwerte bleiben.

## 0.3.4 (2026-12-29)

- Behoben: Start- und Landestrecken der Kleinflugzeuge waren zu kurz. Sie sind jetzt rund ein Drittel länger als im Handbuch, wie es für die Praxis empfohlen wird. Eine Einmotorige rollt bei wenig Wind rund 370 m bis zum Abheben statt 250 m. Je 9 Knoten Gegenwind verkürzen die Strecke um ein Zehntel, Rückenwind verlängert sie. Die Verkehrsflugzeuge waren geprüft und bleiben, wie sie waren.
- Nach dem Abheben baut sich die Steigrate über einige Sekunden auf. Kleinflugzeuge bremsen kräftiger, wenn sie so den nächsten Abrollweg erreichen, und lassen es sonst ausrollen.
- Behoben: Kleinflugzeuge kürzen beim Rollen nicht mehr ab. Sie folgen dem Rollweg in engen Kurven, rollen über den Rollhalt bis zur Pistenmitte und drehen erst dort ein. Beim Abrollen bleiben sie ebenfalls auf dem Asphalt.
- Behoben: Am Rollhalt stand das Flugzeug mit der Nase über der Markierung und schräg zur Piste. Jetzt hält die Nase vor der ersten gelben Linie und das Flugzeug steht fast gerade davor.
- Kein Pilot lenkt perfekt: Jedes Kennzeichen hat seine eigene Handschrift, rollt ein wenig neben der Mittellinie, nimmt Kurven etwas enger oder weiter und steht am Rollhalt ein paar Grad schief. Derselbe Flug rollt immer gleich.
- Behoben: Die Umgebung endete an einer harten Kante. Die Karte reicht jetzt 10 km statt 5 km weit, läuft weich aus, und dahinter gehen erfundene Felder und Wälder bis in den Dunst weiter, auch ohne geladene Karte. Echte Häuser werden weiter nur im Umkreis von 3 km geladen, Orte dahinter bekommen einfache, erfundene Häuser.
- Die Umgebung wird je Platz einmal neu geladen.
- Die Linie vom Flugzeug zum nächsten Wegpunkt ist im Radar wieder da. In der 3D-Ansicht gibt es keine Linien mehr, auch nicht am Boden. Die geplante Rollroute steht weiter in der kleinen Bodenkarte.
- Piloten halten beim Landen so viel Abstand, wie das Flugzeug davor zum Abrollen braucht, und starten im Mischbetrieb dadurch seltener durch. Die Winde wartet vier statt drei Minuten auf eine Antwort.
- Behoben: Das Profilwerkzeug nennt weitere befestigte Pisten auch dann, wenn sie L, R oder C heißen, zum Beispiel 05L/23R.
- Behoben: Der Probelauf des Profilwerkzeugs schickte Kleinflugzeuge in einen zu engen Direktanflug, daher die zwei Durchstarts auf Schwarze Heide. Sie fliegen jetzt wie im Spiel über die Platzrunde.
- Behoben: Die Vorschau im Menü schnitt den Flugplatz ab, besonders im Seed-Modus. Sie zeigt ihn jetzt immer ganz und ist größer.
- Der Hinweis zum Spielstand im Hauptmenü und in der Auswertung trägt ein gelbes Warnschild und sagt, wann Daten verloren gehen: beim Leeren von Cache und Browserdaten und für laufende Schichten nach einem Update.
- Die READMEs zeigen ein aktuelles Bild von Schwarze Heide statt Kestrel International.
- Neue Prüfungen für Rollhalt, Rollwege, Strecken, Umgebung und Profilwerkzeug.
- Laufende Schichten aus 0.3.3 lassen sich nicht fortsetzen, weil Flugzeuge anders rollen, starten und landen. Bestwerte bleiben.

## 0.3.3 (2026-12-29)

- Neu im eigenen Szenario: „Aktuelles Wetter“ übernimmt die letzte Messung nahe dem Platz mit Wind, Böen, Sicht, Regen und Bewölkung und wählt die passende Piste. Messzeit und Station stehen daneben. Schwarze Heide nutzt den Deutschen Wetterdienst über Bright Sky, Kestrel Airpark den US National Weather Service. Kestrel Klassik bleibt ohne echtes Wetter.
- Das geladene Wetter gehört zur Schicht und steht in ihrem Code. Spielstand, Wiederholung und Code funktionieren ohne Netz.
- Antwortet der Dienst nicht, kommt nach höchstens 10 Sekunden eine Meldung und die eigene Einstellung bleibt. Zu starker Wind, Sicht unter 1500 m, lückenhafte und über drei Stunden alte Messungen werden mit Grund abgelehnt.
- Höchstens eine Abfrage je Platz in 10 Minuten, und nur, wenn der Spieler sie auslöst. Die Quelle steht im Menü und über der 3D-Ansicht, der Hinweis auf die IP-Adresse im Menü.
- Wolken in allen Schichten: von unten eine Wolkendecke mit wandernden Schatten, beim Durchfliegen kurz leichter Dunst, von oben ein durchscheinender Schleier mit Lücken. Sie ziehen mit dem Wind. Reine Optik, das Radar bleibt unberührt.
- Neu im Hauptmenü: „Credits“ nennt CAMASS und starlake4G, alle genutzten Dienste, Daten und Bibliotheken mit ihren Lizenzen und Verweisen.
- Behoben: Die Tafel am Flugzeug wackelte und sprang, weil sie den zehn Rechenschritten je Sekunde folgte statt dem gezeichneten Flugzeug. Bei dichtem Verkehr wechselt sie nicht mehr hin und her.
- Behoben: Keine Linie mehr zwischen Flugzeug und Wegpunkt, weder im Radar noch in „Von oben“ und „Überblick“. Die Rollroute am Boden bleibt.
- Behoben: Positionslichter leuchten jetzt in reinem Rot links, reinem Grün rechts und Weiß am Heck und sitzen genau an den Flügelenden. Bisher wirkten sie rosa und türkis und verblassten am Tag. Rot oder grün lackierte Flügelspitzen gibt es nicht mehr, sie sahen wie falsche Lichter aus.
- Das Windenseil liegt schon sichtbar am Segelflugzeug, sobald es startbereit steht, nicht erst wenn die Winde zieht. Es bleibt auch im Start genau am Flugzeug.
- Behoben: Auch Auswertung, Zielleiste und Speicherhinweis zählen jetzt alle Flüge der Schicht, zum Beispiel 15/15 statt 15/12. Das Ziel steht in der Zielleiste daneben.
- Behoben: Kennzeichen am Kestrel Airpark beginnen nicht mehr mit einer Null, sondern sehen aus wie echte, zum Beispiel N426YT. Sie sind ausgewürfelt und können deshalb zufällig einem echten Flugzeug gehören.
- Laufende Schichten am Kestrel Airpark aus 0.3.2 lassen sich nicht fortsetzen, weil sich die Kennzeichen geändert haben. Verkehr, Codes und Bestwerte bleiben.
- Neue Prüfungen: `weather:test` (Teil von `accept`), `weather:ui:test` im Browser, beide mit gespeicherten Antworten.

## 0.3.2 (2026-12-29)

- Behoben: Kleinflugzeuge wurden beim Herausziehen quer über den Rollweg geschoben und drehten sich auf der Stelle. Jetzt geht es gerade zurück, mit einer Vierteldrehung auf den Rollweg und vorwärts los, auf Kestrel Airpark und auf Schwarze Heide.
- Behoben: Flugzeuge wenden beim Rollen, Aufrollen und Abrollen nicht mehr auf der Stelle, sondern rollen Kurven.
- Behoben: Am Kestrel Airpark stand ein Zaun zwischen Häusern und Rollweg. Die Linie in der Karte ist nur die Grundstücksgrenze, der Zaun ist weg.
- Behoben: Lichtete sich der Nebel, konnten kreisende Kleinflugzeuge zusammenstoßen, wenn drei oder mehr gleichzeitig zum Platz flogen. Jedes nimmt jetzt eine eigene Höhe.
- Behoben: Flugzeuge wackelten im Queranflug und im Endanflug, weil die Sinkrate ständig zwischen null und voll wechselte. Dazu gleiten Bewegungen jetzt zwischen den zehn Rechenschritten je Sekunde.
- Behoben: Die Zahl oben zeigt erledigte von allen Flügen der Schicht, zum Beispiel 10/11. Bisher stand dort das Ziel, daher „10/9“. Das Ziel steht im Hinweistext und in der Auswertung.
- Am Kestrel Airpark wird amerikanisches Englisch gefunkt, auch wenn das Spiel deutsch ist: Entfernungen in Meilen, „point“ in Frequenzen, amerikanische Stimmen zuerst. Neue Angabe `radio.language` in den Flugplatzdaten.
- Aufsetzen quietscht: ein rauer, abfallender Ton je Rad statt eines Klicks.
- Die helle Linie des geplanten Flugwegs erscheint in der Luft nur noch in „Von oben“ und „Überblick“, am Boden wie bisher.
- X-Ray mit deutschen Stimmen: neue Vorgabe „Ecks-Reh“ und in den Optionen eine Auswahl von sechs Schreibweisen zum Anhören.
- Behoben: Auf Schwarze Heide wartet der Pilot am Rollhalt, solange nebenan ein Segelflugzeug im Endanflug ist.
- Neue Prüfung: `ground:test` (Teil von `accept`). `savefile:ui:test` stolpert nicht mehr über den Zeitstempel eines Zwischenspeicherns.
- Laufende Schichten aus 0.3.1 lassen sich nicht fortsetzen, weil Flugzeuge anders rollen und sinken. Bestwerte bleiben.

## 0.3.1 (2026-12-28)

- Lizenz: Eigene Inhalte von CAMASS stehen nicht mehr unter MIT, alle Rechte sind vorbehalten. Das betrifft Titelbild, Name und Logo „Final Vector“ und die Schichten auf Schwarze Heide, dazu alle künftigen Grafiken und Musik.
- Diese Inhalte liegen jetzt in `atc-sim/src/content/` mit eigener `LICENSE.md`. Der Code und alles von starlake4G bleiben unter MIT, die Kartendaten unter ODbL.
- `LICENSE`, READMEs und die Fußzeile im Menü nennen die Trennung.
- `radio:test` prüft, dass jede Datei im neuen Ordner in der Liste steht.

## 0.3.0 (2026-12-28)

- Kestrel ist jetzt der echte Kestrel Airpark in Texas (K1T7), mit Piste 13/31, Rollwegen, Hallen und Häusern aus OpenStreetMap. Er arbeitet als Info-Platz mit UNICOM auf 122,975 MHz.
- Neben der Piste steht im Gras „STARLAKE4G“, eine Hommage an den Autor des ursprünglichen atc-sim. Ein Klick öffnet sein Repository. Auch die READMEs würdigen ihn jetzt.
- Das bisherige Kestrel mit Übungen, Schichten, Seed-Modus und eigenem Szenario steht im Hauptmenü unter „Kestrel Klassik“. Spielstände und Bestwerte bleiben erhalten.
- Seed-Modus für alle echten Flugplätze: elf Flüge, Wetter und Verkehr kommen aus dem Seed.
- Neues Farbsystem mit den Schemata Dunkel, Hell (gedämpft), Hoher Kontrast und Wie das System. Oberfläche, Betriebszustände und Radar haben getrennte Farben.
- Barrierefreiheit nach WCAG 2.2 AA als Maßstab: Schriftgröße bis 150 %, weniger Bewegung, Funk für Screenreader, sichtbarer Fokus, Dialoge für die Tastatur, Symbole zusätzlich zu Farben. Einstellbar in den Optionen und über den Knopf „Anzeige“ auf jeder Seite. Stand und Grenzen: `docs/BARRIEREFREIHEIT.md`.
- Deutsche Stimmen sprechen das Buchstabieralphabet richtig aus, zum Beispiel X-Ray, Mike und Juliett. Der Text auf dem Bildschirm bleibt gleich. Amerikanische Kennzeichen werden buchstabiert.
- Die Bodenkarte zeigt jeden Platz ganz. Schräge Pisten liegen darin waagerecht, ein Pfeil zeigt nach Norden.
- Behoben: „X-Ray“ wurde in manchen Kennzeichen doppelt gesprochen.
- Behoben: Kleinflugzeuge konnten nach dem Durchstarten im Queranflug wegfliegen, statt in die Platzrunde zurückzukehren.
- Behoben: Zwei rollende Kleinflugzeuge warteten an einer Einmündung in seltenen Fällen endlos aufeinander.
- Neue Prüfung: `access:test` (Teil von `accept`).

## 0.2.14 (2026-12-28)

- Neue Tasten für die Ansichten: A Turm, S Verfolgen, D Von oben, F Überblick. F1 bis F4 gehören wieder dem Browser.
- Neuer Bildschirm „Tastaturbelegung“ in den Optionen, auch im laufenden Spiel: gezeichnete Tastatur, Liste aller Aktionen und Knöpfe für QWERTZ, QWERTY und AZERTY.
- Jede Taste lässt sich ändern. Ist sie schon vergeben, tauschen beide Aktionen. „Standardbelegung“ stellt alles wieder her.
- F-Tasten, Enter, Esc und Kombinationen mit Strg oder Alt lassen sich nicht belegen.
- Die Belegung gehört zum Platz auf der Tastatur. Beim Umschalten ändert sich nur die Beschriftung. Beim ersten Start erkennt das Spiel die Tastatur in Edge und Chrome, sonst schätzt es nach der Sprache.
- Hilfe, Hinweise und Knöpfe nennen immer die eingestellte Taste.
- Neu: H öffnet die Hilfe. Die Belegung liegt auch in der Spielstanddatei.
- Behoben: Die Flugplatz-Werkzeuge nehmen auch Codes mit Ziffern an, zum Beispiel K1T7 (Kestrel Airpark, Texas). Bei solchen kleinen US-Plätzen werden jetzt auch UNICOM-Frequenz und FAA-Daten gefunden.
- README: neuer Abschnitt „Über diesen Fork“, auf Deutsch und Englisch.
- Neu: `SECURITY.md` auf Englisch. Sie erklärt, wie Schwachstellen vertraulich gemeldet werden und was dazugehört.
- Neue Prüfungen: `keys:test` (Teil von `accept`), `keys:ui:test` im Browser.

## 0.2.13 (2026-12-28)

- Die eigene Schlüsseldatei für Spielstände liegt jetzt außerhalb des Repositorys in `atc-sim-json/save-keys.json`, also bei den Flugplatzdaten. So kann sie nicht zu GitHub gelangen. `save:key`, `build:itch`, der Entwicklungsserver und `Start_ATC-Sim.ps1` nutzen den neuen Ort.
- Am Spiel und an vorhandenen Spielstanddateien ändert sich nichts.

## 0.2.12 (2026-12-28)

- Spielstand als Datei: In den Optionen lädst du laufende Schichten, Bestwerte und Optionen als eine Datei herunter und in einem anderen Browser oder auf einem anderen PC wieder ins Spiel. Umgebungsdaten sind nicht enthalten, das Spiel lädt sie neu.
- Das Spiel prüft die Datei zuerst, zeigt ihren Inhalt und fragt, bevor es etwas ersetzt. Fremde oder beschädigte Dateien, neuere Formate und unbekannte Schlüssel bekommen je eine eigene Meldung und ändern nichts.
- Laden geht nur aus dem Hauptmenü. Herunterladen geht auch in der laufenden Schicht und in der Auswertung.
- Hauptmenü, Optionen und Auswertung weisen darauf hin, dass der Spielstand nur im Browser liegt.
- Die Datei ist mit einem einfachen Schlüssel unleserlich gemacht. Das schützt nicht vor gezieltem Schummeln.
- Eigene Schlüssel: `npm run save:key` legt `atc-sim/save-keys.json` an und behält frühere Schlüssel. Die Datei kommt nicht zu GitHub und braucht eine eigene Sicherungskopie. Ohne sie gilt ein öffentlicher Testschlüssel, auch auf GitHub Pages.
- `npm run build:itch` baut das Spiel und packt es als ZIP für itch.io nach `atc-sim/dist-itch/`. Fehlt die eigene Schlüsseldatei, bricht der Befehl ab.
- `Start_ATC-Sim.ps1`: neue Punkte 11 (ZIP für itch.io) und 12 (neuer Schlüssel).
- Behoben: Teilt OpenStreetMap eine Piste in mehrere Stücke und tragen die Enden keine Nummer, zählen sie jetzt mit. Düsseldorf wäre sonst rund 600 m zu kurz importiert worden, und der Abruf meldete falsche Längen.
- Neue Prüfungen: `savefile:test` (Teil von `accept`), `savefile:ui:test` im Browser.

## 0.2.11 (2026-12-28)

- Startstrecken sind länger und je Flugzeugtyp verschieden. Bisher beschleunigten alle gleich stark. Ohne Wind rollen Ultraleichte jetzt 150 m, Einmotorige 290 bis 310 m, die leichte Zweimotorige 430 m, Jets 1500 bis 2050 m.
- Startfenster und Hinweise rechnen mit der längeren Rollzeit, manche Lücke vor einem Anflug reicht deshalb nicht mehr.
- „Fliegender Wechsel“: Zeiten leicht angepasst, damit die Schicht bei etwa 14 Minuten bleibt.
- Behoben: Startet ein Kleinflugzeug dicht hinter einem langsameren durch, weicht es jetzt seitlich aus. Bisher konnte es in seltenen Fällen in den Vordermann steigen.
- Neues Skript `create-airport-JSONs.ps1` (bisher `create-aiport-JSONs.ps1`): wählt je Land oder Bundesland einen Flugplatz ähnlich Mülheim/Essen und holt mit `-Holen` die Rohdaten. Die Auswahl steckt in `atc-sim/scripts/select-airports.ts`.
- Neue Werkzeuge für Flugplätze: `airport:extra` holt Daten von FAA und openAIP, `airport:profile` berechnet Rollrichtungen und Parkpositionen und macht einen Probelauf, `airport:edit` zeigt sie im Browser zum Korrigieren (auch über `Flugplatz-Profile.ps1`). Berechnetes ist als „berechnet“ gekennzeichnet. Am Spiel ändert sich nichts.
- Neue Platzregeln in den Flugplatzdaten: Jets nur als Ambulanzflug (`jets`), Zeiten ohne Flugleitung (`unattended`), Luftraum über dem Platz (`airspace`), verfügbare Startstrecke je Richtung (`toraM`), Hubschrauberstrecken mit Vorrang für Motorflugzeuge (`heliport.routes`, `yields`). Für Schwarze Heide ändert sich nichts.
- Die Angaben für Essen/Mülheim stehen in `atc-sim/scripts/airports/edle.rules.json`. Der Import übernimmt sie, auch nach einer Neuberechnung des Profils. Auswählbar ist der Platz noch nicht.
- Werden im Profilwerkzeug Rollspuren gesperrt, schließt es auch den Abrollweg, der dadurch nirgends mehr hinführt.
- Angefangene Schichten aus 0.2.10 lassen sich nach einem Start meist nicht fortsetzen.

## 0.2.10 (2026-12-28)

- Splashscreen beim Start, etwa drei Sekunden, Taste oder Klick überspringt. Die Rufzeichen im Bild stammen aus den Flugplänen des Spiels.
- Hauptmenü mit Karriere (noch gesperrt), Offener Sektor, Tutorials und Optionen. Eine gespeicherte Schicht steht ganz oben unter „Weiterspielen“.
- Offener Sektor: Flugplatz wählen, dann eine fertige Schicht oder „Eigenes Szenario“ mit Beginn, Verkehr, Wind und Sicht. Angeboten werden nur Mischungen, die der Platz hergibt.
- Optionen für Sprache, Ton, Stimme, Grafik, Schutz, Umgebungsdaten und Zurücksetzen, aus dem Hauptmenü und über ⚙ im Spiel. Die Schicht hält so lange an.
- Umgebung von Schwarze Heide: Wälder, Felder, Gewässer, Straßen, Bahnlinien und Häuser aus OpenStreetMap. Das Spiel lädt sie beim ersten Besuch und speichert sie im Browser. Ohne Netz bleibt der Platz wie bisher spielbar.
- Nach einem Fehlschlag fragt das Spiel den Kartenserver frühestens nach einer Stunde von selbst wieder, von Hand nach zwei Minuten.
- Sprache, Ton und eigene Stimme stehen nicht mehr im Startbildschirm, sondern in den Optionen.
- `FinalVector.svg` liegt jetzt unter `atc-sim/src/assets/final-vector.svg`.
- Neue Prüfungen: `surroundings:test` und `scenario:test` (Teil von `accept`), `menu:ui:test` im Browser.

## 0.2.9 (2026-12-28)

- Schlechte Sicht wirkt jetzt auf das Spiel. Über der Ansicht stehen Sicht, Tendenz, geltende Regeln und Vorhersage.
- Plätze mit Lotsen: Unter 5000 m muss die Landefreigabe 1 km vor der Piste stehen, unter 1500 m schon 2 km davor, sonst startet die Crew durch. Starts brauchen 3 oder 4 statt 2 NM Abstand zum nächsten Anflug, im Nebel wird langsamer gerollt.
- Mindestsicht zum Landen: Jets 600 m, Turboprops 1000 m, Kleinflugzeuge 1500 m.
- Schwarze Heide: Unter 1500 m gibt es keinen Sichtflug. Piloten fragen, ob sich Warten lohnt, du empfiehlst Warten oder Ausweichplatz.
- Piloten sehen anderen Verkehr im Dunst später und brauchen öfter Hinweise.
- Zwei neue Schichten: „Nebelbank“ auf Kestrel und „Nebel“ auf Schwarze Heide.
- Warten auf das Wetter zählt nicht als Verspätung.
- Behoben: Kleinflugzeuge fliegen angekündigte Vollkreise jetzt wirklich. Zwei Kleinflugzeuge blockieren sich an einer Einmündung nicht mehr gegenseitig.
- Neues Werkzeug `npm run airport:fetch -- --icao edld`: holt Stammdaten von OurAirports und die Karte aus OpenStreetMap in den Ordner `atc-sim-json` neben dem Repository. `airport:import` kann die Karte direkt verarbeiten. Am Spiel ändert sich nichts.
- Neue Prüfgruppe `npm run sources:test`, Teil von `npm run accept`.
- `Start_ATC-Sim.ps1` ist jetzt ein Menü: Spiel starten, WLAN, Tests, Build und Flugplatzdaten. Enter startet wie bisher das Spiel, `-Aktion Spiel` überspringt das Menü.
- `airport:fetch` und `airport:import` überschreiben vorhandene Dateien nur nach Rückfrage und sichern den alten Stand.
- Schwarze Heide nutzt den Kartenstand vom 28.12.2026, am Rand des Platzes stehen 18 zusätzliche Häuser.
- Behoben: `airfield:test` scheiterte unter Windows an den Zeilenenden der Lizenzdatei.

## 0.2.8 (2026-12-28)

- Betriebszeiten und Voranmeldung auf Schwarze Heide: Außerhalb der regulären Zeit bitten Piloten um Erlaubnis zur Landung. Du entscheidest mit J oder K, die Regeln und die Liste der Angemeldeten stehen beim Flug.
- Lärmschutz: Platzrunden zum Üben sind zu bestimmten Zeiten untersagt oder nur mit Lärmzeugnis möglich, ab 2000 kg gar nicht.
- Aufsetzen und Durchstarten: Übungsflüge drehen mehrere Platzrunden, bevor sie endgültig landen.
- Hubschrauber mit eigener Landestelle und Fallschirmspringer mit sichtbaren Schirmen. Solange Springer in der Luft sind, startet niemand.
- Drei neue Schichten: „Frühe Gäste“, „Mittagsruhe“ und „Nachtflug“.
- Nachtanflug ist auf allen Flugplätzen erlaubt. Der Schalter `rules.nightApproach` in der Flughafendatei verbietet ihn je Platz.
- Falsche Entscheidungen zählen in Note und Auswertung.

## 0.2.7 (2026-12-27)

- Segelflug auf Schwarze Heide: Windenstart mit sichtbarem Seil, Kreisen im Aufwind nördlich des Platzes, eigene Platzrunde und Landung auf der Grasbahn.
- Gelbes Warnlicht: Die Winde bittet darum, du schaltest es ein und nach dem Start wieder aus. Solange es blinkt, startet kein Motorflugzeug.
- Neue Schicht „Segelflug“, dazu zwei Windenstarts in „Wochenende“.
- Winde, Startwagen, wartende Segelflugzeuge und zwei Warnlichter stehen im 3D-Bild.
- Der Überblick zeigt in Schichten mit Segelflug auch die Grasbahnen.

## 0.2.6 (2026-12-27)

- Platzrunde auf Schwarze Heide: Ultraleichte und Einmotorige fliegen südlich um den Platz, in 1200 ft über Meer, für Piste 08 und 26. Flugzeuge ab 2 t kommen direkt.
- Piloten melden den Gegenanflug. Ist der Vordermann zu nah, verlängern sie ihn und sagen, wem sie folgen.
- Der Turmblick dreht sich zum ausgewählten Flugzeug und bleibt an ihm, bis du selbst ziehst. „Turm“ oder F1 holt den Blick zurück.
- Flugliste und Verkehrshinweise nennen Gegenanflug, Queranflug und direkten Anflug, das Radar zeigt die Platzrunde.
- Die Schichten „Wochenende“ und „Ostwind“ haben neue Anflugwege, „Wochenende“ hat einen Flug mehr.
- An Info-Plätzen entfällt die Radarwarnung zu knappen Abständen, dort halten Piloten selbst Abstand.

## 0.2.5 (2026-12-27)

- Neuer Platz: Schwarze Heide (EDLD) als Info-Platz „Dinslaken Radio“ auf 122.705 MHz, mit Betrieb auf Piste 08 und 26.
- Gebäude, Turm, Piste und Rollwege nach echten Umrissen aus OpenStreetMap, dazu Wald, Felder und Sandgrube.
- Drei neue Schichten: „Info geben“ (Übung), „Wochenende“ auf 26 und „Ostwind“ auf 08.
- Kleinflugzeuge: Ultraleicht, zwei Einmotorige und eine leichte Zweimotorige, mit deutschen Kennzeichen im Funk.
- Wer zu dicht aufschließt, fliegt einen Vollkreis, nach dem Durchstarten geht es über die Platzrunde zurück.
- Umwandler von OpenStreetMap-Exporten zu Flughafendaten: `npm run airport:import`.
- Kartendaten stehen unter der ODbL 1.0, © OpenStreetMap-Mitwirkende. Der Hinweis steht im Startmenü, in der 3D-Ansicht und in `LICENSE`. Der Code bleibt unter MIT.
- Firmen- und Vereinsnamen, Adressen und Telefonnummern sind nicht enthalten.

## 0.2.4 (2026-12-27)

- Funkfrequenzen gehören jetzt zu den Flughafendaten. Aufgaben wie Turm und Boden lassen sich auf eine oder mehrere Frequenzen verteilen.
- Flughafendaten liegen als JSON vor (`atc-sim/src/data/airports/kestrel.json`). Fehlen Frequenzen, gelten realitätsnahe Standards nach Flughafengröße.
- Vier Arten von Funkbetrieb, im Startmenü zum Ausprobieren: Flugplatz mit Info, kleiner Turm mit Boden auf einer Frequenz, Regional, International mit Delivery.
- Info-Platz: Piloten fragen, entscheiden und handeln selbst. Du informierst über Piste, Wind und Verkehr, mit eigener Wertung.
- Delivery mit Streckenfreigabe und Squawk, Anflug durch eine externe Stelle, Boden- und Turmsektoren.
- ATIS mit Kennbuchstabe, abrufbar im Funkfenster.
- Spielstände aus früheren Versionen werden nicht mehr geladen. Bestwerte und Einstellungen bleiben.

## 0.2.3 (2026-12-27)

- „Turm“ zeigt den Blick aus dem Turm auf die Piste. Ziehen dreht den Kopf, das Mausrad zoomt wie ein Fernglas.
- Die Turmposition in den Flughafendaten ist jetzt freiwillig. Ohne sie zeigt „Turm“ wie bisher den ganzen Flughafen.
- Die bisherige Ansicht heißt „Überblick“ (F4).
- Flugzeuge sind leichter zu erkennen: Landescheinwerfer, Blitzer und Positionslichter, kräftigere Schilder mit Pfeil und Farbe für An- und Abflug, von oben etwas größere Modelle. Ein Klick knapp daneben wählt sie auch aus.
- Wetter mit Dunst, Nebel und Regen in mehreren Schichten und im Seed-Modus, samt Regengeräusch. Es verändert nur Bild und Ton, keine Regeln.

## 0.2.2 (2026-12-27)

- Triebwerke je nach Typ, Phase und Entfernung: Leerlauf, Rollen, Startschub, Anflug, Aufsetzen und Schubumkehr, mit Richtung und Dopplereffekt.
- Umgebung je nach Kamerahöhe: unten Vögel, Gras und Vorfeld, nachts Grillen, oben Wind. Beim Mitfliegen kommt Fahrtwind dazu. Wind und Böen folgen der Simulation.
- Neue Lautstärken für Flugzeuge und Umgebung.
- Eigene Funkstimme im Startmenü wählbar, mit Probe. Die Wahl wird je Sprache gespeichert.
- Jedes Flugzeug behält seine Stimme, auch nach dem Laden. Es bekommt nie die des Lotsen und teilt sie nur, wenn zu wenige Stimmen da sind.
- Online-Stimmen lassen sich abschalten.
- Speicherdaten im Browser heißen jetzt `final-vector.*`. Ältere werden beim ersten Start übernommen und danach entfernt.

## 0.2.1 (2026-12-27)

- Das Spiel heißt jetzt **Final Vector: Air Traffic Control Strategy**, vorher Kestrel Approach.
- Weiterentwickelt von CAMASS. Der Hinweis auf den ursprünglichen Autor starlake4G und die MIT-Lizenz bleiben bestehen.
- Funkstimmen für Lotse und Crews auf Deutsch und Englisch, dazu Knacken und Rauschen.
- Lautstärken für Gesamt, Funkstimmen, Funkgeräusche und Signale. Alle Toneinstellungen bleiben gespeichert.
- Version und Urheber stehen im Startmenü.
- Veröffentlichte Builds enthalten die Lizenztexte des Spiels und der verwendeten Bibliotheken.

## Davor (ohne Versionsnummer)

- Deutsche und englische Oberfläche, Spielstände, Kurzschicht „Fliegender Wechsel“, Schutz in den Übungen, Startskript für Windows.
