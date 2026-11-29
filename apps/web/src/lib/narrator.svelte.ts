import type { TtsVoicesResponse, VieneuVoice } from '@bwf/server';
import { plainText } from './content/narration.ts';
import type { Lang } from './i18n.svelte.ts';
import { playHowl } from './sfx.ts';
import { serverInfo } from './server-info.svelte.ts';
import { load, save } from './storage.ts';

const VOICE_KEY = 'bwf.voice';
const LOCAL_KEY = 'bwf.localVoice';
const SFX_KEY = 'bwf.sfx';
/** `pnpm voice` on the narrator's own computer (option B); localhost is allowed from https. */
export const LOCAL_BRIDGE = 'http://localhost:8090';
/** Special voice id for the cloud voice (Google Cloud TTS through our server). */
export const CLOUD_VOICE = 'cloud:google';
/** Prefix of VieNeu-TTS voices (self-hosted on the local network, through the LAN server). */
export const VIENEU_PREFIX = 'vieneu:';

type Engine = { kind: 'vieneu'; voice: string } | { kind: 'google' } | { kind: 'browser' };

/** Tiny silent MP3, played inside the "enable sound" click to unlock audio on Safari/iOS. */
const SILENT_MP3 =
  'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq';

interface QueueItem {
  text: string;
  lang: Lang;
  /** A sound effect instead of a sentence. */
  sfx?: 'howl';
  /** Audio being fetched ahead of time, so the next sentence starts without a pause. */
  audio?: Promise<Blob | null> | undefined;
  engine?: Engine;
}

/**
 * Narrator voice for the laptop in the middle of the circle.
 *
 * 1. VieNeu-TTS (Vietnamese, with laughs and sighs) when the LAN server can reach it.
 * 2. Google Cloud TTS (vi-VN-Neural2-A) when the server has it configured; also for English.
 * 3. Otherwise a voice installed on this device for the right language, best quality first.
 * 4. Never a voice of another language: that reads Vietnamese like a foreigner without tones.
 *    If no voice fits, `missingVoice` is set so the UI can explain how to install one.
 *
 * Browsers only allow audio after a user gesture, so `enable()` must be called from a click.
 */
export class Narrator {
  readonly supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  enabled = $state(false);
  voices = $state<SpeechSynthesisVoice[]>([]);
  voiceURI = $state<string | null>(load(VOICE_KEY));
  speaking = $state(false);
  lastText = $state('');
  /** Set when the last sentence could not be read in its language. */
  missingVoice = $state<Lang | null>(null);
  /** The cloud voice failed (network, quota); browser voices are used meanwhile. */
  cloudError = $state(false);
  /** VieNeu voices offered by the server (empty when it has none). */
  vieneuVoices = $state<VieneuVoice[]>([]);
  googleAvailable = $state(false);
  /** The VieNeu server stopped answering; Google or the device voice is used meanwhile. */
  vieneuError = $state(false);
  /** The server offers VieNeu itself (LAN server, or the Worker through a tunnel). */
  serverVieneu = $state(false);
  /** Use VieNeu through the voice bridge on this computer (opt-in: the browser asks permission). */
  localVoice = $state(load(LOCAL_KEY) === '1');
  /** The bridge did not answer. */
  localError = $state(false);
  /**
   * This device refused to play the narrator audio (e.g. TV browsers that block playback without
   * a fresh tap). Holds the browser's error name; the screen offers to turn sound on again.
   */
  playError = $state<string | null>(null);
  /** Sound effects (the wolves' howl); on unless switched off on this screen. */
  sfx = $state(load(SFX_KEY) !== '0');
  #ctx: AudioContext | null = null;
  /**
   * Where Web Audio goes. Through a MediaStream into an <audio> element when the browser lets that
   * element play: Chrome then includes the sound when the tab is cast to a TV. Otherwise straight
   * to the speakers (strict TV browsers).
   */
  #out: AudioNode | null = null;
  #outElement: HTMLAudioElement | null = null;
  /** Where VieNeu audio comes from: '' (our server) or the local bridge. */
  #vieneuBase = '';

  #audio: HTMLAudioElement | null = null;
  #queue: QueueItem[] = [];
  #busy = false;
  #room: string;

