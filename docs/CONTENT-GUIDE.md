# Flughafen oder Schicht hinzufügen

> Ziel: neue Inhalte ohne Änderung am Code. Ein Flughafen besteht aus Daten, eine Schicht aus Daten und einem Flugplan.
> Zuständige Orte: `atc-sim/src/data/airports/`, `atc-sim/src/data/levels.ts`, Texte in `atc-sim/src/i18n/`

---

## 1. Flughafen hinzufügen

### 1.1 Koordinatensystem

Lokale ENU-Ebene, Ursprung frei wählbar (meist nahe der Pistenmitte):

- `x` = Ost (Meter), `y` = Nord (Meter)
- Kurs `0` = genau Nord, im Uhrzeigersinn steigend (`90` = Ost)
- Am einfachsten liegt die Piste auf der `x`-Achse: Die Schwelle der Piste `27` liegt bei `x = +1200`, das andere Ende bei `x = -1200`

### 1.2 Pflichtfelder

Flughäfen sind JSON-Dateien. JSON erlaubt keine Kommentare, die Erklärungen hier also nicht mitkopieren. Vorlage ist `kestrel.json`, für kleine Plätze mit echten Umrissen `edld.json` (siehe 1.8).

```ts
{
  id: "kestrel",            // eindeutige Kennung, Schichten verweisen darauf
  icao: "KEKS",
  name: "Kestrel International",
  country: "DE", region: "DE-NW",    // ISO 3166: Filter in der Flugplatzauswahl, das Land bestimmt auch den Aufbau der Kennzeichen. Namen neuer Bundesländer in src/data/regions.ts
  elevationM: 8,            // Platzhöhe, sie bestimmt die Aufsetzhöhe
  tower: { pos: {x, y}, heightM },   // freiwillig: Fuß des Turms und Höhe der Kanzel. Setzt das Modell und die Kamera der Ansicht „Turm“, Blick zur aktiven Piste.
                                     // Ohne Angabe kein Turmgebäude, „Turm“ zeigt dann den ganzen Flughafen

  size: "regional",         // freiwillig: airfield | tower | regional | international, wählt die Standardfrequenzen
  radio: { ... },           // freiwillig, siehe 1.7

  runways: [{ id, hdg, lengthM, widthM, threshold, end, exits }],
  nodes:   [{ id, pos, kind, label }],   // kind: taxi | stand | apron | exit | holding | lineup
  edges:   [{ a, b, maxKt, oneWay, traffic }], // gerichtete Kanten möglich; traffic beschränkt auf arr / dep
  stands:  [{ id, node, pos, hdg, size }],
  fixes:   [{ name, pos }],
  arrival: { entryFix, iafFix },
  departure: ["BEKTO", "LUSAK"],
  source: { attribution, url, license, licenseUrl, retrieved }, // freiwillig: Herkunft fremder Daten, erscheint bei der Auswahl und in der 3D-Ansicht
  scenery: { ... },                  // freiwillig: Gebäude, Flächen und Umgebung, siehe 1.8
}
```

### 1.3 Zwingende Regeln (Prüfung beim Start, ungültige Daten brechen ab)

| Regel | Warum |
|---|---|
| Je Betriebsrichtung ein Rollhalt und ein Aufrollpunkt. Gibt es mehrere, nennt die Piste ihre mit `holding` und `lineup` | Rollhalt und Aufrollen sind zwei feste Phasen |
| Beide Endknoten jeder `edge` existieren | Ein Tippfehler lässt Flugzeuge sonst grundlos stehen |
| Jede Parkposition erreicht über das Netz `holding` | Sonst kommen Abflüge nie zur Piste, sicherer Stillstand |
| Jeder Abrollknoten ist mit einem Rollweg verbunden | Sonst kommt nach der Landung niemand von der Piste |
| Die Wegpunkte in `arrival.entryFix` / `iafFix` / `departure[]` existieren | An- und Abflugrouten müssen erzeugbar sein |

Die Prüfung steht in `buildAirport()` in `sim/airport.ts`. Die Fehlermeldung nennt direkt die betroffene Position oder den Abrollweg.

