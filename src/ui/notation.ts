// Draws a rhythmic figure as SVG: noteheads on a one-line staff, stems, beams,
// flags, dots, rests and triplet marks, plus the feedback strip under the
// notes where taps are plotted.
//
// A figure lasts one beat and horizontal position is proportional to time, so
// every note sits directly above the point of the strip where its tap is
// expected.

import { TICKS_PER_BEAT, type Figure, type FigureElement } from '../core/figures';
import { GLYPHS, type GlyphName } from './glyphs';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** One staff space (the height of a notehead) in viewBox units. */
const SPACE = 9.5;
/** Width of a card in viewBox units. */
const WIDTH = 100;
/** Room before the first note and after the end of the beat. */
const LEAD = 15;
const TRAIL = 3;

const LINE_Y = 62;
const STEM_HEIGHT = 3.5 * SPACE;
const STEM_WIDTH = 0.13 * SPACE;
const STEM_TOP = LINE_Y - STEM_HEIGHT;
const BEAM_THICKNESS = 0.5 * SPACE;
const BEAM_SPACING = 0.75 * SPACE;
const STUB_LENGTH = 1.1 * SPACE;
const HEAD_WIDTH = GLYPHS.noteheadBlack.x2 * SPACE;

const STRIP_Y = 91;
const HEIGHT_WITH_STRIP = 104;
const HEIGHT_COMPACT = 86;

