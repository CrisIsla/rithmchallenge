// Interface text. English is the reference language; Spanish must define the
// same keys (enforced by the `Dictionary` type).

import type { Language } from '../core/settings';

const en = {
  'app.title': 'Rithm Challenge',
  'app.tagline': 'Read the rhythm. Tap it in time.',
  'app.offlineReady': 'Ready to play offline',

  'home.tempo': 'Tempo',
  'home.bpm': 'BPM',
  'home.slower': 'Slower',
  'home.faster': 'Faster',
  'home.difficulty': 'Difficulty',
  'home.difficulty.easy': 'Easy',
  'home.difficulty.medium': 'Medium',
  'home.difficulty.hard': 'Hard',
  'home.difficulty.custom': 'Custom',
  'home.figures': 'Figures in play',
  'home.figuresHint': 'Tap a figure to add or remove it.',
  'home.length': 'Length in beats',
  'home.beats': '{n} beats',
  'home.start': 'Start',
  'home.settings': 'Settings',

  'play.back': 'Back',
  'play.ready': 'Read the rhythm, then start.',
  'play.startKey': 'Press Space to start',
  'play.startTap': 'Tap here to start',
  'play.tapKey': 'Tap any key in time',
  'play.tapTouch': 'Tap here in time',
  'play.countIn': 'Count-in',
  'play.stop': 'Stop',
  'play.perfect': 'Perfect',
  'play.early': 'Early',
  'play.late': 'Late',
  'play.miss': 'Miss',
  'play.extra': 'Extra tap',
  'play.paused': 'Stopped because the tab lost focus.',

  'results.title': 'Result',
  'results.accuracy': 'Accuracy',
  'results.perfect': 'Perfect',
  'results.good': 'Good',
  'results.miss': 'Missed',
  'results.extra': 'Extra taps',
  'results.streak': 'Best streak',
  'results.timing': 'Timing',
  'results.onTime': 'On the beat',
  'results.early': '{n} ms early',
  'results.late': '{n} ms late',
  'results.retry': 'Retry',
  'results.new': 'New rhythm',
  'results.legend': 'Dots under the notes show where your taps landed.',

  'settings.title': 'Settings',
  'settings.metronome': 'Metronome while playing',
  'settings.metronomeHint': 'The count-in always clicks.',
  'settings.countIn': 'Count-in beats',
  'settings.tapSound': 'Tap sound',
  'settings.showCursor': 'Position marker',
  'settings.showCursorHint': 'A line that follows the beat under the cards.',
  'settings.strictness': 'Timing strictness',
  'settings.strictnessHint': 'How close to the beat a tap must be.',
  'settings.strictness.relaxed': 'Relaxed',
  'settings.strictness.normal': 'Normal',
  'settings.strictness.strict': 'Strict',
  'settings.theme': 'Theme',
  'settings.theme.auto': 'Auto',
  'settings.theme.light': 'Light',
  'settings.theme.dark': 'Dark',
  'settings.language': 'Language',
  'settings.latency': 'Latency compensation',
  'settings.latencyHint':
    'If taps that feel on time are judged late (common with Bluetooth audio), calibrate.',
  'settings.latencyValue': '{n} ms',
  'settings.calibrate': 'Calibrate',
  'settings.reset': 'Reset',
  'settings.done': 'Done',

  'calibrate.title': 'Calibrate latency',
  'calibrate.intro':
    'You will hear {n} clicks. Tap along with every click, as steadily as you can, using the keyboard or the pad below.',
  'calibrate.start': 'Start',
  'calibrate.listening': 'Tap along with the clicks…',
  'calibrate.pad': 'Tap here or press any key',
  'calibrate.result': 'Your taps landed {n} ms after the clicks on average.',
  'calibrate.resultEarly': 'Your taps landed {n} ms before the clicks on average.',
  'calibrate.failed': 'Not enough taps to measure. Try again and tap on every click.',
  'calibrate.apply': 'Use this value',
  'calibrate.again': 'Try again',
  'calibrate.cancel': 'Cancel',

  'figure.quarter': 'Quarter note',
  'figure.eighths': 'Two eighth notes',
  'figure.quarter-rest': 'Quarter rest',
  'figure.eighth-rest-eighth': 'Eighth rest, eighth note',
  'figure.eighth-eighth-rest': 'Eighth note, eighth rest',
  'figure.sixteenths': 'Four sixteenth notes',
  'figure.eighth-two-sixteenths': 'Eighth note, two sixteenths',
  'figure.two-sixteenths-eighth': 'Two sixteenths, eighth note',
  'figure.dotted-eighth-sixteenth': 'Dotted eighth, sixteenth',
  'figure.sixteenth-dotted-eighth': 'Sixteenth, dotted eighth',
  'figure.sixteenth-eighth-sixteenth': 'Sixteenth, eighth, sixteenth',
  'figure.triplet': 'Eighth-note triplet',
  'figure.eighth-rest-two-sixteenths': 'Eighth rest, two sixteenths',
  'figure.sixteenth-rest-three-sixteenths': 'Sixteenth rest, three sixteenths',
};

export type TextKey = keyof typeof en;
type Dictionary = Record<TextKey, string>;

