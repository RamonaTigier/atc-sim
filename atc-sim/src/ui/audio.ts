import type { RadioLine } from "../sim/types";
import { language } from "../i18n";
import { RadioQueue, callFrom, callsignHash, speechRate, speechSeconds, type Call } from "./speech";

export interface SoundSettings { enabled: boolean; master: number; voice: number; static: number; cues: number }
export const DEFAULT_SOUND: SoundSettings = { enabled: false, master: .8, voice: 1, static: .5, cues: .6 };
const STORAGE_KEY = "kestrel.sound.v1";

export function readSound(): SoundSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!raw || typeof raw !== "object") return DEFAULT_SOUND;
    const volume = (key: "master" | "voice" | "static" | "cues") => typeof raw[key] === "number" && raw[key] >= 0 && raw[key] <= 1 ? raw[key] : DEFAULT_SOUND[key];
    return { enabled: raw.enabled === true, master: volume("master"), voice: volume("voice"), static: volume("static"), cues: volume("cues") };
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
 * Cues and radio noise are synthesized locally. Voices come from the browser and the operating system,
 * which offers no way to filter them, so click and noise are mixed in beside the voice.
 */
export class RadioAudio {
  private context: AudioContext | null = null;
  private noise: { gain: GainNode; source: AudioBufferSourceNode } | null = null;
  private lastCue = 0;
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
    if (this.context.state !== "running") await this.context.resume();
    this.pump();
  }

  update(settings: SoundSettings): void {
    this.settings = settings;
    if (!settings.enabled || this.voiceVolume <= 0) this.clear();
    if (this.noise && this.context) this.noise.gain.gain.setTargetAtTime(this.staticVolume * .05, this.context.currentTime, .02);
  }

  /** Voices for the active language, best first. Natural online voices need a connection and are skipped after a failure. */
  voices(): SpeechSynthesisVoice[] {
    const id = language(), home = id === "de" ? "de-de" : "en-gb";
    const all = (this.synth?.getVoices() ?? []).filter((voice) => voice.lang.toLowerCase().replace("_", "-").split("-")[0] === id);
    const local = all.filter((voice) => voice.localService);
    const natural = this.onlineFailed ? [] : all.filter((voice) => !voice.localService && /natural/i.test(voice.name));
    const pool = natural.length ? natural : local.length ? local : this.onlineFailed ? [] : all;
    const rank = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace("_", "-") === home ? 0 : 1;
    return [...pool].sort((a, b) => rank(a) - rank(b));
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
    this.pump();
  }

  /** Plays a sample call, independent of the running shift. */
  test(call: Call): void { if (this.stopVoice()) this.later(() => this.speak(call), AFTER_CANCEL_MS); else this.speak(call); }

  setPaused(paused: boolean): void {
    if (paused === (this.pausedAt !== null)) return;
    if (paused) {
      this.pausedAt = performance.now();
      // Pausing a voice is unreliable across browsers, repeating the call is not.
      const call = this.stopVoice(); if (call) this.queue.putBack(call, this.pausedAt);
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

  dispose(): void { this.disposed = true; this.clear(); for (const timer of this.timers) clearTimeout(timer); void this.context?.close(); this.context = null; }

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

  private speak(call: Call): void {
    const voices = this.voices();
    if (!this.synth || !voices.length) return;
    const hash = callsignHash(call.callsign), crew = call.speaker === "crew";
    // The controller keeps one voice, crews share the others.
    const voice = crew && voices.length > 1 ? voices[1 + hash % (voices.length - 1)]! : voices[0]!;
    const utterance = new SpeechSynthesisUtterance(call.text);
    utterance.voice = voice; utterance.lang = voice.lang; utterance.volume = this.voiceVolume;
    utterance.rate = speechRate(call, this.speed);
    utterance.pitch = crew ? .82 + (hash >>> 8) % 9 * .045 : 1;
    const active = this.current = { call, utterance };
    const finish = (failed: boolean) => {
      if (this.current !== active) return;
      clearTimeout(watchdog); this.timers.delete(watchdog);
      this.current = null; this.release();
      if (failed) {
        this.synth!.cancel();
        // The first failed online voice switches to installed ones and repeats the call.
        if (!voice.localService && !this.onlineFailed) { this.onlineFailed = true; this.queue.putBack(call, performance.now()); }
        else this.failures++;
      } else this.failures = 0;
      this.later(() => this.pump(), GAP_MS);
    };
    let watchdog = this.later(() => finish(true), 6_000);
    utterance.onstart = () => {
      if (this.current !== active) return;
      clearTimeout(watchdog); this.timers.delete(watchdog);
      // Some voices never report the end. A long call that did start is not a failure.
      watchdog = this.later(() => { this.synth!.cancel(); finish(false); }, (speechSeconds(call.text) * 2 + 4) * 1000);
      this.key();
    };
    utterance.onend = () => finish(false);
    utterance.onerror = (event) => {
      if (event.error === "not-allowed" && this.current === active) {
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
    const noise = this.noise, context = this.context;
    this.noise = null;
    if (!noise || !context) return;
    const now = context.currentTime, volume = this.staticVolume;
    noise.gain.gain.cancelScheduledValues(now);
    if (tail && volume > 0) { noise.gain.gain.setValueAtTime(volume * .22, now); noise.gain.gain.exponentialRampToValueAtTime(.0001, now + .11); } else noise.gain.gain.setValueAtTime(0, now);
    noise.source.stop(now + .12);
  }
}
