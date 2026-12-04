import { describe, expect, it } from 'vitest';
import { FIGURES, TICKS_PER_BEAT, parseFigure, presetFigureIds } from '../src/core/figures';

describe('parseFigure', () => {
  it('reads values, rests, dots and triplets', () => {
    expect(parseFigure('8. 16').map((el) => el.ticks)).toEqual([36, 12]);
    expect(parseFigure('r8 8').map((el) => el.kind)).toEqual(['rest', 'note']);
    expect(parseFigure('t8 t8 t8').map((el) => el.start)).toEqual([0, 16, 32]);
    expect(parseFigure('16 16 8').map((el) => el.start)).toEqual([0, 12, 24]);
  });

  it('rejects unknown tokens, including values longer than a beat', () => {
    expect(() => parseFigure('q x')).toThrow();
    expect(() => parseFigure('h')).toThrow();
    expect(() => parseFigure('w')).toThrow();
  });
});

describe('figure catalogue', () => {
  it('has unique ids', () => {
    expect(new Set(FIGURES.map((f) => f.id)).size).toBe(FIGURES.length);
  });

  it('only holds figures that last exactly one beat', () => {
    for (const figure of FIGURES) {
      const ticks = figure.elements.reduce((sum, el) => sum + el.ticks, 0);
      expect(ticks, figure.id).toBe(TICKS_PER_BEAT);
    }
  });

  it('covers every note value that fits in a beat, and its rest', () => {
    const seen = new Set(
      FIGURES.flatMap((f) => f.elements.map((el) => `${el.kind}:${el.value}`)),
    );
    for (const value of ['q', '8', '16']) {
      expect(seen.has(`note:${value}`)).toBe(true);
      expect(seen.has(`rest:${value}`)).toBe(true);
    }
  });

  it('grows with each preset', () => {
    const easy = presetFigureIds('easy');
    const medium = presetFigureIds('medium');
    const hard = presetFigureIds('hard');
    expect(easy.length).toBeGreaterThan(0);
    expect(medium.length).toBeGreaterThan(easy.length);
    expect(hard.length).toBe(FIGURES.length);
    expect(easy.every((id) => medium.includes(id))).toBe(true);
  });
});
