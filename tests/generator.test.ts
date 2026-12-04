import { describe, expect, it } from 'vitest';
import { FIGURES, TICKS_PER_BEAT, presetFigureIds } from '../src/core/figures';
import { generateRhythm, rhythmOnsets } from '../src/core/generator';

const ALL = FIGURES.map((f) => f.id);

function options(seed: number, overrides = {}) {
  return { seed, totalBeats: 16, figureIds: ALL, ...overrides };
}

describe('generateRhythm', () => {
  it('is deterministic for a seed', () => {
    const a = generateRhythm(options(42));
    const b = generateRhythm(options(42));
    const c = generateRhythm(options(43));
    const ids = (r: typeof a) => r.lanes[0].cards.map((card) => card.id).join(' ');
    expect(ids(a)).toBe(ids(b));
    expect(ids(a)).not.toBe(ids(c));
  });

  it('deals one card per beat, each lasting exactly one beat', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const totalBeats of [8, 16, 24, 32]) {
        const rhythm = generateRhythm(options(seed, { totalBeats }));
        const { cards } = rhythm.lanes[0];
        expect(rhythm.totalBeats).toBe(totalBeats);
        expect(cards).toHaveLength(totalBeats);
        for (const card of cards) {
          expect(card.elements.reduce((sum, el) => sum + el.ticks, 0)).toBe(TICKS_PER_BEAT);
        }
      }
    }
  });

  it('opens with a note and never deals two silent cards in a row', () => {
    for (let seed = 0; seed < 300; seed++) {
      const { cards } = generateRhythm(options(seed)).lanes[0];
      expect(cards[0].restOnly).toBe(false);
      for (let i = 1; i < cards.length; i++) {
        expect(cards[i].restOnly && cards[i - 1].restOnly).toBe(false);
      }
    }
  });

  it('only deals enabled figures', () => {
    const easy = new Set(presetFigureIds('easy'));
    for (let seed = 0; seed < 100; seed++) {
      const rhythm = generateRhythm(options(seed, { figureIds: [...easy] }));
      for (const card of rhythm.lanes[0].cards) expect(easy.has(card.id)).toBe(true);
    }
  });

  it('uses every enabled figure sooner or later', () => {
    const dealt = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      for (const card of generateRhythm(options(seed, { totalBeats: 32 })).lanes[0].cards) {
        dealt.add(card.id);
      }
    }
    expect(dealt.size).toBe(FIGURES.length);
  });

  it('adds a note to tap when only silence is enabled', () => {
    for (const figureIds of [[], ['quarter-rest']]) {
      const { cards } = generateRhythm(options(1, { totalBeats: 8, figureIds })).lanes[0];
      expect(cards).toHaveLength(8);
      expect(cards.some((card) => card.id === 'quarter')).toBe(true);
    }
  });

  it('can deal several lanes for a future two-hand mode', () => {
    const rhythm = generateRhythm(options(7, { laneCount: 2 }));
    expect(rhythm.lanes).toHaveLength(2);
    expect(new Set(rhythmOnsets(rhythm).map((onset) => onset.lane))).toEqual(new Set([0, 1]));
  });
});

describe('rhythmOnsets', () => {
  it('lists notes in order and skips rests', () => {
    const rhythm = generateRhythm(options(3, { totalBeats: 4, figureIds: ['eighth-rest-eighth'] }));
    const onsets = rhythmOnsets(rhythm);
    expect(onsets.map((onset) => onset.beat)).toEqual([0.5, 1.5, 2.5, 3.5]);
    expect(onsets.map((onset) => onset.index)).toEqual([0, 1, 2, 3]);
    expect(onsets.every((onset) => onset.elementIndex === 1)).toBe(true);
  });

  it('keeps every note inside the beat of its card', () => {
    for (let seed = 0; seed < 100; seed++) {
      for (const onset of rhythmOnsets(generateRhythm(options(seed)))) {
        expect(Math.floor(onset.beat)).toBe(onset.cardIndex);
      }
    }
  });

  it('places triplets a third of a beat apart', () => {
    const rhythm = generateRhythm(options(3, { totalBeats: 1, figureIds: ['triplet'] }));
    const beats = rhythmOnsets(rhythm).map((onset) => onset.beat);
    expect(beats[1]).toBeCloseTo(1 / 3);
    expect(beats[2]).toBeCloseTo(2 / 3);
  });
});
