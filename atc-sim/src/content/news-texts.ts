// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
/**
 * The three boxes in the main menu: what comes next, what is new, and what is known to go wrong.
 * Every version updates them, a test compares `version` with package.json. Write for players, keep it short,
 * promise no dates. Known problems come from the open issues, but only those a player can notice.
 */
export interface News { version: string; next: { title: string; text: string }; fresh: { title: string; points: string[] }; known: string[] }

export const newsDe: News = {
  version: "0.3.13",
  next: { title: "Mehr Leben im Funk", text: "Der Funk soll lebendiger werden, und an den Plätzen mit Turm fehlt noch die Platzrunde. Was zuerst kommt, entscheidet auch, was ihr auf GitHub meldet." },
  fresh: { title: "Neuer Name: Runway Vacated", points: ["Final Vector heißt jetzt Runway Vacated, alle Spielstände bleiben", "Monitore reichen links bis ganz unten", "Du bestimmst das Fach im Endanflug, Taste B", "Neu seit 0.3.11: Tower in Mönchengladbach und am Niederrhein"] },
  known: ["Bei dichtem Verkehr können sich Schilder auf Radar und Bodenkarte überdecken.", "In Mönchengladbach und am Niederrhein fliegen Kleinflugzeuge direkt an, ohne Platzrunde."],
};

export const newsEn: News = {
  version: "0.3.13",
  next: { title: "More life on the radio", text: "The radio should come alive, and the airports with a tower still lack a traffic circuit. What you report on GitHub helps decide what comes first." },
  fresh: { title: "New name: Runway Vacated", points: ["Final Vector is now Runway Vacated, all your saves stay", "Monitors reach all the way down on the left", "You choose the bay on final, key B", "New since 0.3.11: towers at Mönchengladbach and Niederrhein"] },
  known: ["In dense traffic, labels on the radar and ground map can cover each other.", "Light aircraft at Mönchengladbach and Niederrhein fly straight in, without a circuit."],
};
