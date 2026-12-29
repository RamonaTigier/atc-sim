import type { RadioLine } from "../sim/types";
import { R, radioHome, radioLanguage, type Language } from "../i18n";
import type { World } from "../sim/world";
import type { Listener } from "../views/scene3d";
import { Soundscape } from "./soundscape";
import { RadioQueue, XRAY_SOUNDS, callFrom, pronounced, speechRate, speechSeconds, type Call, type XraySound } from "./speech";
import { VoiceCast, languageVoices } from "./voices";

export const VOLUMES = ["master", "voice", "static", "cues", "aircraft", "ambience"] as const;
export type Volume = typeof VOLUMES[number];
export interface SoundSettings extends Record<Volume, number> {
  enabled: boolean;
  /** Online voices send the text of each call to their provider. */
  online: boolean;
  /** The player's own voice as controller, per language. */
  own: Partial<Record<Language, string>>;
  /** How German voices get to read X-Ray */
  xray: XraySound;
}
export const DEFAULT_SOUND: SoundSettings = { enabled: false, master: .8, voice: 1, static: .5, cues: .6, aircraft: .7, ambience: .6, online: true, own: {}, xray: XRAY_SOUNDS[0] };
const STORAGE_KEY = "final-vector.sound.v1";

export function readSound(): SoundSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!raw || typeof raw !== "object") return DEFAULT_SOUND;
    const volumes = Object.fromEntries(VOLUMES.map((key) => [key, typeof raw[key] === "number" && raw[key] >= 0 && raw[key] <= 1 ? raw[key] : DEFAULT_SOUND[key]])) as Record<Volume, number>;
    const own = Object.fromEntries(["de", "en"].filter((id) => typeof raw.own?.[id] === "string").map((id) => [id, raw.own[id]]));
    return { ...volumes, enabled: raw.enabled === true, online: raw.online !== false, own, xray: XRAY_SOUNDS.find((sound) => sound === raw.xray) ?? XRAY_SOUNDS[0] };
  } catch { return DEFAULT_SOUND; }
}
export function writeSound(settings: SoundSettings) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* Applies to this session only. */ } }

type Cue = "command" | "readback" | "alert";
const CUES: Record<Cue, number[]> = { command: [820], readback: [710, 920], alert: [650, 480] };
/** Pause between two calls, so they do not run into each other. */
const GAP_MS = 260;
/** Browsers drop an utterance that directly follows a cancel. */
const AFTER_CANCEL_MS = 80;

/**
 * Cues, radio noise, engines and surroundings are synthesized locally. Voices come from the browser and the operating system,
 * which offers no way to filter them, so click and noise are mixed in beside the voice.
 */
export class RadioAudio {
  private context: AudioContext | null = null;
  private noise: { gain: GainNode; source: AudioBufferSourceNode } | null = null;
  private lastCue = 0;
  private scape: Soundscape | null = null;
  private cast = new VoiceCast();
  private world: World | null = null;
  private sampleTimer = 0;
  private settings: SoundSettings;
  private queue = new RadioQueue();
  /** The utterance is kept here because Chrome may collect it while it is speaking, and then never reports the end. */
  private current: { call: Call; utterance: SpeechSynthesisUtterance } | null = null;
  private timers = new Set<number>();
  private pausedAt: number | null = null;
  private onlineFailed = false;
  private failures = 0;
  private disposed = false;
  private readonly synth: SpeechSynthesis | null = "speechSynthesis" in window ? window.speechSynthesis : null;
  speed = 1;

  constructor(settings: SoundSettings) { this.settings = settings; }

  /** Must run inside a click or key press, browsers stay silent otherwise. */
  async unlock(): Promise<void> {
    if (!this.settings.enabled || this.disposed) return;
    this.context ??= new AudioContext();
    if (this.context.state !== "running" && document.visibilityState !== "hidden") await this.context.resume();
    if (!this.scape) { this.scape = new Soundscape(this.context); this.mix(); }
    this.pump();
  }

  update(settings: SoundSettings): void {
    this.settings = settings; this.mix();
    if (!settings.enabled) this.scape?.silence();
    if (!settings.enabled || this.voiceVolume <= 0) this.clear();
    if (this.noise && this.context) this.noise.gain.gain.setTargetAtTime(this.staticVolume * .05, this.context.currentTime, .02);
  }

