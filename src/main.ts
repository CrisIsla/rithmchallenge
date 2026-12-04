import './styles.css';
import type { App, Screen, ScreenName } from './app';
import { AudioEngine } from './audio/engine';
import { loadSettings, saveSettings, type Settings } from './core/settings';
import { setLanguage } from './ui/i18n';
import { registerOffline } from './pwa';
import { calibrateScreen } from './ui/screens/calibrate';
import { homeScreen } from './ui/screens/home';
import { playScreen } from './ui/screens/play';
import { settingsScreen } from './ui/screens/settings';

const SCREENS: Record<ScreenName, Screen> = {
  home: homeScreen,
  play: playScreen,
  settings: settingsScreen,
  calibrate: calibrateScreen,
};

const root = document.getElementById('app')!;
let settings: Settings = loadSettings();
let leave: void | (() => void);

function applyAppearance(): void {
  setLanguage(settings.language);
  if (settings.theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = settings.theme;
}

function screenFromUrl(): ScreenName {
  const name = location.hash.replace(/^#\/?/, '');
  return name in SCREENS ? (name as ScreenName) : 'home';
}

const depth = (): number => (history.state as { depth?: number } | null)?.depth ?? 0;

function render(): void {
  leave?.();
  root.replaceChildren();
  window.scrollTo(0, 0);
  leave = SCREENS[screenFromUrl()](app, root);
}

const app: App = {
  get settings() {
    return settings;
  },
  engine: new AudioEngine(),
  update(patch) {
    settings = { ...settings, ...patch };
    saveSettings(settings);
    applyAppearance();
  },
  navigate(screen) {
    history.pushState({ depth: depth() + 1 }, '', screen === 'home' ? '#/' : `#/${screen}`);
    render();
  },
  back() {
    if (depth() > 0) {
      history.back();
    } else {
      history.replaceState({ depth: 0 }, '', '#/');
      render();
    }
  },
  refresh: render,
};

window.addEventListener('popstate', render);
applyAppearance();
render();
registerOffline();
