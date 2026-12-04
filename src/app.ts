import type { AudioEngine } from './audio/engine';
import type { Settings } from './core/settings';

export type ScreenName = 'home' | 'play' | 'settings' | 'calibrate';

/** What every screen gets to work with. */
export interface App {
  readonly settings: Settings;
  readonly engine: AudioEngine;
  /** Changes settings, saves them and applies language and theme. */
  update(patch: Partial<Settings>): void;
  /** Opens a screen, adding a browser history entry. */
  navigate(screen: ScreenName): void;
  /** Returns to the previous screen (or to home when there is none). */
  back(): void;
  /** Redraws the current screen, e.g. after a language change. */
  refresh(): void;
}

/**
 * A screen draws itself into `root` and may return a function that releases
 * whatever it holds (listeners, timers) when the screen is left.
 */
export type Screen = (app: App, root: HTMLElement) => void | (() => void);
