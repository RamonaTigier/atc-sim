# Änderungen

Versionen folgen dem Muster Major.Minor.Patch. Bis auf Weiteres erhöht jede neue Version nur den Patch. Die Nummer steht in `atc-sim/package.json`.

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
