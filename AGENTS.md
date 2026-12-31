# AGENTS.md

## Aufbau des Repositorys

- Die Wurzel ist nur eine Hülle. Die eigentliche App ist das einzelne npm-Projekt in `atc-sim/`. Alle npm-Befehle dort ausführen.
- Schichtentrennung (feste Regel): `atc-sim/src/sim/` ist reine, deterministische Simulation (fester Schritt mit 10 Hz, `TICK = 0.1`) und darf niemals `three`, `react`, `src/ui` oder `src/views` importieren. Kein Linter prüft das, also beim Review darauf achten. Einzige Ausnahme nach außen ist `src/i18n`, das selbst keine Abhängigkeiten hat. `src/data/` = Flughäfen und Schichten als Daten, `src/views/` = three.js-Szene, `src/ui/` = React, `atc-sim/scripts/` = Tests ohne Browser.
- Echtzeit, Vorspulen und Wiederholung laufen alle über `World.step()` (`src/sim/world.ts`). Die Simulation muss deterministisch bleiben (keine Systemzeit, Zufall nur über `Rng`).
- `docs/` = deutsche Entwurfsdokumente. `refs/`, `.workbuddy/`, `atc-sim/.tmp/`, `atc-sim/dist/` stehen in der `.gitignore`.

## Name, Version und Lizenz

- Das Spiel heißt „Runway Vacated: Air Traffic Control Strategy“ und wird von CAMASS weiterentwickelt. Name, Version und Urheber liest das Spiel aus `src/about.ts`.
- Version als Major.Minor.Patch in `atc-sim/package.json`. Nach 0.3.0 steigt mit jeder neuen Version nur der Patch (0.3.1, 0.3.2 …), bis CAMASS etwas anderes festlegt: `npm version patch --no-git-tag-version` in `atc-sim/` ausführen und `CHANGELOG.md` ergänzen, auf Englisch und ohne Datumsangaben. `npm run radio:test` prüft beides.
- In `LICENSE` bleibt die Zeile `Copyright (c) 2026 starlake4G` samt Lizenztext immer unverändert stehen, das verlangt die MIT-Lizenz. Auch die Nennung in den Menüs (`Credits`) bleibt.
- Bis 0.3.12 hieß das Spiel Final Vector. Intern bleibt der alte Name stehen, sonst gingen Spielstände verloren: Speicherschlüssel im Browser beginnen mit `final-vector.`, dazu die Kennung in der Spielstanddatei, die Datenbank der Umgebung und `FINAL_VECTOR_SPIEL`. Diese Bezeichner nicht umbenennen. Daten mit dem alten Präfix `kestrel.` werden nicht mehr übernommen, `src/ui/storage.ts` löscht sie beim Start. Der erfundene Flughafen (`kestrel`, im Menü „Kestrel Klassik“) und der Standard-Seed behalten ihre Bezeichner, sonst passen Spielstände und Bestwerte nicht mehr.

- Eigene Grafiken, Musik, Klänge und Schichten von CAMASS gehören nach `atc-sim/src/content/` und in die Tabelle in `src/content/LICENSE.md`: alle Rechte vorbehalten, nicht MIT. Code, der nur Inhalte lädt, bleibt außerhalb. Name „Runway Vacated“ und Logo gehören ebenfalls CAMASS. `radio:test` prüft die Tabelle.
- Alle Flughafendateien außer `kestrel.json` enthalten Daten aus OpenStreetMap und stehen unter der ODbL 1.0, der Code unter MIT. Quelle und Lizenz gehören in `AirportDef.source`, `LICENSE`, `src/data/airports/LICENSE.md` und auf den Bildschirm (`DataSource` in Auswahl, Optionen und 3D-Ansicht). `npm run airfield:test` prüft das.
- Keine Namen von Firmen oder Vereinen, keine Adressen und Telefonnummern ins Repository. OSM-Exporte enthalten solche Angaben, deshalb nie den Export selbst ablegen.
- Bei jeder neuen Datenquelle, die mit dem Spiel ausgeliefert oder ins Repository gelegt wird, vorher die Lizenz prüfen und die Hinweise im selben Schritt nachziehen: `LICENSE`, `src/data/airports/LICENSE.md`, Credits und Quellenangabe im Spiel.
  - Kommt die Umgebung aus den Spieldateien (FEA-005), gehört sie zum Repository: Den Satz in `src/data/airports/LICENSE.md`, dass sie nicht dazugehört, anpassen.
  - Höhendaten (FEA-014) brauchen einen eigenen Quellenhinweis.
  - ODbL- und openAIP-Daten nie in dieselbe Datei.
  - Ins Repository nur bereinigte Daten ohne Namen, Adressen und Telefonnummern, nie den Rohexport.
