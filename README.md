# Gehör

A graded music-training web app (PWA). Static files, no build step, progress saved on the device with export and import.

## The graded path

Every track goes from easy to hard and everything is open. The next unpassed level is suggested on the front page.

| Track | What you do |
|---|---|
| Note reading | Name or play a note on the grand staff, up to ledger lines, accidentals and key signatures |
| Key signatures and scales | Identify sharp, flat and minor keys and four scale types |
| Intervals by sight | Unison to twelfth on one staff, all qualities including doubly augmented and diminished |
| Chords by sight | Triads, sevenths, ninths, suspended chords, inversions, open position, within a twelfth |
| Intervals by ear | Rising, falling and together |
| Chords by ear | Triads, sevenths, inversions |
| Gehör | Place of a note in the key, then short melodies |
| Rhythm | Tap the written rhythm |
| Melodic dictation | Play back a melody you hear |
| Chord progressions | Name each chord |
| Sight-singing | Sing, compare, judge yourself |
| Perfect pitch (optional) | Name a note with no reference |

## Passing a level

- Quiz: 20 questions (10 for rhythm, melodies, progressions and singing), 90% correct. Reading levels also have an average time limit.
- Full speed (reading tracks): 60 seconds, 90% accuracy, with a target count per level.
- Piano: play the answer, 90% correct.

The numbers are in `CONFIG` and the level list in `js/levels.js`. Colours are variables at the top of `style.css`.

Notes you miss or answer slowly come up more often.

## Hosting

Turn on GitHub Pages for the branch root. All paths are relative, so a project subpath works.
`tools/single.py out.html` builds a one-file preview.

The piano is the Salamander Grand Piano by Alexander Holm, CC BY 3.0 (trimmed, mono, re-encoded, retuned to equal temperament, A4 = 440 Hz).
Music symbols come from Bravura and the text face is Cormorant Garamond and Jura, all under the SIL Open Font License (see the `LICENSE-` files).
