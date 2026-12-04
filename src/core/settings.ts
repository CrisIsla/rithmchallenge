// Everything the player can configure, with defaults and persistence.
//
// To add an option: add a field to `Settings`, a default in `DEFAULTS`, a
// check in `sanitize`, and (to expose it) an entry in `SETTINGS_SCHEMA`.
// The settings screen is generated from the schema.

import { FIGURES, getFigure, presetFigureIds, type Preset } from './figures';
import type { Strictness } from './judge';

export type Language = 'en' | 'es';
export type Difficulty = Preset | 'custom';
export type Theme = 'auto' | 'light' | 'dark';

export interface Settings {
  language: Language;
  theme: Theme;
  bpm: number;
  /** Length of a rhythm, in beats. */
  totalBeats: number;
  difficulty: Difficulty;
  /** Figures dealt when `difficulty` is `custom`. */
  customFigures: string[];
  /** Keep the metronome clicking while playing (the count-in always clicks). */
  metronome: boolean;
  countInBeats: number;
  /** Play a sound on every tap. */
  tapSound: boolean;
  /** Show the moving position marker under the cards. */
  showCursor: boolean;
  strictness: Strictness;
  /** Milliseconds subtracted from every tap; set by latency calibration. */
  latencyMs: number;
}

export const BPM_MIN = 40;
export const BPM_MAX = 200;
export const LENGTH_OPTIONS = [8, 16, 24, 32] as const;
export const COUNT_IN_OPTIONS = [2, 4, 8] as const;
export const LATENCY_LIMIT_MS = 400;

export const DEFAULTS: Settings = {
  language: 'en',
  theme: 'auto',
  bpm: 80,
  totalBeats: 16,
  difficulty: 'easy',
  customFigures: presetFigureIds('easy'),
  metronome: true,
  countInBeats: 4,
  tapSound: true,
  showCursor: true,
  strictness: 'normal',
  latencyMs: 0,
};

/** One row of the settings screen. Labels are i18n keys. */
export type SettingField =
  | { key: BooleanKey; type: 'toggle'; label: string; hint?: string }
  | {
      key: ChoiceKey;
      type: 'choice';
      label: string;
      hint?: string;
      options: { value: string | number; label: string }[];
    };

type BooleanKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
type ChoiceKey = 'language' | 'theme' | 'countInBeats' | 'strictness';

export const SETTINGS_SCHEMA: SettingField[] = [
  { key: 'metronome', type: 'toggle', label: 'settings.metronome', hint: 'settings.metronomeHint' },
  {
    key: 'countInBeats',
    type: 'choice',
    label: 'settings.countIn',
    options: COUNT_IN_OPTIONS.map((n) => ({ value: n, label: String(n) })),
  },
  { key: 'tapSound', type: 'toggle', label: 'settings.tapSound' },
  { key: 'showCursor', type: 'toggle', label: 'settings.showCursor', hint: 'settings.showCursorHint' },
  {
    key: 'strictness',
    type: 'choice',
    label: 'settings.strictness',
    hint: 'settings.strictnessHint',
    options: [
      { value: 'relaxed', label: 'settings.strictness.relaxed' },
      { value: 'normal', label: 'settings.strictness.normal' },
      { value: 'strict', label: 'settings.strictness.strict' },
    ],
  },
  {
    key: 'theme',
    type: 'choice',
    label: 'settings.theme',
    options: [
      { value: 'auto', label: 'settings.theme.auto' },
      { value: 'light', label: 'settings.theme.light' },
      { value: 'dark', label: 'settings.theme.dark' },
    ],
  },
  {
    key: 'language',
    type: 'choice',
    label: 'settings.language',
    options: [
      { value: 'en', label: 'English' },
      { value: 'es', label: 'Español' },
    ],
  },
];

const STORAGE_KEY = 'rhythm-challenge:settings:v1';

function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Turns anything (old versions, hand-edited storage) into valid settings. */
export function sanitize(raw: unknown): Settings {
  const input = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const known = new Set(FIGURES.map((f) => f.id));
  // Ids from older versions are dropped; a set left with no note to tap is
  // replaced by the default one.
  let custom = Array.isArray(input.customFigures)
    ? input.customFigures.filter((id): id is string => typeof id === 'string' && known.has(id))
    : DEFAULTS.customFigures;
  if (!custom.some((id) => !getFigure(id)!.restOnly)) custom = DEFAULTS.customFigures;

  return {
    language: oneOf(input.language, ['en', 'es'] as const, DEFAULTS.language),
    theme: oneOf(input.theme, ['auto', 'light', 'dark'] as const, DEFAULTS.theme),
    bpm: clampNumber(input.bpm, BPM_MIN, BPM_MAX, DEFAULTS.bpm),
    totalBeats: oneOf(input.totalBeats, LENGTH_OPTIONS, DEFAULTS.totalBeats),
    difficulty: oneOf(input.difficulty, ['easy', 'medium', 'hard', 'custom'] as const, DEFAULTS.difficulty),
    customFigures: custom,
    metronome: bool(input.metronome, DEFAULTS.metronome),
    countInBeats: oneOf(input.countInBeats, COUNT_IN_OPTIONS, DEFAULTS.countInBeats),
    tapSound: bool(input.tapSound, DEFAULTS.tapSound),
    showCursor: bool(input.showCursor, DEFAULTS.showCursor),
    strictness: oneOf(input.strictness, ['relaxed', 'normal', 'strict'] as const, DEFAULTS.strictness),
    latencyMs: clampNumber(input.latencyMs, -LATENCY_LIMIT_MS, LATENCY_LIMIT_MS, DEFAULTS.latencyMs),
  };
}

export function loadSettings(): Settings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return sanitize(stored ? JSON.parse(stored) : null);
  } catch {
    return sanitize(null);
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be unavailable (private mode, quota); the game still works.
  }
}

/** The figure ids the current difficulty deals from. */
export function activeFigureIds(settings: Settings): string[] {
  return settings.difficulty === 'custom'
    ? settings.customFigures
    : presetFigureIds(settings.difficulty);
}
