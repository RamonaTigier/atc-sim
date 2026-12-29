import type { Messages } from "./de";
import { en } from "./en";

const NM = 1.852;
const miles = (km: number) => { const n = Math.max(1, Math.round(km / NM)); return `${n} ${n === 1 ? "mile" : "miles"}`; };

/** Radio at airports in the United States: distances in miles, "point" in frequencies, "pattern" instead of "circuit" */
export const enUS: Messages = {
  ...en,
  speech: { ...en.speech, decimal: "point" },
  atis: { ...en.atis, sight: (km) => { const sm = km / 1.609344; return sm >= 10 ? "10 miles or more" : sm >= 2.5 ? `${Math.round(sm)} miles` : ["less than 1/4 mile", "1/4 mile", "1/2 mile", "3/4 mile", "1 mile", "1 1/4 miles", "1 1/2 miles", "1 3/4 miles", "2 miles", "2 1/4 miles", "2 1/2 miles"][Math.floor(sm * 4)]!; } },
  radio: {
    ...en.radio,
    requestWeather: (km) => `${miles(km)} out, visibility is poor, request weather and advice`,
    requestPermission: (km) => `${miles(km)} out, request permission to land`,
    requestCircuits: (km, n) => `${miles(km)} out, request ${n === 1 ? "one touch-and-go" : `${n} touch-and-goes`} in the pattern`,
    requestLanding: (km) => `${miles(km)} out, inbound for landing, request airport advisory`,
    requestTaxi: (stand) => `at parking ${stand ?? "(pending)"}, ready to taxi, request airport advisory`,
    granted: { ...en.radio.granted, circuits: (info) => `pattern is open, ${info}` },
    fullStop: (info) => `pattern work not possible at this time, please make a full stop, ${info}`,
    traffic: (cs, km, where) => `traffic is ${cs}, ${where}, ${miles(km)}`,
    selfTaxiOut: (rwy) => `taxiing to runway ${rwy}`,
    selfTaxiIn: (stand) => `taxiing to parking ${stand ?? "(pending)"}`,
    selfTakeoff: (rwy) => `departing runway ${rwy}`,
    selfVacated: (rwy) => `clear of runway ${rwy}`,
  },
};
