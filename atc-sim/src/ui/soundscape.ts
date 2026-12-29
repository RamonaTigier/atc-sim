import type { World } from "../sim/world";
import type { Aircraft } from "../sim/types";
import { getType } from "../data/aircraft-types";
import { lightPeriod } from "../views/lighting";
import { skyAt } from "../views/sky";
import type { Listener } from "../views/scene3d";
import { ambienceFor, doppler, engineFor, engineSound, pickLoudest, type Shape } from "./soundscape-model";

const MAX_EMITTERS = 5;
const AIRBORNE = ["arrival", "approach", "departure"];
/** Real seconds an engine needs to follow the thrust lever. */
const SPOOL_SEC = 1.3;

function noiseBuffer(context: BaseAudioContext, seconds: number, brown: boolean): AudioBuffer {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * seconds), context.sampleRate), data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) { const white = Math.random() * 2 - 1; data[i] = brown ? (last = (last + .02 * white) / 1.02) * 3.5 : white; }
  // Blend the end into the start, otherwise every loop clicks.
  const blend = Math.round(context.sampleRate * .05);
  for (let i = 0; i < blend; i++) { const t = i / blend, tail = data.length - blend + i; data[tail] = data[tail]! * (1 - t) + data[0]! * t; }
  return buffer;
}

interface Noises { white: AudioBuffer; brown: AudioBuffer }
interface Layer { gain: AudioParam; filter: BiquadFilterNode }

/** Noise through a filter into `out`, silent until its gain is raised. */
function noiseLayer(context: BaseAudioContext, buffer: AudioBuffer, type: BiquadFilterType, hz: number, q: number, out: AudioNode, sources: AudioScheduledSourceNode[]): Layer {
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
  source.buffer = buffer; source.loop = true; filter.type = type; filter.frequency.value = hz; filter.Q.value = q; gain.gain.value = 0;
  source.connect(filter); filter.connect(gain); gain.connect(out); source.start(0, Math.random() * buffer.duration); sources.push(source);
  return { gain: gain.gain, filter };
}
function tone(context: BaseAudioContext, type: OscillatorType, out: AudioNode, sources: AudioScheduledSourceNode[]) {
  const osc = context.createOscillator(), gain = context.createGain();
  osc.type = type; gain.gain.value = 0; osc.connect(gain); gain.connect(out); osc.start(); sources.push(osc);
  return { hz: osc.frequency, gain: gain.gain };
}

/** One audible aircraft. */
class Emitter {
  private sources: AudioScheduledSourceNode[] = [];
  private level: GainNode; private air: BiquadFilterNode; private pan: StereoPannerNode;
  private rumble: Layer; private roar: Layer; private hiss: Layer; private tyres: Layer;
  private whine: ReturnType<typeof tone>[]; private prop: ReturnType<typeof tone>[] = [];

  constructor(private context: BaseAudioContext, private noises: Noises, shape: Shape, out: AudioNode) {
    this.level = context.createGain(); this.level.gain.value = 0;
    this.air = context.createBiquadFilter(); this.air.type = "lowpass"; this.air.frequency.value = 400; this.air.Q.value = .4;
    this.pan = context.createStereoPanner();
    this.air.connect(this.level); this.level.connect(this.pan); this.pan.connect(out);
    const wide = shape === "wide";
    this.rumble = noiseLayer(context, noises.brown, "lowpass", wide ? 130 : 190, .5, this.air, this.sources);
    this.roar = noiseLayer(context, noises.white, "bandpass", wide ? 300 : 430, .5, this.air, this.sources);
    this.hiss = noiseLayer(context, noises.white, "highpass", 2600, .4, this.air, this.sources);
    this.tyres = noiseLayer(context, noises.brown, "bandpass", 240, .7, this.air, this.sources);
    this.whine = [tone(context, "sine", this.air, this.sources), tone(context, "triangle", this.air, this.sources)];
    if (shape === "turboprop" || shape === "light" || shape === "helicopter") {
      const soft = context.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 620; soft.connect(this.air);
      // Two propellers slightly apart give the typical slow beat.
      this.prop = [tone(context, "sawtooth", soft, this.sources), tone(context, "sawtooth", soft, this.sources)];
    }
  }

  update(sound: ReturnType<typeof engineSound>, pitch: number, pan: number): void {
    const now = this.context.currentTime, to = (param: AudioParam, value: number, time = .12) => param.setTargetAtTime(value, now, time);
    to(this.level.gain, sound.level); to(this.air.frequency, sound.cutoffHz); to(this.pan.pan, pan);
    to(this.rumble.gain, sound.rumble * 1.6); to(this.roar.gain, sound.roar * .55); to(this.hiss.gain, sound.hiss); to(this.tyres.gain, sound.tyres);
    this.whine.forEach((osc, i) => { to(osc.hz, sound.whineHz * pitch * (i ? 1.503 : 1)); to(osc.gain, sound.whine * (i ? .4 : 1)); });
    this.prop.forEach((osc, i) => { to(osc.hz, sound.propHz * pitch * (i ? 1.007 : 1)); to(osc.gain, sound.prop * .5); });
  }

