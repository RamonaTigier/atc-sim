import { language } from "../i18n";

/** Names of federal states by ISO 3166-2 code. Countries come from the browser, which has no names for states. */
const NAMES: Record<string, string | { de: string; en: string }> = {
  "DE-BW": "Baden-Württemberg", "DE-BY": { de: "Bayern", en: "Bavaria" }, "DE-BE": "Berlin", "DE-BB": "Brandenburg", "DE-HB": "Bremen", "DE-HH": "Hamburg", "DE-HE": { de: "Hessen", en: "Hesse" },
  "DE-MV": { de: "Mecklenburg-Vorpommern", en: "Mecklenburg-Western Pomerania" }, "DE-NI": { de: "Niedersachsen", en: "Lower Saxony" }, "DE-NW": { de: "Nordrhein-Westfalen", en: "North Rhine-Westphalia" },
  "DE-RP": { de: "Rheinland-Pfalz", en: "Rhineland-Palatinate" }, "DE-SL": "Saarland", "DE-SN": { de: "Sachsen", en: "Saxony" }, "DE-ST": { de: "Sachsen-Anhalt", en: "Saxony-Anhalt" }, "DE-SH": "Schleswig-Holstein", "DE-TH": { de: "Thüringen", en: "Thuringia" },
  "US-AL": "Alabama", "US-AK": "Alaska", "US-AZ": "Arizona", "US-AR": "Arkansas", "US-CA": { de: "Kalifornien", en: "California" }, "US-CO": "Colorado", "US-CT": "Connecticut", "US-DE": "Delaware", "US-DC": "District of Columbia", "US-FL": "Florida", "US-GA": "Georgia", "US-HI": "Hawaii",
  "US-ID": "Idaho", "US-IL": "Illinois", "US-IN": "Indiana", "US-IA": "Iowa", "US-KS": "Kansas", "US-KY": "Kentucky", "US-LA": "Louisiana", "US-ME": "Maine", "US-MD": "Maryland", "US-MA": "Massachusetts", "US-MI": "Michigan", "US-MN": "Minnesota", "US-MS": "Mississippi", "US-MO": "Missouri",
  "US-MT": "Montana", "US-NE": "Nebraska", "US-NV": "Nevada", "US-NH": "New Hampshire", "US-NJ": "New Jersey", "US-NM": "New Mexico", "US-NY": "New York", "US-NC": "North Carolina", "US-ND": "North Dakota", "US-OH": "Ohio", "US-OK": "Oklahoma", "US-OR": "Oregon", "US-PA": "Pennsylvania",
  "US-RI": "Rhode Island", "US-SC": "South Carolina", "US-SD": "South Dakota", "US-TN": "Tennessee", "US-TX": "Texas", "US-UT": "Utah", "US-VT": "Vermont", "US-VA": "Virginia", "US-WA": "Washington", "US-WV": "West Virginia", "US-WI": "Wisconsin", "US-WY": "Wyoming",
};
const german = (): boolean => language().startsWith("de");
export const regionName = (code: string): string => { const name = NAMES[code]; return name === undefined ? code : typeof name === "string" ? name : german() ? name.de : name.en; };
export const countryName = (code: string): string => { try { return new Intl.DisplayNames([language()], { type: "region" }).of(code) ?? code; } catch { return code; } };