### 1.4 Aufbau des Rollwegnetzes (die Anordnung von Kestrel lässt sich übernehmen)

```
Parkpositionen (y=500)  ST1 / ST2 / ... / ST6
Vorfeld (y=420)         AP1 / AP2 / ... / AP6
Abflug B (y=330)        B-1150 → ... → B1090 ↓
Ankunft A (y=150)       P-1150 ← ... ← P1090(H) → LINEUP
Piste (y=0)             E_A1 / E_A2 / E_A3 / E_A4
```

- Von der Position zum Vorfeld verläuft der Pushback. Im Standardmodus wartet das Flugzeug dort auf die Rollfreigabe, im Modus „Mit Hilfe“ rollt es auf der empfohlenen Route weiter
- Kanten legen mit `oneWay` und `traffic` Richtung und Verkehrsart fest. A führt Ankünfte nach Westen, B Abflüge nach Osten. Ankünfte erreichen ihre Position über Querverbindungen, bei Bedarf über die westliche Schleife zurück auf B
- B1090 → P1090 ist die einzige östliche Abflugverbindung. Die Umfahrung C wurde entfernt. Im Westen schließt P-1150 → B-1150 den Ankunftsring, A4 trifft bei x=-900 auf A
- `atM` eines Abrollwegs ist der Abstand **von der Landeschwelle** (nicht vom Pistenende). Die vier liegen bei 800 / 1200 / 1600 / 2100 Metern. Abrollkurven werden derzeit mit 12 kt geprüft, das Merkmal `highSpeed` hebt das Bremsen in der Kurve nicht auf
- `LINEUP` liegt 80 Meter hinter der Schwelle (`threshold + dir * 80`), dort beginnt der Startlauf

### 1.5 Mehrere Pisten

`AirportDef.runways` kann mehrere Richtungen enthalten, aber **eine Schicht nutzt nur eine**: `LevelDef.runwayId`. Bei Kestrel ist nur Richtung 27 vollständig eingerichtet. 09 ist als Geometrie vorhanden, ihr fehlt aber der Aufrollpunkt für die Gegenrichtung, deshalb lehnt die Startprüfung sie ausdrücklich ab. Neue Richtungen brauchen Rollhalt, Aufrollpunkt sowie An- und Abflugverfahren.

`edld.json` zeigt einen Platz mit zwei vollständigen Richtungen. Zusätzliche Felder je Piste:

- `holding`, `lineup`: Knoten dieser Richtung
- `displacedM`: versetzte Schwelle. Gelandet wird dahinter, der Startlauf beginnt am Anfang der Piste
- `arrival`, `departure`: Verfahren dieser Richtung statt der allgemeinen
- `circuit: { side, altFt, directFromKg }`: Seite und Höhe (über Meer) der Platzrunde. An einem Info-Platz fliegen Kleinflugzeuge sie von selbst, ab `directFromKg` kommen sie direkt. Nach dem Durchstarten fliegen sie alle

An Kanten begrenzt `runways: ["26"]` eine Rollrichtung auf eine Betriebsrichtung. `use: "dep"` an einer Parkposition hält sie für Abflüge frei. Pistenkontrollen (`kind: "inspection"`) gibt es bisher nur auf Kestrel.

Auch bei nur einer aktiven Richtung leitet `runwayTraffic` alle tatsächlichen Nutzer der Piste ab, `runwayOccupantId` behält den ersten für die Anzeige. Mehrere Pisten brauchen getrennte Belegung, Planung und Wirbelschleppen je Piste. Daten allein reichen dafür nicht.

### 1.6 Registrieren

```ts
// src/data/airports/index.ts
import myport from "./myport.json";
export const AIRPORTS = { kestrel: kestrel as AirportDef, myport: myport as AirportDef };
```

### 1.7 Funkfrequenzen

```json
"radio": {
  "service": "control",
  "callName": "Kestrel",
  "stations": [
    { "id": "GND", "mhz": 121.7, "roles": ["GND"] },
    { "id": "TWR", "mhz": 118.1, "roles": ["TWR"] },
    { "id": "DEP", "mhz": 124.6, "roles": ["DEP"], "external": true }
  ]
}
```

