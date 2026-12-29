import { alongRunway, distanceToThreshold } from "./airport";
import type { World } from "./world";
import { angleDiff, ft, kt } from "./units";
import { fogStack, runwayWarning } from "./runway";

/**
 * Simple controller for headless tests and for the predecessor in shifts with a handover.
 * It never acts once the player is in control. Changing it changes how those shifts begin.
 * Its goal is to finish a shift safely, not efficiently.
 */
export function botTick(world: World): void {
  const list = world.aircraftList();

  let shortFinal = false;
  for (const ac of list) {
    if (ac.phase === "approach" && distanceToThreshold(world.idx, ac.pos) < 7000) shortFinal = true;
  }

  for (const ac of world.gliders?.gliders ?? []) { const [option] = world.commandOptions(ac); if (option && !ac.pendingClearance && (option.command.kind !== "winch" || !world.gliders!.inTheWay(world, 2600))) world.issue(ac.id, option.command); }

  for (const ac of world.visitors?.list ?? []) { const [option] = world.commandOptions(ac); if (option && !ac.pendingClearance) world.issue(ac.id, option.command); }

  for (const ac of list) {
    const d = distanceToThreshold(world.idx, ac.pos);
    if (ac.controller === "DEP" || ac.pendingClearance) continue;
    if (ac.pilot || ac.controller === "DEL") {
      const options = world.commandOptions(ac), option = options.find((item) => item.command.kind === "permit" && item.command.granted === ac.pilot?.allowed) ?? options[0]; if (option && !option.disabledReason) world.issue(ac.id, option.command);
      continue;
    }
    if (world.idx.radio.externalApproach && ac.kind === "arr" && ac.controller === "APP") continue;
    if (ac.phase === "taxi_ready") {
      if (ac.kind === "arr" && ac.controller !== "GND") world.issue(ac.id, { kind: "handoff", controller: "GND" });
      else world.issue(ac.id, { kind: "taxi", route: "main" });
      continue;
    }
    if (ac.phase === "departure" && world.idx.radio.has("DEP") && world.mode === "standard" && ac.altM - world.idx.def.elevationM >= ft(1500)) {
      world.issue(ac.id, { kind: "handoff", controller: "DEP" }); continue;
    }

    if (ac.phase === "parked" && ac.kind === "dep") {
      world.issue(ac.id, { kind: "pushback", hdg: 180 });
      continue;
    }

    if (ac.phase === "hold_short") {
      if (world.mode === "standard" && ac.controller !== "TWR") world.issue(ac.id, { kind: "handoff", controller: "TWR" });
      if (!ac.pendingClearance && !shortFinal && !runwayWarning(world, ac)) world.issue(ac.id, { kind: "takeoff" });
      continue;
    }

    if (ac.phase === "arrival") {
      const hold = fogStack(world, ac); if (hold) { if (hold !== "wait") world.issue(ac.id, hold); continue; }
      // After a go-around: wait in a hold until there is room on final, instead of being sent around again and again.
      if (ac.missedApproachNotified && d < 26000) {
        const close = list.some((other) => other.id !== ac.id && !other.airHolding && ["approach", "arrival"].includes(other.phase) && Math.abs(distanceToThreshold(world.idx, other.pos) - d) < (ac.airHolding ? 9000 : 6000) && Math.hypot(other.pos.x - ac.pos.x, other.pos.y - ac.pos.y) < 9000);
        if (close) { if (!ac.airHolding) world.issue(ac.id, { kind: "holdAir" }); continue; }
        if (ac.airHolding) { world.issue(ac.id, { kind: "direct", fix: world.idx.def.arrival.iafFix }); continue; }
      }
      if (ac.targetGs > kt(225)) world.issue(ac.id, { kind: "speed", kt: 220 });
      else if (d < 26000 && alongRunway(world.idx, ac.pos) < -2500 && Math.abs(angleDiff(ac.hdg, world.idx.runway.hdg)) < 65) world.issue(ac.id, { kind: "approach", runwayId: world.idx.runway.id });
      continue;
    }

    if (ac.phase === "approach") {
      const leader = list.find((other) => other.id !== ac.id && other.phase === "approach" &&
        Math.abs(other.pos.y - ac.pos.y) < 500 && alongRunway(world.idx, other.pos) > alongRunway(world.idx, ac.pos) &&
        alongRunway(world.idx, other.pos) - alongRunway(world.idx, ac.pos) < 1400 && (ac.gs > other.gs + 1 || alongRunway(world.idx, other.pos) - alongRunway(world.idx, ac.pos) < 600));
      if (leader) { world.issue(ac.id, { kind: "goAround" }); continue; }
      if (world.mode === "standard" && ac.controller !== "TWR" && ac.approach?.established) world.issue(ac.id, { kind: "handoff", controller: "TWR" });
      if (!ac.pendingClearance && !ac.landCleared && d < 9000 && !runwayWarning(world, ac)) world.issue(ac.id, { kind: "land" });
      continue;
    }

    if (ac.phase === "landing" && ac.exitNodeId === null) {
      const exit = world.commandOptions(ac).find((option) => option.command.kind === "exit")?.command;
      if (exit) world.issue(ac.id, exit);
    }
  }
}
