import type { Screen } from '../../app';
import { FIGURES, presetFigureIds, type Preset } from '../../core/figures';
import {
  BPM_MAX,
  BPM_MIN,
  LENGTH_OPTIONS,
  activeFigureIds,
  type Difficulty,
} from '../../core/settings';
import { h } from '../dom';
import { t, tDynamic } from '../i18n';
import { renderFigure } from '../notation';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'custom'];

/** Makes a button repeat its action while it is held down. */
function holdToRepeat(button: HTMLButtonElement, action: () => void): () => void {
  let delay: number | undefined;
  let repeat: number | undefined;
  const stop = () => {
    window.clearTimeout(delay);
    window.clearInterval(repeat);
  };
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    stop();
    delay = window.setTimeout(() => {
      repeat = window.setInterval(action, 70);
    }, 400);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) {
    button.addEventListener(type, stop);
  }
  button.addEventListener('click', action);
  return stop;
}

export const homeScreen: Screen = (app, root) => {
  // --- Tempo -------------------------------------------------------------
  const bpmValue = h('output', { class: 'tempo-value', for: 'bpm-slider' });
  const slider = h('input', {
    id: 'bpm-slider',
    class: 'slider',
    type: 'range',
    min: BPM_MIN,
    max: BPM_MAX,
    step: 1,
    'aria-label': t('home.tempo'),
  });
  const setBpm = (bpm: number) => {
    const clamped = Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)));
    if (clamped !== app.settings.bpm) app.update({ bpm: clamped });
    bpmValue.textContent = String(clamped);
    slider.value = String(clamped);
  };
  slider.addEventListener('input', () => setBpm(Number(slider.value)));

  const slower = h('button', { class: 'round', type: 'button', 'aria-label': t('home.slower') }, '−');
  const faster = h('button', { class: 'round', type: 'button', 'aria-label': t('home.faster') }, '+');
  const stopHolds = [
    holdToRepeat(slower, () => setBpm(app.settings.bpm - 1)),
    holdToRepeat(faster, () => setBpm(app.settings.bpm + 1)),
  ];
  setBpm(app.settings.bpm);

  // --- Difficulty and figures -------------------------------------------
  const difficultyButtons = new Map<Difficulty, HTMLButtonElement>();
  const figureButtons = new Map<string, HTMLButtonElement>();

  const syncFigures = () => {
    const active = new Set(activeFigureIds(app.settings));
    for (const [difficulty, button] of difficultyButtons) {
      button.setAttribute('aria-checked', String(difficulty === app.settings.difficulty));
    }
    for (const [id, button] of figureButtons) {
      button.setAttribute('aria-pressed', String(active.has(id)));
    }
  };

  const chooseDifficulty = (difficulty: Difficulty) => {
    if (difficulty === 'custom') {
      // Start the custom set from whatever is showing right now.
      app.update({ difficulty, customFigures: activeFigureIds(app.settings) });
    } else {
      app.update({ difficulty });
    }
    syncFigures();
  };

  const toggleFigure = (id: string) => {
    const active = new Set(activeFigureIds(app.settings));
    if (active.has(id)) active.delete(id);
    else active.add(id);
    // Something to tap must always remain.
    const playable = FIGURES.some((f) => active.has(f.id) && !f.restOnly);
    if (!playable) return;
    const customFigures = FIGURES.filter((f) => active.has(f.id)).map((f) => f.id);
    // Landing exactly on a preset selects that preset again.
    const preset = (['easy', 'medium', 'hard'] as Preset[]).find((p) => {
      const ids = presetFigureIds(p);
      return ids.length === customFigures.length && ids.every((x) => active.has(x));
    });
    app.update({ difficulty: preset ?? 'custom', customFigures });
    syncFigures();
  };

  const difficultyGroup = h(
    'div',
    { class: 'segmented', role: 'radiogroup', 'aria-label': t('home.difficulty') },
    ...DIFFICULTIES.map((difficulty) => {
      const button = h(
        'button',
        { type: 'button', role: 'radio', onclick: () => chooseDifficulty(difficulty) },
        tDynamic(`home.difficulty.${difficulty}`),
      );
      difficultyButtons.set(difficulty, button);
      return button;
    }),
  );

  const figureGrid = h(
    'div',
    { class: 'figure-grid' },
    ...FIGURES.map((figure) => {
      const name = tDynamic(`figure.${figure.id}`);
      const button = h(
        'button',
        {
          class: 'figure-chip',
          type: 'button',
          title: name,
          'aria-label': name,
          onclick: () => toggleFigure(figure.id),
        },
        renderFigure(figure, { strip: false }).svg,
      );
      figureButtons.set(figure.id, button);
      return button;
    }),
  );
  syncFigures();

  // --- Length ------------------------------------------------------------
  const lengthButtons = LENGTH_OPTIONS.map((beats) =>
    h(
      'button',
      {
        type: 'button',
        role: 'radio',
        'aria-checked': String(beats === app.settings.totalBeats),
        onclick: () => {
          app.update({ totalBeats: beats });
          lengthButtons.forEach((button, i) =>
            button.setAttribute('aria-checked', String(LENGTH_OPTIONS[i] === beats)),
          );
        },
      },
      String(beats),
    ),
  );

  const start = () => {
    // Unlocking here, inside the click, means the play screen can make sound
    // straight away on every browser.
    void app.engine.unlock().catch(() => undefined);
    app.navigate('play');
  };

  root.append(
    h(
      'main',
      { class: 'screen home' },
      h(
        'header',
        { class: 'hero' },
        h('h1', {}, t('app.title')),
        h('p', {}, t('app.tagline')),
      ),
      h(
        'section',
        { class: 'panel' },
        h(
          'div',
          { class: 'field' },
          h('h2', {}, t('home.tempo')),
          h(
            'div',
            { class: 'tempo' },
            slower,
            h('div', { class: 'tempo-readout' }, bpmValue, h('span', {}, t('home.bpm'))),
            faster,
          ),
          slider,
        ),
        h('div', { class: 'field' }, h('h2', {}, t('home.difficulty')), difficultyGroup),
        h(
          'div',
          { class: 'field' },
          h('h2', {}, t('home.figures')),
          h('p', { class: 'hint' }, t('home.figuresHint')),
          figureGrid,
        ),
        h(
          'div',
          { class: 'field' },
          h('h2', {}, t('home.length')),
          h(
            'div',
            { class: 'segmented', role: 'radiogroup', 'aria-label': t('home.length') },
            ...lengthButtons,
          ),
        ),
      ),
      h('button', { class: 'primary big', type: 'button', onclick: start }, t('home.start')),
      h(
        'footer',
        { class: 'home-footer' },
        h(
          'button',
          { class: 'link', type: 'button', onclick: () => app.navigate('settings') },
          t('home.settings'),
        ),
        h(
          'button',
          {
            class: 'link',
            type: 'button',
            lang: app.settings.language === 'en' ? 'es' : 'en',
            onclick: () => {
              app.update({ language: app.settings.language === 'en' ? 'es' : 'en' });
              app.refresh();
            },
          },
          app.settings.language === 'en' ? 'Español' : 'English',
        ),
      ),
    ),
  );

  return () => stopHolds.forEach((stop) => stop());
};