- `service`: `control` = mit Freigaben, braucht eine Stelle mit `TWR`. `info` = Info-Platz, braucht `INFO` und erlaubt daneben nur `ATIS`
- `roles`: `DEL`, `GND`, `TWR`, `APP`, `DEP`, `INFO`, `ATIS`. Mehrere Aufgaben in einer Stelle bedeuten eine gemeinsame Frequenz ohne Übergabe, zum Beispiel `["TWR", "GND"]`
- `external: true`: Diese Stelle besetzt nicht der Spieler. Fehlt `APP`, kommt der Anflug ebenfalls von außen
- `stands: ["S1", "S2"]` oder `runways: ["27"]` grenzen eine Stelle auf einen Bereich ein, so entstehen mehrere Boden- oder Turmfrequenzen. Eine Stelle ohne diese Angaben gilt für den Rest
- `mhz` liegt von 118 bis unter 137 mit höchstens drei Nachkommastellen, jede Frequenz nur einmal
- `callName` ist der Name im Funk. Ohne Angabe gilt `name`
- `language: "en-US"`: An diesem Platz wird amerikanisch gefunkt, unabhängig von der Spielsprache. Gehört zu jedem Platz in den USA. Ohne Angabe gilt die Spielsprache
- Fehlt `radio`, gelten die Standards zu `size` aus `src/data/radio.ts`, ohne `size` die von `regional`. Sie sind erfunden, liegen aber im üblichen Bereich

### 1.8 Echter Platz aus OpenStreetMap

1. Daten holen (in `atc-sim/`): `npm run airport:fetch -- --icao edld`. Das Ergebnis liegt in `atc-sim-json/edld/` neben dem Repository, siehe unten.
2. Ein Profil nach dem Muster `scripts/airports/edld.profile.json` anlegen. Darin steht, was die Karte nicht weiß: Funk, Rollrichtungen, Parkpositionen, An- und Abflugpunkte, Gebäudehöhen, Dächer, Wald und Felder. Die Grenze aus der Karte erscheint als Zaun. Kreuzt sie Rollwege, wie bei Wohnhäusern am Flugplatz, gehört `"fence": false` zu `airport`, `ground:test` prüft das. Positionen sind `[längs, südlich]` in Metern ab dem ersten Pistenende.
3. `npm run airport:import -- ../../atc-sim-json/<icao>/osm.geojson scripts/airports/<icao>.profile.json src/data/airports/<icao>.json`
4. Registrieren (1.6), Lizenz in `src/data/airports/LICENSE.md` und `LICENSE` ergänzen.

Sonderfälle im Profil, Beispiele in `edle.profile.json` und `edgs.profile.json`:

- `buildings.withinM`: Gebäude, die weiter von der Platzgrenze weg liegen, bleiben draußen. In der Stadt hält das die Datei klein.
- `tower.at` als [Meter längs der Piste, Meter südlich davon]: Fuß des Turms, falls die Karte ihn nicht zeigt.
- Ist der Platz in OpenStreetMap nur ein Punkt, rechnet `airport:fetch` den Umriss 60 m um Pisten, Rollwege und Vorfelder. Mit `"fence": false` steht dort kein Zaun.
- Parkpositionen 23 bis 26 m von der Rollspur entfernt setzen und je Knoten nur eine, sonst blockieren sich Flugzeuge in Zufallsschichten.

Der Umwandler übernimmt nur Geometrie. Die erzeugte Datei nicht von Hand ändern, sondern das Profil. Sie steht unter der ODbL 1.0.

**Was `airport:fetch` liefert**

| Datei | Inhalt | Quelle und Lizenz |
|---|---|---|
| `base.json` | Name, Lage, Höhe, Pisten, Frequenzen, Funkfeuer und Flugplätze im Umkreis von 25 NM | OurAirports, gemeinfrei |
| `osm.geojson` | Platzumriss, Pisten, Rollwege, Vorfelder, Gebäude, Rollhalte, Lampen, PAPI, Windsack (fehlt er, schätzt `src/views/windsock.ts` einen Platz). Eingabe für `airport:import` | OpenStreetMap, ODbL 1.0 |
| `sources.json` | Quelle, Lizenz und Abrufdatum je Datei | |