  /** Voices for the language on the radio. Online ones need a connection and are skipped after a failure. */
  voices(): SpeechSynthesisVoice[] {
    return languageVoices(this.synth?.getVoices() ?? [], radioLanguage(), this.settings.online && !this.onlineFailed, radioHome());
  }

  /** The chosen controller voice, or the best available one if it is missing. */
  ownVoice(voices = this.voices()): SpeechSynthesisVoice | undefined {
    return voices.find((voice) => voice.voiceURI === this.settings.own[radioLanguage()]) ?? voices[0];
  }

  /** Voices of a shift belong to its saved game. */
  exportCast() { return this.cast.export(); }
  restoreCast(roles?: unknown): void { this.cast.restore(roles); }

  /** Called every frame while a shift is open. */
  scene(world: World, listener: Listener, running: boolean): void {
    this.world = world;
    if (this.settings.enabled && this.context?.state === "running") this.scape?.update(world, listener, running);
  }
  silence(): void { this.scape?.silence(); }

  setHidden(hidden: boolean): void {
    // Frames stop in a hidden tab, so nothing would fade the engines out.
    if (hidden) void this.context?.suspend(); else if (this.settings.enabled) void this.context?.resume();
  }

  onVoicesChanged(listener: () => void): () => void {
    this.synth?.addEventListener?.("voiceschanged", listener);
    return () => this.synth?.removeEventListener?.("voiceschanged", listener);
  }

  transmit(line: RadioLine): void {
    if (!this.settings.enabled) return;
    const call = callFrom(line);
    if (!call) { if (line.tone === "warn") this.cue("alert"); return; }
    if (!this.canSpeak) { if (call.speaker === "crew") this.cue("readback"); return; }
    this.queue.add(call, performance.now(), this.speed);
    // The recording can be heard again, an urgent call cannot.
    if (call.urgent) this.stopSample();
    this.pump();
  }

  /** Plays a sample call with the controller voice, also while the sound is off. */
  sample(call: Call): void {
    clearTimeout(this.sampleTimer);
    if (this.stopVoice()) this.sampleTimer = this.later(() => this.speak(call, true), AFTER_CANCEL_MS); else this.speak(call, true);
  }

  /** True while a sample or the ATIS is playing. */
  get sampling(): boolean { return this.current?.call.id === 0; }
  stopSample(): void { clearTimeout(this.sampleTimer); if (this.sampling) { this.stopVoice(); this.later(() => this.pump(), AFTER_CANCEL_MS); } }

  setPaused(paused: boolean): void {
    if (paused === (this.pausedAt !== null)) return;
    if (paused) {
      this.pausedAt = performance.now();
      // Pausing a voice is unreliable across browsers, repeating the call is not.
      const call = this.stopVoice(); if (call && call.id !== 0) this.queue.putBack(call, this.pausedAt);
    } else {
      this.queue.delay(performance.now() - this.pausedAt!); this.pausedAt = null;
      this.later(() => this.pump(), AFTER_CANCEL_MS);
    }
  }

  clear(): void { this.queue.clear(); this.stopVoice(); }

  cue(kind: Cue): void {
    const context = this.context, volume = this.settings.master * this.settings.cues;
    if (!this.settings.enabled || volume <= 0 || context?.state !== "running") return;
    const now = context.currentTime;
    if (now - this.lastCue < .18) return;
    this.lastCue = now;
    CUES[kind].forEach((frequency, i) => {
      const osc = context.createOscillator(), gain = context.createGain(), start = now + i * .11;
      osc.type = "sine"; osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(.095 * volume, start + .012); gain.gain.exponentialRampToValueAtTime(.0001, start + .09);
      osc.connect(gain); gain.connect(context.destination); osc.start(start); osc.stop(start + .1);
    });
  }

  dispose(): void { this.disposed = true; this.clear(); for (const timer of this.timers) clearTimeout(timer); void this.context?.close(); this.context = null; this.scape = null; }

  private mix(): void { const { master, aircraft, ambience } = this.settings; this.scape?.setVolumes(master * aircraft, master * ambience); }
  private get voiceVolume() { return this.settings.master * this.settings.voice; }
  private get staticVolume() { return this.settings.master * this.settings.static; }
  private get canSpeak() { return this.voiceVolume > 0 && this.failures < 3 && this.voices().length > 0; }

