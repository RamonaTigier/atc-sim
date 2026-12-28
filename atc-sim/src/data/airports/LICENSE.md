# Lizenz der Flughafendaten

| Datei | Lizenz |
|---|---|
| `kestrel.json` | MIT, siehe `LICENSE` im Hauptordner. Erfundener Flughafen. |
| `edld.json` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `../../../scripts/airports/edld.profile.json` | ebenfalls ODbL 1.0, weil es sich auf dieselben Kartendaten bezieht |

## Schwarze Heide (`edld.json`)

Enthält Informationen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, <https://www.openstreetmap.org/copyright>. Abgerufen am 28.12.2026.

- **Aus OpenStreetMap:** Lage von Piste, Rollwegen und Vorfeld sowie Umrisse der Gebäude.
- **Von CAMASS ergänzt:** Funk, Rollrichtungen, Parkpositionen, An- und Abflugpunkte, Gebäudehöhen, Dächer, Wald und Felder. Vieles davon ist geschätzt.
- **Weggelassen:** Namen von Firmen und Vereinen, Adressen, Telefonnummern.

Wer diese Datei verändert und weitergibt, muss die Quelle nennen und sie wieder unter der ODbL anbieten. Für den Programmcode gilt weiter die MIT-Lizenz.

## Umgebung, die das Spiel selbst lädt

Wälder, Felder, Gewässer, Straßen, Bahnlinien und Häuser rund um echte Flugplätze lädt das Spiel von einem Overpass-Server und speichert sie im Browser. Auch diese Daten stammen aus OpenStreetMap, © OpenStreetMap-Mitwirkende, und stehen unter der ODbL 1.0. Sie sind nicht Teil des Repositorys. Namen, Adressen und Telefonnummern verwirft das Spiel vor dem Speichern.

Das Spiel ist nicht für die echte Luftfahrt bestimmt. Es ist kein Produkt des Flugplatzes und nicht mit ihm verbunden.