- Dieses Repository ist öffentlich. Öffentlich sind nur die Plätze in `scripts/public-airports.ts`. Alle anderen liegen samt Schichten und Texten in `atc-sim-json/spiel/`, die Werkzeuge zum Erstellen neuer Plätze samt Profilen, Platzregeln und Tests in `atc-sim-json/werkzeuge/` (Anleitung dort: `ANLEITUNG.md`). Nichts davon hierher kopieren und keine privaten Plätze in Commits, Changelog oder Issues nennen.
- `npm run public:check` (`scripts/public-check.ts`) bricht ab, sobald Privates im Repository liegt. Die Prüfung nie umgehen. Einen Platz nur freigeben, wenn CAMASS es ausdrücklich sagt. Die Fassung für itch.io (`build:itch`) enthält ebenfalls nur öffentliche Plätze.
- `scripts/private-airports.ts` liest private Plätze für Vite, `src/data/private-airports.ts` meldet sie im Spiel an. Das Spiel muss ohne den Ordner bauen und alle Tests bestehen. Tests ohne Browser sehen nur öffentliche Plätze.
- Neue Tabellen je Platz (wie `FIELDS` oder `CLIMATE`) brauchen immer auch einen Weg für private Plätze: `privateTable()`.
- `Start_ATC-Sim.ps1` ist ein Menü über den npm-Befehlen und muss mit Windows PowerShell 5.1 laufen (UTF-8 mit BOM, CRLF). Schutz und Logik gehören in die npm-Skripte, nicht ins Menü.

## Flughäfen und Kleinflugzeuge

- Die Dateien echter Plätze werden erzeugt, nie von Hand ändern. Anpassungen gehören ins Profil bei den Werkzeugen (`atc-sim-json/werkzeuge/profile/`), danach dort `npm run airport:import -- --icao <code>`.
- openAIP steht unter CC BY-NC 4.0 und darf nie in dieselbe Datei wie OpenStreetMap-Daten (ODbL).
- Mit `scenery` baut `src/views/airfield-model.ts` den Platz aus den Daten, ohne gilt das feste Modell von Kestrel in `airport-model.ts`. Gemeinsame Hilfen liegen in `model-tools.ts`.
- Eine Schicht nutzt eine Richtung (`LevelDef.runwayId`). Rollhalt, Aufrollpunkt, Verfahren und Rollrichtungen können je Richtung verschieden sein. Texte und Anzeigen lesen die Piste aus `world.idx.runway.id`, nie fest „27“.
- Kleinflugzeuge haben `light` in `src/data/aircraft-types.ts`. Ihr Verhalten in der Luft (Reihenfolge, Vollkreis, verlängerter Gegenanflug) steht in `src/sim/pilots.ts`, die Form der Platzrunde in `src/sim/circuit.ts`, das Rollen in `ground.ts`.

## Segelflug