| Option | Wirkung |
|---|---|
| `--out <Ordner>` | anderes Ziel. Ordner im Repository lehnt das Skript ab |
| `--margin <Meter>` | Umgebung außerhalb der Platzgrenze. Ohne Angabe 800 an kleinen Plätzen, sonst 300. In Städten kleiner wählen, sonst kommen über tausend Häuser mit |
| `--refresh` | OurAirports-Tabellen neu laden. Sonst gelten sie einen Tag, sie liegen in `atc-sim-json/_cache/` |
| `--overpass <URL>` | anderer Overpass-Server |
| `--overwrite` | vorhandene Daten ohne Rückfrage ersetzen, gilt auch für `airport:import`. Gesichert wird trotzdem |

- `radio` in `base.json` enthält nur Frequenzen des Platzes und dient als Vorlage für das Profil. Frequenzen, die sich viele Plätze teilen (etwa „Langen Information“), stehen mit `regional: true` unter `otherFrequencies`.
- Das Profil hat Vorrang. OurAirports ist lückenhaft: Bei EDLD fehlt die versetzte Schwelle, und der Belag ist falsch. Unterschiede zwischen beiden Quellen meldet das Skript als „Hinweis“.
- Namen, Betreiber, Adressen und Telefonnummern aus OpenStreetMap entfernt das Skript vor dem Speichern. Ein Export von Hand über overpass-turbo.eu geht weiterhin, enthält diese Angaben aber und gehört nie ins Repository.
- Gibt es schon Daten, fragen `airport:fetch` und `airport:import` nach. Ohne Zustimmung bleibt alles, wie es ist. Vor dem Ersetzen kommt der alte Stand nach `atc-sim-json/_backup/<icao>/` oder `_backup/import/`, je Vorgang in einen eigenen Ordner mit Datum und Uhrzeit. Alte Sicherungen löscht niemand automatisch.
- Viele Plätze auf einmal: `create-airport-JSONs.ps1` im Hauptordner sucht je Land oder Bundesland einen Platz ähnlich EDLE. Ohne Angabe entsteht nur die Liste `atc-sim-json/auswahl.csv`, `-Land DE -Holen` lädt die Daten für alle Bundesländer, `-Anzahl 5` begrenzt den Lauf.
- Beides geht auch über das Menü von `Start_ATC-Sim.ps1`, Punkte 8 bis 10.
- Fällt OpenStreetMap aus, wird nur `base.json` erneuert, eine vorhandene `osm.geojson` bleibt.
- Nicht enthalten sind An- und Abflugverfahren, Betriebszeiten, Rollrichtungen und Parkpositionen.
- `npm run sources:test` prüft Umwandlung und Import ohne Netz.

**Profil berechnen, ansehen und korrigieren**

| Aufruf in `atc-sim/` | Wirkung |
|---|---|
| `npm run airport:extra -- --icao edle` | holt FAA (USA) oder openAIP (übrige Länder): Funk, Seite der Platzrunde, versetzte Schwellen. `airport:fetch` macht das selbst, sobald es kann |
| `npm run airport:profile -- --icao edle` | berechnet `atc-sim-json/edle/profil.json` und lässt je Richtung sechs Probeflüge laufen. `--all` nimmt jeden Platz ohne Profil, `--recalculate` ersetzt ein vorhandenes |
| `npm run airport:edit -- --icao edle` | zeigt das Profil im Browser zum Korrigieren. Auch über `Flugplatz-Profile.ps1` |

