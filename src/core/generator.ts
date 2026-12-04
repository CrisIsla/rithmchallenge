import { FIGURES, TICKS_PER_BEAT, getFigure, type Figure } from './figures';
import { createRng, type Rng } from './rng';

/**
 * One line of rhythm, played by one hand: a row of cards. Every card lasts
 * exactly one beat, so the card at position `i` is played on beat `i`.
 *
 * The game currently deals a single lane; a two-hand mode would deal two and
 * map keys to lane numbers.
 */
export interface Lane {
  cards: Figure[];
}

export interface Rhythm {
  seed: number;
  /** Length in beats, which is also the number of cards in each lane. */
  totalBeats: number;
  lanes: Lane[];
}

export interface GenerateOptions {
  seed: number;
  totalBeats: number;
  /** Ids of the figures to deal from. */
  figureIds: readonly string[];
  /** Number of independent lanes (hands). Defaults to 1. */
  laneCount?: number;
}

/** Added to the pool when no enabled figure has a note in it. */
const FALLBACK_FIGURE = 'quarter';

/** How much less likely a figure is to be dealt twice in a row. */
const REPEAT_PENALTY = 0.4;

function pickWeighted(candidates: Figure[], previous: Figure | undefined, rng: Rng): Figure {
  const weights = candidates.map((f) => (f === previous ? f.weight * REPEAT_PENALTY : f.weight));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll < 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

/** Deals one card per beat. `pool` must hold at least one figure with a note. */
function dealLane(pool: Figure[], totalBeats: number, rng: Rng): Lane {
  const playable = pool.filter((f) => !f.restOnly);
  const cards: Figure[] = [];
  for (let beat = 0; beat < totalBeats; beat++) {
    const previous: Figure | undefined = cards[beat - 1];
    // A rhythm never opens with silence, and never has two silent cards in a
    // row: both leave the player with nothing to do for too long.
    const mustPlay = previous === undefined || previous.restOnly;
    cards.push(pickWeighted(mustPlay ? playable : pool, previous, rng));
  }
  return { cards };
}

/** Deals a random rhythm. The same options always produce the same rhythm. */
export function generateRhythm(options: GenerateOptions): Rhythm {
  const totalBeats = Math.max(1, Math.floor(options.totalBeats));
  const rng = createRng(options.seed);

  const enabled = new Set(options.figureIds);
  const pool = FIGURES.filter((f) => enabled.has(f.id));
  // There must always be something to tap.
  if (pool.every((f) => f.restOnly)) pool.push(getFigure(FALLBACK_FIGURE)!);

  const laneCount = Math.max(1, options.laneCount ?? 1);
  const lanes = Array.from({ length: laneCount }, () => dealLane(pool, totalBeats, rng));

  return { seed: options.seed, totalBeats, lanes };
}

/** A note the player is expected to tap. */
export interface Onset {
  /** Position in the list returned by `rhythmOnsets`. */
  index: number;
  lane: number;
  cardIndex: number;
  elementIndex: number;
  /** When to tap, in beats from the start of the rhythm. */
  beat: number;
}

/** Every note of the rhythm, in playing order. Rests produce no onset. */
export function rhythmOnsets(rhythm: Rhythm): Onset[] {
  const onsets: Omit<Onset, 'index'>[] = [];
  rhythm.lanes.forEach((lane, laneIndex) => {
    lane.cards.forEach((figure, cardIndex) => {
      figure.elements.forEach((element, elementIndex) => {
        if (element.kind !== 'note') return;
        onsets.push({
          lane: laneIndex,
          cardIndex,
          elementIndex,
          beat: cardIndex + element.start / TICKS_PER_BEAT,
        });
      });
    });
  });
  onsets.sort((a, b) => a.beat - b.beat || a.lane - b.lane);
  return onsets.map((onset, index) => ({ ...onset, index }));
}
