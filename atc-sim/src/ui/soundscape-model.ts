import type { AircraftTypeDef, Phase } from "../sim/types";
import type { LightPeriod } from "../views/lighting";

/** What aircraft and surroundings sound like from the camera. Pure numbers, no audio API. */
export type Shape = AircraftTypeDef["shape"];
export interface EngineInput { phase: Phase; altAglM: number; gs: number; vs: number; sinceTouchdown: number | null; /** Small aircraft have no reverse thrust. */ light?: boolean }
export interface Engine { thrust: number; reverse: boolean }

/** Target power from 0 (off) to 1 (takeoff). */
export function engineFor(input: EngineInput): Engine {
  const run = (thrust: number, reverse = false): Engine => ({ thrust, reverse });
  switch (input.phase) {
    case "parked": return run(0);
    case "pushback": return run(.12);
    case "taxi_ready": case "hold_short": return run(.16);
    case "taxi_out": case "taxi_in": return run(input.gs > .5 ? .22 : .16);
    case "lineup": return run(.24);
    case "takeoff": return run(1);
    case "departure": return run(input.vs > 1 ? input.altAglM < 460 ? .95 : .8 : .5);
    case "arrival": return run(input.vs > 1 ? .85 : input.vs < -1 ? .28 : .42);
    case "approach": return input.vs > 1 ? run(.95) : run(input.altAglM < 12 ? .16 : .4);
    case "landing": {
      if (input.light) return run(.12);
      const since = input.sinceTouchdown;
      return since !== null && since > 1 && input.gs > 32 ? run(.62, true) : run(.18);
    }
    default: return run(0);
  }
}

export interface EngineSound {
  /** Overall level from distance. */
  level: number;
  /** Air swallows high frequencies first. */
  cutoffHz: number;
  rumble: number; roar: number; hiss: number;
  whine: number; whineHz: number;
  prop: number; propHz: number;
  tyres: number;
}

/** `reverse` runs from 0 to 1 while the reversers open. `front` is 1 when the nose points at the camera and -1 seen from behind. */
export function engineSound(shape: Shape, thrust: number, reverse: number, distanceM: number, front: number, rollingMs: number): EngineSound {
  // Softer than in reality, otherwise the usual tower view a kilometre away would be silent.
  const level = Math.pow(60 / Math.max(60, distanceM), .6);
  const cutoffHz = 350 + 13_000 * Math.exp(-distanceM / 900);
  const power = thrust <= .02 ? 0 : thrust, jet = power * power, behind = .7 - front * .3, ahead = .65 + front * .35;
  const tyres = Math.min(1, rollingMs / 70) * .3;
  if (shape === "turboprop") return {
    level: level * .8, cutoffHz, rumble: jet * .3, roar: (.08 * power + jet * .22) * behind, hiss: jet * .03,
    whine: power ? .014 * ahead : 0, whineHz: 1500 + 900 * power,
    // Constant-speed propeller: power changes the bite of the blades, hardly the speed.
    prop: power ? .1 + power * .4 + reverse * .15 : 0, propHz: 84 + 26 * Math.min(1, power * 1.6), tyres,
  };
  if (shape === "light") return {
    level: level * .62, cutoffHz, rumble: jet * .12, roar: (.05 * power + jet * .1) * behind, hiss: jet * .01, whine: 0, whineHz: 0,
    // Piston engine with a fixed propeller: power is heard as speed.
    prop: power ? .14 + power * .5 : 0, propHz: 38 + 48 * Math.min(1, power), tyres: tyres * .5,
  };
  if (shape === "helicopter") return {
    level: level * .8, cutoffHz, rumble: power * .22, roar: (.06 * power + jet * .12) * behind, hiss: jet * .02, whine: power ? .012 : 0, whineHz: 1150,
    // Rotor speed stays the same, the slow beat of three blades is what carries.
    prop: power ? .3 + power * .3 : 0, propHz: 21, tyres: 0,
  };
  const heavy = shape === "wide" ? 1 : 0;
  return {
    level: level * (heavy ? 1.2 : 1), cutoffHz,
    rumble: (.05 * power + jet * (.8 + heavy * .35)) * behind, roar: (.1 * power + jet * .5 + reverse * .3) * behind, hiss: .012 * power + jet * .04 + reverse * .03,
    whine: power ? (.022 + .02 * Math.min(1, power * 2)) * ahead : 0, whineHz: (heavy ? 420 : 680) + (heavy ? 1250 : 1950) * power,
    prop: 0, propHz: 0, tyres,
  };
}

/** Pitch factor from the change of distance. Jumps of the camera are not motion. */
export function doppler(approachMs: number): number {
  return Math.abs(approachMs) > 180 ? 1 : 343 / (343 - Math.max(-130, Math.min(130, approachMs)));
}

export interface AmbienceInput { cameraHeightM: number; apronDistanceM: number; windKt: number; period: LightPeriod; /** Airspeed when flying along, otherwise 0. */ airflowMs: number; /** 0 to 1 */ rain: number }
export interface Ambience { rain: number; birds: number; crickets: number; grass: number; apron: number; wind: number; windHz: number; airflow: number }

/** Near the ground the airport is alive. Higher up it fades and only wind remains. */
export function ambienceFor({ cameraHeightM, apronDistanceM, windKt, period, airflowMs, rain }: AmbienceInput): Ambience {
  const height = Math.max(0, cameraHeightM), near = 1 / (1 + Math.pow(height / 300, 1.5)), high = height / (height + 700), wind = Math.min(1, windKt / 30);
  return {
    rain: rain * (.35 + .65 * near) * Math.min(1, Math.max(0, (1500 - height) / 600)),
    birds: (1 - Math.min(1, rain * 1.6)) * (period === "day" ? Math.pow(near, 1.3) * (1 - wind * .5) : period === "dusk" ? near * .3 : 0),
    crickets: period === "night" ? near * .7 : period === "dusk" ? near * .35 : 0,
    grass: near * (.15 + wind * .6),
    apron: near / (1 + apronDistanceM / 500) * (period === "night" ? .55 : 1),
    wind: (.12 + wind * .5) * (.3 + high), windHz: 260 + 700 * high + 350 * wind,
    airflow: Math.min(1, airflowMs / 140) * (.35 + .3 * high),
  };
}

/** Only the loudest aircraft are worth audio nodes. The margin stops two similar ones from swapping constantly. */
export function pickLoudest(loudness: ReadonlyMap<string, number>, playing: ReadonlySet<string>, limit: number): string[] {
  const score = (id: string) => loudness.get(id)! * (playing.has(id) ? 1.3 : 1);
  return [...loudness.keys()].filter((id) => loudness.get(id)! > .003).sort((a, b) => score(b) - score(a)).slice(0, limit);
}