- openAIP braucht einen kostenlosen Schlüssel. Er steht in `atc-sim-json/openaip-key.txt`, also außerhalb des Repositorys.
- `status` im Profil nennt je Teil `berechnet` oder `geprüft`. Der Import übernimmt das in die Flughafendatei.
- Daten von openAIP (CC BY-NC 4.0) stehen nur in `openaip.json` und `profil.openaip.json`. Sie dürfen nie in eine Datei mit OpenStreetMap-Daten (ODbL). `withOverlay()` legt sie erst im Speicher darüber.
- Der Import nimmt auch `../../atc-sim-json/<icao>/profil.json` als Profil. Danach wie oben registrieren.
- Berechnet wird für eine befestigte Piste und kleine Flugzeuge (Positionen der Größe `S`).
- `npm run profile:test` prüft alles ohne Netz.

### 1.9 Segelflug

`glider` in den Flughafendaten schaltet Windenbetrieb frei:

- `takeoffStrip`, `landingStrip`: Grasbahnen als `{ a, b }`, beide auf derselben Seite der Piste
- `area: { center, topM }`: Gebiet zum Kreisen und größte Höhe über dem Platz
- `lights`: Orte der gelben Warnlichter

Die Schicht bestimmt mit `gliders: [{ callsign, launchesMin, flightMin }]`, wer wann startet und wie lange er oben bleibt. Zwischen zwei Starts braucht die Winde etwa zweieinhalb Minuten. Der Umwandler nimmt die Bahnen aus der Karte (`TKOF` und `LDG`), Gebiet und Lichter stehen im Profil.

---

### 1.10 Platzregeln, Hubschrauber und Sprungzone

```json
"rules": {
  "nightApproach": true,
  "hours": { "regular": ["08:00", "20:30"], "ppr": [["06:00", "08:00"], ["20:30", "22:00"]] },
  "trainingCircuits": { "banned": [["06:00", "09:00"], ["20:00", "22:00"]], "quietOnly": [["13:00", "15:00"]], "belowKg": 2000 }
},
"heliport": { "pad": { "x": -254, "y": -112 }, "hold": { "x": -330, "y": -1150 } },
"dropZone": { "x": 350, "y": 395 }
```

- `nightApproach: false` verbietet Anflüge von 20:00 bis 5:30 Uhr. An Plätzen mit Lotsen werden sie dann schon vorher umgeleitet, am Info-Platz entscheidet der Spieler. Ohne Angabe ist Nachtanflug erlaubt.
- `hours`: `regular` ist für alle offen, `ppr` nur mit Voranmeldung, sonst ist geschlossen. Ein Zeitraum darf nicht über Mitternacht gehen, dafür zwei Einträge anlegen.
- `trainingCircuits`: `banned` untersagt Platzrunden, `quietOnly` verlangt ein Lärmzeugnis, ab `belowKg` sind sie nie erlaubt.
- In der Schicht: `ppr: ["D-EHXQ"]` meldet Flüge an, `circuits` und `quiet` an einem Flug beschreiben Übungsrunden, `helicopters: [{ callsign, atMin, stayMin }]` und `jumps: [{ callsign, atMin, jumpers }]` bringen Hubschrauber und Springer. Springer und Segelflug schließen sich in einer Schicht aus.
- `jets: "ambulance"`: Jets brauchen am Flug `ambulance: true`, sonst startet die Schicht nicht.
- `unattended: [["13:15", "13:45"]]`: Die Flugleitung ist nicht besetzt. Der Spieler kann nichts sagen, Piloten halten sich selbst an die Regeln, nichts zählt als verpasst. Eigene Szenarien beginnen nie in so einer Zeit.
- `airspace: { "floorFt": 1500, "radiusM": 3000 }`: Kleinflugzeuge bleiben im Umkreis der Pistenmitte 50 ft unter dieser Höhe über dem Meer. Der Kreis ist eine Vereinfachung.
- `toraM` an einer Pistenrichtung: Startstrecke, falls sie kürzer als die Piste ist. Typen mit längerem `takeoffRollM` dürfen dort nicht im Flugplan stehen.
- `surface` an einer Pistenrichtung: `"asphalt"` (Standard) oder `"grass"`. Gras verlängert Start- und Landestrecke, nass noch mehr.
- `heliport.routes: [{ name, hold, notWithGliders }]`: Jeder Weg hat einen eigenen Wartepunkt, `route` am Hubschrauber wählt ihn, sonst gilt der erste offene. `yields: true` lässt Hubschrauber warten, solange ein Motorflugzeug im Endanflug, auf der Piste oder gerade gestartet ist.
- Bei echten Plätzen gehören diese Angaben ins Profil unter `airport` oder nach `scripts/airports/<icao>.rules.json`, sonst überschreibt sie der nächste Import. Die Regeldatei gilt vor dem Profil und übersteht eine Neuberechnung. Hubschrauberwege stehen dort als Himmelsrichtung und Entfernung vom Hubschrauberplatz der Karte.

