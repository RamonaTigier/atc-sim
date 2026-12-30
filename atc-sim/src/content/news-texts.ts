// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
/**
 * The three boxes in the main menu: what comes next, what is new, and what is known to go wrong.
 * Every version updates them, a test compares `version` with package.json. Write for players, keep it short,
 * promise no dates. Known problems come from the open issues, but only those a player can notice.
 */
export interface News { version: string; next: { title: string; text: string }; fresh: { title: string; points: string[] }; known: string[] }

export const newsDe: News = {
  version: "0.3.10",
  next: { title: "Dein erster echter Tower", text: "Bisher hast du informiert, bald gibst du frei: Mönchengladbach und Niederrhein bekommen Lotsen, Rollfreigaben und Linienverkehr. Eine Piste, ein Mikrofon, deine Entscheidung." },
  fresh: { title: "Zwei neue Plätze im Westen", points: ["Essen-Mülheim: Stadtflugplatz unter dem Luftraum von Düsseldorf", "Siegerland: Bergplatz auf 599 m, morgens gern in Wolken", "Sechs neue Schichten, dazu Seed-Modus und eigene Szenarien", "Hilfe für mehr Funkstimmen in den Optionen"] },
  known: ["Bei dichtem Verkehr können sich Schilder auf Radar und Bodenkarte überdecken.", "In Essen-Mülheim und Siegerland sind Parkpositionen und Gebäudehöhen geschätzt."],
};

export const newsEn: News = {
  version: "0.3.10",
  next: { title: "Your first real tower", text: "So far you gave information, soon you give clearances: Mönchengladbach and Niederrhein get controllers, taxi clearances and airline traffic. One runway, one microphone, your decision." },
  fresh: { title: "Two new airfields in the west", points: ["Essen-Mülheim: a city airfield below the airspace of Düsseldorf", "Siegerland: a hilltop airfield at 1966 ft, often in the clouds at dawn", "Six new shifts, plus seed mode and your own scenarios", "Help with more radio voices in the options"] },
  known: ["In dense traffic, labels on the radar and ground map can cover each other.", "Stands and building heights in Essen-Mülheim and Siegerland are estimated."],
};