- `src/sim/gliders.ts` steuert Segelflugzeuge, Winde und Warnlicht. Sie stehen bewusst nicht in `World.aircraftList()`, damit Pisten- und Abstandsregeln sie nicht sehen. Wer alle Flugzeuge braucht (Bild, Listen, Auswahl), nimmt `World.everyone()` und `World.find()`.
- Einzige Verbindung zum Motorflug ist `lightOn`: `pilots.ts` lässt dann niemanden starten, und die Winde wartet auf die Piste (`inTheWay`).
- Segelflugzeuge haben `kind: "dep"` und `glider`. Neuer Code, der `kind` oder `phase` auswertet, muss `glider` zuerst prüfen.

## Platzregeln, Hubschrauber und Fallschirmspringer

- `src/sim/rules.ts` leitet aus `rules` in der Flughafendatei und der Uhrzeit ab, was erlaubt ist. Zeiten sind Ortszeiten. Fehlt eine Angabe, gibt es keine Einschränkung. Die Grenze zur Nacht (`isNight`) gilt für Regeln und Bild gemeinsam.
- Platzregeln echter Plätze stehen in den Regeldateien der Werkzeuge, der Import übernimmt sie. Nur einzelne Fakten in eigenen Worten, nie Seiten, Karten oder nachgezeichnete Strecken der DFS.
- `checkFlights` in `rules.ts` lehnt Schichten ab, die gegen feste Platzregeln verstoßen (Jets, Startstrecke). `World.unattended` sperrt alle Eingaben außer Segelflug.
- `pilots.ts` legt beim ersten Funkspruch fest, was zu entscheiden ist (`pilot.question`) und was richtig wäre (`pilot.allowed`). `allowed` darf nie in der Oberfläche erscheinen.
- Entscheidungen ohne Empfehlung tragen in `CommandOption` ein `hotkey` (J oder K). `recommendedCommand` liefert dann nichts, `decisionFlights` zählt sie trotzdem.
- `src/sim/visitors.ts` steuert Hubschrauber und Absetzflugzeuge. Wie Segelflugzeuge stehen sie nicht in `aircraftList()` und haben `visitor`. Die Position der Springer wird nur aus der Zeit berechnet.
- Wer auf andere wartet, darf nicht gleichzeitig von ihnen erwartet werden: Ein Hubschrauber am Boden blockiert keinen Absprung, sonst warten beide ewig.

## Funk und Frequenzen

- Aufgabe und Frequenz sind getrennt. Regeln fragen nach einer Aufgabe (`TWR`, `GND`, `DEL` ...), `RadioPlan` in `src/sim/frequencies.ts` liefert die zuständige Stelle. Frequenzen nie in Code oder Texte schreiben.
- Reihenfolge: Funkbetrieb aus der Auswahl (`World`-Option `radio`), sonst `radio` aus der Flughafendatei, sonst der Standard zu `size` aus `src/data/radio.ts`.
- `src/sim/pilots.ts` übernimmt, was der Spieler nicht steuert: Piloten am Info-Platz und den externen Anflug. Am Info-Platz gibt es keine Freigaben.
- Teilen sich Aufgaben eine Frequenz, entfällt die Übergabe. `World` wechselt dann selbst zur nächsten Aufgabe.
- `World.answerTime()` sagt, wie lange eine Anfrage noch offen sein darf (`src/sim/answer-time.ts`). Die Frist zählt nur, solange der Schritt möglich ist, sonst verliert jemand Punkte, weil die Piste belegt ist.
- ATIS (`src/ui/atis.ts`) ist reine Information und darf Regeln nie beeinflussen.
- Der Funkbetrieb gehört zu Spielstand, Wiederholung und Bestwert. Neue Optionen dieser Art dort ebenfalls eintragen.

## Ton

- `src/ui/speech.ts` macht aus Funkzeilen gesprochenen Text und verwaltet die Warteschlange, ohne Browser testbar. `src/ui/voices.ts` verteilt die Stimmen. `src/ui/soundscape-model.ts` berechnet, wie Flugzeuge und Umgebung von der Kamera aus klingen, `src/ui/soundscape.ts` erzeugt daraus den Klang. `src/ui/audio.ts` steuert Stimmen, Rauschen, Signale und Mischung. Ton liest die Simulation nur und beeinflusst sie nie.

