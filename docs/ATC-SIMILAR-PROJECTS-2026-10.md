# Nachprüfung ähnlicher ATC-Projekte

Recherche vom 2026-10-18 anhand von Websites, offenen Repositorys, Paketkonfiguration und Lizenzen. Die Kandidaten wurden nicht installiert, gestartet oder vollständig geprüft. Funktionen stammen von den Entwicklern, die Priorität ist unser Urteil für Kestrel.

## Ergebnis

Es gibt tatsächlich öffentliche Projekte nah an „Browser + Rollwegnetz + Radar/3D-Turm“. Die frühere Aussage „Im Web ist alles 2D“ gilt nicht mehr. Die Recherche reicht nicht, um die Reife des Markts zu beurteilen oder eine Lücke zu beweisen.

Am ehesten lohnt sich der Quellcode von:

1. DTW Metro Tower: am nächsten an zwei Ansichten und Rollwegnetz.
2. Tiny Tarmac: Vorbild für Inhalte, Verkehrsrhythmus, Aufgaben und Tagesherausforderung.
3. OpenTaxi: für Kosten von Rollrouten, Konflikte und Bewertung.

## Kandidaten mit lesbarem Quellcode

| Projekt und Quelle | Technik / Ausrichtung | Bezug zu diesem Projekt | Lizenz und Grenzen |
| --- | --- | --- | --- |
| [DTW Metro Tower / lab1702/atc-sim](https://github.com/lab1702/atc-sim) | Simulation in Go + Three.js, Bodenradar und 3D-Turm im Browser | README nennt sechs Pisten, OSM-Netz, Prüfung von Rollen/Belegung/kreuzenden Pisten, Umleitung, tauschbare 2D-/3D-Ansichten | Eigener Code MIT, Flughafengeometrie ODbL, also nicht alles MIT. Leistung und Verfahren laut README vereinfacht, kein Wetterwechsel, keine Wirbelschleppenklassen |
| [Tiny Tarmac](https://github.com/manimohans/tiny-tarmac) | Phaser 3 + TypeScript + Vite, leichtes Browserspiel | Zehn Themenflughäfen, Umlauf von Landung über Position bis Start, Treibstoff, anpassender Verkehr, Notfälle, Wetter, Medaillen, feste Tagesschicht | [MIT](https://github.com/manimohans/tiny-tarmac/blob/main/LICENSE). Freie Schlangen und Kollisionsregeln unterscheiden sich von unseren Freigaben, eher Ideen für Inhalt und Rhythmus |
| [OpenTaxi](https://github.com/ATMRI-NTU/OpenTaxi) | Python, Forschungswerkzeug für Verkehr am Boden | Graph, A* mit Kosten für Kurven, vorausschauende Konflikte, Auswertung von Rollzeit/Kurven/Durchsatz | MIT; Netz von Changi enthalten, Überwachungsdaten nicht. Für Algorithmen, kein Ersatz für Spiel und Oberfläche |
| [openScope](https://github.com/openscope/openscope) | JavaScript, Radar im Browser | Befehle, Flughafenkonfiguration, Tutorial und Datenaufbau | MIT; Vorbild für Luftraum, keine 3D-Flughafendarstellung |
| [vice](https://github.com/mmp/vice) / [Dokumentation](https://pharr.org/vice/) | Go + SDL, ATC am Desktop | Radarabläufe, Szenarien, Wellen, Sprache/Rückmeldung, komplexe Befehle | GPL-3.0; diesmal nur als Vorbild, Lizenzverträglichkeit nicht geprüft |
| [BlueSky](https://github.com/TUDelft-CNS-ATM/bluesky) | Python, Forschung zu Luftverkehr | Vergleich von Simulationsalgorithmen, liegt lokal in refs | MIT; Spielinhalte und Grafik müssten eigens entstehen |

Bei Tiny Tarmac wurde die Technik zusätzlich an [package.json](https://github.com/manimohans/tiny-tarmac/blob/main/package.json) geprüft. Ob die Projekte hier sofort laufen, ihre Tests taugen und Bild und Leistung stimmen, muss ein Versuch zeigen.

## Spiele und Webprodukte als Vorbild

### Airport Control 27

Die [Steam-Seite](https://store.steampowered.com/app/3328490/Airport_Control_25/) nennt Early Access seit 2026-09-21 und eine Demo. Beschrieben werden Pushback, Routen, Auflösen durch Schlepper, Pistenwechsel bei Wind, Boden- und Anflugradar, Kontrollstreifen und Funk. Beläge, Lichter und Brücken sind Vorbild fürs Bild.

Gut als Maßstab für den ganzen Ablauf und die Darstellung. Zum Workshop stehen dort „aktuelle Werbung“ und „spätere Planung“ nebeneinander, die Funktion gilt hier nicht als bestätigt.

### Tower! Simulator 3

Die [Seite von FeelThere](https://feelthere.com/shop/tower-simulator-3/) nennt 3D-Turm, Boden, Sprachsteuerung, mehrere Spieler an verschiedenen Plätzen und Flughäfen, dazu Tower Update 7 vom 2026-06-16.

Vorbild für Stimmung, Arbeitsplätze, Funk und Anordnung. Die Beschreibung ersetzt keinen Test von Spracherkennung und Spiel.

### I am an Air Traffic Controller 4

Die [Seite von TechnoBrain](https://www.technobrain.com/atc4_g/) beschreibt Befehle per Knopf, Etappen, Sonderbedingungen, eigene Zeiten/Winde/Abschnitte und Wiedereinstieg mitten aus der Wiederholung.

Vorbild für Lernen, Rhythmus und Wiedereinstieg.

### ProjectATC

Die [Website](https://www.projectatc.com/) nennt fünf Plätze, Pushback/Rollen/Kreuzen, gesprochene Rückmeldung, Karriere, Tagesaufgaben und Auswertung. Sie sagt klar, dass Spieler per Text oder Knopf befehlen und Spracheingabe noch fehlt.

Vorbild für Browserprodukte. Eine offene Lizenz fand sich nicht. Die alte Einordnung als reines Anflugradar gilt nicht mehr.

## Empfehlungen für dieses Projekt

- Technik: zuerst Datenimport, Umleitung und zwei Ansichten bei DTW Metro Tower ansehen. Eigene Simulation, Wiederholung und Freigabeprüfung behalten.
- Inhalte: zuerst Themen, anpassender Verkehr und Tagesschicht bei Tiny Tarmac ansehen und eigenständig prüfen, ob sie Kestrels Rhythmus helfen.
- Für den Routenvergleich Länge, Kurven und Rollzeit aus OpenTaxi als Vergleich nutzen. Die kürzeste Route ist nicht automatisch die beste.
- Grafik und Funk an Airport Control 27 / Tower! Simulator 3 messen, Lernen und Auswertung an ATC4 / ProjectATC.
- Eine offene Grundlage, die unser Spiel direkt ersetzen könnte, wurde hier nicht bestätigt, ebenso kein vollständiges, kommerziell nutzbares Paket mit hochwertigen Flughäfen und Flugzeugen.

Diese Runde umfasste nur Recherche, Abgleich und Aktualisierung. Nichts wurde heruntergeladen oder am Spielcode geändert.
