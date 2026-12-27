import type { AirportSize, RadioDef } from "../sim/types";

/**
 * Used when an airport brings no frequencies of its own. Invented, but in the bands and the
 * 8.33 kHz spacing used in Europe. Names of the stations live in the language files.
 */
export const STANDARD_RADIO: Record<AirportSize, RadioDef> = {
  /** Uncontrolled airfield: one frequency, pilots decide themselves. */
  airfield: { service: "info", stations: [{ id: "INFO", mhz: 122.505, roles: ["INFO"] }] },
  /** Small tower that also handles the ground. Approach is run by someone else, there is no departure frequency. */
  tower: { service: "control", stations: [
    { id: "TWR", mhz: 118.505, roles: ["TWR", "GND"] }, { id: "APP", mhz: 124.805, roles: ["APP"], external: true }, { id: "ATIS", mhz: 126.13, roles: ["ATIS"] }] },
  regional: { service: "control", stations: [
    { id: "GND", mhz: 121.805, roles: ["GND"] }, { id: "TWR", mhz: 118.705, roles: ["TWR"] }, { id: "APP", mhz: 119.855, roles: ["APP"], external: true },
    { id: "DEP", mhz: 124.605, roles: ["DEP"], external: true }, { id: "ATIS", mhz: 125.405, roles: ["ATIS"] }] },
  international: { service: "control", stations: [
    { id: "DEL", mhz: 121.93, roles: ["DEL"] }, { id: "GND", mhz: 121.855, roles: ["GND"] }, { id: "TWR", mhz: 118.955, roles: ["TWR"] },
    { id: "APP", mhz: 120.055, roles: ["APP"] }, { id: "DEP", mhz: 126.655, roles: ["DEP"], external: true }, { id: "ATIS", mhz: 123.78, roles: ["ATIS"] }] },
};