## Wetter und Ansichten

- Umgebungsdaten sind reine Optik. `src/sim` darf sie nie lesen. Nur Formen speichern, keine Namen. Die Kartenserver betreiben Freiwillige: nie in Schleifen oder Tests abfragen, die Pausen nach Fehlern in `src/ui/surroundings.ts` nicht verkürzen. Ändert sich das Format, `SURROUNDINGS_VERSION` erhöhen.
- Eigene Szenarien: Ändert sich der Generator in `src/sim/scenario.ts`, `SCENARIO_VERSION` erhöhen, für die Seed-Schichten echter Plätze `FIELD_SEED_VERSION`. Amerikanische Kennzeichen beginnen nie mit einer Null und haben höchstens fünf Zeichen nach dem N. Der Code muss unter 40 Zeichen bleiben, sonst schneidet `normalizeChallengeSeed` die Nummer ab und alle Varianten werden gleich.
- Aktuelles Wetter: `src/data/weather-services.ts` kennt Dienste und Umrechnung, `src/ui/live-weather.ts` fragt ab, `src/sim/live-weather.ts` packt die Messung in den Szenario-Code. Die Simulation fragt nie selbst. Nie ohne Klick des Spielers abfragen, die Pause von 10 Minuten nicht verkürzen, in Tests nur gespeicherte Antworten (`scripts/test-weather.mjs`). Plätze mit `ED…` nutzen den Deutschen Wetterdienst, amerikanische brauchen einen Eintrag in `STATIONS`. Die Quelle muss überall stehen, wo die Daten stehen.
- Jeder neue Dienst, jede Datenquelle und jede Bibliothek gehört in `src/data/credits.ts` mit Lizenz und in beide Sprachdateien (`credits`). Der Bildschirm „Credits“ zeigt sie von selbst.
- Wolken (`src/views/clouds.ts`) sind reine Optik. `LevelDef.clouds` ist die gemessene Bewölkung, sonst folgt sie aus `sky`.
- `LevelDef.sky` gehört seit 0.2.9 zu den Regeln: `src/sim/sky.ts` rechnet Sicht, Mindestsicht und Vorhersage aus, `src/views/sky.ts` macht daraus das Bild. Spielstände vergleichen es mit. Regen bleibt Optik und Ton.
- `sightRules(env)` in `runway.ts` gilt nur an Plätzen mit Lotsen. Am Info-Platz entscheiden Piloten in `pilots.ts` (`waitForWeather`).
- Routen mit Vollkreis immer mit `makeLoopRoute` bauen. `makeRoute` sucht den nächsten Punkt auf der ganzen Route und überspringt den Kreis.
- Der Turmblick folgt der Auswahl (`gazeId` in `scene3d.ts`), bis der Spieler zieht. Das ist reine Ansicht und steht nicht im Spielstand.
- `AirportDef.tower` ist optional. Code, der die Turmposition nutzt, braucht einen Weg ohne sie.

## Sprachen

- Alle sichtbaren Texte stehen in `src/i18n/`. `de.ts` ist Standardsprache und Vorlage, `en.ts` muss dieselben Schlüssel haben, sonst schlägt `npm run typecheck` fehl. Keine Texte direkt in Komponenten oder in der Simulation.
- Texte immer erst bei Gebrauch über `T.bereich.schluessel` lesen, nie in einer Modulkonstante speichern. In Datenobjekten Getter verwenden (`get name() { return T.level.tutorial.name; }`).
- Texte dürfen den Ablauf nie beeinflussen. Die Dauer von Funksprüchen berechnet `transmissionSeconds()` in `src/sim/radio.ts` aus der Art des Befehls, nicht aus dem Text. Neue Befehle dort eintragen. `npm run i18n:test` prüft, dass beide Sprachen auf den Tick gleich ablaufen.

## Tastatur

