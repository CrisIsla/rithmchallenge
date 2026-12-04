import { describe, expect, it } from 'vitest';
import { measureOffsetMs } from '../src/core/calibration';
import { Judge, WINDOWS, gradeFor } from '../src/core/judge';

const windows = WINDOWS.normal; // perfect ±45 ms, good ±100 ms
const notes = (...times: number[]) => times.map((time) => ({ time, lane: 0 }));

describe('Judge', () => {
  it('grades taps by distance from the note', () => {
    const judge = new Judge(notes(1, 2, 3), windows);
    expect(judge.tap(1.02).verdict).toBe('perfect');
    expect(judge.tap(1.93).verdict).toBe('good');
    expect(judge.tap(3.2).verdict).toBe('stray');
    expect(judge.results[1].delta).toBeCloseTo(-0.07);
  });

  it('counts a tap during silence as stray', () => {
    const judge = new Judge(notes(1, 3), windows);
    const tap = judge.tap(2);
    expect(tap.verdict).toBe('stray');
    expect(tap.noteIndex).toBeNull();
  });

  it('does not credit one note twice', () => {
    const judge = new Judge(notes(1), windows);
    expect(judge.tap(1).verdict).toBe('perfect');
    expect(judge.tap(1.01).verdict).toBe('stray');
  });

  it('credits the closest of two notes that are both in range', () => {
    const judge = new Judge(notes(1, 1.125), windows);
    expect(judge.tap(1.1).noteIndex).toBe(1);
    expect(judge.tap(1.03).noteIndex).toBe(0);
  });

  it('marks notes as missed once their window has closed', () => {
    const judge = new Judge(notes(1, 2), windows);
    expect(judge.advance(1.05)).toEqual([]);
    expect(judge.advance(1.2)).toEqual([0]);
    expect(judge.advance(1.3)).toEqual([]);
    expect(judge.tap(2).noteIndex).toBe(1);
    expect(judge.finish()).toEqual([]);
  });

  it('keeps lanes apart', () => {
    const judge = new Judge(
      [
        { time: 1, lane: 0 },
        { time: 1, lane: 1 },
      ],
      windows,
    );
    expect(judge.tap(1, 1).noteIndex).toBe(1);
    expect(judge.tap(1, 1).verdict).toBe('stray');
    expect(judge.tap(1, 0).noteIndex).toBe(0);
  });

  it('summarises a run', () => {
    const judge = new Judge(notes(1, 2, 3, 4), windows);
    judge.tap(1); // perfect
    judge.tap(2.08); // good, late
    judge.tap(2.5); // stray
    judge.tap(4.01); // perfect
    judge.finish(); // note at 3 is missed
    const summary = judge.summary();
    expect(summary).toMatchObject({ total: 4, perfect: 2, good: 1, miss: 1, stray: 1, bestStreak: 2 });
    expect(summary.accuracy).toBeCloseTo((2 + 0.6 - 0.5) / 4);
    expect(summary.meanDelta).toBeCloseTo(0.03);
  });

  it('never reports accuracy outside 0..1', () => {
    const judge = new Judge(notes(1), windows);
    for (let i = 0; i < 10; i++) judge.tap(5 + i);
    judge.finish();
    expect(judge.summary().accuracy).toBe(0);
  });

  it('is stricter with stricter windows', () => {
    expect(new Judge(notes(1), WINDOWS.relaxed).tap(1.06).verdict).toBe('perfect');
    expect(new Judge(notes(1), WINDOWS.normal).tap(1.06).verdict).toBe('good');
    expect(new Judge(notes(1), WINDOWS.strict).tap(1.07).verdict).toBe('stray');
  });
});

describe('gradeFor', () => {
  it('maps accuracy to a letter', () => {
    expect(gradeFor(1)).toBe('S');
    expect(gradeFor(0.9)).toBe('A');
    expect(gradeFor(0.75)).toBe('B');
    expect(gradeFor(0.5)).toBe('C');
    expect(gradeFor(0.2)).toBe('D');
  });
});

describe('measureOffsetMs', () => {
  const clicks = Array.from({ length: 12 }, (_, i) => i * 0.6);

  it('returns the median distance between taps and clicks', () => {
    const taps = clicks.map((click, i) => click + 0.08 + (i % 2 ? 0.004 : -0.004));
    expect(measureOffsetMs(clicks, taps)).toBe(80);
  });

  it('ignores a wild tap', () => {
    const taps = clicks.map((click) => click - 0.03);
    taps[4] += 0.2;
    expect(measureOffsetMs(clicks, taps)).toBe(-30);
  });

  it('refuses to guess from too few taps', () => {
    expect(measureOffsetMs(clicks, [0.01, 0.62])).toBeNull();
  });
});