  /** Tyres hit the runway and are dragged up to speed: every main wheel squeals for a moment, with a dull thump below. */
  touchdown(light: boolean): void {
    const { context, noises } = this, now = context.currentTime, length = light ? .34 : .6;
    // Rubber sticks and slips a thousand times a second: a rough tone that falls as the wheel spins up. It must not pass the engine's filter, which would leave only a click.
    const bright = context.createBiquadFilter(); bright.type = "lowpass"; bright.frequency.value = Math.max(2400, this.air.frequency.value * 2); bright.connect(this.level);
    for (const [start, hz] of light ? [[now, 1500], [now + .09, 1720]] as const : [[now, 980], [now + .07, 1130], [now + .16, 890]] as const) {
      const end = start + length, gain = context.createGain(), band = context.createBiquadFilter(), shake = context.createGain(), rasp = context.createBufferSource();
      gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(light ? .5 : .75, start + .02); gain.gain.setValueAtTime(light ? .5 : .75, start + length * .35); gain.gain.exponentialRampToValueAtTime(.001, end);
      band.type = "bandpass"; band.Q.value = 3; band.frequency.setValueAtTime(hz, start); band.frequency.exponentialRampToValueAtTime(hz * .72, end);
      rasp.buffer = noises.white; shake.gain.value = hz * .09; rasp.connect(shake);
      for (const [ratio, volume] of [[1, .5], [2.02, .22]] as const) {
        const osc = context.createOscillator(), part = context.createGain(); osc.type = "sawtooth"; part.gain.value = volume; shake.connect(osc.frequency);
        osc.frequency.setValueAtTime(hz * ratio, start); osc.frequency.exponentialRampToValueAtTime(hz * ratio * .72, end); osc.connect(part); part.connect(band); osc.start(start); osc.stop(end);
      }
      const breath = context.createGain(); breath.gain.value = .5; rasp.connect(breath); breath.connect(band); band.connect(gain); gain.connect(bright); rasp.start(start, Math.random()); rasp.stop(end);
    }
    for (const [buffer, type, hz, volume, decay] of [[noises.brown, "lowpass", 110, light ? .7 : 1.4, .2]] as const) {
      const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
      source.buffer = buffer; filter.type = type; filter.frequency.value = hz; filter.Q.value = .5;
      gain.gain.setValueAtTime(volume, now); gain.gain.exponentialRampToValueAtTime(.001, now + decay * 3);
      source.connect(filter); filter.connect(gain); gain.connect(this.air); source.start(now, Math.random()); source.stop(now + decay * 3);
    }
  }

  stop(): void {
    const now = this.context.currentTime;
    this.level.gain.setTargetAtTime(0, now, .1);
    for (const source of this.sources) source.stop(now + .6);
    this.sources[0]!.onended = () => this.pan.disconnect();
  }
}

/** Per aircraft, also while it is too quiet to be played. */
interface Track { thrust: number; reverse: number; distance: number; time: number; approach: number; touchdownAt: number | null }

/** Engines and surroundings, all synthesized. Reads the simulation, never writes to it. */
export class Soundscape {
  private noises: Noises;
  private out: GainNode; private aircraftBus: GainNode; private ambienceBus: GainNode;
  private emitters = new Map<string, Emitter>();
  private tracks = new Map<string, Track>();
  private wind: Layer; private grass: Layer; private airflow: Layer; private rain: Layer; private apron: Layer; private apronHum: ReturnType<typeof tone>[];
  private sources: AudioScheduledSourceNode[] = [];
  private animals: GainNode;
  private world: World | null = null;
  private lastUpdate = 0;
  private nextBird = 0; private nextCricket = 0;

