// Scores taps against the notes of a rhythm. Pure logic: all times are in
// seconds on whatever clock the caller uses, so it can be tested directly.

export type Verdict = 'perfect' | 'good' | 'miss';

/** Half-widths of the timing windows, in seconds. */
export interface JudgeWindows {
  perfect: number;
  good: number;
}

export type Strictness = 'relaxed' | 'normal' | 'strict';

export const WINDOWS: Record<Strictness, JudgeWindows> = {
  relaxed: { perfect: 0.07, good: 0.14 },
  normal: { perfect: 0.045, good: 0.1 },
  strict: { perfect: 0.025, good: 0.06 },
};

export interface ExpectedNote {
  /** When the note should be tapped. */
  time: number;
  /** Which hand plays it. */
  lane: number;
}

export interface NoteResult {
  /** Null until the note has been hit or missed. */
  verdict: Verdict | null;
  /** Tap time minus note time; negative means early. Null unless hit. */
  delta: number | null;
}

export interface TapResult {
  time: number;
  lane: number;
  /** `stray` means the tap matched no note (for example, during a rest). */
  verdict: 'perfect' | 'good' | 'stray';
  /** Index of the note that was hit, or null for a stray tap. */
  noteIndex: number | null;
  delta: number | null;
}

export interface Summary {
  total: number;
  perfect: number;
  good: number;
  miss: number;
  stray: number;
  /** 0 to 1. */
  accuracy: number;
  /** Mean signed timing error of the hits in seconds, or null with no hits. */
  meanDelta: number | null;
  /** Longest run of consecutive hits. */
  bestStreak: number;
}

/** Share of a note's value earned by a `good` hit. */
const GOOD_VALUE = 0.6;
/** Share of a note's value lost for each stray tap. */
const STRAY_COST = 0.5;

export class Judge {
  readonly results: NoteResult[];
  readonly taps: TapResult[] = [];
  /** Index of the first note not yet judged; notes before it are settled. */
  private cursor = 0;

  /** `notes` must be sorted by time. */
  constructor(
    private readonly notes: readonly ExpectedNote[],
    private readonly windows: JudgeWindows,
  ) {
    this.results = notes.map(() => ({ verdict: null, delta: null }));
  }

  /**
   * Registers a tap. It is credited to the closest unjudged note of the same
   * lane inside the `good` window; with no such note it is a stray tap.
   */
  tap(time: number, lane = 0): TapResult {
    let best = -1;
    let bestDistance = Infinity;
    for (let i = this.cursor; i < this.notes.length; i++) {
      const note = this.notes[i];
      if (note.time - time > this.windows.good) break;
      if (note.lane !== lane || this.results[i].verdict !== null) continue;
      const distance = Math.abs(time - note.time);
      if (distance <= this.windows.good && distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    }

    let tap: TapResult;
    if (best === -1) {
      tap = { time, lane, verdict: 'stray', noteIndex: null, delta: null };
    } else {
      const delta = time - this.notes[best].time;
      const verdict = bestDistance <= this.windows.perfect ? 'perfect' : 'good';
      this.results[best] = { verdict, delta };
      tap = { time, lane, verdict, noteIndex: best, delta };
    }
    this.taps.push(tap);
    return tap;
  }

  /**
   * Marks every unjudged note whose window closed before `now` as missed and
   * returns the indices of the notes it just missed.
   */
  advance(now: number): number[] {
    const missed: number[] = [];
    for (let i = this.cursor; i < this.notes.length; i++) {
      if (this.notes[i].time + this.windows.good >= now) break;
      if (this.results[i].verdict === null) {
        this.results[i] = { verdict: 'miss', delta: null };
        missed.push(i);
      }
    }
    while (this.cursor < this.notes.length && this.results[this.cursor].verdict !== null) {
      this.cursor++;
    }
    return missed;
  }

  /** Ends the run: every note still unjudged counts as missed. */
  finish(): number[] {
    return this.advance(Infinity);
  }

  summary(): Summary {
    let perfect = 0;
    let good = 0;
    let miss = 0;
    let deltaSum = 0;
    let streak = 0;
    let bestStreak = 0;

    for (const result of this.results) {
      if (result.verdict === 'perfect' || result.verdict === 'good') {
        if (result.verdict === 'perfect') perfect++;
        else good++;
        deltaSum += result.delta ?? 0;
        streak++;
        bestStreak = Math.max(bestStreak, streak);
      } else {
        if (result.verdict === 'miss') miss++;
        streak = 0;
      }
    }

    const stray = this.taps.filter((tap) => tap.verdict === 'stray').length;
    const total = this.notes.length;
    const hits = perfect + good;
    const points = perfect + good * GOOD_VALUE - stray * STRAY_COST;

    return {
      total,
      perfect,
      good,
      miss,
      stray,
      accuracy: total === 0 ? 0 : Math.min(1, Math.max(0, points / total)),
      meanDelta: hits === 0 ? null : deltaSum / hits,
      bestStreak,
    };
  }
}

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';

export function gradeFor(accuracy: number): Grade {
  if (accuracy >= 0.95) return 'S';
  if (accuracy >= 0.85) return 'A';
  if (accuracy >= 0.7) return 'B';
  if (accuracy >= 0.5) return 'C';
  return 'D';
}
