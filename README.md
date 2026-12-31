<p align="center"><img src="icons/logo.svg" width="160" alt="Gehör logo: a treble clef on a faceted violet crystal with gold technical line work, above a small keyboard"></p>

<h1 align="center">Gehör</h1>

A graded music-training web app for reading and hearing music. 70 levels in 12 areas, from the first notes around middle C to inversions, progressions and perfect pitch. In English and Norwegian, with C–B or C–H note names.

**Open it: https://roscins.github.io/gehor/**

On an iPhone, open the link in Safari, tap Share and choose **Add to Home Screen**. The app is built to keep working offline after the first visit.

## What you can practise

| Area | What you do |
|---|---|
| Note reading | Name or play a note on the grand staff, up to ledger lines, accidentals and key signatures |
| Key signatures and scales | Identify sharp, flat and minor keys and four scale types |
| Intervals by sight | Unison to twelfth, all qualities including doubly augmented and diminished |
| Chords by sight | Triads, sevenths, ninths, suspended chords, inversions and open position |
| Intervals by ear | Rising, falling and together |
| Chords by ear | Triads, sevenths and inversions |
| Gehör | Name a note's place in the key, then short melodies |
| Rhythm | Tap the written rhythm |
| Melodic dictation | Play back a melody you hear |
| Chord progressions | Name each chord |
| Sight-singing | Sing, compare and judge yourself |
| Perfect pitch (optional) | Name a note with no reference |

Each area opens as a flowchart showing what is passed, next and still ahead. Nothing is locked, so you can start anywhere.

## Passing a level

- **Practise:** no clock. A wrong answer shows you the right one.
- **Quiz:** 20 questions (10 for rhythm, dictation, progressions, sight-singing and short melodies), 90% correct. Sight-reading levels also have a limit on average answer time.
- **Full speed** (sight reading): 60 seconds, 90% accuracy and a target count.
- **Piano** (where offered): play the answer on the on-screen keyboard, 90% correct.

Items you miss come up more often.

## Your progress

Progress is saved only in your browser, on your device. There are no accounts and no server. Use **Settings** to export a backup or move it to another device.

## Development

Plain HTML, CSS and JavaScript with no dependencies to install and no build step. Serve the folder with any static server:

```sh
python3 -m http.server
```

Then open http://localhost:8000.

| Path | Contents |
|---|---|
| `js/levels.js` | Levels, lessons, pass marks (`CONFIG`) and the flowcharts |
| `js/theory.js` | Notes, intervals, chords, keys and scales |
| `js/staff.js` | Staff and rhythm drawing (SVG) |
| `js/audio.js`, `js/piano.js` | Playback and piano recordings |
| `js/app.js`, `js/i18n.js` | Screens, sessions, settings and translations |
| `style.css` | Look; the theme colour is `--violet` |
| `sw.js` | Offline cache. Raise the `CACHE` version when files change |
| `tools/single.py` | `python3 tools/single.py out.html` builds a one-file copy |

GitHub Pages serves the site from the root of `main`, so a push to `main` updates it. All paths are relative.

## Credits and licences

- Piano: [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Trimmed, mono, re-encoded and retuned to equal temperament, A4 = 440 Hz.
- Music symbols: [Bravura](https://github.com/steinbergmedia/bravura), SIL Open Font License ([text](LICENSE-Bravura.txt)).
- Typefaces: Cormorant Garamond ([licence](LICENSE-Cormorant.txt)) and Jura ([licence](LICENSE-Jura.txt)), SIL Open Font License.
