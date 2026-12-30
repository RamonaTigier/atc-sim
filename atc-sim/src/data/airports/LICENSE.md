# Lizenz der Flughafendaten

| Datei | Lizenz |
|---|---|
| `kestrel.json` | MIT, siehe `LICENSE` im Hauptordner. Erfundener Flughafen des ursprünglichen Spiels. |
| `edld.json` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `k1t7.json` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `edle.json` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `edgs.json` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `edln.json` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `edlv.json` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |

Weitere Plätze mit Kartendaten stehen ebenso unter der ODbL und nie unter MIT. Mit jedem kommt hier ein Eintrag und ein eigener Abschnitt dazu. Die Profile unter `scripts/airports/` in früheren Commits stehen ebenfalls unter der ODbL. Builds mit Plätzen von außerhalb des Repositorys legen deren Daten und Lizenz unter `airport-data/` ab.

## Schwarze Heide (`edld.json`)

Enthält Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, <https://www.openstreetmap.org/copyright>. Abgerufen am 28.12.2026.

- **Aus OpenStreetMap:** Lage von Piste, Rollwegen und Vorfeld sowie Umrisse der Gebäude.
- **Von CAMASS ergänzt:** Funk, Rollrichtungen, Parkpositionen, An- und Abflugpunkte, Gebäudehöhen, Dächer, Wald und Felder. Vieles davon ist geschätzt.
- **Weggelassen:** Namen von Firmen und Vereinen, Adressen, Telefonnummern.

Wer diese Datei verändert und weitergibt, muss die Quelle nennen und sie wieder unter der ODbL anbieten. Für den Programmcode gilt weiter die MIT-Lizenz.

## Kestrel Airpark (`k1t7.json`)

Enthält Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, <https://www.openstreetmap.org/copyright>. Abgerufen am 28.12.2026.

- **Aus OpenStreetMap:** Lage von Piste und Rollwegen sowie Umrisse der Gebäude.
- **Aus Daten der FAA (gemeinfrei):** Bezeichnungen der Piste, Frequenz, Platzhöhe.
- **Von CAMASS ergänzt:** Rollrichtungen, Parkpositionen, Ein- und Abflugpunkte (nach Orten der Gegend benannt, keine veröffentlichten Meldepunkte), Gebäudehöhen, Dächer und der Schriftzug im Gras.
- **Weggelassen:** Namen von Firmen und Vereinen, Adressen, Telefonnummern.

## Essen-Mülheim (`edle.json`)

Enthält Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, <https://www.openstreetmap.org/copyright>. Abgerufen am 28.12.2026.

- **Aus OpenStreetMap:** Lage von Piste, Rollwegen, Vorfeld und Hubschrauberplatz, Platzgrenze sowie Umrisse der Gebäude bis 200 m außerhalb davon.
- **Aus Daten von OurAirports (gemeinfrei):** Frequenz, Platzhöhe, versetzte Schwelle.
- **Von CAMASS ergänzt:** Platzregeln, Rollrichtungen, Parkpositionen, Ein- und Abflugpunkte (nach Orten der Gegend benannt, keine veröffentlichten Meldepunkte), Lage und Höhe der Turmkanzel, Gebäudehöhen und Dächer. Vieles davon ist berechnet oder geschätzt.
- **Weggelassen:** Namen von Firmen und Vereinen, Adressen, Telefonnummern. Daten von openAIP sind nicht enthalten.

## Siegerland (`edgs.json`)

Enthält Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, <https://www.openstreetmap.org/copyright>. Abgerufen am 30.12.2026.

- **Aus OpenStreetMap:** Lage von Piste, Grasbahnen, Rollwegen und Vorfeldern sowie Umrisse der Gebäude. Die Karte kennt den Platz nur als Punkt, die Platzgrenze ist deshalb gerechnet und erscheint nicht als Zaun.
- **Aus Daten von OurAirports (gemeinfrei):** Frequenzen, Platzhöhe.
- **Von CAMASS ergänzt:** Seite der Platzrunde und Betriebszeiten nach den öffentlichen Angaben des Flughafens, Rollrichtungen, Parkpositionen, Ein- und Abflugpunkte (nach Orten der Gegend benannt, keine veröffentlichten Meldepunkte), Höhe des Turms, Gebäudehöhen und Dächer. Vieles davon ist berechnet oder geschätzt.
- **Weggelassen:** Namen von Firmen und Vereinen, Adressen, Telefonnummern.

## Mönchengladbach (`edln.json`)

Enthält Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, <https://www.openstreetmap.org/copyright>. Abgerufen am 30.12.2026.

- **Aus OpenStreetMap:** Lage von Piste, Rollwegen, Vorfeldern und Rollhalten, Platzgrenze sowie Umrisse der Gebäude.
- **Aus Daten von OurAirports (gemeinfrei):** Frequenzen, Platzhöhe.
- **Von CAMASS ergänzt:** Betriebszeiten nach den öffentlichen Angaben des Flughafens, Rollrichtungen, Parkpositionen, An- und Abflugpunkte (nach Orten der Gegend benannt, keine veröffentlichten Meldepunkte oder Verfahren), Lage und Höhe des Turms, Gebäudehöhen und Dächer. Vieles davon ist berechnet oder geschätzt.
- **Weggelassen:** Namen von Firmen und Vereinen, Adressen, Telefonnummern. Daten von openAIP sind nicht enthalten.

## Niederrhein (`edlv.json`)

Enthält Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, <https://www.openstreetmap.org/copyright>. Abgerufen am 30.12.2026.

- **Aus OpenStreetMap:** Lage von Piste, Rollwegen, Vorfeldern und Rollhalten, Platzgrenze sowie Umrisse der Gebäude.
- **Aus Daten von OurAirports (gemeinfrei):** Frequenzen, Platzhöhe.
- **Von CAMASS ergänzt:** Betriebszeiten nach den öffentlichen Angaben des Flughafens, Rollrichtungen, Parkpositionen, An- und Abflugpunkte (nach Orten der Gegend benannt, keine veröffentlichten Meldepunkte oder Verfahren), Lage und Höhe des Turms, Gebäudehöhen und Dächer. Vieles davon ist berechnet oder geschätzt.
- **Weggelassen:** Namen von Firmen und Vereinen, Adressen, Telefonnummern. Daten von openAIP sind nicht enthalten.

## Umgebung, die das Spiel selbst lädt

Wälder, Felder, Gewässer, Straßen, Bahnlinien und Häuser rund um echte Flugplätze lädt das Spiel von einem Overpass-Server und speichert sie im Browser. Auch diese Daten stammen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, und stehen unter der ODbL 1.0. Sie sind nicht Teil des Repositorys. Namen, Adressen und Telefonnummern verwirft das Spiel vor dem Speichern.

Das Spiel ist nicht für die echte Luftfahrt bestimmt. Es ist kein Produkt des Flugplatzes und nicht mit ihm verbunden.
