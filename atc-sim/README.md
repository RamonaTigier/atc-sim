# Runway Vacated: Air Traffic Control Strategy

Ein Lotsenspiel im Browser, das den kompletten Ablauf am Flughafen abdeckt. 3D-Ansicht, Rollroutenplaner, Staffelung im Luftraum, Übergaben und Auswertung nutzen denselben Simulationszustand.

## Hommage an starlake4G

> “The King is dead, long live the King!”  
> „Der König ist tot, es lebe der König!“  
> « Le roi est mort, vive le roi ! »
>
> **Bye, bye, Kestrel International. Welcome to Kestrel Airpark, 1T7.**

Kestrel International gab es nie auf einer Karte. starlake4G hat den Flughafen erfunden: eine Piste, sechs Parkpositionen und die Idee, dass ein Browser für einen ganzen Tower reicht. Ohne ihn gäbe es Runway Vacated nicht.

Seit Version 0.3.0 führt der Name an einen echten Ort, Kestrel Airpark in Texas (FAA-Kürzel 1T7). Dort steht neben der Piste „STARLAKE4G“ im Gras, ein Klick führt zum [Original](https://github.com/starlake4G/atc-sim). Der alte Flughafen bleibt als „Kestrel Klassik“ im Hauptmenü spielbar. Danke, starlake4G!

## Starten

```bash
npm install
npm run dev        # http://localhost:5173, nur auf diesem Rechner erreichbar
npm run dev:lan    # zusätzlich im lokalen Netz erreichbar
npm run typecheck
npm run sim:test   # Simulation ohne Browser
npm run gameplay:test # ganze Schichten / dichter Verkehr / Standardmodus / Modellgrößen
npm run planning:test # Reihenfolge, echte Freigaben und Startfenster
npm run challenge:test # Flugpläne aus Seeds und komplette Seed-Schichten
npm run edge:test  # Reservierte Positionen, Übergaben, Grenzfälle beim Einfädeln
npm run experience:test # Vorspulen, Wiederholung, Verspätungsgründe und Fluglage
npm run operations:test # Betriebsereignisse, Windgrenzen, Strategieunterschiede, komplette Wiederholung
npm run decisions:test # Fensterreserve, folgenloser Vergleich, offene Fälle, Übernahme in der Wiederholung
npm run control:test # Rückmeldung / Schutzschalter / frühe Übergabe / stetige Bewegung / automatisches Folgen
npm run i18n:test  # Sprachdateien vollständig, Ablauf in beiden Sprachen identisch
npm run save:test  # Speichern/Laden in jeder Schicht exakt, Kurzschicht mit Übernahme
npm run save:ui:test # Weiterspielen, Neu beginnen, Neuladen, beschädigte Stände
npm run control:ui:test # Schutzschalter, Funk, frühe Übergabe, Scheitern, Handy-Layout
npm run radio:test # Aussprache, Funkwarteschlange, Stimmenverteilung, Klangmodell, Version und Lizenz
npm run sound:ui:test # Stimmen, Lautstärken, Pause und Ausfall im Browser
npm run view:test  # Turmblick, Wetterverlauf, Flugzeuglichter
npm run view:ui:test # Turmkamera, Umschauen, Zoom, Wetter, Flughafen ohne Turm
npm run stations:test # Frequenzen, Info-Platz, Delivery, externer Anflug, ATIS
npm run stations:ui:test # Funkbetrieb im Browser
npm run airfield:test # alle echten Plätze: beide Richtungen, Türme, Kleinflugzeuge, Datenlizenz, Zufallsschichten
npm run airfield:ui:test # Menü, Ansichten und Quellenangabe im Browser
npm run glider:test # Windenstart, Warnlicht, Landung auf der Grasbahn, Zufallsschichten
npm run everyday:test # Betriebszeiten, Lärmschutz, Nachtanflug, Platzrunden, Hubschrauber, Fallschirmspringer
npm run everyday:ui:test # Entscheidungen mit J und K, Hubschrauber, Schirme und Nacht im Browser
npm run fog:test # Schlechte Sicht: Entscheidungspunkt, Mindestsicht, Abstände, Warten, Zufallsschichten
npm run fog:ui:test # Anzeige von Sicht, Regeln und Vorhersage im Browser
npm run private:test # Private Plätze: Einbindung, Quellenpflicht, Prüfung des Repositorys
npm run public:check # nichts Privates im Repository, siehe „Öffentliche und private Flugplätze“
npm run surroundings:test # Umgebungsdaten: Abfrage, Umwandlung, keine Namen
npm run scenario:test # Eigene Szenarien und Seeds: Codes, Grenzen, 189 Schichten mit dem Bot
npm run weather:test # Aktuelles Wetter: Umrechnung, Code, Spielstand, 120 Schichten mit dem Bot, ohne Netz
npm run weather:ui:test # Laden, Ablehnen und Ausfall des Wetterdienstes im Browser, ohne Netz
npm run strips:test  # Kennzeichen, Flugplatzsuche, Zustände der Flugstreifen, PPR-Zettel
npm run strips:ui:test # Flugstreifen, Zettel und Flugplatzauswahl im Browser
npm run layout:ui:test # Aufteilung des Fensters: Monitore, Funk, Kontrollstreifen, keine überlappenden Texte
npm run menu:ui:test # Splashscreen, Hauptmenü, Offener Sektor, Optionen, Umgebung im Browser
npm run savefile:test # Spielstanddatei: Prüfung, Schlüsselwechsel, Ersetzen, ZIP
npm run savefile:ui:test # Herunterladen, Laden in einem anderen Browser, Fehlermeldungen
npm run save:key   # neuen Schlüssel für Spielstanddateien anlegen, siehe „Veröffentlichen auf itch.io“
npm run build:itch # Spiel bauen und als ZIP für itch.io packen
npm run keys:test  # Tastaturbelegung: Beschriftung, Tauschen, Speichern, Texte
npm run keys:ui:test # Tasten im Spiel, Bildschirm „Tastaturbelegung“
npm run load:test # Beladung, Boarding, Strecken nach Gewicht, Temperatur, Wind und Belag, 1000 Flüge
npm run ground:test # Rangieren, Zäune, Nebel, Sinkflug, Funksprache, Flugzähler
npm run access:test # Kontraste, Schriftgrößen, Anzeige-Einstellungen, Aussprache, Bodenkarte
npm run accept     # Typprüfung + alle Logikgruppen
npm run ui:test    # erst den Entwicklungsserver starten; Bedienung im Browser (Chrome/Edge nötig)
npm run build
```

> Der Server läuft absichtlich nur auf `localhost`. Mit `npm run dev:lan` öffnest du ihn für Handy oder zweiten PC im eigenen WLAN: `http://<eigene-IP>:5173`.
> Kommt das andere Gerät nicht durch, blockiert meist die Windows-Firewall node.exe. Freigabe für „Private Netzwerke“ genügt.

## Veröffentlichen auf itch.io

1. `npm run save:key` legt einmalig `atc-sim-json/save-keys.json` neben dem Repository mit einem eigenen Schlüssel an. **Davon eine Kopie an einem sicheren Ort ablegen.** Sie liegt außerhalb des Repositorys, GitHub sichert sie also nicht. Geht sie verloren, lassen sich ältere Spielstanddateien nicht mehr laden.
2. `npm run build:itch` baut die kostenlose Fassung, immer nur mit den öffentlichen Flugplätzen, und legt `dist-itch/runway-vacated-<Version>.zip` an. Ohne eigene Schlüsseldatei bricht der Befehl ab.
3. `npm run itch:test` startet genau diesen Build im Rahmen einer fremden Seite und prüft Pfade, Tasten, Mausrad, Spielstand, Download und den Fall ohne Speicher. Braucht Chrome oder Edge.
4. Die ZIP auf itch.io als Browserspiel hochladen, zuerst als Entwurf: 1280 × 720, Vollbildknopf an, „Mobile friendly“ aus.

Ein weiteres `npm run save:key` macht einen neuen Schlüssel aktiv, frühere bleiben zum Lesen in der Datei. Der Entwicklungsserver nimmt die Datei ebenfalls und braucht nach einer Änderung einen Neustart. Ohne eigene Datei, also auch auf GitHub Pages, gilt ein öffentlicher Testschlüssel. Spielstände von dort passen nicht zur Fassung auf itch.io und umgekehrt. Der Schlüssel steckt im fertigen Spiel und verhindert kein gezieltes Schummeln.

## Sprache

Deutsch ist voreingestellt, in den Optionen lässt sich Englisch wählen. Die Wahl wird gespeichert, `?lang=en` in der Adresse hat Vorrang. Alle Texte stehen in `src/i18n/de.ts` (Vorlage) und `src/i18n/en.ts`. Fehlt eine Übersetzung, schlägt `npm run typecheck` fehl.

## Bedienung

| Bedienung | Wirkung |
|---|---|
| Flugzeug / Schild / Liste rechts anklicken | Flug auswählen |
| Befehlsleiste unten | Zeigt nur Anweisungen, die in der aktuellen Phase möglich sind |
| E / N | Hervorgehobene Freigabe erteilen / nächste offene Anfrage auswählen |
| Nächste Anfrage | Springt, wenn nichts offen ist, zur nächsten Anfrage, Sicherheitsentscheidung oder Änderung der Betriebslage, höchstens 5 Spielminuten; erteilt nie selbst Freigaben |
| Leertaste | Pause / weiter (auch der Funk hält an) |
| Schutz | An: riskante Freigaben werden abgelehnt. Aus: Warnung, Freigabe möglich, echte Kollision oder Überschießen der Piste beendet die Schicht. Voreingestellt aus, die Wahl wird gespeichert |
| 1 / 2 / 4 | Zeitraffer (1× = Echtzeit, 1 reale Sekunde = 1 Spielsekunde) |
| A / S / D / F | Turm / Verfolgen / Von oben / Überblick (ganzer Flughafen). Beim Verfolgen schaltet G oder das Kästchen „Mitdrehen“ oben im Bild um, ob die Kamera mit dem Flugzeug dreht. Der Turm blickt zum ausgewählten Flugzeug und bleibt an ihm, ohne Auswahl zur Piste. Ziehen dreht den Kopf und löst den Blick, A holt ihn zurück, das Mausrad zoomt wie ein Fernglas |
| V | Schaltet die Monitore links durch: alle, nur Boden, nur Radar, nur Traffic, keinen. Die drei Tasten daneben mischen frei, die Wahl wird gespeichert |
| R | Blendet den Funk unten rechts über dem Bild ein und aus |
| Tab | Flüge durchschalten |
| Esc | Fenster schließen / Auswahl aufheben |
| H | Hilfe |
| Mausrad / Ziehen | Zoomen / Ansicht drehen |
| Optionen → Tastatur | Alle Tasten außer Esc ändern, Beschriftung für QWERTZ, QWERTY oder AZERTY wählen. F-Tasten bleiben beim Browser |
| Layout | Fenster am Titel verschieben, unten rechts skalieren; wird gespeichert, „Zurücksetzen“ stellt den Standard her |
| Grafik / Ton | Grafik in drei Stufen: Sparsam, Mittel, Hoch. Ton ist zunächst aus und lässt sich in den Optionen oder oben einschalten, ▾ öffnet die Lautstärken. Beides wird gespeichert |

## Spielregeln

- **Anflug im Standardmodus**: Führung / Warteschleife → ILS-Anflug → Turm rufen → Landung → Abrollen → Boden rufen → Rollfreigabe zur Position.
- **Abflug im Standardmodus**: Pushback → auf Rollfreigabe warten → empfohlene Route B oder eigene Route auf der Karte → Rollhalt → Turm rufen → Aufrollen / Start → Übergabe an den Abflug (vorab bestätigbar, wirksam nach dem Abheben ab 1500 ft).
- **Modus „Mit Hilfe“**: Normales Rollen läuft automatisch, Reihenfolge und Sicherheitsregeln bleiben. Gut zum Einstieg.
- **Gegenverkehr am Boden** (`src/sim/oncoming.ts`): Kommen sich zwei auf einem Rollweg entgegen, nimmt der spätere einen freien Weg oder wartet vor dem gemeinsamen Stück.
- **Verkehr am Boden**: Zwei Parallelrollwege A / B. Gleiche Richtung folgt automatisch mit weichem Abbremsen, an Kreuzungen gilt Vorrang, bei genug Abstand geht es von selbst weiter. A4 ergänzt den westlichen Abrollweg, alle vier Abrollwege sind mit allen Positionen verbunden. Sind alle Positionen belegt, verlässt ein gelandetes Flugzeug zuerst die Piste und wartet dann auf einen passenden Platz.
- **Funk mit Rückmeldung**: Anweisung → vollständige Rückmeldung → Wirkung. Auf derselben Frequenz geht es der Reihe nach, verschiedene Frequenzen laufen parallel, unten siehst du den Fortschritt. Boden lässt sich direkt nach dem Aufsetzen rufen, der Turm schon während des Rollens.
- **Funkbetrieb**: Im Offenen Sektor wählbar, voreingestellt sind die Frequenzen des Flughafens. Jede Art hat eigene Bestwerte und Spielstände, Übungen nutzen immer die des Flughafens.
  - *Flugplatz: nur Info*: Eine Frequenz, keine Freigaben. Piloten bitten um Informationen und warten höchstens eine Minute. Verkehr sehen sie erst ab 4,5 km, davor hilft nur dein Hinweis. Gewertet werden beantwortete Anfragen, Starts knapp vor unbekanntem Verkehr und Durchstarts.
  - *Klein*: Turm und Boden teilen sich eine Frequenz. Übergaben entfallen, jeder Spruch hält die anderen auf. Der Anflug kommt von außen.
  - *Regional*: Turm und Boden getrennt, der Anflug kommt von außen.
  - *International*: Dazu Delivery. Abflüge brauchen im Standardmodus zuerst eine Streckenfreigabe.
- **Schwarze Heide (EDLD)**: Echter Flugplatz, immer als Info-Platz auf 122.705 MHz. Funkbetrieb und Modus sind deshalb fest. Je nach Schicht wird auf 26 oder 08 gestartet und gelandet. Es fliegen Ultraleichte, Ein- und Zweimotorige, sie rollen selbstständig und sehen Verkehr erst ab 2,5 km. Ultraleichte und Einmotorige fliegen die Platzrunde südlich der Piste in 1200 ft: Einflug mit 45 Grad, Gegenanflug, Queranflug, Endanflug. Flugzeuge ab 2 t kommen direkt. Ist der Vordermann zu nah, verlängern sie den Gegenanflug oder fliegen vorher einen Vollkreis. Kennt ein Pilot den Verkehr nicht, weil ein Hinweis fehlt, muss er eher durchstarten. Lage und Umrisse stammen aus OpenStreetMap, Gebäudehöhen, Parkpositionen und Umland sind geschätzt. Nicht für die echte Luftfahrt bestimmt.
- **Essen-Mülheim (EDLE) und Siegerland (EDGS)**: Info-Plätze auf 119,755 und 120,380 MHz, Siegerland mit ATIS. Piste 06/24 mit Platzrunde im Norden, Piste 13/31 mit Platzrunde im Südwesten. In Siegerland fliegen keine Ultraleichten.
- **Mönchengladbach (EDLN) und Niederrhein (EDLV)**: Plätze mit Turm, Piste 13/31 und 09/27. Ein Lotse macht Turm und Boden auf 120,455 oder 129,405 MHz, in Mönchengladbach hat der Boden eine eigene Frequenz. Den Anflug lotst eine Stelle von außen. Den Verkehrsmix und passende Parkpositionen legt `src/sim/tower-traffic.ts` fest. Kleinflugzeuge kommen direkt, ohne Platzrunde.
- **Boxen im Hauptmenü**: Vorschau, Neuigkeiten und bekannte Fehler stehen in `src/content/news-texts.ts`. Bei jeder Version anpassen, `i18n:test` prüft die Nummer.
- **Segelflug und Warnlicht**: Nördlich der Piste starten Segelflugzeuge an der Winde. Die Winde bittet um das gelbe Warnlicht. Schaltest du es ein, startet kein Motorflugzeug mehr, bis du es wieder ausschaltest. Der Windenstart beginnt, sobald die Piste frei ist und niemand kurz vor der Landung steht. Liegt das Seil am Boden, meldet die Winde das, dann kann das Licht aus. Wähle also eine Lücke, in der niemand am Rollhalt wartet. Antwortest du nicht, schaltet der Startleiter nach drei Minuten selbst, das kostet Wertung. In der Luft brauchen Segelflugzeuge keine Hilfe. Sie zählen nicht als Starts und Landungen. Dass der Spieler das Licht schaltet, ist eine Vereinfachung fürs Spiel.
- **Platzregeln, Hubschrauber, Springer**: Außerhalb der regulären Betriebszeit darf auf Schwarze Heide nur landen, wer angemeldet ist. Übungsflüge fragen nach Platzrunden, die der Lärmschutz zeitweise untersagt. Du entscheidest mit J oder K, das Spiel empfiehlt hier nichts. Es zählt die Uhrzeit der Anfrage. Hubschrauber fragen nur nach Wind und nutzen eine eigene Landestelle. Beim Fallschirmsprung legst du den Zeitpunkt fest: Danach startet einige Minuten niemand, Landen bleibt möglich.
- **Schlechte Sicht**: An Plätzen mit Lotsen muss die Landefreigabe unter 5000 m Sicht 1 km vor der Piste stehen, unter 1500 m 2 km davor. Starts brauchen dann 3 oder 4 NM Abstand. Jets landen ab 600 m, Turboprops ab 1000 m, Kleinflugzeuge fliegen ab 1500 m. Reicht die Sicht nicht, empfiehlt das Spiel die Warteschleife und meldet die Besserung. Auf Schwarze Heide fragen Piloten, ob sich Warten lohnt: höchstens 15 Minuten, sonst Ausweichplatz. Regen verändert nur Bild und Ton.
- **Flugstreifen** (`src/sim/strip-state.ts`, `src/ui/strip-signs.tsx`): Der Balken links zeigt mit Farbe und Zeichen, was ansteht, das Dringendste zuerst: Notfall, Gefahr, wartet auf Funk, verspätet, Anweisung läuft, Boarding, im Plan, erledigt. Bei mehreren wechselt er die Farben, bis du den Streifen anklickst. Daneben stehen das Piktogramm des Fluggeräts und, wo der Platz eine Regel dazu hat, das Lärmzeugnis. Die Hilfe erklärt alle Zeichen.
- **Kontrollstreifen** (`src/ui/strip-board.tsx`, `src/sim/strip-bays.ts`, `src/sim/flight-plan.ts`): Vier Fächer nach Arbeitsstand, die Streifen wandern von selbst. Ob ein Anflug mit reservierter Piste noch unter „In der Luft“ liegt, wählt der Spieler (`FinalBay`, Taste B). Ein Streifen hat zwei Zeilen: Kennzeichen und was der Flug gerade tut. Strecke, Transpondercode und Funksprüche stehen im Fenster unten. Start- und Zielorte sucht das Spiel aus, keine Regel hängt daran.
- **Antwortzeit** (`src/sim/answer-time.ts`, `src/ui/answer-bar.tsx`): Der Balken unter dem Streifen zählt, solange der nächste Schritt möglich ist. An Plätzen mit Lotsen kostet eine abgelaufene Frist einmal 5 Punkte, Übungen haben keine.
- **Monitore** (`src/ui/monitors.ts`, `src/ui/traffic.tsx`, `src/ui/environment-bar.tsx`, `src/ui/workspace.css`): Boden, Radar und Traffic links, Funk über dem Bild, Wetter in einer Leiste.
- **PPR-Liste** (`src/sim/ppr-slip.ts`, `src/ui/ppr-note.tsx`): Notizzettel oben rechts im Bild mit Angemeldeten, Zeiten und Verboten. Gelandete sind durchgestrichen, zu Unrecht Abgelehnte rosa, ohne Genehmigung Erlaubte stehen rot darunter. Klick auf den Titel klappt ihn ein.
- **Kennzeichen** (`src/sim/registrations.ts`): frei erfunden, aber aufgebaut wie im Land des Platzes. Ein echtes Register ist nicht eingebaut.
- **ATIS**: Wind, Piste, Sicht und Regen auf Band, abrufbar im Funkfenster. Ändert sich das Wetter, gibt es einen neuen Kennbuchstaben. Reine Information ohne Einfluss auf die Regeln.
- **Funkstimmen**: Bei eingeschaltetem Ton sprechen Lotse und Crews die Sprüche, deine Stimme wählst du in den Optionen unter „Deine Stimme im Funk“ (mit Probe, je Sprache gespeichert). Jedes Flugzeug bekommt eine andere und behält sie, auch nach dem Laden. Sind zu wenige Stimmen da, teilen sich Flugzeuge eine in anderer Tonlage. Es spricht immer nur einer. Durchstarten, zurückgenommene Landefreigaben und „Position halten“ kommen zuerst dran, veraltete Sprüche fallen weg, bei 4× auch normale Rückmeldungen. Pause bricht ab und wiederholt den Spruch danach. Die Stimmen kommen aus Browser und Windows. Edge bietet neben den installierten auch Online-Stimmen an und schickt dafür den Text des Funkspruchs an Microsoft. Unter ▾ lassen sie sich abschalten, ohne Internet übernimmt eine installierte Stimme. Gibt es keine passende Stimme, bleiben die Signaltöne. Die Simulation wartet nie auf den Ton.
- **Klang**: Zu hören sind die fünf lautesten Flugzeuge, mit Leerlauf, Rollen, Startschub, Anflug, Aufsetzen und Schubumkehr. Jets und Propeller klingen verschieden, Entfernung macht leiser und dumpfer. Nahe am Boden hörst du Vögel, Gras und Vorfeld, nachts Grillen. Mit der Höhe bleibt nur Wind, beim Mitfliegen kommt Fahrtwind dazu. Wind und Böen folgen der Simulation. Während eines Funkspruchs wird alles leiser, in der Pause still.
- **Wetter**: Morgenverkehr beginnt im Nebel, der sich auflöst. In der Verkehrswelle regnet es, bei der Betriebslage kommt ein Schauer mit den Böen, Seeds haben ihr eigenes Wetter. Alles davon ist nur zu sehen und zu hören. Von oben ist der Dunst dünner, damit der Überblick bleibt.
- **Erkennbarkeit**: Schilder zeigen ↙ blau für Anflüge und ↗ orange für Abflüge. Landescheinwerfer leuchten nach vorn, Blitzer auf der Piste und in der Luft. In „Überblick“ und „Von oben“ sind entfernte Flugzeuge bis zu 1,7-fach vergrößert, Abstände stimmen trotzdem.
- **Risiko**: Mit Schutz begrenzen Belegung, reservierte Landungen, Wirbelschleppen, Wind, Kontrollen und Plan die Freigaben. Ohne Schutz gibt es Warnungen, freigeben darfst du trotzdem, eine echte Kollision führt zum Scheitern. Das automatische Folgen am Boden gilt immer.
- **Startfenster**: Schätzt vorsichtig, ob Aufrollen, Startlauf, Steigflug und Puffer in die verbleibende Zeit bis zum nächsten Anflug passen. Ohne Schutz bleibt die Anzeige als Warnung. Mit Schutz zählen auch Anflüge ohne Landefreigabe.
- **Pistenplan**: Oben „Pistenplan“ öffnen, Flüge hinzufügen, durch Ziehen oder mit Pfeilen sortieren, Belegung und Verspätung vergleichen. Mit Plan ist der erste Flug dran. Freigegebene Flüge sind gesperrt, Durchstarten löscht den Platz. Der Plan gibt nie selbst Anweisungen.
- **Vergleich**: Bei noch nicht freigegebenen Flügen zeigt „Vergleich ↑“ das Ergebnis eines Tauschs mit dem Vordermann: Gesamtverspätung, wann die Piste nach dem letzten Flug frei ist, Gewinn und Verlust je Flug. Reihenfolge und Protokoll ändern sich erst mit „Reihenfolge übernehmen“. Enthält eine Variante offene Zeiten, wird keine Summe bewertet, sondern der Wartegrund genannt.
- **Zeitreserve zum Anflug**: Am Rollhalt siehst du den maßgeblichen Anflug und die Reserve des ganzen Startfensters: Aufrollen/Startlauf, Steigflug, 2 NM und 5 Sekunden Puffer. Es zählt der kleinste Wert aller Flüge im Endanflug, die Rechnung lässt sich aufklappen. Auch bei positiver Reserve können Belegung, Wirbelschleppen, Wind, Kontrolle, Plan oder Zuständigkeit im Weg stehen; ob das zur Ablehnung führt, bestimmt der Schutz. Ohne Anflug wird das klar gesagt und kein unbegrenztes Fenster angezeigt.
- Eine Landefreigabe reserviert die Piste. „Landefreigabe zurücknehmen“ gibt sie frei. Vor dem Erreichen des Leitstrahls ist keine Landefreigabe möglich. Ob belegte Pisten und andere Risiken warnen oder ablehnen, hängt am Schutz; Gründe stehen im Tooltip.
- Entfernte Flugzeuge wählst du links im Radar, am Boden auf der Bodenkarte. Unten steht der nächste Schritt zur aktuellen Phase.
- **Hauptmenü**: Karriere (kommt später), Offener Sektor (echte Plätze), Kestrel Klassik (Übungen und Schichten des erfundenen Flughafens) und Optionen. `?menu=sector`, `?menu=classic`, `?menu=options`, `?menu=credits` und `?menu=main` öffnen einen Bildschirm direkt und überspringen den Splashscreen.
- **Flugplatzauswahl** (`src/ui/airport-picker.tsx`, `src/ui/airport-search.ts`): Suche nach ICAO-Code und Namensteilen, Filter nach Land und Bundesland.
- **Eigenes Szenario** (`src/sim/scenario.ts`): Aus Flugplatz, Beginn, Verkehr, Wind, Sicht und einer laufenden Nummer entsteht immer derselbe Flugplan. Der Code steht in der Auswertung, `?level=own-scenario&seed=<Code>` öffnet ihn. Kestrel Klassik arbeitet nur mit Piste 27, deshalb ist starker Wind aus Osten nicht wählbar.
- **Aktuelles Wetter** (`src/data/weather-services.ts`, `src/ui/live-weather.ts`): Wind, Böen, Sicht, Regen und Bewölkung der letzten Messung, als Teil des Szenario-Codes. Höchstens eine Abfrage je Platz in 10 Minuten. Abgelehnt wird Wetter, in dem kein Flugzeugtyp eine Piste benutzen dürfte. Schnee erscheint als Regen, Gewitter und Wolkenhöhe kennt das Spiel nicht. Die Schicht beginnt zur gewählten Uhrzeit, nicht zur Messzeit.
- **Wolken** (`src/views/clouds.ts`): eine Schicht in 1250 m Höhe, reine Optik.
- **Seed-Modus auf echten Plätzen**: `?level=seed-k1t7&seed=<Text>` und `?level=seed-edld&seed=<Text>`. Elf Flüge zu den Betriebszeiten, ohne Nebel. Der Seed-Modus von Kestrel Klassik heißt weiter `seed-challenge`.
- **Umgebung** (`src/data/surroundings.ts`, `src/ui/surroundings.ts`, `src/views/surroundings-model.ts`, `src/views/countryside.ts`): Karte im Umkreis von 10 km, jedes Detail bis 5 km, echte Häuser bis 3 km, gespeichert in IndexedDB. Reine Optik. Häuserhöhen sind meist geschätzt, das Gelände ist flach. Einfache Häuser in weiter entfernten Orten sowie Felder und Wälder hinter der Karte sind erfunden.
- Die 70 Schichten: In Kestrel Klassik einzelne Landung, Abflug am Boden, Kreuzungsverkehr, Kurzschicht, Morgenverkehr, Nebelbank, dichte Welle, schwere Jets in der Dämmerung, Seed-Modus und Betriebslage. Auf Schwarze Heide „Info geben“, „Wochenende“, „Ostwind“, „Segelflug“, „Frühe Gäste“, „Mittagsruhe“, „Nachtflug“ und „Nebel“. Jeder echte Platz hat zehn, der Filter im Offenen Sektor zeigt, wo noch ein S, A oder B fehlt. Sind alle Flüge abgewickelt, endet die Schicht früher.
- **Übungen** beginnen immer mit Schutz, damit ein Fehler abgelehnt wird und nicht die Schicht beendet. Deine Einstellung für andere Schichten bleibt unberührt.
- **Kurzschicht „Fliegender Wechsel“**: 7 Flüge in etwa 14 Minuten. Du übernimmst mitten im Betrieb, das Spiel startet dafür pausiert. Was der Vorgänger getan hat, zählt nicht in deine Wertung. Um 12:08 Uhr ist eine Pistenkontrolle geplant. Wer sie nach der Ankündigung in eine Lücke vorzieht, spart Verspätung.
- **Spielstände**: Laufende Schichten werden alle 10 Sekunden, beim Beenden und beim Schließen der Seite im Browser gespeichert, je Schicht und Seed ein Stand. Das Menü bietet dann „Weiterspielen“ und „Neu beginnen“, geladen wird immer pausiert. Eine beendete Schicht löscht ihren Stand. Passt ein Stand nach einer Spieländerung nicht mehr, wird das gemeldet und er wird entfernt. Per Link geöffnete Schichten (`?level=…`) speichern nicht.
- **Spielstand als Datei** (`src/ui/savefile.ts`, `src/ui/savegame.tsx`): In den Optionen lädst du laufende Schichten, Bestwerte und Optionen als `.fvsave` herunter und wieder ins Spiel. Laden ersetzt nach einer Rückfrage alles und geht nur aus dem Hauptmenü. Nach einer neuen Spielversion bleiben Bestwerte und Optionen lesbar, laufende Schichten vielleicht nicht.
- **Härtetest Betriebslage**: 32 Spielminuten, 8 Flüge. Die Pistenkontrolle wird angekündigt und lässt sich mit „Lücke nutzen · jetzt kontrollieren“ vorziehen. Zum geplanten Zeitpunkt gibt es keine neuen Starts und Landungen, freigegebene Flüge räumen die Piste, dann beginnt die Kontrolle. Danach geht es automatisch weiter; Rollen und Warteschleifen sind währenddessen möglich.
- **Böen**: In dieser Schicht dauern die Böen aus Südwest 4 Spielminuten. Neue Pistenfreigaben werden nach Böenanteil und Typ geprüft: Seitenwind leicht 15, mittel 24, schwer 28 kt, Rückenwind 10 kt. Eine betroffene AT72 kann warten, verfügbare Jets ziehst du im Plan vor. Flüge auf der Piste oder mit Landefreigabe behalten ihr Fenster.
- **Härtetest Drei Ströme**: 35 Spielminuten Verkehr, 12 Flüge aus ORVIN / ESTRA / SOVIN auf getrennten Höhen. Im Menü lässt sich der Seed eingeben oder wechseln. Gleicher Seed ergibt denselben Flugplan, Bestwerte werden je Seed, Regelversion und Modus gespeichert.
- Bewertet werden Umfang, erreichte Positionen, Übergaben, Sicherheit und mittlere Verspätung. Ereignisse und Bestwerte je Modus werden festgehalten. Sicheres Durchstarten kostet nichts. Auch Verspätung durch belegte Positionen zählt gegen den ursprünglichen Plan.
- **Auswertung**: Tatsächliche Zeiten, Verspätung und Hauptgrund je Flug, dazu ein Tipp für die nächste Schicht. Die Gründe werden aus dem Zustand nach Überschreiten der Sollzeit geschätzt, ihre Summe entspricht bei erledigten Flügen der echten Verspätung.
- **Wiederholung**: Spielt nach der Schicht alle angenommenen Freigaben, Planänderungen und vorgezogenen Kontrollen ab, feste Ereignisse und Wetter entstehen neu. Abspielen, Pause, Sprung auf der Zeitleiste und Einzelschritte sind möglich, Kamera und Auswahl frei. Dein Ergebnis bleibt unberührt. Das Protokoll lässt sich als JSON exportieren, ein Import ist noch nicht vorgesehen.
- **Oberfläche**: Szene, Karten, Flüge und Anweisungen haben eigene Bereiche. Flugstreifen und Freigabebereich sind immer gleich hoch, nur Aufgeklapptes braucht mehr Platz. Auf schmalen Bildschirmen ist immer nur ein Bereich offen, das Fensterlayout vom Desktop bleibt gespeichert.
- **Szene**: Mehrschichtige Beläge, Grasstruktur, Waldstücke, Servicefahrzeuge, Straßen und Parkplätze. Flugzeuge neigen sich in Kurven, zeigen Steig- und Sinkfluglage, Triebwerksdetails und Lichter. Unterteiltes Gelände verhindert, dass Gras aus flachem Blickwinkel den Belag überdeckt.
- **Sichtbarer Betrieb**: Der Windsack folgt Richtung und Stärke des simulierten Winds. Bei Kontrollen erscheinen Sperrzeichen auf Karte und Piste, das Fahrzeug fährt nur während der echten Sperrung. Pause und Sprünge in der Wiederholung nutzen dieselbe Simulationszeit.
- Wirbelschleppen, Bremswerte und Sollzeiten sind Spielparameter. Prüfung, Umsetzung und weitere Physik: [Simulation und Steuerung](../docs/ATC-PHYSICS-AND-CONTROL.md). Lückenanalyse und weiterer Plan: `../docs/ATC-PLAYABILITY-PLAN.md`.

## Öffentliche und private Flugplätze

| Befehl | Enthaltene Plätze |
|---|---|
| `npm run dev`, `npm run build` | alle aus dem Repository und, falls vorhanden, die aus `atc-sim-json/spiel/` neben dem Repository |
| `npm run dev:public`, `npm run build:public`, `npm run build:itch` | nur die aus dem Repository, ebenso jeder Build auf GitHub |
| `npm run public:check` | bricht ab, wenn ein nicht freigegebener Platz, ein Profil, Rohdaten oder ein Schlüssel im Repository liegt |

- Freigegeben sind die Plätze in `scripts/public-airports.ts`.
- Die Prüfung läuft in `accept`, in jedem Build und in der CI. Vor jedem Commit läuft sie, wenn du einmal `git config core.hooksPath .githooks` ausführst.
- Builds mit privaten Plätzen nennen deren Quellen in den Credits und legen Daten und Lizenz unter `airport-data/` ab.
- Browsertests erwarten nur die öffentlichen Plätze. Gibt es private, vorher `npm run dev:public` starten.
- Alle npm-Befehle laufen in diesem Ordner, nicht in der Wurzel des Repositorys. Meldet npm `Could not read package.json`, zuerst `cd atc-sim` ausführen.

## Verzeichnisse

Zum Grafikstandard gehören eine Verfolgerkamera passend zur Flugzeuglänge, feine lokale Schatten, Himmelsspiegelungen, maßstäbliche Beläge mit Reifenspuren, gegliedertes Terminalglas mit Positionsschildern sowie gewölbte Cockpits, Lackierungen, Flügel- und Fahrwerksdetails. Tag-, Dämmerungs- und Nachtlicht richten sich nach der Spielzeit beim Erzeugen der Szene. Fließende Übergänge und neue Nachtschichten fehlen noch.

Die Stufe „Sparsam“ und der Testparameter `lite=1` schalten Spiegelungen, Relief- und Rauheitstexturen sowie Schatten ab. Grundflächen, Markierungen und nötige Lichter bleiben. „Mittel“ und „Hoch“ zeigen alles. Beim Wechsel werden alte Himmels- und Spiegelungsdaten freigegeben.

```
src/sim/      reine Simulationslogik (10 Hz, fester Schritt, three/react verboten)
src/data/     Flughäfen und Schichten (Inhalte hinzufügen: ../docs/CONTENT-GUIDE.md)
src/content/  eigene Inhalte von CAMASS, nicht unter MIT
src/i18n/     Texte auf Deutsch und Englisch
src/views/    three.js-Szene
src/ui/       React-Oberfläche
scripts/      Tests ohne Browser, Einbindung privater Plätze, Prüfung des Repositorys
```

## Testparameter

`&radio=airfield|tower|regional|international` wählt den Funkbetrieb.

`?level=tutorial&fast=540&bot=1&lite=1&view=tower`, Details in `../docs/CONTENT-GUIDE.md` §3.

Per URL startet standardmäßig der Modus „Mit Hilfe“. `&mode=standard` prüft Rollfreigaben und Übergaben von Hand, `&safety=guarded` schaltet den Schutz ein, `&lang=en` zeigt Englisch. `bot=1` steuert nur beim Vorspulen, im normalen Spiel übernimmt niemand für dich.

Schicht mit festem Seed: `?level=seed-challenge&seed=KESTREL-2026&mode=standard`. Vorspulen und Bot sind nur zum Prüfen da. Zum Teilen einer Herausforderung brauchst du sie nicht.

Browsertests nehmen eine Adresse als Argument: `npm run ui:test -- http://localhost:5174`. Sie umfassen kompletten Anflug und Abflug von Hand, Routenplanung auf der Karte, gespeicherte Ergebnisse und Screenshots und dauern einige Minuten. Bilder liegen in `.tmp/`. Liegt der Browser woanders, hilft die Umgebungsvariable `CHROME_PATH`.

Ton: `npm run sound:ui:test -- http://localhost:5174`. Eine Attrappe ersetzt die Sprachausgabe und zeichnet auf, was gesprochen würde. Triebwerke und Umgebung werden vorausberechnet und auf Pegel, Klangfarbe und Übersteuern gemessen. Wie es klingt, prüft nur das eigene Ohr.

Pistenplan und Seeds: `node scripts/planning-ui-test.mjs http://localhost:5174`.

Bedienung und Wiederholung: `npm run experience:ui:test -- http://localhost:5174`. Enthält einen Anflug von Hand, Vorspulen, Export, Wechsel in die Wiederholung und zurück, Grafik und Ton, Desktop und schmale Ansicht sowie eine Pixelprüfung des Belags in der Verfolgeransicht.

Betriebsereignisse: `npm run operations:ui:test -- http://localhost:5174`. Enthält das Menü mit allen Schichten, vorgezogene Kontrolle, automatische Freigabe nach dem Countdown, Windgrenzen und Wartegründe, Rückblick sowie Desktop- und schmales Layout.

Entscheidungen: `npm run decisions:ui:test -- http://localhost:5174`. Enthält Vergleich/Übernahme/Wiederholung in einer echten Schicht, Kosten der Wirbelschleppen zwischen schwer und leicht, offene und gesperrte Fälle, positive und negative Fenster, Seitenwindgrenze trotz positiver Reserve, aufgeklappte Rechnung in drei Größen und Übernahme am Handy. Der feste Vergleich schwer/leicht nutzt eine eigene, pausierte Testszene.

Grafik und Monitore: `npm run visual:ui:test -- http://localhost:5174`. Enthält den tatsächlichen Bildanteil der Szene, erreichbare Werkzeuge und Freigaben, gespeicherte Ansicht, Wechsel auf schmale Bildschirme und Screenshots zu mehreren Tageszeiten. Nachtbilder stammen aus einer eigenen Lichtszene, es gibt noch keine Nachtschicht. Zeiten beim Software-Rendern sagen nichts über die Bildrate auf Zielgeräten aus.

Schwarze Heide: `npm run airfield:ui:test -- http://localhost:5174`. Prüft Startmenü in drei Größen, Quellenangabe, Turmblick und Übersicht auf 26 und 08 sowie das Handy-Layout.

## Lizenz

Code unter MIT, siehe `../LICENSE`. Eigene Inhalte von CAMASS liegen in `src/content/`, alle Rechte vorbehalten, siehe [Lizenz der eigenen Inhalte](src/content/LICENSE.md). Die Daten der echten Plätze enthalten Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, und stehen unter der ODbL 1.0, siehe [Lizenz der Flughafendaten](src/data/airports/LICENSE.md).
