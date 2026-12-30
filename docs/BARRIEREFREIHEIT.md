# Barrierefreiheit und Farbsystem

Seit 0.3.0. Maßstab ist WCAG 2.2, Stufe AA. Das Spiel ist nicht zertifiziert und erfüllt die Richtlinie nicht vollständig, siehe „Grenzen“.

## Einstellungen

Zu finden in den Optionen unter „Anzeige und Barrierefreiheit“ und auf jeder Seite über den Knopf „Anzeige“ (in der Schicht ◐ in der Kopfzeile). Gespeichert unter `final-vector.access`, auch in der Spielstanddatei.

| Einstellung | Auswahl |
|---|---|
| Farben | Dunkel (Vorgabe), Hell (gedämpft), Hoher Kontrast, Wie das System |
| Schriftgröße | 100, 115, 130, 150 % |
| Bewegung | Wie das System (Vorgabe), Weniger, Alle. „Weniger“ schaltet Animationen und das Blitzen der Flugzeuglichter ab |
| Screenreader | Neue Funksprüche zusätzlich ansagen, Vorgabe aus |

## Farbsystem

`src/ui/themes.css` enthält drei getrennte Gruppen. In anderen Dateien stehen nur Rollen, keine festen Farben. Ausnahmen sind Schatten, Titelbild und die Vorschaubilder der Plätze.

- **Oberfläche:** `--window`, `--sidebar`, `--panel`, `--raised`, `--hover`, `--select`, `--border`, `--strong`, `--text`, `--muted`, `--disabled`, `--accent`, `--on-accent`, `--focus`
- **Betrieb:** `--ok`, `--caution`, `--warn`, `--danger`, `--locked`, in jedem Schema mit derselben Bedeutung
- **Radar und Bodenkarte:** `--radar-*`

Regeln:

- Flugstreifen: Die Farben (`strip-*`) stehen nie allein. Ein Rahmen (`strip-edge`) sorgt für den Kontrast, jedes Zeichen hat einen eigenen Umriss und einen Namen für Screenreader. Farbwechsel höchstens einmal je Sekunde, bei „weniger Bewegung“ gar nicht.
- Antwortbalken: Die Länge zeigt die Restzeit, die Farbe wiederholt sie nur, die Zeit steht auch als Zahl im Streifen. Rot blinkt höchstens einmal je Sekunde, bei „weniger Bewegung“ gar nicht.
- Texte und Zeichen dürfen sich nie überlappen. `npm run layout:ui:test` prüft das bei 100, 130 und 150 % Schrift in fünf Fenstergrößen.
- Ein Zustand ist nie nur an der Farbe erkennbar. Konflikte haben auf dem Radar eine Raute und ⚠, die Auswahl einen Eckrahmen, gewählte Knöpfe sind unterstrichen oder umrandet.
- Text braucht 4,5:1 auf jeder Fläche, bedeutsame Linien 3:1, im hohen Kontrast gilt 7:1.
- Schriftgrößen immer als `calc(12px*var(--text-scale))`. Karten und Radar wachsen nur bis 115 %, sonst überdecken sich die Beschriftungen.

## Bedienung

- Alles außer der 3D-Ansicht ist mit der Tastatur erreichbar, der Fokus ist überall sichtbar.
- Dialoge nehmen den Fokus auf, halten ihn und geben ihn danach zurück (`DialogFocus` in `src/ui/accessibility.tsx`).

## Geprüft

- `npm run access:test`: Kontraste, Schriftgrößen, Einstellungen, Aussprache, Bodenkarte. Teil von `accept`.
- Am 28.12.2026 mit axe-core (Regeln WCAG 2.0 bis 2.2, A und AA) in Chrome, alle drei Farbschemata: Hauptmenü, Startseiten, Optionen, Tastaturbelegung, laufende Schicht, Pistenplan, Rollroute, Hilfe und Auswertung ohne Verstoß. axe findet nur einen Teil möglicher Probleme.

## Grenzen

- Die 3D-Ansicht hat keine Textfassung. Alle Flüge und Freigaben stehen aber auch in Flugliste und Freigabeleiste.
- Mit einem echten Screenreader und von Menschen mit Einschränkungen wurde das Spiel noch nicht getestet.
- Rollrouten von Hand und das Verschieben der Fenster brauchen die Maus oder viele Tab-Schritte. Die vorgeschlagene Route geht per Taste.
- Das Spiel läuft in Echtzeit. Pause, Vorspulen bis zur nächsten Anfrage und Schutz nehmen Zeitdruck heraus, abschalten lässt er sich nicht.
