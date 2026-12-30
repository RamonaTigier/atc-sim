// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
/**
 * The three boxes in the main menu: what comes next, what is new, and what is known to go wrong.
 * Every version updates them, a test compares `version` with package.json. Write for players, keep it short,
 * promise no dates. Known problems come from the open issues, but only those a player can notice.
 */
export interface News { version: string; next: { title: string; text: string }; fresh: { title: string; points: string[] }; known: string[] }

export const newsDe: News = {
  version: "0.3.11",
  next: { title: "Mehr Leben im Funk", text: "Der Funk soll lebendiger werden, und an den Plätzen mit Turm fehlt noch die Platzrunde. Was zuerst kommt, entscheidet auch, was ihr auf GitHub meldet." },
  fresh: { title: "Dein erster echter Tower", points: ["Mönchengladbach: Turboprops und Kleinflugzeuge auf 1200 m Piste", "Niederrhein: Ferienflieger, Pushback und ein Turm für alles", "Zehn Schichten auf jedem echten Platz, mit Filter nach Ergebnis", "Schlanke Kontrollstreifen mit neuen Zeichen"] },
  known: ["Bei dichtem Verkehr können sich Schilder auf Radar und Bodenkarte überdecken.", "In Mönchengladbach und am Niederrhein fliegen Kleinflugzeuge direkt an, ohne Platzrunde."],
};

export const newsEn: News = {
  version: "0.3.11",
  next: { title: "More life on the radio", text: "The radio should come alive, and the airports with a tower still lack a traffic circuit. What you report on GitHub helps decide what comes first." },
  fresh: { title: "Your first real tower", points: ["Mönchengladbach: turboprops and light aircraft on a 3,900 ft runway", "Niederrhein: holiday jets, pushbacks and one tower for everything", "Ten shifts at every real airfield, with a filter by result", "Slim flight strips with new signs"] },
  known: ["In dense traffic, labels on the radar and ground map can cover each other.", "Light aircraft at Mönchengladbach and Niederrhein fly straight in, without a circuit."],
};