type Attrs = Record<string, string | number>;

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: SVGElement[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Horizontal position of a point in time, given as a fraction of the beat. */
const xAt = (fraction: number) => LEAD + fraction * (WIDTH - LEAD - TRAIL);

function glyph(name: GlyphName, x: number, y: number, scale = 1): SVGPathElement {
  return svg('path', {
    d: GLYPHS[name].d,
    transform: `translate(${round(x)} ${round(y)}) scale(${round(SPACE * scale)})`,
  });
}

function rect(x: number, y: number, width: number, height: number): SVGRectElement {
  return svg('rect', { x: round(x), y: round(y), width: round(width), height: round(height) });
}

const REST_GLYPH: Record<FigureElement['value'], GlyphName> = {
  q: 'restQuarter',
  '8': 'rest8th',
  '16': 'rest16th',
};

const isBeamable = (el: FigureElement) =>
  el.kind === 'note' && (el.value === '8' || el.value === '16');

export type TapMark = 'perfect' | 'good' | 'stray';
export type NoteMark = 'perfect' | 'good' | 'miss';

export interface FigureView {
  svg: SVGSVGElement;
  /** Colours the note at `elementIndex` by its verdict. */
  markNote(elementIndex: number, mark: NoteMark): void;
  /**
   * Plots a tap on the strip. `fraction` is the tap's position within the
   * card's beat (0 = start, 1 = end); it may fall slightly outside.
   */
  addTap(fraction: number, mark: TapMark): void;
  /** Moves the position marker, or hides it with null. */
  setCursor(fraction: number | null): void;
  /** Clears verdicts, taps and the cursor. */
  reset(): void;
}

export interface RenderOptions {
  /** Include the feedback strip under the notes. Defaults to true. */
  strip?: boolean;
}

export function renderFigure(figure: Figure, options: RenderOptions = {}): FigureView {
  const withStrip = options.strip ?? true;
  const height = withStrip ? HEIGHT_WITH_STRIP : HEIGHT_COMPACT;

  const root = svg('svg', {
    class: 'figure',
    viewBox: `0 0 ${WIDTH} ${height}`,
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(svg('line', { class: 'staff', x1: 0, x2: WIDTH, y1: LINE_Y, y2: LINE_Y }));

  const elementGroups: SVGGElement[] = [];
  /** Left edge of each note's stem, for beams and triplet marks. */
  const stemX: number[] = [];
  const loneRest = figure.elements.length === 1 && figure.restOnly;

  // Which notes are beamed together: runs of neighbouring eighths/sixteenths.
  const beamGroups: number[][] = [];
  let run: number[] = [];
  figure.elements.forEach((el, i) => {
    if (isBeamable(el)) {
      run.push(i);
    } else {
      if (run.length > 1) beamGroups.push(run);
      run = [];
    }
  });
  if (run.length > 1) beamGroups.push(run);
  const beamed = new Set(beamGroups.flat());

  figure.elements.forEach((el, i) => {
    const group = svg('g', { class: `el ${el.kind}` });
    // A card holding nothing but a rest shows it in the middle.
    const centre = loneRest ? WIDTH / 2 : xAt(el.start / TICKS_PER_BEAT);

    if (el.kind === 'rest') {
      const name = REST_GLYPH[el.value];
      const g = GLYPHS[name];
      const left = centre - ((g.x1 + g.x2) / 2) * SPACE;
      // On a five-line staff the sixteenth rest hangs a space lower than the
      // eighth rest; with a single line it reads better level with it.
      const y = el.value === '16' ? LINE_Y - SPACE : LINE_Y;
      group.append(glyph(name, left, y));
      if (el.dotted) {
        group.append(glyph('augmentationDot', left + (g.x2 + 0.3) * SPACE, LINE_Y - 0.5 * SPACE));
      }
    } else {
      const left = centre - HEAD_WIDTH / 2;
      const headRight = left + HEAD_WIDTH;
      const x = headRight - STEM_WIDTH;
      stemX[i] = x;
      group.append(glyph('noteheadBlack', left, LINE_Y));
      group.append(rect(x, STEM_TOP, STEM_WIDTH, STEM_HEIGHT - 0.168 * SPACE));
      if (isBeamable(el) && !beamed.has(i)) {
        group.append(glyph(el.value === '8' ? 'flag8thUp' : 'flag16thUp', x, STEM_TOP));
      }
      if (el.dotted) {
        group.append(glyph('augmentationDot', headRight + 0.35 * SPACE, LINE_Y - 0.5 * SPACE));
      }
    }

    elementGroups[i] = group;
    root.append(group);
  });

  const beams = svg('g', { class: 'beams' });
  for (const group of beamGroups) {
    const first = stemX[group[0]];
    const last = stemX[group[group.length - 1]] + STEM_WIDTH;
    beams.append(rect(first, STEM_TOP, last - first, BEAM_THICKNESS));

    // Second beam: joins neighbouring sixteenths; a lone sixteenth gets a
    // short stub pointing into the group.
    const y = STEM_TOP + BEAM_SPACING;
    group.forEach((index, position) => {
      if (figure.elements[index].value !== '16') return;
      const next = group[position + 1];
      const previous = group[position - 1];
      const nextIs16 = next !== undefined && figure.elements[next].value === '16';
      const previousIs16 = previous !== undefined && figure.elements[previous].value === '16';
      if (nextIs16) {
        beams.append(rect(stemX[index], y, stemX[next] + STEM_WIDTH - stemX[index], BEAM_THICKNESS));
      } else if (!previousIs16) {
        const pointsRight = position === 0;
        const from = pointsRight ? stemX[index] : stemX[index] + STEM_WIDTH - STUB_LENGTH;
        beams.append(rect(from, y, STUB_LENGTH, BEAM_THICKNESS));
      }
    });

    if (figure.elements[group[0]].triplet) {
      const scale = 0.8;
      const g = GLYPHS.tuplet3;
      const middle = (first + last) / 2;
      beams.append(
        glyph('tuplet3', middle - ((g.x1 + g.x2) / 2) * SPACE * scale, STEM_TOP - 0.55 * SPACE, scale),
      );
    }
  }
  root.append(beams);

  // Feedback strip: a tick under every note, tap marks, and the cursor.
  const ticks: SVGLineElement[] = [];
  const taps = svg('g', { class: 'taps' });
  const cursor = svg('line', { class: 'cursor', y1: STRIP_Y - 9, y2: STRIP_Y + 9, visibility: 'hidden' });
  if (withStrip) {
    const strip = svg('g', { class: 'strip' });
    strip.append(svg('line', { class: 'strip-line', x1: 4, x2: WIDTH - 4, y1: STRIP_Y, y2: STRIP_Y }));
    figure.elements.forEach((el, i) => {
      if (el.kind !== 'note') return;
      const x = round(xAt(el.start / TICKS_PER_BEAT));
      const tick = svg('line', { class: 'tick', x1: x, x2: x, y1: STRIP_Y - 5, y2: STRIP_Y + 5 });
      ticks[i] = tick;
      strip.append(tick);
    });
    strip.append(taps, cursor);
    root.append(strip);
  }

  const MARKS = ['perfect', 'good', 'miss'];

  return {
    svg: root,
    markNote(elementIndex, mark) {
      elementGroups[elementIndex]?.classList.add(mark);
      ticks[elementIndex]?.classList.add(mark);
    },
    addTap(fraction, mark) {
      const x = round(Math.min(WIDTH - 6, Math.max(6, xAt(fraction))));
      if (mark === 'stray') {
        const r = 3;
        taps.append(
          svg('path', {
            class: 'tap stray',
            d: `M${x - r} ${STRIP_Y - r}L${x + r} ${STRIP_Y + r}M${x + r} ${STRIP_Y - r}L${x - r} ${STRIP_Y + r}`,
          }),
        );
      } else {
        taps.append(svg('circle', { class: `tap ${mark}`, cx: x, cy: STRIP_Y, r: 3.2 }));
      }
    },
    setCursor(fraction) {
      if (fraction === null) {
        cursor.setAttribute('visibility', 'hidden');
        return;
      }
      const x = round(xAt(Math.min(1, Math.max(0, fraction))));
      cursor.setAttribute('x1', String(x));
      cursor.setAttribute('x2', String(x));
      cursor.setAttribute('visibility', 'visible');
    },
    reset() {
      for (const group of elementGroups) group.classList.remove(...MARKS);
      for (const tick of ticks) tick?.classList.remove(...MARKS);
      taps.replaceChildren();
      cursor.setAttribute('visibility', 'hidden');
    },
  };
}
