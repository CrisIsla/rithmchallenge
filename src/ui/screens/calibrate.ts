import type { Screen } from '../../app';
import { Metronome, eventTime } from '../../audio/engine';
import { MATCH_WINDOW, measureOffsetMs } from '../../core/calibration';
import { LATENCY_LIMIT_MS } from '../../core/settings';
import { h } from '../dom';
import { t } from '../i18n';

/** Clicks to settle into the pulse; taps on them are not measured. */
const WARM_UP_CLICKS = 4;
const MEASURED_CLICKS = 12;
const BPM = 96;
export const calibrateScreen: Screen = (app, root) => {
  const { engine } = app;
  const metronome = new Metronome(engine);
  const secondsPerBeat = 60 / BPM;
  const totalClicks = WARM_UP_CLICKS + MEASURED_CLICKS;

  let listening = false;
  let taps: number[] = [];
  let endTimer: number | undefined;

  const message = h('p', { class: 'calibrate-message' });
  const pad = h('div', { class: 'pad calibrate-pad' }, h('div', { class: 'pad-label' }, t('calibrate.pad')));
  const actions = h('div', { class: 'actions' });
  const main = h(
    'main',
    { class: 'screen calibrate' },
    h(
      'header',
      { class: 'page-header' },
      h('button', { class: 'ghost', type: 'button', onclick: () => app.back() }, `← ${t('calibrate.cancel')}`),
      h('h1', {}, t('calibrate.title')),
    ),
    h('section', { class: 'panel' }, message, pad, actions),
  );
  root.append(main);

  const button = (label: string, kind: string, onclick: () => void) =>
    h('button', { class: kind, type: 'button', onclick }, label);

  function showIntro(): void {
    message.textContent = t('calibrate.intro', { n: totalClicks });
    actions.replaceChildren(button(t('calibrate.start'), 'primary', () => void start()));
  }

  async function start(): Promise<void> {
    if (listening) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    try {
      await engine.unlock();
    } catch {
      return;
    }
    listening = true;
    taps = [];
    main.dataset.state = 'listening';
    message.textContent = t('calibrate.listening');
    actions.replaceChildren();

    const startTime = engine.scheduleTime + 0.3;
    metronome.start({
      startTime,
      secondsPerBeat,
      firstBeat: 0,
      endBeat: totalClicks,
      audible: true,
    });
    const clicks = Array.from(
      { length: MEASURED_CLICKS },
      (_, i) => startTime + (WARM_UP_CLICKS + i) * secondsPerBeat,
    );
    const duration = 0.3 + totalClicks * secondsPerBeat + MATCH_WINDOW;
    endTimer = window.setTimeout(() => finish(clicks), duration * 1000);
  }

  function finish(clicks: number[]): void {
    listening = false;
    delete main.dataset.state;
    const offset = measureOffsetMs(clicks, taps);
    if (offset === null) {
      message.textContent = t('calibrate.failed');
      actions.replaceChildren(button(t('calibrate.again'), 'primary', () => void start()));
      return;
    }
    const clamped = Math.min(LATENCY_LIMIT_MS, Math.max(-LATENCY_LIMIT_MS, offset));
    message.textContent = t(clamped < 0 ? 'calibrate.resultEarly' : 'calibrate.result', {
      n: Math.abs(clamped),
    });
    actions.replaceChildren(
      button(t('calibrate.apply'), 'primary', () => {
        app.update({ latencyMs: clamped });
        app.back();
      }),
      button(t('calibrate.again'), 'secondary', () => void start()),
    );
  }

  function tap(event: Event): void {
    if (!listening) return;
    taps.push(engine.timeOf(eventTime(event)));
    pad.classList.remove('hit');
    void pad.offsetWidth;
    pad.classList.add('hit');
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      app.back();
      return;
    }
    if (!listening || event.repeat) return;
    if (event.key.length === 1 || event.key === 'Enter') {
      event.preventDefault();
      tap(event);
    }
  }

  function onPointerDown(event: PointerEvent): void {
    if (!listening) return;
    event.preventDefault();
    tap(event);
  }

  window.addEventListener('keydown', onKeyDown);
  pad.addEventListener('pointerdown', onPointerDown);
  showIntro();

  return () => {
    metronome.stop();
    window.clearTimeout(endTimer);
    window.removeEventListener('keydown', onKeyDown);
  };
};
