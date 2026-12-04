# Rithm Challenge

A sight-reading rhythm game for the browser. It deals a random row of cards,
each holding a rhythmic figure (notes and rests) that lasts exactly one beat,
and you tap the rhythm in time with a metronome, on the keyboard or on a touch
screen. It is a static site with no backend and works offline after the first
visit.

## Run it

```sh
npm install
npm run dev        # development server with hot reload
npm test           # unit tests (rhythm generation, tap judging, calibration)
npm run build      # type-check and build the site into dist/
npm run preview    # serve the built site, including the offline service worker
```

To publish, upload the contents of `dist/` to any static host. Paths are
relative, so it works from a subfolder too. The service worker needs HTTPS
(or `localhost`).

### Deployment

Every push to `main` is deployed to GitHub Pages by
`.github/workflows/deploy.yml`, which runs the tests, builds the site and
publishes `dist/`. The live site is at
<https://crisisla.github.io/rithmchallenge/>. The repository's Pages source
must be set to "GitHub Actions" (Settings → Pages).

## How to play

1. Choose a tempo, a difficulty and a length, then press **Start**.
2. Read the cards, then press **Space** (or tap the pad) to begin.
3. After the count-in, play one card per metronome click: tap any key (or
   anywhere on a touch screen) on every note, and stay silent on rests.

Each note is judged Perfect, Good or Missed; a tap that matches no note is an
extra tap. The strip under each card shows where your taps landed relative to
where the notes are. Keys: **Esc** stops or goes back, and after a run **R**
retries the same rhythm and **N** deals a new one.

If taps that feel on time are judged late (typical with Bluetooth audio), run
**Settings → Calibrate**.

## How it is built

Plain TypeScript, no UI framework, bundled with Vite.

| Path | What it holds |
| --- | --- |
| `src/core/figures.ts` | The catalogue of one-beat figures, written in a shorthand such as `"8 16 16"` |
| `src/core/generator.ts` | Seeded random rhythm generation |
| `src/core/judge.ts` | Tap judging and scoring (pure logic) |
| `src/core/settings.ts` | Settings, defaults, persistence, and the schema the settings screen is generated from |
| `src/audio/engine.ts` | Audio clock, metronome scheduling, click and tap sounds |
| `src/ui/notation.ts` | SVG drawing of the figures |
| `src/ui/i18n.ts` | English and Spanish text |
| `src/ui/screens/` | Home, play, settings and calibration screens |

Every card is one measure of one beat: the card at position *n* is played on
beat *n*, and every metronome click sounds the same. The catalogue refuses a
figure that does not fill exactly one beat, so note values longer than a beat
(half and whole notes) cannot be dealt.

Timing runs on the Web Audio clock. Clicks are scheduled ahead on it, and every
key press is converted to the same clock, so judging does not depend on frame
rate.

### Extending it

- **A new figure:** add a line to `FIGURES` in `src/core/figures.ts` and a name
  for it (`figure.<id>`) in both languages in `src/ui/i18n.ts`. It must last
  exactly one beat.
- **A new setting:** add the field to `Settings` in `src/core/settings.ts`
  (type, default, validation) and an entry in `SETTINGS_SCHEMA` to show it on
  the settings screen.
- **A new language:** add a dictionary in `src/ui/i18n.ts` and the option in
  `SETTINGS_SCHEMA`.
- **Two hands:** rhythms, notes and taps already carry a lane number, and the
  generator can deal several lanes (`laneCount`). What is missing is drawing a
  second row of cards and mapping keys to lanes in `src/ui/screens/play.ts`.

## Credits

Note and rest shapes are outlines from the
[Bravura](https://github.com/steinbergmedia/bravura) music font by Steinberg,
used under the SIL Open Font License (`licenses/Bravura-OFL.txt`). They are
extracted into `src/ui/glyphs.ts` by `scripts/extract-glyphs.mjs`.
