import { T } from "../i18n";
import type { World } from "../sim/world";

/** "Turm + Boden · 118.505 MHz" */
export function stationTitle(world: World, id: string): string | undefined {
  const station = world.idx.radio.stations.find((item) => item.id === id);
  return station && T.station.title(station.roles.map((role) => T.station.name(role)).join(" + "), station.mhz);
}