  private later(run: () => void, ms: number): number {
    const timer = window.setTimeout(() => { this.timers.delete(timer); run(); }, ms);
    this.timers.add(timer); return timer;
  }

  private pump(): void {
    if (this.disposed || this.current || this.pausedAt !== null || !this.settings.enabled || !this.canSpeak) return;
    const call = this.queue.next(performance.now());
    if (call) this.speak(call);
  }

  private speak(call: Call, sample = false): void {
    const voices = this.voices();
    if (!this.synth || !voices.length) return;
    const own = this.ownVoice(voices)!, active = (this.world?.everyone() ?? []).filter((ac) => ac.phase !== "done").map((ac) => ac.callsign).concat(R.radio.winchName);
    const role = call.speaker === "crew" ? this.cast.roleFor(call.callsign, active, voices.map((voice) => voice.voiceURI), own.voiceURI) : { uri: own.voiceURI, pitch: 1 };
    const voice = voices.find((item) => item.voiceURI === role.uri) ?? own;
    const utterance = new SpeechSynthesisUtterance(pronounced(call.text, voice.lang, this.settings.xray));
    utterance.voice = voice; utterance.lang = voice.lang; utterance.volume = this.voiceVolume;
    utterance.rate = speechRate(call, this.speed);
    utterance.pitch = role.pitch;
    const speaking = this.current = { call, utterance };
    const finish = (failed: boolean) => {
      if (this.current !== speaking) return;
      clearTimeout(watchdog); this.timers.delete(watchdog);
      this.current = null; this.release();
      if (failed) {
        this.synth!.cancel();
        // The first failed online voice switches to installed ones and repeats the call.
        if (!voice.localService && !this.onlineFailed) { this.onlineFailed = true; if (sample) { this.sample(call); return; } this.queue.putBack(call, performance.now()); }
        else this.failures++;
      } else this.failures = 0;
      this.later(() => this.pump(), GAP_MS);
    };
    let watchdog = this.later(() => finish(true), 6_000);
    utterance.onstart = () => {
      if (this.current !== speaking) return;
      clearTimeout(watchdog); this.timers.delete(watchdog);
      // Some voices never report the end. A long call that did start is not a failure.
      watchdog = this.later(() => { this.synth!.cancel(); finish(false); }, (speechSeconds(call.text) * 2 + 4) * 1000);
      this.key(); this.scape?.duck(true);
    };
    utterance.onend = () => finish(false);
    utterance.onerror = (event) => {
      if (event.error === "not-allowed" && this.current === speaking) {
        // No click yet: wait for unlock() instead of giving up on voices.
        clearTimeout(watchdog); this.timers.delete(watchdog); this.current = null; return;
      }
      finish(true);
    };
    this.synth.speak(utterance);
  }

  private stopVoice(): Call | null {
    const call = this.current?.call ?? null;
    this.current = null;
    if (call) { this.synth?.cancel(); this.release(); }
    return call;
  }

  /** Transmit key pressed: click, then quiet band-limited noise. */
  private key(): void {
    const context = this.context, volume = this.staticVolume;
    if (context?.state !== "running" || volume <= 0) return;
    this.release(false);
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource(), low = context.createBiquadFilter(), high = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = buffer; source.loop = true;
    high.type = "highpass"; high.frequency.value = 400; low.type = "lowpass"; low.frequency.value = 3200;
    const now = context.currentTime;
    gain.gain.setValueAtTime(volume * .35, now); gain.gain.exponentialRampToValueAtTime(volume * .05, now + .035);
    source.connect(high); high.connect(low); low.connect(gain); gain.connect(context.destination); source.start();
    this.noise = { gain, source };
  }

  /** Transmit key released: the short burst before the receiver closes. */
  private release(tail = true): void {
    if (tail) this.scape?.duck(false);
    const noise = this.noise, context = this.context;
    this.noise = null;
    if (!noise || !context) return;
    const now = context.currentTime, volume = this.staticVolume;
    noise.gain.gain.cancelScheduledValues(now);
    if (tail && volume > 0) { noise.gain.gain.setValueAtTime(volume * .22, now); noise.gain.gain.exponentialRampToValueAtTime(.0001, now + .11); } else noise.gain.gain.setValueAtTime(0, now);
    noise.source.stop(now + .12);
  }
}