### 1.11 Seed-Modus und Schriftzug

- Jeder Platz aus `REAL_AIRPORTS` bekommt Seed-Modus und eigenes Szenario von selbst. Dafür braucht er in `src/sim/scenario.ts` einen Eintrag in `FIELDS`: Parkpositionen für Abflüge, Kennzeichen und je Betriebsrichtung die Einflugpunkte. Für „Aktuelles Wetter“ genügt in Deutschland `geo`, in den USA braucht der Platz eine Messstation in `STATIONS` (`src/data/weather-services.ts`).
- Parkpositionen am Rollweg brauchen etwa 24 m Abstand untereinander und 25 m zur Rollspur, sonst blockieren sich rollende Flugzeuge.
- `tribute?` im Profil legt einen anklickbaren Schriftzug ins Gras: `text`, `note`, `url`, `pos`, `hdg` (Leserichtung), `widthM`. Er darf Piste und Rollwege nicht berühren, `airfield:test` prüft das. Der Überblick blickt dann von der lesbaren Seite.

## 2. Schicht hinzufügen

Zuerst Name und Beschreibung in beiden Sprachen unter `level` eintragen (`src/i18n/de.ts` und `en.ts`), dann in den Daten darauf verweisen:

```ts
const MY_LEVEL: LevelDef = {
  id: "evening",
  get name() { return T.level.evening.name; },               // Getter, damit der Sprachwechsel greift
  get description() { return T.level.evening.description; },
  airportId: "kestrel",
  startClockMin: 18 * 60,      // Beginn um 18:00
  durationMin: 45,             // Länge der Schicht (Spielminuten)
  runwayId: "27",
  wind: { dirDeg: 250, speedKt: 12 },
  maxAircraft: 10,             // gleichzeitig aktive Flugzeuge, bestimmt direkt die Schwierigkeit
  targetMovements: 12,         // Ziel für die Bewertung (Landungen + Starts)
  flights: [
    { callsign: "AUR201", airline: "Aurora Air", typeId: "A320", kind: "dep", atMin: 0, standId: "S2" },
    { callsign: "VLT310", airline: "Northwind", typeId: "B738", kind: "arr", atMin: 2 },
    // ...
  ],
};
```

Regeln:

