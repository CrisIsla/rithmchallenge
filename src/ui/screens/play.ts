import type { Screen } from '../../app';
import { Metronome, eventTime } from '../../audio/engine';
import type { Figure } from '../../core/figures';
import { generateRhythm, rhythmOnsets, type Onset, type Rhythm } from '../../core/generator';
import { Judge, WINDOWS, gradeFor, type JudgeWindows, type TapResult } from '../../core/judge';
import { randomSeed } from '../../core/rng';
import { activeFigureIds } from '../../core/settings';
import { h, isTouchDevice } from '../dom';
import { t, tDynamic, type TextKey } from '../i18n';
import { renderFigure, type FigureView } from '../notation';

type State = 'ready' | 'running' | 'done';

/** A run in progress: one attempt at the rhythm on screen. */
interface Run {
  /** Heard time of beat 0. */
  startTime: number;
  secondsPerBeat: number;
  /** Heard time at which the run is over. */
  endTime: number;
  /** Seconds subtracted from every tap (latency compensation). */
  latency: number;
  windows: JudgeWindows;
  judge: Judge;
  /** Index of the card being played, or -1 during the count-in. */
  activeCard: number;
  count: number | null;
  frame: number;
}

/** Delay after a run before the result buttons react, so a last stray tap
 *  cannot press one by accident. */
const RESULT_LOCKOUT_MS = 700;
/** Gap between pressing start and the first count-in click. */
const START_DELAY = 0.15;
/** Mean timing error below which the player is simply "on the beat". */
const ON_TIME_MS = 8;
/** Cards per row: one row of eight when there is room, otherwise of four. */
const CARDS_PER_ROW = { wide: 8, narrow: 4 };

type Feedback = 'perfect' | 'early' | 'late' | 'miss' | 'extra';

const FEEDBACK_TEXT: Record<Feedback, TextKey> = {
  perfect: 'play.perfect',
  early: 'play.early',
  late: 'play.late',
  miss: 'play.miss',
  extra: 'play.extra',
};

