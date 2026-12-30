# Final Vector: Air Traffic Control Strategy

[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)

**Deutsch** · [English](README.en.md)

> Flugsicherung im Browser: ein Lotsenspiel vom Anflug bis zur Parkposition und wieder zurück in die Luft.

**Weiterentwickelt von CAMASS.** Final Vector basiert auf [atc-sim](https://github.com/starlake4G/atc-sim) von starlake4G, dem ursprünglichen Autor. Das [Original](https://starlake4G.github.io/atc-sim/) lässt sich online auf Chinesisch spielen. Was sich je Version ändert, steht im [CHANGELOG](CHANGELOG.md).

3D-Ansicht, Rollroutenplaner, Staffelung im Luftraum, Übergaben und Auswertung greifen auf denselben deterministischen Simulationszustand zu: Bild, Karten und Wiederholung werden alle vom selben 10-Hz-Simulationskern gesteuert.

![Spielansicht von Final Vector](docs/screenshot.png)

## Hommage an starlake4G

> “The King is dead, long live the King!”  
> „Der König ist tot, es lebe der König!“  
> « Le roi est mort, vive le roi ! »
>
> **Bye, bye, Kestrel International. Welcome to Kestrel Airpark, 1T7.**

Kestrel International gab es nie auf einer Karte. starlake4G hat den Flughafen erfunden: eine Piste, sechs Parkpositionen und die Idee, dass ein Browser für einen ganzen Tower reicht. Ohne ihn gäbe es Final Vector nicht.

Seit Version 0.3.0 führt der Name an einen echten Ort, Kestrel Airpark in Texas (FAA-Kürzel 1T7). Dort steht neben der Piste „STARLAKE4G“ im Gras, ein Klick führt zum [Original](https://github.com/starlake4G/atc-sim). Der alte Flughafen bleibt als „Kestrel Klassik“ im Hauptmenü spielbar. Danke, starlake4G!

## Über diesen Fork

Dieses Projekt ist ein eigenständig gepflegter Fork von [starlake4G/atc-sim](https://github.com/starlake4G/atc-sim). Aufbau, Umfang und Funktionen wurden wesentlich verändert, die Entwicklung läuft unabhängig vom ursprünglichen Projekt.

Die ursprüngliche MIT-Lizenz und alle Urheberrechtsvermerke bleiben erhalten.

## Funktionen

- **Kompletter Ablauf**: Führung → ILS-Anflug → Landefreigabe → Abrollen → Boden rufen → Parkposition; Pushback → Rollfreigabe → Rollhalt → Start → Übergabe an den Abflug.
- **Sicherheitsprüfungen**: Pistenbelegung, reservierte Landungen, Wirbelschleppen-Abstand und Reserve im Startfenster. Unzulässige Freigaben werden abgefangen und mit Grund erklärt.
- **Pistenplan mit Vergleich**: Reihenfolge von Anflügen und Abflügen durch Ziehen ändern, voraussichtliche Belegung und Verspätung vergleichen. Noch nicht freigegebene Flüge lassen sich folgenlos probeweise tauschen.
- **Betriebsereignisse**: Pistenkontrollen und Böen werden angekündigt. Kontrollen kannst du in eine Lücke vorziehen. Seitenwindgrenzen hängen von Pistenrichtung und Flugzeugtyp ab.
- **Vier echte Plätze**: Kestrel Airpark in Texas (K1T7), ein Wohnflugplatz mit Hallen am Rollweg, und Schwarze Heide (EDLD) mit seinen Gebäuden, Betrieb auf 08 und 26, Platzrunde, Kleinflugzeugen, Segelflug an der Winde, Hubschraubern und Fallschirmspringern. Dazu Essen-Mülheim (EDLE) mit Piste 06/24 und Siegerland (EDGS) mit Piste 13/31. Betriebszeiten, Voranmeldung und Lärmschutz entscheiden mit.
- **Eigenes Szenario**: Im Offenen Sektor Flugplatz, Uhrzeit, Verkehr, Wind und Sicht selbst einstellen. Gleicher Code bedeutet gleicher Flugplan.
- **Beladung und Strecken**: Passagiere, Fracht, Post und Treibstoff werden je Flug ausgelost. Gewicht, Temperatur, Wind und Belag bestimmen, wie viel Piste ein Flugzeug braucht. Boarding dauert mal kurz, mal lang.
- **Credits**: Im Hauptmenü stehen alle Mitwirkenden, Dienste und Lizenzen.
- **Aktuelles Wetter**: Das eigene Szenario übernimmt auf Wunsch die letzte Messung nahe dem Platz. Das Spiel fragt dafür den Wetterdienst, der dabei wie jede Website die IP-Adresse sieht.
- **Kestrel Klassik**: Der erfundene Flughafen des ursprünglichen Spiels hat mit Übungen und Schichten einen eigenen Menüpunkt.
- **18 Schichten und Seed-Modus auf jedem Platz**: von der ersten Landung über eine dichte Kurzschicht von etwa 14 Minuten bis zu Verkehrswellen und drei Anflugströmen. Gleicher Seed bedeutet gleicher Flugplan, Bestwerte werden je Seed und Regelversion gespeichert.
- **Barrierefreiheit**: Farbschemata dunkel, hell und mit hohem Kontrast, Schriftgröße bis 150 %, weniger Bewegung, Bedienung per Tastatur, Funk für Screenreader. [Stand und Grenzen](docs/BARRIEREFREIHEIT.md).
- **Spielstände**: Laufende Schichten werden automatisch gespeichert und gehen an exakt derselben Stelle weiter. Als Datei lässt sich alles sichern und auf einen anderen PC mitnehmen.
- **Auswertung und Wiederholung**: Bewertung nach Umfang, Sicherheit und Verspätung, Verspätungsgründe je Flug, jede Aktion einzeln abspielbar und als JSON exportierbar.
- **Zwei Modi**: „Mit Hilfe“ erledigt normales Rollen automatisch, „Standard“ überlässt dir alles.
- **Funk zum Hören**: Lotse und Crews sprechen auf Deutsch oder Englisch, mit Knacken und Rauschen. Deine eigene Stimme wählst du in den Optionen, jedes Flugzeug behält seine.
- **Funkbetrieb nach Flughafengröße**: Info-Platz ohne Freigaben, kleiner Turm auf einer Frequenz, regional oder international mit Delivery, dazu ATIS. Die Frequenzen stehen in den Flughafendaten.
- **Klang des Flughafens**: Triebwerke je nach Typ, Schub und Entfernung, dazu Vögel, Vorfeld, Grillen und Wind passend zur Kamerahöhe. Alles entsteht im Browser, ohne Tondateien.
- **Blick aus dem Turm und Wetter**: Der Blick folgt dem gewählten Flugzeug, beim Verfolgen dreht die Kamera auf Wunsch mit. Umschauen und Zoomen wie mit einem Fernglas, Dunst, Nebel und Regen. Schlechte Sicht wirkt auch auf das Spiel: Sie bestimmt, wer landen darf und wie früh du freigeben musst.
- **Zwei Sprachen**: Deutsch ist voreingestellt, Englisch lässt sich in den Optionen wählen.
- **Inhalte als Daten**: Flughäfen und Schichten sind reine Datendateien, siehe [Anleitung für Inhalte](docs/CONTENT-GUIDE.md).
- **Echte Flugplätze importieren**: Ein Befehl holt Pisten, Rollwege, Gebäude, Frequenzen und Funkfeuer eines Platzes aus freien Quellen, siehe [Flugplatz importieren](#flugplatz-importieren).

## Schnellstart

Benötigt Node.js 20.19+ oder 22.12+.

```bash
git clone https://github.com/RamonaTigier/atc-sim.git
cd atc-sim/atc-sim
npm install
npm run dev        # http://localhost:5173
```

Unter Windows geht es auch ohne Befehle: `Start_ATC-Sim.ps1` im Hauptordner öffnet ein Menü zum Spielen, Prüfen, Bauen und für Flugplatzdaten. Enter startet das Spiel, fehlende Pakete installiert das Skript selbst. `.\Start_ATC-Sim.ps1 -Aktion Spiel` startet es ohne Menü.

Der Entwicklungsserver ist nur auf dem eigenen Rechner erreichbar. Um das Spiel im eigenen WLAN auf dem Handy oder einem anderen PC zu testen, `npm run dev:lan` starten und dort `http://<eigene-IP>:5173` öffnen (unter Windows node.exe für private Netzwerke freigeben). In fremden Netzen nicht verwenden.

```bash
npm run build      # Typprüfung + Ausgabe nach atc-sim/dist/
npm run preview    # Build lokal ansehen
```

## Tests

```bash
npm run accept     # Typprüfung + alle Logiktests, ohne Browser
npm run ui:test    # Tests im Browser, benötigt Chrome/Edge; vorher in einem zweiten Terminal npm run dev starten
```

Die einzelnen Testgruppen (`sim` / `gameplay` / `planning` / `challenge` / `edge` / `experience` / `operations` / `decisions` / `control` / `i18n` / `save` / `radio` / `view` / `stations` / `airfield` / `glider` / `everyday` / `fog` / `sources`) und die zugehörigen Browsertests beschreibt [atc-sim/README.md](atc-sim/README.md).

## Flugplatz importieren

Im Menü von `Start_ATC-Sim.ps1` die Punkte 9 und 10, oder zwei Befehle im Ordner `atc-sim/`, hier für Schwarze Heide (EDLD):

```bash
npm run airport:fetch -- --icao edld
npm run airport:import -- ../../atc-sim-json/edld/osm.geojson scripts/airports/edld.profile.json src/data/airports/edld.json
```

1. `airport:fetch` lädt Stammdaten von [OurAirports](https://ourairports.com/data/) (gemeinfrei) und die Karte aus [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL 1.0). Das Ergebnis liegt in `atc-sim-json/` neben dem Repository, nicht darin.
2. `airport:import` baut daraus zusammen mit einem Profil die Flughafendatei des Spiels.

Das Profil enthält, was keine Karte weiß: Rollrichtungen, Parkpositionen, An- und Abflugpunkte und Funk. Für jeden neuen Platz muss es einmal angelegt werden. Namen, Adressen und Telefonnummern aus der Karte werden nicht gespeichert. Vorhandene Dateien ersetzen beide Befehle nur nach Rückfrage, der alte Stand liegt danach in `atc-sim-json/_backup/`. Die Daten sind nur für das Spiel gedacht, nicht für die echte Luftfahrt. Alle Optionen stehen in der [Anleitung für Inhalte](docs/CONTENT-GUIDE.md), Abschnitt 1.8.

## Bedienung in Kürze

| Bedienung | Wirkung |
|---|---|
| Flugzeug / Schild / Liste rechts anklicken | Flug auswählen |
| E / N | Hervorgehobene Freigabe erteilen / nächste offene Anfrage auswählen |
| Leertaste · 1 / 2 / 4 | Pause / Zeitraffer |
| A / S / D / F | Turm / Verfolgen / Von oben / Überblick |
| G | Beim Verfolgen: Kamera dreht mit oder nicht |
| H | Hilfe |
| Optionen → Tastatur | Alle Tasten ändern, QWERTZ, QWERTY oder AZERTY wählen |
| V | Monitore durchschalten: alle, Boden, Radar, Traffic, keinen |
| R | Funk ein- und ausblenden |
| Mausrad / Ziehen | Zoomen (im Turm wie ein Fernglas) / Ansicht drehen |

Das komplette Spiel, die Regeln der Befehlsleiste und die Testparameter stehen in [atc-sim/README.md](atc-sim/README.md).

## Aufbau

```
atc-sim/src/sim/     reine Simulationslogik: 10 Hz mit festem Zeitschritt, deterministisch, three/react verboten
atc-sim/src/data/    Daten für Flughäfen und Schichten
atc-sim/src/content/ eigene Inhalte von CAMASS, nicht unter MIT
atc-sim/src/i18n/    alle Texte: de.ts (Vorlage) und en.ts
atc-sim/src/views/   3D-Szene mit three.js
atc-sim/src/ui/      Oberfläche mit React
atc-sim/scripts/     Tests, Screenshot-Skripte und Flugplatz-Import
docs/                Entwürfe, Fahrplan und Konkurrenzanalyse
```

Simulation, Darstellung und Oberfläche sind strikt getrennt. Echtzeit, Vorspulen und Wiederholung nutzen denselben Simulationsweg, deshalb kann die Wiederholung jede Aktion einer Schicht exakt nachbilden. Technik: Vite, React 19, three.js und TypeScript (strict).

## Dokumentation

- [Spiel- und Entwicklerhandbuch](atc-sim/README.md): Bedienung, Spielsysteme, Testparameter, Testübersicht
- [Anleitung für Inhalte](docs/CONTENT-GUIDE.md): Flughäfen und Schichten hinzufügen, echte Plätze importieren
- [Fahrplan zur Testversion](docs/ATC-RELEASE-ROADMAP.md): Planung der nächsten Phase
- [Plan zur Spielbarkeit](docs/ATC-PLAYABILITY-PLAN.md), [Konkurrenzanalyse](docs/ATC-COMPETITOR-SCAN.md)
- [Schwachstellen melden](SECURITY.md) (Englisch)

## Lizenz

Der Code steht unter [MIT](LICENSE). Titelbild, Name und Logo „Final Vector“ und die Schichten der deutschen Plätze gehören CAMASS, [alle Rechte vorbehalten](atc-sim/src/content/LICENSE.md). Eigene Fassungen des Spiels brauchen eigene Inhalte und einen eigenen Namen.

- Ursprüngliches Projekt [atc-sim](https://github.com/starlake4G/atc-sim): © 2026 starlake4G
- Weiterentwicklung als Final Vector: © 2026 CAMASS
- Kartendaten der Flugplätze Schwarze Heide, Essen-Mülheim, Siegerland und Kestrel Airpark: © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), Lizenz [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), siehe [Lizenz der Flughafendaten](atc-sim/src/data/airports/LICENSE.md)
- Aktuelles Wetter: Quelle [Deutscher Wetterdienst](https://www.dwd.de/copyright), abgerufen über [Bright Sky](https://brightsky.dev/), Werte umgerechnet und gerundet. Für die USA [National Weather Service](https://www.weather.gov/). Die Messungen werden beim Spielen geladen und liegen nicht im Repository.

Alle Hinweise und der Lizenztext müssen in jeder Kopie erhalten bleiben. Ein Build legt sie deshalb als `LICENSE.txt` ab, die Lizenzen der Bibliotheken als `THIRD-PARTY-LICENSES.md`.