- Alle Tasten stehen in `src/ui/keys.ts` als `KeyboardEvent.code`, also als Platz auf der Tastatur. Nie `event.key` mit Buchstaben vergleichen und nie F-Tasten benutzen, sie gehören Browser und Windows.
- Funktexte immer über `R` aus `src/i18n` lesen, alles andere über `T`. `R` ist an Plätzen mit eigener Funksprache eine andere Sprache (`src/i18n/en-us.ts`).
- Texte nennen Tasten nur als Platzhalter wie `{clearance}` und laufen durch `withKeys()` aus `src/ui/key-text.ts`. `npm run keys:test` prüft beides.
- Neue Aktion: in `ACTION_GROUPS`, `DEFAULT_KEYS` und in beiden Sprachdateien (`action`, `short`) eintragen.
- Browsertests drücken Buchstaben, Puppeteer nutzt die Plätze der US-Tastatur.

## Spielstände und Übernahme

- Ein Spielstand ist das Aktionsprotokoll, kein Abbild der Welt (`src/sim/save.ts`). Beim Laden wird die Schicht nachgerechnet und mit gespeicherten Positionen verglichen. Ändert sich Physik, Bot oder Flugplan, lehnt das Laden alte Stände ab, statt falsch weiterzuspielen. Neue Spieleraktionen gehören deshalb immer ins Protokoll (`JournalAction` und `World.applyAction()`).
- `LevelDef.handover` lässt den Bot (`src/sim/bot.ts`) die ersten Minuten spielen, bevor der Spieler übernimmt. Änderungen am Bot ändern also den Beginn dieser Schichten. `npm run save:test` prüft Dauer und Note.
- Die Spielstanddatei (`src/ui/savefile.ts`) enthält nur die dort aufgezählten Einträge aus `localStorage`. Neue Schlüssel, etwa für die Karriere, in `OPTIONS` oder `belongsInFile` eintragen oder im Test bewusst ausnehmen. Bestwerte müssen auch aus älteren Dateien lesbar bleiben: Ändert sich ihr Format, beim Lesen umwandeln.
- Die Schlüsseldatei `atc-sim-json/save-keys.json` liegt neben dem Repository, ist geheim und nie Teil eines Commits. Frühere Schlüssel nie löschen, Nummer 0 gehört dem öffentlichen Testschlüssel. `npm run build:itch` prüft, dass der eigene Schlüssel im Build steckt.

## Befehle (Arbeitsverzeichnis: `atc-sim/`)

- `npm run dev`: Vite-Entwicklungsserver auf http://localhost:5173, nur auf diesem Rechner erreichbar. `npm run dev:lan` öffnet ihn bewusst für das lokale Netz.
- `npm run accept`: das Prüftor (läuft auch in der CI), Typprüfung + alle Logiktests. Vor jedem „fertig“ ausführen.
- Einzelne Logiktests (ohne Browser): `npm run ground:test`, `load:test`, `sim:test`, `gameplay:test`, `planning:test`, `challenge:test`, `edge:test`, `experience:test`, `operations:test`, `decisions:test`, `control:test`, `i18n:test`, `save:test`, `radio:test`, `view:test`, `stations:test`, `airfield:test`, `glider:test`, `surroundings:test`, `scenario:test`, `weather:test`, `savefile:test`, `keys:test`, `access:test`, `everyday:test`, `fog:test`, `private:test`. Jeder ist ein `tsx`-Skript in `scripts/`. Für neue Tests die Hilfsfunktionen und das Muster der passenden Gruppe übernehmen. Bei Fehlern endet das Skript mit einem Code ungleich null.
- `npm run typecheck`: `tsc --noEmit` mit `strict` + `noUnusedLocals`.
- Browsertests: `npm run dev` in einem Terminal starten, dann `npm run ui:test` (Varianten: `planning:ui:test`, `experience:ui:test`, `operations:ui:test`, `decisions:ui:test`, `control:ui:test`, `visual:ui:test`, `save:ui:test`, `sound:ui:test`, `view:ui:test`, `stations:ui:test`, `airfield:ui:test`, `menu:ui:test`, `weather:ui:test`, `savefile:ui:test`, `keys:ui:test`, `everyday:ui:test`, `fog:ui:test`, `strips:ui:test`, `layout:ui:test`). `layout:ui:test` ist ein Abnahmekriterium: Texte dürfen sich in keiner Fenster- und Schriftgröße überlappen. Gibt es private Plätze, vorher `npm run dev:public` statt `npm run dev` starten. Benötigt lokales Chrome/Edge (Pfad per Umgebungsvariable `CHROME_PATH`), dauert Minuten, Screenshots landen in `.tmp/`. Andere Adresse als Argument: `npm run ui:test -- http://localhost:5174`. Die Tests suchen nach deutschen Texten, bei Textänderungen also mit anpassen.
- `npm run build` = Typprüfung + `vite build`. Die CI (`.github/workflows/deploy.yml`, bei Push auf `main`) führt `npm run accept` und danach `npm run build:public -- --base=/atc-sim/` für GitHub Pages aus. Lokale Builds brauchen `--base` nicht.
- Es gibt weder Linter noch Formatter. Typprüfung und Testskripte sind das ganze Prüftor.