  constructor(room: string) {
    this.#room = room;
    void this.loadServerVoices();
    if (!this.supported) return;
    const refresh = () => (this.voices = speechSynthesis.getVoices());
    refresh();
    speechSynthesis.addEventListener('voiceschanged', refresh);
  }

  async loadServerVoices(): Promise<void> {
    try {
      const res = await fetch('/api/tts/voices');
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as TtsVoicesResponse;
      this.googleAvailable = data.google === true;
      this.vieneuVoices = Array.isArray(data.vieneu) ? data.vieneu : [];
      this.vieneuError = false;
    } catch {
      // Older server: only knows whether the Google voice exists.
      this.googleAvailable = serverInfo.tts;
      this.vieneuVoices = [];
    }
    this.serverVieneu = this.vieneuVoices.length > 0;
    this.#vieneuBase = '';
    if (!this.serverVieneu && this.localVoice) await this.#loadLocalVoices();
  }

  async #loadLocalVoices(): Promise<void> {
    try {
      const res = await fetch(`${LOCAL_BRIDGE}/api/tts/voices`);
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as TtsVoicesResponse;
      this.vieneuVoices = Array.isArray(data.vieneu) ? data.vieneu : [];
      this.#vieneuBase = LOCAL_BRIDGE;
      this.localError = this.vieneuVoices.length === 0;
      this.vieneuError = false;
    } catch {
      this.localError = true;
    }
  }

  /** Turns the local voice bridge on or off (from a click, so the permission prompt is expected). */
  async setLocalVoice(on: boolean): Promise<void> {
    this.localVoice = on;
    this.localError = false;
    save(LOCAL_KEY, on ? '1' : '0');
    await this.loadServerVoices();
  }

  /** Google voice available on this server. */
  get cloudAvailable(): boolean {
    return this.googleAvailable;
  }

  /** Default when nothing was picked: VieNeu "Ngọc Linh" (or another featured voice), Google, device. */
  get defaultVoice(): string | null {
    const v = this.vieneuVoices;
    const pick =
      v.find((x) => /linh/i.test(x.name) && x.featured) ??
      v.find((x) => /linh/i.test(x.name)) ??
      v.find((x) => x.featured) ??
      v[0];
    if (pick) return VIENEU_PREFIX + pick.id;
    return this.googleAvailable ? CLOUD_VOICE : null;
  }

  /** What the voice picker shows: the saved choice if it still exists here, else the default. */
  get selected(): string | null {
    const uri = this.voiceURI;
    if (uri?.startsWith(VIENEU_PREFIX)) {
      const id = uri.slice(VIENEU_PREFIX.length);
      if (this.vieneuVoices.some((v) => v.id === id)) return uri;
    } else if (uri === CLOUD_VOICE) {
      if (this.googleAvailable) return uri;
    } else if (uri && this.voices.some((v) => v.voiceURI === uri)) {
      return uri;
    }
    return this.defaultVoice ?? uri;
  }

  /** Engine for one sentence, falling back VieNeu → Google → device voice. */
  #engineFor(lang: Lang): Engine {
    const sel = this.selected;
    const server = sel === CLOUD_VOICE || !!sel?.startsWith(VIENEU_PREFIX);
    // VieNeu only speaks Vietnamese.
    if (sel?.startsWith(VIENEU_PREFIX) && lang === 'vi' && !this.vieneuError) {
      return { kind: 'vieneu', voice: sel.slice(VIENEU_PREFIX.length) };
    }
    if (server && this.googleAvailable && !this.cloudError) return { kind: 'google' };
    return { kind: 'browser' };
  }

  get usingCloud(): boolean {
    return this.#engineFor('vi').kind !== 'browser';
  }

  enable(): void {
    this.enabled = true;
    this.playError = null;
    this.#audio ??= new Audio();
    // Unlock both audio paths inside the click handler.
    this.#audio.src = SILENT_MP3;
    void this.#audio.play().catch(() => undefined);
    if (this.supported) speechSynthesis.speak(new SpeechSynthesisUtterance(''));
    try {
      this.#ctx ??= new AudioContext();
      void this.#ctx.resume();
      // A silent buffer started inside the tap unlocks Web Audio on strict browsers (TV, iOS).
      const unlock = this.#ctx.createBufferSource();
      unlock.buffer = this.#ctx.createBuffer(1, 1, 22050);
      unlock.connect(this.#ctx.destination);
      unlock.start();
      this.#routeOutput(this.#ctx);
    } catch {
      // No Web Audio: effects are skipped and sentences use the <audio> element.
    }
  }

  /**
   * Tries to turn sound on without a tap. Browsers only allow it on screens the user often plays
   * media on (or with a kiosk setting); TVs usually still need a first key press.
   */
  async tryAutoEnable(): Promise<boolean> {
    if (this.enabled) return true;
    try {
      this.#ctx ??= new AudioContext();
      await Promise.race([this.#ctx.resume(), new Promise((r) => setTimeout(r, 500))]);
      if (this.#ctx.state === 'running') {
        this.enabled = true;
        this.playError = null;
        this.#routeOutput(this.#ctx);
        return true;
      }
    } catch {
      // No Web Audio, or not allowed yet.
    }
    return false;
  }

  /** Sends Web Audio through an <audio> element if it may play (see `#out`), else to the speakers. */
  #routeOutput(ctx: AudioContext): void {
    if (this.#outElement) return;
    this.#out = ctx.destination;
    try {
      const stream = ctx.createMediaStreamDestination();
      const element = new Audio();
      element.srcObject = stream.stream;
      this.#outElement = element;
      element.play().then(
        () => {
          this.#out = stream;
        },
        () => {
          this.#outElement = null; // not allowed yet: retried on the next tap
        },
      );
    } catch {
      // No MediaStream support: the speakers it is.
    }
  }

  setSfx(on: boolean): void {
    this.sfx = on;
    save(SFX_KEY, on ? '1' : '0');
  }

  /** Queues a sound effect, played in order with the sentences (the howl before "Wolves, …"). */
  effect(name: 'howl'): void {
    if (!this.enabled || !this.sfx || !this.#ctx) return;
    this.#queue.push({ text: '', lang: 'vi', sfx: name });
    void this.#drain();
  }

  disable(): void {
    this.enabled = false;
    this.#queue = [];
    this.#audio?.pause();
    if (this.supported) speechSynthesis.cancel();
    this.#busy = false;
    this.speaking = false;
  }

  setVoice(uri: string): void {
    this.voiceURI = uri;
    this.cloudError = false;
    this.vieneuError = false;
    save(VOICE_KEY, uri);
  }

  /** Installed voices for a language, best first. */
  voicesFor(lang: Lang): SpeechSynthesisVoice[] {
    const prefix = lang === 'vi' ? 'vi' : 'en';
    return this.voices
      .filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix))
      .sort((a, b) => score(b, lang) - score(a, lang));
  }

  speak(text: string, lang: Lang): void {
    if (!text) return;
    this.lastText = text;
    if (!this.enabled) return;
    this.#queue.push({ text, lang });
    void this.#drain();
  }

  repeat(lang: Lang): void {
    this.speak(this.lastText, lang);
  }

  // ---------------------------------------------------------------------------

  /** Sentences are read one after another, whichever engine reads them. */
  async #drain(): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    this.speaking = true;
    while (this.#queue.length && this.enabled) {
      const item = this.#queue.shift()!;
      // Start generating the next sentence while this one plays (VieNeu takes ~0.5 s each).
      if (this.#queue[0]) this.#prefetch(this.#queue[0]);
      if (item.sfx) {
        if (this.#ctx)
          await playHowl(this.#ctx, undefined, this.#out ?? undefined).catch(() => undefined);
        continue;
      }
      let done = false;
      while (!done) {
        this.#prefetch(item);
        if (item.engine!.kind === 'browser') break;
        done = await this.#playServer(item);
      }
      if (!done) await this.#speakBrowser(item);
    }
    this.#busy = false;
    this.speaking = false;
  }

  #prefetch(item: QueueItem): void {
    if (item.sfx) return;
    const engine = this.#engineFor(item.lang);
    if (item.engine && sameEngine(item.engine, engine)) return;
    item.engine = engine;
    item.audio = engine.kind === 'browser' ? undefined : this.#fetchAudio(item, engine);
  }

  async #fetchAudio({ text, lang }: QueueItem, engine: Engine): Promise<Blob | null> {
    const params = new URLSearchParams({ room: this.#room, lang });
    if (engine.kind === 'vieneu') {
      params.set('text', text);
      params.set('voice', VIENEU_PREFIX + engine.voice);
    } else {
      params.set('text', plainText(text));
    }
    try {
      const base = engine.kind === 'vieneu' ? this.#vieneuBase : '';
      const res = await fetch(`${base}/api/tts?${params}`);
      if (!res.ok) return null;
      return await res.blob();
    } catch {
      return null;
    }
  }

  /**
   * Plays the server audio, through Web Audio first (unlocked by the "enable sound" tap, which
   * TV browsers respect more than <audio>), then through the <audio> element.
   * Returns false when the engine should be skipped for the next tries.
   */
  async #playServer(item: QueueItem): Promise<boolean> {
    const engine = item.engine!;
    const blob = await item.audio;
    if (!this.enabled) return true;
    if (!blob) {
      // The server could not make the audio: fall back (picking a voice again retries).
      if (engine.kind === 'vieneu') this.vieneuError = true;
      else this.cloudError = true;
      return false;
    }
    let error: unknown = null;
    try {
      await this.#playWebAudio(blob);
      this.#played();
      return true;
    } catch (e) {
      error = e;
    }
    try {
      await this.#playElement(blob);
      this.#played();
      return true;
    } catch (e) {
      error = e;
    }
    // The device refused to play. Without a device voice to fall back to there is nothing else
    // to try: say so on screen instead of going silent.
    this.playError = error instanceof Error ? error.name || error.message : 'unknown';
    if (!this.supported) return true;
    if (engine.kind === 'vieneu') this.vieneuError = true;
    else this.cloudError = true;
    return false;
  }

  #played(): void {
    this.missingVoice = null;
    this.playError = null;
  }

  async #playWebAudio(blob: Blob): Promise<void> {
    const ctx = this.#ctx;
    if (!ctx) throw new Error('NoWebAudio');
    if (ctx.state !== 'running') await ctx.resume();
    if (ctx.state !== 'running') throw new Error('NotAllowedError');
    const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
    await new Promise<void>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.#out ?? ctx.destination);
      source.onended = () => resolve();
      source.start();
    });
  }

  async #playElement(blob: Blob): Promise<void> {
    const audio = (this.#audio ??= new Audio());
    const src = URL.createObjectURL(blob);
    try {
      audio.src = src;
      const ended = new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('MediaError'));
      });
      await audio.play();
      await ended;
    } finally {
      URL.revokeObjectURL(src);
    }
  }

  #speakBrowser({ text: tagged, lang }: QueueItem): Promise<void> {
    const text = plainText(tagged);
    if (!this.supported) {
      // No device voices at all (Android TV browsers): tell the screen.
      this.missingVoice = lang;
      return Promise.resolve();
    }
    const voice =
      this.voicesFor(lang).find((v) => v.voiceURI === this.voiceURI) ?? this.voicesFor(lang)[0];
    if (!voice) {
      // Reading Vietnamese with an English voice is worse than silence + a clear message.
      this.missingVoice = lang;
      return Promise.resolve();
    }
    this.missingVoice = null;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = lang === 'vi' ? 0.95 : 1;
    return new Promise((resolve) => {
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      speechSynthesis.speak(utterance);
    });
  }
}

function sameEngine(a: Engine, b: Engine): boolean {
  return a.kind === b.kind && (a.kind !== 'vieneu' || a.voice === (b as typeof a).voice);
}

/** Higher = better: natural/neural/enhanced voices first, then known good names, local last. */
function score(voice: SpeechSynthesisVoice, lang: Lang): number {
  const name = voice.name;
  let s = 0;
  if (/natural|neural|online/i.test(name)) s += 20; // Microsoft Edge neural voices
  if (/premium|enhanced|nâng cao/i.test(name)) s += 15; // macOS downloaded high quality
  if (/google/i.test(name)) s += 10;
  if (lang === 'vi' && /hoaimy|linh|an\b/i.test(name)) s += 5;
  if (lang === 'en' && /samantha|daniel|karen|aria|jenny/i.test(name)) s += 5;
  if (voice.localService) s += 1;
  return s;
}