- `atMin` zählt Minuten ab Schichtbeginn. Anflüge erscheinen dann am Einflugpunkt (etwa 31 km entfernt)
- Abflüge brauchen eine `standId`. Zwei Abflüge dürfen nicht gleichzeitig dieselbe Position nutzen
- Anflüge brauchen keine Position, beim Abrollen wird automatisch eine freie zugewiesen
- Schwere Abflüge passen nur auf Positionen mit `size: "L"`. Unpassende Positionen, doppelte Rufzeichen oder unbekannte Anflugpunkte melden beim Erzeugen der Welt einen klaren Fehler
- `entryFix` / `arrivalRoute` / `initialAltFt` / `initialSpeedKt` ersetzen den Standardanflug. Die Route beginnt mit dem Punkt nach dem Einflug. Ohne Angabe gelten Einflug und Verfahren des Flughafens
- `seed?: string` kennzeichnet wiederholbare Flugpläne. Der Generator in `sim/challenge.ts` erzeugt 12 Flüge aus Version und vereinheitlichtem Seed. Wer seine Regeln ändert, muss `CHALLENGE_VERSION` erhöhen
- `airline` ist ein interner Name und bestimmt die Lackierung. Er wird nicht angezeigt und nicht übersetzt
- Mit Platzrunde brauchen Kleinflugzeuge keine `arrivalRoute`, der `entryFix` sollte auf der Seite der Platzrunde und in Startrichtung hinter dem Platz liegen, damit der Einflug mit 45 Grad passt. Flugzeuge mit direktem Anflug nennen einen Punkt auf der Anfluglinie, zum Beispiel `["F26"]`
- Kleinflugzeuge: `UL`, `SEP`, `SEPL` (Tiefdecker) und `MEP` (zweimotorig). Als Rufzeichen dient das Kennzeichen, zum Beispiel `D-EXWN`, im Funk wird es buchstabiert
- Den Flugplan am besten nach `atMin` sortieren. Fällige Flüge werden einzeln geprüft, ein Abflug ohne freie Position blockiert also keine späteren Anflüge
- Drei Stellschrauben für die Schwierigkeit: `maxAircraft` (gleichzeitiger Druck), Abstand der Flüge (`atMin`), `targetMovements` (Schwelle der Bewertung)
- `handover?: { atMin, predecessorUntilMin }` lässt eine Schicht mitten im Betrieb beginnen. Bis `predecessorUntilMin` steuert der Bot, danach laufen Anfragen auf, bei `atMin` übernimmt der Spieler. Alle anderen Zeiten zählen weiter ab Minute 0, auch `startClockMin` und `durationMin`. Vor der Übernahme sollte niemand landen oder starten, damit die Wertung bei null beginnt
- `sky?: [{ atMin, visibilityM, rain }, ...]` beschreibt das Wetter: Sicht von 300 (dichter Nebel) bis 20000 (klar), Regen von 0 bis 1. Zwischen den Zeitpunkten wird übergeblendet. Die Sicht wirkt auf die Regeln: unter 5000 und unter 1500 m gelten strengere Abstände, Jets landen ab 600, Turboprops ab 1000, Kleinflugzeuge ab 1500 m. Aus denselben Angaben entsteht die Vorhersage. In einer Nebelschicht genug Zeit nach der Besserung einplanen. Winde, Hubschrauber und Springer achten noch nicht auf die Sicht, dort klares Wetter wählen. Wer Wind ändern will, nutzt `operations`
- `temperatureC?` ist die Temperatur der Schicht in °C. Ohne Angabe lost das Spiel sie aus dem Schlüssel der Schicht aus. Wärme verlängert die Strecken.
- `promptBoarding: true` an einem Flug: alle sitzen pünktlich. Für Schichten, deren Aufgabe an diesem Flug hängt, zum Beispiel OPS203 und OPS204 im Betriebsfenster.
- Jeder Flugzeugtyp braucht ein `kind` aus `AIRCRAFT_KINDS` (`src/sim/types.ts`), es wählt das Piktogramm im Flugstreifen. Kennzeichen für Linienflüge zieht das Spiel selbst, im Flugplan steht nur das Rufzeichen.
- Beladung und Boarding werden je Flug aus der Schicht ausgelost und stehen nicht im Flugplan. Grundlage sind die Felder `load` in `src/data/aircraft-types.ts`: `emptyKg`, `maxKg`, `landingKg`, `seats`, `fuelKg`, `freightKg`, `mailKg`. `takeoffRollM` und `landingRollM` gelten für übliche Beladung bei 15 °C. Geprüft wird das mit `npm run load:test`.
- `typicalMin?` ist die im Menü angezeigte Spieldauer, falls sie von `durationMin` abweicht
- `operations?: OperationDef[]` fügt feste Betriebsereignisse hinzu. Jedes braucht eine eindeutige `id`, `name` (ebenfalls als Getter), `announceMin` (Ankündigung), `atMin` (geplanter Beginn) und `durationSec` (Dauer in Spielsekunden). `kind: "inspection"` lässt sich nach der Ankündigung vorziehen. Zum Termin gibt es keine neuen Freigaben, die Kontrolle beginnt nach dem letzten freigegebenen Flug, die Dauer zählt ab dem echten Beginn. `kind: "weather"` hat zusätzlich `wind: { dirDeg, speedKt, gustKt? }`, gilt zu festen Zeiten und stellt danach den Grundwind wieder her. Wetterfenster dürfen sich nicht überschneiden, jedes Ereignis muss innerhalb der Schicht enden.
- Windanteile auf der Piste und die Seitenwindgrenzen leicht / mittel / schwer 15 / 24 / 28 kt stehen in `sim/operations.ts`. Das sind Spielregeln. Flüge auf der Piste oder mit Landefreigabe werden nicht durch Wetter oder Kontrollen verdrängt. Bei neuen Ereignissen Ankündigung, gemeinsame Freigabeprüfung, Ende, Planprognose und deterministische Wiederholung testen, damit niemand ohne Vorwarnung scheitert.

