// The catalogue of rhythmic figures the game can deal.
//
// A figure is a short group of notes and rests that fills exactly one beat.
// Every card shows one figure, so every card lasts one beat and a rhythm is
// simply a row of cards played one per beat.

/** Timing resolution: 48 ticks per beat divides evenly by 2, 3, 4, 8 and 16. */
export const TICKS_PER_BEAT = 48;

/**
 * q = quarter (one whole beat), 8 = eighth, 16 = sixteenth. Longer values do
 * not fit in a beat, so they are not part of the vocabulary.
 */
export type NoteValue = 'q' | '8' | '16';

export interface FigureElement {
  kind: 'note' | 'rest';
  value: NoteValue;
  dotted: boolean;
  /** True when the element is one third of a triplet (3 in the time of 2). */
  triplet: boolean;
  /** Duration in ticks. */
  ticks: number;
  /** Offset from the start of the figure, in ticks. */
  start: number;
}

/** 1 = easy, 2 = medium, 3 = hard: the first level that includes the figure. */
export type FigureLevel = 1 | 2 | 3;

export interface Figure {
  id: string;
  /** The notes and rests of the figure; together they last one beat. */
  elements: FigureElement[];
  level: FigureLevel;
  /** Relative chance of being dealt. */
  weight: number;
  /** True when the figure contains no note to tap. */
  restOnly: boolean;
}

const BASE_TICKS: Record<NoteValue, number> = {
  q: TICKS_PER_BEAT,
  '8': TICKS_PER_BEAT / 2,
  '16': TICKS_PER_BEAT / 4,
};

const TOKEN = /^(r)?(t)?(q|8|16)(\.)?$/;

/**
 * Parses the figure shorthand: space-separated tokens, each a note value
 * (`q 8 16`) with an optional `r` prefix for a rest, `t` prefix for a triplet
 * member and `.` suffix for a dot. Examples: `"8 16 16"`, `"r8 8"`,
 * `"8. 16"`, `"t8 t8 t8"`.
 */
export function parseFigure(pattern: string): FigureElement[] {
  let start = 0;
  return pattern
    .trim()
    .split(/\s+/)
    .map((token) => {
      const match = TOKEN.exec(token);
      if (!match) throw new Error(`Invalid figure token "${token}" in "${pattern}"`);
      const value = match[3] as NoteValue;
      const dotted = match[4] === '.';
      const triplet = match[2] === 't';
      let ticks = BASE_TICKS[value];
      if (dotted) ticks *= 1.5;
      if (triplet) ticks = (ticks * 2) / 3;
      const element: FigureElement = {
        kind: match[1] ? 'rest' : 'note',
        value,
        dotted,
        triplet,
        ticks,
        start,
      };
      start += ticks;
      return element;
    });
}

function figure(id: string, pattern: string, level: FigureLevel, weight: number): Figure {
  const elements = parseFigure(pattern);
  const ticks = elements.reduce((sum, el) => sum + el.ticks, 0);
  if (ticks !== TICKS_PER_BEAT) {
    throw new Error(`Figure "${id}" must last exactly one beat`);
  }
  return {
    id,
    elements,
    level,
    weight,
    restOnly: elements.every((el) => el.kind === 'rest'),
  };
}

/**
 * Every figure the game knows; each lasts exactly one beat. To add one,
 * append a line here and give it a name in `src/ui/i18n.ts` (`figure.<id>`);
 * nothing else needs to change.
 */
export const FIGURES: readonly Figure[] = [
  // Level 1: the beat, its division in two, and silence.
  figure('quarter', 'q', 1, 4),
  figure('eighths', '8 8', 1, 4),
  figure('quarter-rest', 'rq', 1, 2),

  // Level 2: off-beats and sixteenths.
  figure('eighth-rest-eighth', 'r8 8', 2, 2.5),
  figure('eighth-eighth-rest', '8 r8', 2, 1.5),
  figure('sixteenths', '16 16 16 16', 2, 3),
  figure('eighth-two-sixteenths', '8 16 16', 2, 2.5),
  figure('two-sixteenths-eighth', '16 16 8', 2, 2.5),

  // Level 3: dotted eighths, syncopation, triplets and sixteenth rests.
  figure('dotted-eighth-sixteenth', '8. 16', 3, 2.5),
  figure('sixteenth-dotted-eighth', '16 8.', 3, 2),
  figure('sixteenth-eighth-sixteenth', '16 8 16', 3, 2),
  figure('triplet', 't8 t8 t8', 3, 2.5),
  figure('eighth-rest-two-sixteenths', 'r8 16 16', 3, 1.5),
  figure('sixteenth-rest-three-sixteenths', 'r16 16 16 16', 3, 1.5),
];

const BY_ID = new Map(FIGURES.map((f) => [f.id, f]));

export function getFigure(id: string): Figure | undefined {
  return BY_ID.get(id);
}

export type Preset = 'easy' | 'medium' | 'hard';

const PRESET_LEVEL: Record<Preset, FigureLevel> = { easy: 1, medium: 2, hard: 3 };

/** The figure ids a difficulty preset deals from. */
export function presetFigureIds(preset: Preset): string[] {
  return FIGURES.filter((f) => f.level <= PRESET_LEVEL[preset]).map((f) => f.id);
}