  constructor(private context: BaseAudioContext) {
    this.noises = { white: noiseBuffer(context, 3, false), brown: noiseBuffer(context, 5, true) };
    // Several jets at takeoff power must not distort.
    const limiter = context.createDynamicsCompressor(); limiter.threshold.value = -14; limiter.ratio.value = 10; limiter.attack.value = .004; limiter.release.value = .3;
    this.out = context.createGain(); this.out.gain.value = 0; this.aircraftBus = context.createGain(); this.ambienceBus = context.createGain(); this.animals = context.createGain();
    this.aircraftBus.connect(this.out); this.ambienceBus.connect(this.out); this.animals.connect(this.ambienceBus); this.out.connect(limiter);
    // The compressor raises everything after limiting, this takes it back and leaves headroom for voices.
    const headroom = context.createGain(); headroom.gain.value = .5; limiter.connect(headroom); headroom.connect(context.destination);
    this.aircraftBus.gain.value = this.ambienceBus.gain.value = 0;
    this.wind = noiseLayer(context, this.noises.brown, "bandpass", 400, .6, this.ambienceBus, this.sources);
    this.grass = noiseLayer(context, this.noises.white, "bandpass", 2400, .5, this.ambienceBus, this.sources);
    this.airflow = noiseLayer(context, this.noises.white, "bandpass", 700, .35, this.ambienceBus, this.sources);
    this.rain = noiseLayer(context, this.noises.white, "bandpass", 3400, .35, this.ambienceBus, this.sources);
    this.apron = noiseLayer(context, this.noises.brown, "bandpass", 300, .8, this.ambienceBus, this.sources);
    // Ground power units hum at 400 Hz, vehicles and air conditioning below.
    this.apronHum = [tone(context, "triangle", this.ambienceBus, this.sources), tone(context, "sine", this.ambienceBus, this.sources)];
    this.apronHum[0]!.hz.value = 98; this.apronHum[1]!.hz.value = 400;
  }

  setVolumes(aircraft: number, ambience: number): void {
    const now = this.context.currentTime;
    this.aircraftBus.gain.setTargetAtTime(aircraft * 2.6, now, .05); this.ambienceBus.gain.setTargetAtTime(ambience * 2, now, .05);
  }

  /** Steps back while someone talks on the radio. */
  duck(active: boolean): void { this.ducked = active; }
  private ducked = false;

  silence(): void { this.out.gain.setTargetAtTime(0, this.context.currentTime, .12); this.lastUpdate = 0; }

  /** Cheap enough for every frame, but 20 updates per second are plenty. */
  update(world: World, listener: Listener, running: boolean): void {
    const now = this.context.currentTime;
    if (world !== this.world) { this.world = world; this.tracks.clear(); for (const emitter of this.emitters.values()) emitter.stop(); this.emitters.clear(); }
    if (!running) { this.silence(); return; }
    const dt = this.lastUpdate ? now - this.lastUpdate : .05;
    if (dt < .05) return;
    this.lastUpdate = now;
    this.out.gain.setTargetAtTime(this.ducked ? .5 : 1, now, .15);
    this.updateAircraft(world, listener, Math.min(dt, .5));
    this.updateAmbience(world, listener, now);
  }