const es: Dictionary = {
  'app.title': 'Rithm Challenge',
  'app.tagline': 'Lee el ritmo. Tócalo a tempo.',
  'app.offlineReady': 'Listo para jugar sin conexión',

  'home.tempo': 'Tempo',
  'home.bpm': 'BPM',
  'home.slower': 'Más lento',
  'home.faster': 'Más rápido',
  'home.difficulty': 'Dificultad',
  'home.difficulty.easy': 'Fácil',
  'home.difficulty.medium': 'Media',
  'home.difficulty.hard': 'Difícil',
  'home.difficulty.custom': 'A medida',
  'home.figures': 'Figuras en juego',
  'home.figuresHint': 'Toca una figura para añadirla o quitarla.',
  'home.length': 'Duración en pulsos',
  'home.beats': '{n} pulsos',
  'home.start': 'Empezar',
  'home.settings': 'Ajustes',

  'play.back': 'Volver',
  'play.ready': 'Lee el ritmo y luego empieza.',
  'play.startKey': 'Pulsa Espacio para empezar',
  'play.startTap': 'Toca aquí para empezar',
  'play.tapKey': 'Pulsa cualquier tecla a tempo',
  'play.tapTouch': 'Toca aquí a tempo',
  'play.countIn': 'Cuenta previa',
  'play.stop': 'Parar',
  'play.perfect': 'Perfecto',
  'play.early': 'Adelantado',
  'play.late': 'Atrasado',
  'play.miss': 'Fallo',
  'play.extra': 'Toque de más',
  'play.paused': 'Se detuvo porque la pestaña perdió el foco.',

  'results.title': 'Resultado',
  'results.accuracy': 'Precisión',
  'results.perfect': 'Perfectos',
  'results.good': 'Buenos',
  'results.miss': 'Fallados',
  'results.extra': 'Toques de más',
  'results.streak': 'Mejor racha',
  'results.timing': 'Tempo',
  'results.onTime': 'Justo en el pulso',
  'results.early': '{n} ms adelantado',
  'results.late': '{n} ms atrasado',
  'results.retry': 'Reintentar',
  'results.new': 'Nuevo ritmo',
  'results.legend': 'Los puntos bajo las notas muestran dónde cayeron tus toques.',

  'settings.title': 'Ajustes',
  'settings.metronome': 'Metrónomo al tocar',
  'settings.metronomeHint': 'La cuenta previa siempre suena.',
  'settings.countIn': 'Pulsos de cuenta previa',
  'settings.tapSound': 'Sonido al tocar',
  'settings.showCursor': 'Marcador de posición',
  'settings.showCursorHint': 'Una línea que sigue el pulso bajo las tarjetas.',
  'settings.strictness': 'Exigencia de tempo',
  'settings.strictnessHint': 'Qué tan cerca del pulso debe caer un toque.',
  'settings.strictness.relaxed': 'Relajada',
  'settings.strictness.normal': 'Normal',
  'settings.strictness.strict': 'Estricta',
  'settings.theme': 'Tema',
  'settings.theme.auto': 'Automático',
  'settings.theme.light': 'Claro',
  'settings.theme.dark': 'Oscuro',
  'settings.language': 'Idioma',
  'settings.latency': 'Compensación de latencia',
  'settings.latencyHint':
    'Si los toques que sientes a tiempo salen atrasados (habitual con audio Bluetooth), calibra.',
  'settings.latencyValue': '{n} ms',
  'settings.calibrate': 'Calibrar',
  'settings.reset': 'Restablecer',
  'settings.done': 'Listo',

  'calibrate.title': 'Calibrar latencia',
  'calibrate.intro':
    'Oirás {n} clics. Toca junto con cada clic, lo más parejo que puedas, con el teclado o con el panel de abajo.',
  'calibrate.start': 'Empezar',
  'calibrate.listening': 'Toca junto con los clics…',
  'calibrate.pad': 'Toca aquí o pulsa cualquier tecla',
  'calibrate.result': 'Tus toques cayeron en promedio {n} ms después de los clics.',
  'calibrate.resultEarly': 'Tus toques cayeron en promedio {n} ms antes de los clics.',
  'calibrate.failed': 'No hubo suficientes toques para medir. Inténtalo otra vez tocando en cada clic.',
  'calibrate.apply': 'Usar este valor',
  'calibrate.again': 'Intentar de nuevo',
  'calibrate.cancel': 'Cancelar',

  'figure.quarter': 'Negra',
  'figure.eighths': 'Dos corcheas',
  'figure.quarter-rest': 'Silencio de negra',
  'figure.eighth-rest-eighth': 'Silencio de corchea, corchea',
  'figure.eighth-eighth-rest': 'Corchea, silencio de corchea',
  'figure.sixteenths': 'Cuatro semicorcheas',
  'figure.eighth-two-sixteenths': 'Corchea, dos semicorcheas',
  'figure.two-sixteenths-eighth': 'Dos semicorcheas, corchea',
  'figure.dotted-eighth-sixteenth': 'Corchea con puntillo, semicorchea',
  'figure.sixteenth-dotted-eighth': 'Semicorchea, corchea con puntillo',
  'figure.sixteenth-eighth-sixteenth': 'Semicorchea, corchea, semicorchea',
  'figure.triplet': 'Tresillo de corcheas',
  'figure.eighth-rest-two-sixteenths': 'Silencio de corchea, dos semicorcheas',
  'figure.sixteenth-rest-three-sixteenths': 'Silencio de semicorchea, tres semicorcheas',
};

const DICTIONARIES: Record<Language, Dictionary> = { en, es };

let current: Language = 'en';

export function setLanguage(language: Language): void {
  current = language;
  document.documentElement.lang = language;
}

/** Looks up interface text, replacing `{name}` placeholders with `params`. */
export function t(key: TextKey, params: Record<string, string | number> = {}): string {
  const template = DICTIONARIES[current][key] ?? en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}

/** Like `t`, for keys built at run time; unknown keys are returned as given. */
export function tDynamic(key: string, params: Record<string, string | number> = {}): string {
  return key in en ? t(key as TextKey, params) : key;
}
