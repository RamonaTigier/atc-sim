import type { AircraftTypeDef } from "../sim/types";
import { T } from "../i18n";

/** Aircraft types: typical public values tuned for game feel, not a performance manual. */
export const AIRCRAFT_TYPES: Record<string, AircraftTypeDef> = {
  A320: {
    id: "A320", name: "Airbus A320", wake: "M",
    vappKt: 135, rotationKt: 145, takeoffRollM: 1650, climbFpm: 2400, descentFpm: 2000,
    accelKt: 1.5, decelKt: 1.2, lengthM: 37, shape: "narrow",
  },
  B738: {
    id: "B738", name: "Boeing 737-800", wake: "M",
    vappKt: 140, rotationKt: 148, takeoffRollM: 1750, climbFpm: 2400, descentFpm: 2000,
    accelKt: 1.5, decelKt: 1.2, lengthM: 39, shape: "narrow",
  },
  A21N: {
    id: "A21N", name: "Airbus A321neo", wake: "M",
    vappKt: 138, rotationKt: 150, takeoffRollM: 1800, climbFpm: 2300, descentFpm: 2000,
    accelKt: 1.4, decelKt: 1.1, lengthM: 44, shape: "narrow",
  },
  B77W: {
    id: "B77W", name: "Boeing 777-300ER", wake: "H",
    vappKt: 148, rotationKt: 160, takeoffRollM: 2050, climbFpm: 1900, descentFpm: 1800,
    accelKt: 1.1, decelKt: 0.9, lengthM: 74, shape: "wide",
  },
  E190: {
    id: "E190", name: "Embraer E190", wake: "M",
    vappKt: 130, rotationKt: 140, takeoffRollM: 1500, climbFpm: 2600, descentFpm: 2200,
    accelKt: 1.6, decelKt: 1.3, lengthM: 36, shape: "narrow",
  },
  AT72: {
    id: "AT72", name: "ATR 72-600", wake: "L",
    vappKt: 110, rotationKt: 110, takeoffRollM: 1000, climbFpm: 1500, descentFpm: 1200,
    accelKt: 1.2, decelKt: 1.0, lengthM: 27, shape: "turboprop",
  },
  // Classes instead of models: values of common aircraft of each kind. Handbooks give the best a test pilot reached with a new
  // aircraft. These are everyday rolls: a third more for the takeoff, and gentle brakes after landing.
  UL: {
    id: "UL", get name() { return T.aircraft.UL; }, wake: "L",
    vappKt: 50, rotationKt: 42, takeoffRollM: 200, landingRollM: 170, climbFpm: 800, descentFpm: 600,
    accelKt: 1.5, decelKt: 1.5, lengthM: 6.6, shape: "light", light: { cruiseKt: 85, massKg: 600, wing: "high", engines: 1, spanM: 9.4 },
  },
  SEP: {
    id: "SEP", get name() { return T.aircraft.SEP; }, wake: "L",
    vappKt: 62, rotationKt: 55, takeoffRollM: 390, landingRollM: 280, climbFpm: 700, descentFpm: 700,
    accelKt: 1.5, decelKt: 1.5, lengthM: 8.3, shape: "light", light: { cruiseKt: 100, massKg: 1150, wing: "high", engines: 1, spanM: 11 },
  },
  SEPL: {
    id: "SEPL", get name() { return T.aircraft.SEPL; }, wake: "L",
    vappKt: 66, rotationKt: 60, takeoffRollM: 410, landingRollM: 310, climbFpm: 750, descentFpm: 700,
    accelKt: 1.5, decelKt: 1.5, lengthM: 7.4, shape: "light", light: { cruiseKt: 108, massKg: 1100, wing: "low", engines: 1, spanM: 10.2 },
  },
  MEP: {
    id: "MEP", get name() { return T.aircraft.MEP; }, wake: "L",
    vappKt: 82, rotationKt: 74, takeoffRollM: 570, landingRollM: 450, climbFpm: 1100, descentFpm: 900,
    accelKt: 1.6, decelKt: 1.4, lengthM: 8.8, shape: "light", light: { cruiseKt: 130, massKg: 2100, wing: "low", engines: 2, spanM: 11.9 },
  },
  HELI: {
    id: "HELI", get name() { return T.aircraft.HELI; }, wake: "L",
    vappKt: 60, rotationKt: 1, climbFpm: 600, descentFpm: 400,
    accelKt: 3, decelKt: 3, lengthM: 11, shape: "helicopter",
  },
  GLD: {
    id: "GLD", get name() { return T.aircraft.GLD; }, wake: "L",
    vappKt: 45, rotationKt: 40, climbFpm: 300, descentFpm: 180,
    accelKt: 1, decelKt: 1, lengthM: 6.8, shape: "glider",
  },
};

export function getType(id: string): AircraftTypeDef {
  const t = AIRCRAFT_TYPES[id];
  if (!t) throw new Error(T.error.type(id));
  return t;
}
