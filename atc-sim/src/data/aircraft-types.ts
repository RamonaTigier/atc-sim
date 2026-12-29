import type { AircraftTypeDef } from "../sim/types";
import { T } from "../i18n";

/** Aircraft types: typical public values tuned for game feel, not a performance manual. */
export const AIRCRAFT_TYPES: Record<string, AircraftTypeDef> = {
  A320: {
    id: "A320", kind: "medium", name: "Airbus A320", wake: "M",
    vappKt: 135, rotationKt: 145, takeoffRollM: 1650, climbFpm: 2400, descentFpm: 2000,
    accelKt: 1.5, decelKt: 1.2, lengthM: 37, shape: "narrow",
    load: { emptyKg: 42_600, maxKg: 78_000, landingKg: 66_000, seats: 180, fuelKg: [5_500, 14_000], freightKg: 4_000, mailKg: 800 },
  },
  B738: {
    id: "B738", kind: "medium", name: "Boeing 737-800", wake: "M",
    vappKt: 140, rotationKt: 148, takeoffRollM: 1750, climbFpm: 2400, descentFpm: 2000,
    accelKt: 1.5, decelKt: 1.2, lengthM: 39, shape: "narrow",
    load: { emptyKg: 41_400, maxKg: 79_000, landingKg: 66_300, seats: 189, fuelKg: [5_500, 15_000], freightKg: 3_500, mailKg: 800 },
  },
  A21N: {
    id: "A21N", kind: "medium", name: "Airbus A321neo", wake: "M",
    vappKt: 138, rotationKt: 150, takeoffRollM: 1800, climbFpm: 2300, descentFpm: 2000,
    accelKt: 1.4, decelKt: 1.1, lengthM: 44, shape: "narrow",
    load: { emptyKg: 50_100, maxKg: 97_000, landingKg: 79_200, seats: 220, fuelKg: [6_500, 18_000], freightKg: 5_000, mailKg: 1_000 },
  },
  B77W: {
    id: "B77W", kind: "wide2", name: "Boeing 777-300ER", wake: "H",
    vappKt: 148, rotationKt: 160, takeoffRollM: 2050, climbFpm: 1900, descentFpm: 1800,
    accelKt: 1.1, decelKt: 0.9, lengthM: 74, shape: "wide",
    load: { emptyKg: 168_000, maxKg: 351_500, landingKg: 251_300, seats: 370, fuelKg: [55_000, 110_000], freightKg: 20_000, mailKg: 4_000 },
  },
  E190: {
    id: "E190", kind: "regional", name: "Embraer E190", wake: "M",
    vappKt: 130, rotationKt: 140, takeoffRollM: 1500, climbFpm: 2600, descentFpm: 2200,
    accelKt: 1.6, decelKt: 1.3, lengthM: 36, shape: "narrow",
    load: { emptyKg: 28_000, maxKg: 51_800, landingKg: 44_000, seats: 106, fuelKg: [3_500, 10_000], freightKg: 1_800, mailKg: 400 },
  },
  AT72: {
    id: "AT72", kind: "turboprop", name: "ATR 72-600", wake: "L",
    vappKt: 110, rotationKt: 110, takeoffRollM: 1000, climbFpm: 1500, descentFpm: 1200,
    accelKt: 1.2, decelKt: 1.0, lengthM: 27, shape: "turboprop",
    load: { emptyKg: 13_500, maxKg: 23_000, landingKg: 22_350, seats: 70, fuelKg: [1_200, 3_000], freightKg: 900, mailKg: 300 },
  },
  // Weights: typical public values, rounded. `emptyKg` includes the crew.
  // Classes instead of models: values of common aircraft of each kind. Handbooks give the best a test pilot reached with a new
  // aircraft. These are everyday rolls: a third more for the takeoff, and gentle brakes after landing.
  UL: {
    id: "UL", kind: "ultralight", get name() { return T.aircraft.UL; }, wake: "L",
    vappKt: 50, rotationKt: 42, takeoffRollM: 200, landingRollM: 170, climbFpm: 800, descentFpm: 600,
    accelKt: 1.5, decelKt: 1.5, lengthM: 6.6, shape: "light", light: { cruiseKt: 85, vxKt: 47, vyKt: 57, massKg: 600, wing: "high", engines: 1, spanM: 9.4 },
    load: { emptyKg: 405, maxKg: 600, seats: 1, fuelKg: [25, 65] },
  },
  SEP: {
    id: "SEP", kind: "single", get name() { return T.aircraft.SEP; }, wake: "L",
    vappKt: 62, rotationKt: 55, takeoffRollM: 390, landingRollM: 280, climbFpm: 700, descentFpm: 700,
    accelKt: 1.5, decelKt: 1.5, lengthM: 8.3, shape: "light", light: { cruiseKt: 100, vxKt: 62, vyKt: 74, massKg: 1150, wing: "high", engines: 1, spanM: 11 },
    load: { emptyKg: 855, maxKg: 1_150, seats: 3, fuelKg: [60, 145] },
  },
  SEPL: {
    id: "SEPL", kind: "single", get name() { return T.aircraft.SEPL; }, wake: "L",
    vappKt: 66, rotationKt: 60, takeoffRollM: 410, landingRollM: 310, climbFpm: 750, descentFpm: 700,
    accelKt: 1.5, decelKt: 1.5, lengthM: 7.4, shape: "light", light: { cruiseKt: 108, vxKt: 65, vyKt: 78, massKg: 1100, wing: "low", engines: 1, spanM: 10.2 },
    load: { emptyKg: 800, maxKg: 1_100, seats: 3, fuelKg: [55, 135] },
  },
  MEP: {
    id: "MEP", kind: "twin", get name() { return T.aircraft.MEP; }, wake: "L",
    vappKt: 82, rotationKt: 74, takeoffRollM: 570, landingRollM: 450, climbFpm: 1100, descentFpm: 900,
    accelKt: 1.6, decelKt: 1.4, lengthM: 8.8, shape: "light", light: { cruiseKt: 130, vxKt: 78, vyKt: 89, massKg: 2100, wing: "low", engines: 2, spanM: 11.9 },
    load: { emptyKg: 1_510, maxKg: 2_100, seats: 5, fuelKg: [120, 330], freightKg: 120 },
  },
  HELI: {
    id: "HELI", kind: "helicopter", get name() { return T.aircraft.HELI; }, wake: "L",
    vappKt: 60, rotationKt: 1, climbFpm: 600, descentFpm: 400,
    accelKt: 3, decelKt: 3, lengthM: 11, shape: "helicopter",
    load: { emptyKg: 765, maxKg: 1_130, seats: 3, fuelKg: [50, 85] },
  },
  GLD: {
    id: "GLD", kind: "glider", get name() { return T.aircraft.GLD; }, wake: "L",
    vappKt: 45, rotationKt: 40, climbFpm: 300, descentFpm: 180,
    accelKt: 1, decelKt: 1, lengthM: 6.8, shape: "glider",
    load: { emptyKg: 470, maxKg: 600, seats: 1, fuelKg: [0, 0] },
  },
};

export function getType(id: string): AircraftTypeDef {
  const t = AIRCRAFT_TYPES[id];
  if (!t) throw new Error(T.error.type(id));
  return t;
}
