import { getType } from "../data/aircraft-types";
import type { AircraftTypeDef, RunwayDef } from "./types";
import { kt } from "./units";

/**
 * How weight, temperature, surface and wind change the ground rolls. The factors are the rules of thumb
 * the British CAA publishes for small aircraft (Safety Sense Leaflet "Aeroplane performance"); for
 * airliners they are a simplification. Every factor is 1 for the usual weight at 15 °C on dry asphalt.
 */
export const STANDARD_C = 15;
/** From here on the runway counts as wet. */
const WET_RAIN = .2;
export type Surface = "asphalt" | "grass";
export interface Conditions { massKg?: number; temperatureC: number; rain: number; surface: Surface; headwindKt: number }

const power = (perStep: number, steps: number) => perStep ** steps;
/** The weight a type usually has when it takes off or lands. Its ground rolls in the type data belong to it. */
export function usualMassKg({ load, light }: AircraftTypeDef, use: "takeoff" | "landing"): number | undefined {
  return load && (use === "takeoff" ? load.maxKg * (light ? .92 : .86) : (load.landingKg ?? load.maxKg) * .92);
}
const massSteps = (type: AircraftTypeDef, massKg: number | undefined, use: "takeoff" | "landing"): number => { const usual = usualMassKg(type, use); return usual && massKg ? (massKg / usual - 1) / .1 : 0; };
export const isWet = (rain: number): boolean => rain >= WET_RAIN;

/** 10 % more weight: 20 % more roll. 10 °C warmer: 10 % more. Grass: 20 % more, wet 30 %. */
export const takeoffFactor = (type: AircraftTypeDef, c: Conditions): number =>
  power(1.2, massSteps(type, c.massKg, "takeoff")) * power(1.1, (c.temperatureC - STANDARD_C) / 10) * (c.surface === "grass" ? isWet(c.rain) ? 1.3 : 1.2 : 1);
/** 10 % more weight: 10 % more roll. 10 °C warmer: 5 % more. Grass: 15 % more, wet 35 %. Wet asphalt: 15 %. */
export const landingFactor = (type: AircraftTypeDef, c: Conditions): number =>
  power(1.1, massSteps(type, c.massKg, "landing")) * power(1.05, (c.temperatureC - STANDARD_C) / 10) * (c.surface === "grass" ? isWet(c.rain) ? 1.35 : 1.15 : isWet(c.rain) ? 1.15 : 1);

/** Rule of thumb from handbooks of small aircraft: 10 % less roll for each 9 kt of headwind, 10 % more for each 2 kt of tailwind. */
export const windOnRoll = (headwindKt: number): number => headwindKt >= 0 ? Math.max(.5, 1 - headwindKt / 90) : 1 - headwindKt / 20;
/** Airliners need less ground speed in a headwind, which shortens their long roll by itself. */
const windEffect = (type: AircraftTypeDef, headwindKt: number): number => type.light ? windOnRoll(headwindKt) : Math.max(0, type.rotationKt - headwindKt) ** 2 / type.rotationKt ** 2;

/** Metres from standstill to lift-off */
export const takeoffRollM = (typeId: string, c: Conditions): number => { const type = getType(typeId); return (type.takeoffRollM ?? 300) * takeoffFactor(type, c) * windEffect(type, c.headwindKt); };
/** Common braking of airliners in m/s², and the speed at which a landing roll ends */
export const JET_BRAKE = 2.2, ROLLOUT_KT = 10;
/** Metres from touchdown to a slow roll with the brakes used on any normal day */
export function landingRollM(typeId: string, c: Conditions): number {
  const type = getType(typeId), touchdown = kt(Math.max(ROLLOUT_KT, type.vappKt - c.headwindKt)), still = kt(type.vappKt);
  const easy = type.landingRollM ?? (still ** 2 - kt(ROLLOUT_KT) ** 2) / (2 * JET_BRAKE);
  return easy * landingFactor(type, c) * Math.max(0, touchdown ** 2 - kt(ROLLOUT_KT) ** 2) / (still ** 2 - kt(ROLLOUT_KT) ** 2);
}

/** Part of the runway nobody plans to use */
const RESERVE_M = 60;
export const takeoffAvailableM = (runway: RunwayDef): number => (runway.toraM ?? runway.lengthM + (runway.displacedM ?? 0)) - RESERVE_M;
