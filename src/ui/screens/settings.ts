import type { Screen } from '../../app';
import {
  LATENCY_LIMIT_MS,
  SETTINGS_SCHEMA,
  type SettingField,
  type Settings,
} from '../../core/settings';
import { h } from '../dom';
import { t, tDynamic } from '../i18n';

const LATENCY_STEP_MS = 5;

export const settingsScreen: Screen = (app, root) => {
  /** Applies a change; language and theme need the screen redrawn. */
  const change = (patch: Partial<Settings>) => {
    app.update(patch);
    if ('language' in patch) app.refresh();
  };

  const row = (field: SettingField): HTMLElement => {
    const label = h(
      'div',
      { class: 'setting-text' },
      h('span', { class: 'setting-label' }, tDynamic(field.label)),
      field.hint ? h('span', { class: 'hint' }, tDynamic(field.hint)) : null,
    );

    if (field.type === 'toggle') {
      const input = h('input', { type: 'checkbox', class: 'switch', role: 'switch' });
      input.checked = app.settings[field.key];
      input.addEventListener('change', () => change({ [field.key]: input.checked }));
      return h('label', { class: 'setting' }, label, input);
    }

    const buttons = field.options.map((option) =>
      h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': String(app.settings[field.key] === option.value),
          onclick: () => {
            change({ [field.key]: option.value });
            buttons.forEach((button, i) =>
              button.setAttribute('aria-checked', String(field.options[i].value === option.value)),
            );
          },
        },
        tDynamic(option.label),
      ),
    );
    return h(
      'div',
      { class: 'setting' },
      label,
      h('div', { class: 'segmented small', role: 'radiogroup', 'aria-label': tDynamic(field.label) }, ...buttons),
    );
  };

  // Latency has its own row: a value to nudge, plus guided calibration.
  const latencyValue = h('output', { class: 'latency-value' });
  const showLatency = () => {
    latencyValue.textContent = t('settings.latencyValue', { n: app.settings.latencyMs });
  };
  const nudge = (by: number) => {
    const next = Math.min(LATENCY_LIMIT_MS, Math.max(-LATENCY_LIMIT_MS, app.settings.latencyMs + by));
    app.update({ latencyMs: next });
    showLatency();
  };
  showLatency();

  const latencyRow = h(
    'div',
    { class: 'setting latency' },
    h(
      'div',
      { class: 'setting-text' },
      h('span', { class: 'setting-label' }, t('settings.latency')),
      h('span', { class: 'hint' }, t('settings.latencyHint')),
    ),
    h(
      'div',
      { class: 'latency-controls' },
      h('button', { class: 'round small', type: 'button', 'aria-label': `−${LATENCY_STEP_MS} ms`, onclick: () => nudge(-LATENCY_STEP_MS) }, '−'),
      latencyValue,
      h('button', { class: 'round small', type: 'button', 'aria-label': `+${LATENCY_STEP_MS} ms`, onclick: () => nudge(LATENCY_STEP_MS) }, '+'),
      h('button', { class: 'secondary', type: 'button', onclick: () => app.navigate('calibrate') }, t('settings.calibrate')),
      h('button', { class: 'link', type: 'button', onclick: () => nudge(-app.settings.latencyMs) }, t('settings.reset')),
    ),
  );

  root.append(
    h(
      'main',
      { class: 'screen settings' },
      h(
        'header',
        { class: 'page-header' },
        h('button', { class: 'ghost', type: 'button', onclick: () => app.back() }, `← ${t('play.back')}`),
        h('h1', {}, t('settings.title')),
      ),
      h('section', { class: 'panel list' }, ...SETTINGS_SCHEMA.map(row), latencyRow),
      h('button', { class: 'primary', type: 'button', onclick: () => app.back() }, t('settings.done')),
    ),
  );
};
