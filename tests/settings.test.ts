import { describe, expect, it } from 'vitest';
import { DEFAULTS, activeFigureIds, sanitize } from '../src/core/settings';

describe('sanitize', () => {
  it('returns the defaults for missing or broken data', () => {
    expect(sanitize(null)).toEqual(DEFAULTS);
    expect(sanitize('nonsense')).toEqual(DEFAULTS);
  });

  it('keeps valid values and repairs invalid ones', () => {
    const settings = sanitize({ bpm: 999, totalBeats: 24, language: 'es', strictness: 'x', metronome: false });
    expect(settings.bpm).toBe(200);
    expect(settings.totalBeats).toBe(24);
    expect(settings.language).toBe('es');
    expect(settings.strictness).toBe(DEFAULTS.strictness);
    expect(settings.metronome).toBe(false);
  });

  it('drops figures that no longer exist from a saved custom set', () => {
    const settings = sanitize({ difficulty: 'custom', customFigures: ['half', 'quarter', 'whole', 'triplet'] });
    expect(activeFigureIds(settings)).toEqual(['quarter', 'triplet']);
  });

  it('replaces a custom set that has nothing to tap', () => {
    for (const customFigures of [[], ['half', 'whole'], ['quarter-rest']]) {
      expect(sanitize({ difficulty: 'custom', customFigures }).customFigures).toEqual(DEFAULTS.customFigures);
    }
  });
});
