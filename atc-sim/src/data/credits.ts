import { GAME } from "../about";

/** Everything the game is built on or asks for data. Texts for the ids are in the language files. */
export interface CreditDef { id: CreditId; name: string; url?: string; license?: { name: string; url: string } }
export type CreditId = "developer" | "original" | "content" | "osm" | "overpass" | "dwd" | "brightsky" | "nws" | "faa" | "voices" | "three" | "react" | "vite" | "caveat" | "ourairports" | "openaip";
const MIT = { name: "MIT", url: "https://opensource.org/license/mit" }, ODBL = { name: "ODbL 1.0", url: "https://opendatacommons.org/licenses/odbl/1-0/" };

export const CREDITS: { id: "game" | "online" | "included" | "libraries" | "tools"; items: CreditDef[] }[] = [
  { id: "game", items: [
    { id: "developer", name: GAME.developer, license: MIT },
    { id: "original", name: `${GAME.original}, ${GAME.originalAuthor}`, url: "https://github.com/starlake4G/atc-sim", license: MIT },
    { id: "content", name: GAME.name },
  ] },
  { id: "online", items: [
    { id: "osm", name: "OpenStreetMap", url: "https://www.openstreetmap.org/copyright", license: ODBL },
    { id: "overpass", name: "Overpass API", url: "https://overpass-api.de/" },
    { id: "dwd", name: "Deutscher Wetterdienst", url: "https://www.dwd.de/copyright", license: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" } },
    { id: "brightsky", name: "Bright Sky", url: "https://brightsky.dev/" },
    { id: "nws", name: "US National Weather Service", url: "https://www.weather.gov/documentation/services-web-api" },
    { id: "voices", name: "Web Speech API" },
  ] },
  { id: "included", items: [
    { id: "faa", name: "Federal Aviation Administration", url: "https://www.faa.gov/" },
  ] },
  { id: "libraries", items: [
    { id: "three", name: "three.js", url: "https://threejs.org/", license: MIT },
    { id: "react", name: "React", url: "https://react.dev/", license: MIT },
    { id: "vite", name: "Vite", url: "https://vite.dev/", license: MIT },
    { id: "caveat", name: "Caveat", url: "https://github.com/googlefonts/caveat", license: { name: "SIL OFL 1.1", url: "https://openfontlicense.org/" } },
  ] },
  { id: "tools", items: [
    { id: "ourairports", name: "OurAirports", url: "https://ourairports.com/data/" },
    { id: "openaip", name: "openAIP", url: "https://www.openaip.net/", license: { name: "CC BY-NC 4.0", url: "https://creativecommons.org/licenses/by-nc/4.0/" } },
  ] },
];