Eigene Schichten von CAMASS liegen in `src/content/` (Vorbild `schwarze-heide.ts` mit `schwarze-heide-texts.ts`) und stehen nicht unter MIT. Jede neue Datei dort in `src/content/LICENSE.md` eintragen.

Zum Schluss die Schicht im Array `LEVELS` in `src/data/levels.ts` eintragen, dann erscheint sie im Offenen Sektor, Schichten auf `kestrel` unter Kestrel Klassik.

---

## 3. Einstieg zum Testen (URL-Parameter)

| Parameter | Wirkung |
|---|---|
| `?level=tutorial` | Menü überspringen, Schicht direkt öffnen |
| `?menu=sector` | Bildschirm direkt öffnen, ohne Splashscreen (`main`, `sector`, `classic`, `options`) |
| `?level=own-scenario&seed=EDLD-0930-N-270-08-CLEAR-0001` | Eigenes Szenario nach Code öffnen |
| `&fast=540` | Welt vor dem ersten Bild 540 Spielsekunden vorspulen (für spätere Szenen) |
| `&bot=1` | Test-Bot steuert während des Vorspulens (zeigt sofort Landungen und Starts) |
| `&lite=1` | Schatten aus, Pixelverhältnis 1 (für Screenshots ohne Bildschirm, nicht zum Spielen) |
| `&view=tower\|overview\|follow\|top` | Startansicht festlegen |
| `&mode=standard` | Standardmodus mit Rollfreigaben und Übergaben; ohne Angabe gilt „Mit Hilfe“ |
| `&safety=guarded` | Schutz einschalten |
| `&radio=airfield\|tower\|regional\|international` | Funkbetrieb ausprobieren, ersetzt die Frequenzen des Flughafens |
| `&seed=KESTREL-2026` | Seed für `level=seed-challenge`, `seed-k1t7` oder `seed-edld` |
| `&paused=1` | Nach dem Vorspulen pausieren, praktisch für bestimmte Zeitfenster oder Screenshots |
| `&lang=en` | Sprache festlegen (`de` oder `en`), hat Vorrang vor der gespeicherten Wahl |

Beispiel: `http://localhost:5173/?level=morning-rush&fast=700&bot=1`

---

## 4. Nach jeder Änderung ausführen

```bash
cd atc-sim
npm run accept      # Typen, Daten, Spielablauf, Reihenfolge, Seeds, Grenzfälle, Sprachen und Spielstände
npm run build
```

`sim:test` enthält eine Prüfung des kompletten Ablaufs: Der Bot spielt eine ganze Schicht, zu wenige Landungen und Starts gelten als Fehler. Nach Änderungen an Flughafen oder Flugplan schlägt sie meist zuerst an. Genau dafür ist sie da: Sie fängt Datenänderungen ab, die den Spielablauf zerstören.

## Simulation und Schutz (2026-10-18)

1× ist jetzt Echtzeit. Jede Anweisung wartet auf Funkspruch und vollständige Rückmeldung. Neue Schichten brauchen deshalb genug Zeit für Funk und Rollen. Die Sollzeit für Abflüge liegt 8 Minuten nach der Anfrage, Seed-Schichten haben 45 Minuten Rahmen. Regeln und Prüfung im Detail: [Simulation und Steuerung](ATC-PHYSICS-AND-CONTROL.md).