export const playScreen: Screen = (app, root) => {
  const { settings, engine } = app;
  const metronome = new Metronome(engine);
  const touch = isTouchDevice();

  let state: State = 'ready';
  let rhythm: Rhythm;
  /** The cards on screen. Each lasts one beat: card `i` is played on beat `i`. */
  let cards: Figure[] = [];
  let onsets: Onset[] = [];
  let views: FigureView[] = [];
  let cardNodes: HTMLElement[] = [];
  let run: Run | null = null;
  let doneAt = 0;

  // --- Layout ------------------------------------------------------------
  const countDots = h('div', { class: 'count-dots', 'aria-hidden': 'true' });
  const stopButton = h(
    'button',
    { class: 'ghost stop', type: 'button', onclick: () => abort() },
    t('play.stop'),
  );
  const track = h('div', { class: 'track' });
  const scroller = h('div', { class: 'track-scroll' }, track);

  const padCount = h('div', { class: 'pad-count', 'aria-hidden': 'true' });
  const padFeedback = h('div', { class: 'pad-feedback', role: 'status' });
  const padLabel = h('div', { class: 'pad-label' });
  const padNote = h('div', { class: 'pad-note' });
  const pad = h(
    'div',
    { class: 'pad', role: 'button', tabindex: '0', onclick: () => state === 'ready' && start() },
    padCount,
    padFeedback,
    padLabel,
    padNote,
  );
  const results = h('div', { class: 'results' });

  const main = h(
    'main',
    { class: 'screen play', 'data-state': state },
    h(
      'header',
      { class: 'play-bar' },
      h(
        'button',
        { class: 'ghost', type: 'button', onclick: () => leaveScreen() },
        `← ${t('play.back')}`,
      ),
      h(
        'div',
        { class: 'play-info' },
        h('span', { class: 'tempo-mark' }, `♩ = ${settings.bpm}`),
        h('span', { class: 'beats' }, t('home.beats', { n: settings.totalBeats })),
        countDots,
      ),
      stopButton,
    ),
    scroller,
    h('footer', { class: 'dock' }, pad, results),
  );
  root.append(main);

  const wide = window.matchMedia('(min-width: 700px)');
  const applyColumns = () => {
    const columns = wide.matches ? CARDS_PER_ROW.wide : CARDS_PER_ROW.narrow;
    track.style.setProperty('--cols', String(columns));
  };
  wide.addEventListener('change', applyColumns);
  applyColumns();

  // --- State -------------------------------------------------------------
  function setState(next: State, note = ''): void {
    state = next;
    main.dataset.state = next;
    padCount.textContent = '';
    padFeedback.textContent = '';
    padFeedback.className = 'pad-feedback';
    padNote.textContent = note;
    if (next === 'ready') {
      padLabel.textContent = t(touch ? 'play.startTap' : 'play.startKey');
      if (!note) padNote.textContent = t('play.ready');
    } else if (next === 'running') {
      padLabel.textContent = t(touch ? 'play.tapTouch' : 'play.tapKey');
    }
    countDots.replaceChildren();
  }

  /** Deals a new rhythm and lays out its cards. */
  function deal(): void {
    rhythm = generateRhythm({
      seed: randomSeed(),
      totalBeats: settings.totalBeats,
      figureIds: activeFigureIds(settings),
    });
    cards = rhythm.lanes[0].cards;
    onsets = rhythmOnsets(rhythm);
    views = cards.map((figure) => renderFigure(figure));
    cardNodes = cards.map((figure, i) =>
      h(
        'div',
        { class: 'card', role: 'img', 'aria-label': tDynamic(`figure.${figure.id}`) },
        views[i].svg,
      ),
    );
    track.replaceChildren(...cardNodes);
    scroller.scrollTop = 0;
  }

  function clearMarks(): void {
    views.forEach((view) => view.reset());
    cardNodes.forEach((node) => node.classList.remove('active', 'past'));
  }

  // --- Running -----------------------------------------------------------
  // A function, so TypeScript does not assume the state is unchanged across
  // an await.
  const isRunning = () => state === 'running';

  async function start(): Promise<void> {
    if (state === 'running') return;
    clearMarks();
    setState('running');
    // Keep Space and Enter from re-activating whichever button had focus.
    (document.activeElement as HTMLElement | null)?.blur?.();
    scroller.scrollTo({ top: 0 });

    try {
      await engine.unlock();
    } catch {
      setState('ready');
      return;
    }
    if (!isRunning()) return; // stopped while audio was starting

    const secondsPerBeat = 60 / settings.bpm;
    const countIn = settings.countInBeats;
    const startTime = engine.scheduleTime + START_DELAY + countIn * secondsPerBeat;
    const windows = WINDOWS[settings.strictness];
    const notes = onsets.map((onset) => ({
      time: startTime + onset.beat * secondsPerBeat,
      lane: onset.lane,
    }));
    const lastNote = notes.length ? notes[notes.length - 1].time : startTime;

    metronome.start({
      startTime,
      secondsPerBeat,
      firstBeat: -countIn,
      endBeat: rhythm.totalBeats,
      audible: settings.metronome,
    });

    countDots.replaceChildren(...Array.from({ length: countIn }, () => h('span')));
    run = {
      startTime,
      secondsPerBeat,
      endTime: Math.max(startTime + rhythm.totalBeats * secondsPerBeat, lastNote + windows.good) + 0.05,
      latency: settings.latencyMs / 1000,
      windows,
      judge: new Judge(notes, windows),
      activeCard: -1,
      count: null,
      frame: requestAnimationFrame(frame),
    };
  }

  function frame(): void {
    if (!run) return;
    const now = engine.now();
    const beat = (now - run.startTime) / run.secondsPerBeat;

    // Count-in: 1, 2, 3, 4…
    const count = beat < 0 ? Math.max(1, Math.floor(beat) + settings.countInBeats + 1) : null;
    if (count !== run.count) {
      run.count = count;
      padCount.textContent = count === null ? '' : String(count);
      Array.from(countDots.children).forEach((dot, i) =>
        dot.classList.toggle('on', count !== null && i < count),
      );
      if (count === null) countDots.replaceChildren();
    }

    // Follow the beat across the cards: one card per beat.
    const active = cardIndexAt(beat);
    if (active !== run.activeCard) activate(active);
    if (active >= 0 && settings.showCursor) views[active].setCursor(beat - active);

    for (const index of run.judge.advance(now - run.latency)) markMiss(index);

    if (now - run.latency >= run.endTime) finish();
    else run.frame = requestAnimationFrame(frame);
  }

  function activate(index: number): void {
    if (!run) return;
    const previous = run.activeCard;
    if (previous >= 0) {
      cardNodes[previous].classList.replace('active', 'past');
      views[previous].setCursor(null);
    }
    run.activeCard = index;
    const node = cardNodes[index];
    node.classList.add('active');
    // Keep the row being played in the upper part of the visible track.
    if (previous < 0 || cardNodes[previous].offsetTop !== node.offsetTop) {
      const top = node.offsetTop - track.offsetTop - scroller.clientHeight * 0.2;
      scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }

  function showFeedback(kind: Feedback): void {
    padFeedback.textContent = t(FEEDBACK_TEXT[kind]);
    padFeedback.className = 'pad-feedback';
    void padFeedback.offsetWidth; // restart the animation
    padFeedback.classList.add('show', kind);
  }

  function markMiss(noteIndex: number): void {
    const onset = onsets[noteIndex];
    views[onset.cardIndex].markNote(onset.elementIndex, 'miss');
    showFeedback('miss');
  }

  /** The card being played at `beat`, or -1 before the first one. */
  function cardIndexAt(beat: number): number {
    return beat < 0 ? -1 : Math.min(cards.length - 1, Math.floor(beat));
  }

  function showTap(result: TapResult): void {
    if (!run) return;
    if (result.noteIndex !== null && result.verdict !== 'stray') {
      const onset = onsets[result.noteIndex];
      const delta = result.delta ?? 0;
      // Drawn in the card of the note it hit, even when the tap itself fell
      // just outside that card's beat.
      const position = onset.beat - onset.cardIndex + delta / run.secondsPerBeat;
      views[onset.cardIndex].markNote(onset.elementIndex, result.verdict);
      views[onset.cardIndex].addTap(position, result.verdict);
      showFeedback(result.verdict === 'perfect' ? 'perfect' : delta < 0 ? 'early' : 'late');
    } else {
      const beat = (result.time - run.startTime) / run.secondsPerBeat;
      const index = Math.max(0, cardIndexAt(beat));
      views[index].addTap(beat - index, 'stray');
      showFeedback('extra');
    }
  }

  /** Handles one tap, from a key or a pointer. `lane` is the hand used. */
  function tap(event: Event, lane = 0): void {
    if (state !== 'running' || !run) return;
    const time = engine.timeOf(eventTime(event)) - run.latency;
    if (settings.tapSound) engine.tapSound();
    pad.classList.remove('hit');
    void pad.offsetWidth;
    pad.classList.add('hit');
    // Tapping along with the count-in is welcome and is not judged.
    if (time < run.startTime - run.windows.good) return;
    showTap(run.judge.tap(time, lane));
  }

  function stopRun(): Run | null {
    const stopped = run;
    if (stopped) cancelAnimationFrame(stopped.frame);
    metronome.stop();
    run = null;
    if (stopped && stopped.activeCard >= 0) {
      views[stopped.activeCard].setCursor(null);
      cardNodes[stopped.activeCard].classList.replace('active', 'past');
    }
    return stopped;
  }

  /** Stops the run without a result and goes back to the ready state. */
  function abort(note = ''): void {
    if (state !== 'running') return;
    stopRun();
    clearMarks();
    setState('ready', note);
  }

  function finish(): void {
    const finished = stopRun();
    if (!finished) return;
    for (const index of finished.judge.finish()) {
      const onset = onsets[index];
      views[onset.cardIndex].markNote(onset.elementIndex, 'miss');
    }
    showResults(finished);
    setState('done');
    doneAt = performance.now();
    results.setAttribute('inert', '');
    window.setTimeout(() => results.removeAttribute('inert'), RESULT_LOCKOUT_MS);
  }

  function showResults(finished: Run): void {
    const summary = finished.judge.summary();
    const grade = gradeFor(summary.accuracy);
    const meanMs = summary.meanDelta === null ? null : Math.round(summary.meanDelta * 1000);
    const timing =
      meanMs === null
        ? '–'
        : Math.abs(meanMs) < ON_TIME_MS
          ? t('results.onTime')
          : t(meanMs < 0 ? 'results.early' : 'results.late', { n: Math.abs(meanMs) });

    const stat = (label: string, value: string | number, tone = '') =>
      h('div', { class: `stat ${tone}` }, h('dt', {}, label), h('dd', {}, value));

    results.replaceChildren(
      h(
        'div',
        { class: 'score' },
        h('div', { class: `grade grade-${grade.toLowerCase()}`, 'aria-hidden': 'true' }, grade),
        h(
          'div',
          { class: 'accuracy' },
          h('strong', {}, `${Math.round(summary.accuracy * 100)}%`),
          h('span', {}, t('results.accuracy')),
        ),
      ),
      h(
        'dl',
        { class: 'stats' },
        stat(t('results.perfect'), summary.perfect, 'perfect'),
        stat(t('results.good'), summary.good, 'good'),
        stat(t('results.miss'), summary.miss, 'miss'),
        stat(t('results.extra'), summary.stray, 'miss'),
        stat(t('results.streak'), summary.bestStreak),
        stat(t('results.timing'), timing),
      ),
      h('p', { class: 'hint' }, t('results.legend')),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { class: 'primary', type: 'button', onclick: () => start() },
          t('results.retry'),
          !touch && h('kbd', {}, 'R'),
        ),
        h(
          'button',
          { class: 'secondary', type: 'button', onclick: () => newRhythm() },
          t('results.new'),
          !touch && h('kbd', {}, 'N'),
        ),
      ),
    );
  }

  function newRhythm(): void {
    stopRun();
    deal();
    setState('ready');
  }

  function leaveScreen(): void {
    stopRun();
    app.back();
  }

  // --- Input -------------------------------------------------------------
  function onKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === 'running') abort();
      else leaveScreen();
      return;
    }
    // Any printable key (and Enter) is a tap key.
    const tapKey = event.key.length === 1 || event.key === 'Enter';
    if (!tapKey) return;

    if (state === 'running') {
      event.preventDefault();
      if (!event.repeat) tap(event);
      return;
    }
    if (event.repeat) return;
    if (state === 'ready' && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      void start();
    } else if (state === 'done' && performance.now() - doneAt > RESULT_LOCKOUT_MS) {
      const key = event.key.toLowerCase();
      if (key === 'r') void start();
      else if (key === 'n') newRhythm();
    }
  }

  function onPointerDown(event: PointerEvent): void {
    if (state !== 'running') return;
    if ((event.target as Element).closest('button')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    tap(event);
  }

  function onVisibilityChange(): void {
    // Timers are throttled in background tabs, so a hidden run cannot continue.
    if (document.hidden) abort(t('play.paused'));
  }

  window.addEventListener('keydown', onKeyDown);
  main.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('visibilitychange', onVisibilityChange);

  deal();
  setState('ready');

  return () => {
    stopRun();
    window.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    wide.removeEventListener('change', applyColumns);
  };
};