## Konventionen

- Vor jeder neuen Umsetzung die offenen [GitHub-Issues](https://github.com/RamonaTigier/atc-sim/issues) lesen und passende mit umsetzen. Nach jedem Release Issues und Meilenstein (Versionsnummer) schließen.
- Bei jeder neuen Version `src/content/news-texts.ts` anpassen (Vorschau ohne Termin, Neuigkeiten, bekannte Fehler in Spielersprache, Deutsch und Englisch). `i18n:test` prüft die Versionsnummer.
- Kommentare im Code auf Englisch. Dokumente, Testnamen und Testausgaben auf Deutsch. Commit-Nachrichten seit 0.3.0 auf Englisch: übliches Präfix (`feat:` / `fix:` / `docs:` / `chore:` / `polish:`) + englische Zusammenfassung, oder die englische Release Note der Version aus dem Projektdokument unverändert.
- Farben nur als Rollen aus `src/ui/themes.css` verwenden, Schriftgrößen immer mit `--text-scale`, Zustände nie nur durch Farbe zeigen. Regeln und Grenzen: `docs/BARRIEREFREIHEIT.md`. `npm run access:test` prüft Kontraste und Schriftgrößen.
- Höhen für Kleinflugzeuge gelten über dem Platz: `lightAltM` in `src/sim/airport.ts` rechnet sie an hoch gelegenen Plätzen um.
- Die Zahl der Prüfungen ändert sich mit jeder Änderung. Angaben in READMEs oder CI-Kommentaren nicht trauen, maßgeblich ist das Skript `accept` in `atc-sim/package.json`.
- Flughäfen und Schichten hinzuzufügen ist reine Datenarbeit: `docs/CONTENT-GUIDE.md` folgen (Koordinatensystem, Pflichtfelder, Regeln für das Rollwegnetz). Die Prüfung beim Start in `buildAirport()` (`src/sim/airport.ts`) meldet ungültige Daten mit konkretem Text. Meldung lesen, nicht umgehen.
- URL-Parameter für Handtests: `?level=<id>&fast=<Sekunden>&bot=1&lite=1&view=tower&mode=standard&safety=guarded&seed=<Text>&lang=en`, siehe `docs/CONTENT-GUIDE.md` §3 und `atc-sim/README.md`. `bot=1` steuert nur beim Vorspulen, `mode=standard` schaltet automatisches Rollen ab, `lite=1` schaltet Spiegelungen und Schatten für schnelles Rendern ab.
- `docs/ATC-CODE-REVIEW-*.md` hält frühere Review-Befunde fest. Vor Änderungen an Physik, Pistenlogik oder Funk- und Rückmeldesystem dort nachsehen.