  private updateAircraft(world: World, listener: Listener, dt: number): void {
    const elevation = world.idx.def.elevationM, loudness = new Map<string, number>(), sounds = new Map<string, { sound: ReturnType<typeof engineSound>; pitch: number; pan: number; touchdown: boolean; shape: Shape }>();
    for (const ac of [...world.aircraft.values(), ...world.visitors?.list ?? []]) {
      const agl = Math.max(0, ac.altM - elevation), dx = ac.pos.x - listener.x, dy = agl - listener.height, dz = -ac.pos.y - listener.z;
      const distance = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz) || 1, shape = getType(ac.typeId).shape;
      const engine = engineFor({ phase: ac.pilot?.touchAndGo && world.time - (ac.touchdownAt ?? world.time) > 3 ? "takeoff" : ac.phase, altAglM: agl, gs: ac.gs, vs: ac.vs, sinceTouchdown: ac.touchdownAt === null ? null : world.time - ac.touchdownAt, light: shape === "light" || shape === "helicopter" });
      const old = this.tracks.get(ac.id);
      const track: Track = old ?? { thrust: engine.thrust, reverse: 0, distance, time: world.time, approach: 0, touchdownAt: ac.touchdownAt };
      track.thrust += (engine.thrust - track.thrust) * (1 - Math.exp(-dt / SPOOL_SEC));
      track.reverse += (Number(engine.reverse) - track.reverse) * (1 - Math.exp(-dt / .7));
      const elapsed = world.time - track.time;
      if (elapsed > 0) { const speed = (track.distance - distance) / elapsed; track.approach += ((Math.abs(speed) > 180 ? 0 : speed) - track.approach) * .3; }
      const touchdown = ac.touchdownAt !== null && ac.touchdownAt !== track.touchdownAt && world.time - ac.touchdownAt < 3;
      track.distance = distance; track.time = world.time; track.touchdownAt = ac.touchdownAt; this.tracks.set(ac.id, track);
      const heading = ac.hdg * Math.PI / 180, front = -(Math.sin(heading) * dx - Math.cos(heading) * dz) / Math.max(1, distance);
      const sound = engineSound(shape, track.thrust, track.reverse, distance, front, agl < 1 ? ac.gs : 0);
      // Close by, full left or right would sound unnatural.
      const pan = (dx * listener.rightX + dz * listener.rightZ) / flat * Math.min(.75, flat / 150);
      sounds.set(ac.id, { sound, pitch: doppler(track.approach), pan, touchdown, shape });
      loudness.set(ac.id, sound.level * (sound.rumble + sound.roar + sound.whine + sound.prop + sound.tyres));
    }
    for (const id of this.tracks.keys()) if (!sounds.has(id)) this.tracks.delete(id);
    const chosen = new Set(pickLoudest(loudness, new Set(this.emitters.keys()), MAX_EMITTERS));
    for (const [id, emitter] of this.emitters) if (!chosen.has(id)) { emitter.stop(); this.emitters.delete(id); }
    for (const id of chosen) {
      const { sound, pitch, pan, touchdown, shape } = sounds.get(id)!;
      let emitter = this.emitters.get(id);
      if (!emitter) this.emitters.set(id, emitter = new Emitter(this.context, this.noises, shape, this.aircraftBus));
      emitter.update(sound, pitch, pan);
      if (touchdown) emitter.touchdown(shape === "light");
    }
  }

  private updateAmbience(world: World, listener: Listener, now: number): void {
    const stands = world.idx.def.stands, center = stands.reduce((sum, stand) => ({ x: sum.x + stand.pos.x / stands.length, y: sum.y + stand.pos.y / stands.length }), { x: 0, y: 0 });
    const period = lightPeriod(world.level.startClockMin + world.time / 60);
    const along = listener.followId ? world.find(listener.followId) : undefined;
    // Slow swell between mean wind and gusts.
    const swell = .5 + .3 * Math.sin(now * .37) + .2 * Math.sin(now * .93 + 1), windKt = world.windKt + Math.max(0, world.windGustKt - world.windKt) * swell;
    const mix = ambienceFor({ cameraHeightM: listener.height, apronDistanceM: Math.hypot(center.x - listener.x, -center.y - listener.z), windKt, period, airflowMs: along && flying(along) ? along.gs : 0, rain: skyAt(world.level, world.time).rain });
    const to = (param: AudioParam, value: number, time = .4) => param.setTargetAtTime(value, now, time);
    to(this.wind.gain, mix.wind * (.7 + .5 * swell) * 1.5); to(this.wind.filter.frequency, mix.windHz * (.85 + .3 * swell));
    to(this.grass.gain, mix.grass * (.5 + .7 * swell) * .035); to(this.airflow.gain, mix.airflow * .28); to(this.airflow.filter.frequency, 450 + mix.airflow * 900);
    to(this.rain.gain, mix.rain * .1); to(this.apron.gain, mix.apron * .5); to(this.apronHum[0]!.gain, mix.apron * .035); to(this.apronHum[1]!.gain, mix.apron * .008);
    if (now >= this.nextBird) { this.nextBird = now + 1.5 + Math.random() * 6; if (mix.birds > .03) this.bird(now + .05, mix.birds); }
    if (now >= this.nextCricket) { this.nextCricket = now + .75 + Math.random() * .5; if (mix.crickets > .03) this.cricket(now + .05, mix.crickets); }
  }

  /** A few falling or rising chirps from a random direction. */
  private bird(start: number, volume: number): void {
    const notes = 2 + Math.floor(Math.random() * 5), base = 2600 + Math.random() * 2200, bend = Math.random() < .5 ? 1.25 : .78, step = .09 + Math.random() * .09;
    const pan = this.context.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - .8; pan.connect(this.animals);
    for (let i = 0; i < notes; i++) this.chirp(start + i * step, step * .7, base * (1 + Math.random() * .08), bend, volume * (.02 + Math.random() * .03), pan);
  }
  private cricket(start: number, volume: number): void {
    const pan = this.context.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - .8; pan.connect(this.animals);
    for (let i = 0; i < 4; i++) this.chirp(start + i * .045, .03, 4300, 1, volume * .014, pan);
  }
  private chirp(start: number, length: number, hz: number, bend: number, volume: number, out: AudioNode): void {
    const osc = this.context.createOscillator(), gain = this.context.createGain();
    osc.frequency.setValueAtTime(hz, start); osc.frequency.exponentialRampToValueAtTime(hz * bend, start + length);
    gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(volume, start + length * .25); gain.gain.linearRampToValueAtTime(0, start + length);
    osc.connect(gain); gain.connect(out); osc.start(start); osc.stop(start + length + .01);
  }
}

const flying = (ac: Aircraft) => AIRBORNE.includes(ac.phase);
