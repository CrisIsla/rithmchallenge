// Audio output and the game clock.
//
// Everything is timed on the AudioContext clock. Times returned by `now()` and
// `timeOf()` are "heard" times: the position of the sound leaving the speakers
// at that moment, so a tap that lands exactly on an audible click maps to the
// time that click was scheduled for, whatever the output latency.
//
// Browsers do not hand out that mapping in a steady form: `currentTime` moves
// in steps of one audio buffer, and the reported output latency can flutter.
// Both are therefore sampled continuously and smoothed (see `sample`).

/** The count-in clicks lower than the beats that are played. */
type ClickKind = 'beat' | 'countIn';

const CLICK_FREQUENCY: Record<ClickKind, number> = {
  beat: 1175,
  countIn: 784,
};

/** How often the clock relation is sampled while audio is running. */
const SAMPLE_INTERVAL_MS = 20;
/** The clock offset is the highest sample seen in this window. */
const OFFSET_WINDOW_MS = 1000;
/** The output latency is the median of this many samples, one per 200 ms. */
const LATENCY_SAMPLES = 25;
const LATENCY_EVERY = 10;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private sampler: number | null = null;
  private sampleCount = 0;
  /** Recent samples of `currentTime - performance.now()`, in seconds. */
  private offsets: { at: number; value: number }[] = [];
  private latencies: number[] = [];
  private latency = 0;

  /**
   * Creates the audio context if needed and resumes it. Browsers only allow
   * this from a user gesture, so call it from a click or key handler.
   */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') {
      await this.ctx.resume();
      // The audio clock stood still while suspended: old samples are void.
      this.offsets = [];
    }
    if (this.sampler === null) {
      this.sampler = window.setInterval(() => this.sample(), SAMPLE_INTERVAL_MS);
    }
    this.sample();
  }

  private get context(): AudioContext {
    if (!this.ctx) throw new Error('Audio is not unlocked yet');
    return this.ctx;
  }

  /**
   * Records how the audio clock currently relates to `performance.now()`.
   *
   * `currentTime` is stale by up to one audio buffer whenever it is read, so
   * the freshest reading in a window is the one with the highest offset; that
   * maximum is a steady estimate of the true relation and follows clock drift.
   * The output latency is smoothed with a median for the same reason.
   */
  private sample(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const at = performance.now();
    this.offsets.push({ at, value: ctx.currentTime - at / 1000 });
    while (this.offsets[0].at < at - OFFSET_WINDOW_MS) this.offsets.shift();

    if (this.sampleCount++ % LATENCY_EVERY === 0) {
      this.latencies.push(ctx.outputLatency || ctx.baseLatency || 0);
      if (this.latencies.length > LATENCY_SAMPLES) this.latencies.shift();
      const sorted = [...this.latencies].sort((a, b) => a - b);
      this.latency = sorted[Math.floor(sorted.length / 2)];
    }
  }

  /** Scheduling time: when a sound scheduled "now" would be rendered. */
  get scheduleTime(): number {
    return this.context.currentTime;
  }

  /** The heard time at a `performance.now()` timestamp (in milliseconds). */
  timeOf(performanceMs: number): number {
    this.sample();
    let offset = -Infinity;
    for (const entry of this.offsets) offset = Math.max(offset, entry.value);
    if (offset === -Infinity) offset = this.context.currentTime - performance.now() / 1000;
    return performanceMs / 1000 + offset - this.latency;
  }

  /** The heard time right now. */
  now(): number {
    return this.timeOf(performance.now());
  }

  /** Schedules a metronome click at scheduling time `time`. */
  click(time: number, kind: ClickKind): void {
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = CLICK_FREQUENCY[kind];
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.75, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    osc.connect(gain).connect(this.master!);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  /** Plays the short "tok" that confirms a tap, as soon as possible. */
  tapSound(): void {
    const ctx = this.context;
    if (!this.noise) {
      const length = Math.floor(ctx.sampleRate * 0.05);
      this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    const time = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.9, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    source.connect(filter).connect(gain).connect(this.master!);
    source.start(time);
  }
}

export interface MetronomeOptions {
  /** Scheduling time of beat 0. */
  startTime: number;
  secondsPerBeat: number;
  /** First beat to click; negative beats are the count-in. */
  firstBeat: number;
  /** Clicking stops before this beat. */
  endBeat: number;
  /** Whether beats from 0 onwards are audible (the count-in always is). */
  audible: boolean;
}

const LOOKAHEAD_SECONDS = 0.15;
const TICK_MS = 25;

/**
 * Schedules clicks slightly ahead of time on the audio clock, so they stay
 * exact even when the main thread is busy.
 */
export class Metronome {
  private timer: number | null = null;

  constructor(private readonly engine: AudioEngine) {}

  start(options: MetronomeOptions): void {
    this.stop();
    let beat = options.firstBeat;
    const tick = () => {
      const horizon = this.engine.scheduleTime + LOOKAHEAD_SECONDS;
      while (beat < options.endBeat) {
        const time = options.startTime + beat * options.secondsPerBeat;
        if (time > horizon) break;
        // Every beat sounds the same: each card is a measure of one beat.
        if (beat < 0) this.engine.click(time, 'countIn');
        else if (options.audible) this.engine.click(time, 'beat');
        beat++;
      }
      if (beat >= options.endBeat) this.stop();
    };
    tick();
    if (beat < options.endBeat) this.timer = window.setInterval(tick, TICK_MS);
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

/**
 * The `performance.now()`-based time of an input event. Falls back to the
 * current time when the browser reports timestamps on another clock.
 */
export function eventTime(event: Event): number {
  const now = performance.now();
  const stamp = event.timeStamp;
  return stamp > 0 && stamp <= now && now - stamp < 1000 ? stamp : now;
}
