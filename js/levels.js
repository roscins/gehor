// Level ids are stored in saved progress: never rename them.
const CONFIG = {quizLength:20, shortQuiz:10, pass:.9, sprintSeconds:60};

const span = (clef, from, to, every = 1) => {
  const out = [];
  for (let s = from; s <= to; s += every) out.push({clef, step: s, acc: 0});
  return out;
};
const grand = [...span('t',28,38), ...span('b',18,28)];
const altered = grand.filter(n => n.step >= 21 && n.step <= 35).flatMap(n => {
  const l = n.step % 7;
  return [n, ...([0,1,3,4,5].includes(l) ? [{...n, acc:1}] : []), ...([1,2,4,5,6].includes(l) ? [{...n, acc:-1}] : [])];
});
const noteKey = n => n.clef + n.step + (n.acc ? (n.acc > 0 ? '#' : 'b') : '');

// Picks an item, favouring those with a high weight and avoiding an immediate repeat.
function weighted(items, keyOf, weights, previous) {
  const pool = items.length > 1 ? items.filter(i => keyOf(i) !== previous) : items;
  const w = pool.map(i => weights[keyOf(i)] || 2);
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  return pool.find((_, i) => (r -= w[i]) < 0) || pool[pool.length - 1];
}

const opt = (v, label, sub) => ({v: String(v), label, sub});
const letterOptions = acc => (acc ? [1,0,-1] : [0]).flatMap(a => [0,1,2,3,4,5,6].map(l =>
  !a || (a > 0 ? [0,1,3,4,5] : [1,2,4,5,6]).includes(l) ? opt(l + ',' + a, noteName(l, a)) : null));
const seqEvents = (midis, d = .7) => midis.map(m => ({m:[m], d}));
const together = (midis, d = 1.6) => [{m: midis, d}];

// ---------- 1. Note reading ----------
function noteLevel(id, en, nb, notes, lesson, extra = {}) {
  const hasAcc = notes.some(n => n.acc);
  return {id, title:[en, nb], lesson, secs:3, sprint:40, modes:['learn','quiz','sprint','piano'], ...extra,
    make(w, prev, mode) {
      const n = weighted(notes, noteKey, w, prev);
      return {key: noteKey(n), svg: o => staffSVG([[n]], o), sound: () => tone(midi(n)), answerName: fullName(n),
        input: mode === 'piano' ? {kind:'piano', count:1} : {kind:'choice', letters:true, options: letterOptions(hasAcc)},
        correct: mode === 'piano' ? [midi(n)] : (n.step % 7) + ',' + n.acc};
    }};
}
const keyedNotes = {
  id:'g4', title:['Notes in a key signature','Noter med faste fortegn'], secs:4, sprint:30, modes:['learn','quiz','sprint','piano'],
  lesson:['The sharps or flats beside the clef apply to every note with that letter, in all octaves. Name the note as it sounds.','Kryss og b-er ved nøkkelen gjelder alle noter med samme bokstav, i alle oktaver. Navngi tonen slik den klinger.'],
  make(w, prev, mode) {
    const sig = rand([-4,-3,-2,-1,1,2,3,4]);
    const base = weighted(grand, n => 'ks' + noteKey(n), w, prev);
    const n = {...base, acc: keyAcc(sig, base.step % 7)};
    return {key:'ks' + noteKey(base), svg: o => staffSVG([[base]], {...o, key: sig}), sound: () => tone(midi(n)), answerName: fullName(n),
      input: mode === 'piano' ? {kind:'piano', count:1} : {kind:'choice', letters:true, options: letterOptions(true)},
      correct: mode === 'piano' ? [midi(n)] : (n.step % 7) + ',' + n.acc};
  }
};

// ---------- 2. Key signatures and scales ----------
function keyLevel(id, en, nb, sigs, minor, lesson) {
  return {id, title:[en, nb], lesson, secs:5, sprint:25, modes:['learn','quiz','sprint'],
    make(w, prev) {
      const sig = weighted(sigs, s => id + s, w, prev);
      return {key: id + sig, svg: o => staffSVG([[]], {...o, key: sig}), answerName: keyName(sig, minor),
        input:{kind:'choice', cols:4, options: [...sigs].sort((a, b) => a - b).map(s => opt(s, keyName(s, minor)))}, correct: String(sig)};
    }};
}
const scaleLevel = {
  id:'sc1', title:['Which scale?','Hvilken skala?'], modes:['learn','quiz'], secs:12,
  lesson:['Look at the third: a major third above the first note means major. In minor, check the 6th and 7th. Harmonic raises the 7th; melodic raises the 6th and 7th.','Se på tersen: stor ters over første tone betyr dur. I moll ser du på 6. og 7. trinn. Harmonisk hever 7.; melodisk hever 6. og 7.'],
  make(w, prev) {
    const type = weighted(Object.keys(SCALES), k => 'sc' + k, w, prev);
    let notes;
    do {
      const root = {step: int(28, 32), acc: rand([0,0,0,1,-1]), clef:'t'};
      notes = SCALES[type][0].map((s, i) => above(root, i, s));
    } while (notes.includes(null));
    return {key:'sc' + type, svg: o => staffSVG(notes.map(n => [n]), o), sound: () => playSeq(seqEvents(notes.map(midi), .4)),
      answerName: `${name(notes[0])} ${L(SCALES[type][1], SCALES[type][2])}`,
      input:{kind:'choice', cols:2, options: Object.entries(SCALES).map(([k, v]) => opt(k, L(v[1], v[2])))}, correct: type};
  }
};

// ---------- 3. Chords by sight ----------
// Both staves, each with up to two ledger lines: nothing crosses from one staff to the other.
const STAFF_RANGE = {t:[26,42], b:[14,30]};
const onStaff = notes => notes.every(n => n.step >= STAFF_RANGE[n.clef][0] && n.step <= STAFF_RANGE[n.clef][1] && midi(n) >= 36 && midi(n) <= 84);
const randomRoot = accs => {
  const clef = rand(['t','b']);
  return {step: int(...STAFF_RANGE[clef]), acc: rand(accs), clef};
};
function randomChord(type, inv, spread) {
  for (;;) {
    const root = randomRoot([0,0,0,0,1,-1]);
    // Only roots that have an answer button (no E♯, B♯, C♭ or F♭).
    const letter = root.step % 7;
    if (root.acc > 0 && (letter === 2 || letter === 6) || root.acc < 0 && (letter === 0 || letter === 3)) continue;
    const notes = chord(root, type, inv);
    if (!notes) continue;
    if (spread) { // open position: the second note from the bottom moves up an octave
      const second = notes.splice(1, 1)[0];
      notes.push({...second, step: second.step + 7});
    }
    notes.sort((a, b) => a.step - b.step);
    if (onStaff(notes) && notes[notes.length - 1].step - notes[0].step <= 11) return {root, notes};
  }
}
function chordLevel(id, en, nb, types, inversions, lesson, spread) {
  // Suspended chords stay in root position: inverted, they spell another suspended chord.
  const combos = types.flatMap(t => inversions.filter(i => i <= CHORDS[t][0].length && (i === 0 || !t.startsWith('sus'))).map(i => [t, i]));
  return {id, title:[en, nb], lesson, secs:8, sprint:15, modes:['learn','quiz','sprint','piano'],
    make(w, prev, mode) {
      const [type, inv] = weighted(combos, c => 'c' + c.join(), w, prev);
      const {root, notes} = randomChord(type, inv, spread);
      const answerName = `${name(root)} ${chordName(type)}${inv ? ', ' + L(...INVERSIONS[inv]) : ''}`;
      const q = {key:`c${type},${inv}`, svg: o => staffSVG([notes], o), sound: () => playSeq(together(notes.map(midi))), answerName};
      if (mode === 'piano') return {...q, input:{kind:'piano', count: notes.length, anyOrder:true}, correct: notes.map(midi)};
      const groups = [
        {label:T('root'), letters:true, options: letterOptions(true)},
        {label:T('type'), cols:2, options: types.map(t => opt(t, chordName(t)))}];
      if (inversions.length > 1) groups.push({label:T('inv'), cols:2, options: inversions.map(i => opt(i, L(...INVERSIONS[i])))});
      return {...q, input:{kind:'multi', groups}, correct: [(root.step % 7) + ',' + root.acc, type, ...(inversions.length > 1 ? [String(inv)] : [])].join('|')};
    }};
}

// ---------- Intervals by sight ----------
// Numbers count letter names (1 = unison, 12 = twelfth).
const NUMBERS = [['unison','prim'],['second','sekund'],['third','ters'],['fourth','kvart'],['fifth','kvint'],['sixth','sekst'],['seventh','septim'],['octave','oktav'],['ninth','none'],['tenth','desim'],['eleventh','undesim'],['twelfth','duodesim']];
const QUALITIES = {dd:['doubly diminished','dobbelt forminsket'], d:['diminished','forminsket'], m:['minor','liten'], P:['perfect','ren'], M:['major','stor'], A:['augmented','forstørret'], AA:['doubly augmented','dobbelt forstørret']};
const isPerfect = n => [0,3,4].includes((n - 1) % 7);
const qualitySemis = (n, q) => (isPerfect(n) ? {dd:-2, d:-1, P:0, A:1, AA:2} : {dd:-3, d:-2, m:-1, M:0, A:1, AA:2})[q];
const semitones = (n, q) => SEMI[(n - 1) % 7] + 12 * Math.floor((n - 1) / 7) + qualitySemis(n, q);
const intervalName = (n, q) => {
  const num = L(...NUMBERS[n - 1]);
  return q ? `${L(...QUALITIES[q])} ${num}` : num;
};
// Every [number, quality] that exists. There is no diminished unison.
const allIntervals = (numbers, qualities) => numbers.flatMap(n => qualities
  .filter(q => qualitySemis(n, q) !== undefined && !(n === 1 && (q === 'd' || q === 'dd'))).map(q => [n, q]));
const upTo = n => [...Array(n).keys()].map(i => i + 1);

// A spelled pair on one staff, or null. accs: accidentals allowed on the lower note; max: on either note.
function sightPair(n, q, accs, max) {
  for (let i = 0; i < 80; i++) {
    const lo = randomRoot(accs);
    const hi = above(lo, n - 1, semitones(n, q));
    if (hi && Math.abs(hi.acc) <= max && onStaff([lo, hi])) return [lo, hi];
  }
  return null;
}
// qualities null: only the number is asked. accs [0] with natural true: no accidentals at all.
function sightIntervalLevel(id, en, nb, numbers, qualities, accs, max, lesson) {
  let items;
  if (!qualities) items = numbers.map(n => [n, null]);
  else items = allIntervals(numbers, qualities).filter(([n, q]) => sightPair(n, q, accs, max));
  return {id, title:[en, nb], lesson, secs: qualities ? 8 : 4, sprint: qualities ? 15 : 30, modes:['learn','quiz','sprint','piano'],
    make(w, prev, mode) {
      const [n, q] = weighted(items, c => 'v' + c.join(), w, prev);
      let pair = null;
      while (!pair) {
        if (q) pair = sightPair(n, q, accs, max);
        else { const lo = randomRoot([0]), hi = {...lo, step: lo.step + n - 1}; if (onStaff([lo, hi])) pair = [lo, hi]; }
      }
      const [lo, hi] = pair;
      // Written together or one after the other. Seconds and unisons are clearer apart.
      const apart = n < 3 || Math.random() < .5, columns = apart ? [[lo], [hi]] : [pair];
      const ms = [midi(lo), midi(hi)];
      const question = {key:`v${n},${q}`, svg: o => staffSVG(columns, {...o, spread: apart}), answerName: `${intervalName(n, q)} (${name(lo)}–${name(hi)})`,
        sound: () => playSeq(apart ? seqEvents(ms, .6) : together(ms))};
      if (mode === 'piano') return {...question, input:{kind:'piano', count: new Set(ms).size, anyOrder:true}, correct: [...new Set(ms)]};
      const numberGroup = {label: L('Interval','Intervall'), cols: numbers.length > 6 ? 4 : numbers.length, options: numbers.map(x => opt(x, intervalName(x)))};
      if (!q) return {...question, input:{kind:'choice', cols: numberGroup.cols, options: numberGroup.options}, correct: String(n)};
      const qualityGroup = {label: L('Quality','Kvalitet'), cols:2, options: Object.keys(QUALITIES).filter(x => items.some(i => i[1] === x)).map(x => opt(x, L(...QUALITIES[x])))};
      return {...question, input:{kind:'multi', groups:[numberGroup, qualityGroup]}, correct: `${n}|${q}`};
    }};
}

// ---------- 4. Intervals by ear ----------
function intervalLevel(id, en, nb, set, how, lesson) {
  const play = (lo, hi) => how === 'together' ? playSeq(together([lo, hi])) : playSeq(seqEvents(how === 'down' ? [hi, lo] : [lo, hi], .8));
  return {id, title:[en, nb], lesson, ear:true, modes:['learn','quiz'],
    example: () => playSeq(set.flatMap(k => [...seqEvents([60, 60 + INTERVALS[k][1]], .6), {m:[], d:.6}])),
    make(w, prev) {
      const k = weighted(set, x => id + x, w, prev);
      const lo = spell(int(52, 67), Math.random() < .5), hi = above(lo, INTERVALS[k][0], INTERVALS[k][1]) || spell(midi(lo) + INTERVALS[k][1]);
      lo.clef = hi.clef = clefFor(lo.step);
      return {key: id + k, sound: () => play(midi(lo), midi(hi)), answerName: L(INTERVALS[k][2], INTERVALS[k][3]),
        revealSvg: o => staffSVG(how === 'together' ? [[lo, hi]] : how === 'down' ? [[hi], [lo]] : [[lo], [hi]], o),
        input:{kind:'choice', cols:2, options: Object.keys(INTERVALS).filter(x => set.includes(x)).map(x => opt(x, L(INTERVALS[x][2], INTERVALS[x][3])))}, correct: k};
    }};
}

// ---------- 5. Chords by ear ----------
function earChordLevel(id, en, nb, types, inversions, lesson) {
  const combos = types.flatMap(t => inversions.map(i => [t, i]));
  return {id, title:[en, nb], lesson, ear:true, modes:['learn','quiz'],
    example: () => playSeq(combos.flatMap(([t, i]) => [{m: chord({step:28, acc:0, clef:'t'}, t, i).map(midi), d:1.2}])),
    make(w, prev) {
      const [type, inv] = weighted(combos, c => id + c.join(), w, prev);
      let notes;
      do { const step = int(24, 31); notes = chord({step, acc:0, clef: clefFor(step)}, type, inv); } while (!notes);
      const ms = notes.map(midi);
      const q = {key:`${id}${type},${inv}`, sound: () => playSeq([...seqEvents(ms, .35), ...together(ms)]),
        answerName: `${chordName(type)}${inv ? ', ' + L(...INVERSIONS[inv]) : ''}`, revealSvg: o => staffSVG([notes], o)};
      const typeGroup = {label:T('type'), cols:2, options: types.map(t => opt(t, chordName(t)))};
      if (inversions.length === 1) return {...q, input:{kind:'choice', cols:2, options: typeGroup.options}, correct: type};
      return {...q, input:{kind:'multi', groups:[typeGroup, {label:T('inv'), cols:2, options: inversions.map(i => opt(i, L(...INVERSIONS[i])))}]}, correct: `${type}|${inv}`};
    }};
}

// ---------- 6. Gehör: place in the scale ----------
const DEGREE_SEMIS = {major:[0,2,4,5,7,9,11], minor:[0,2,3,5,7,8,10]};
const CHROMATIC = {1:'♭2', 3:'♭3', 6:'♯4', 8:'♭6', 10:'♭7'};
function cadence(tonic, minor) {
  const t = minor ? 3 : 4, s = minor ? 8 : 9;
  return [[0,t,7],[0,5,s],[-1,2,7],[0,t,7]].map((c, i) => ({m:[tonic - 12 + (i === 2 ? -5 : i === 1 ? -7 : 0), ...c.map(x => tonic + x)], d: i === 3 ? 1.1 : .6}));
}
function degreeOptions(semis) {
  return semis.map(s => {
    const i = DEGREE_SEMIS.major.indexOf(s);
    if (CHROMATIC[s]) return opt(s, CHROMATIC[s]);
    const d = i >= 0 ? i : DEGREE_SEMIS.minor.indexOf(s);
    return opt(s, String(d + 1), L(...DEGREES[d]));
  });
}
function degreeLevel(id, en, nb, semis, minor, length, lesson) {
  return {id, title:[en, nb], lesson, ear:true, short: length > 1, modes:['learn','quiz'],
    example: () => playSeq([...cadence(60, minor), {m:[], d:.5}, ...seqEvents(semis.map(s => 60 + s), .6)]),
    make(w, prev) {
      const tonic = int(55, 66);
      const seq = [weighted(semis, s => id + s, w, prev)];
      while (seq.length < length) {
        const i = semis.indexOf(seq[seq.length - 1]);
        seq.push(semis[Math.max(0, Math.min(semis.length - 1, i + rand([-2,-1,1,2])))]);
      }
      const options = degreeOptions(semis), label = s => options.find(o => o.v === String(s)).label;
      const q = {key: id + seq[0], sound: () => playSeq([...cadence(tonic, minor), {m:[], d:.45}, ...seqEvents(seq.map(s => tonic + s), length > 1 ? .55 : 1)]),
        replayShort: () => playSeq(seqEvents(seq.map(s => tonic + s), length > 1 ? .55 : 1)), answerName: seq.map(label).join(' ')};
      return length === 1 ? {...q, input:{kind:'choice', cols: Math.min(4, semis.length), options}, correct: String(seq[0])}
        : {...q, input:{kind:'seq', length, cols:4, options}, correct: seq.map(String)};
    }};
}

// ---------- 7. Rhythm ----------
// Each cell fills whole beats. A negative length is a rest.
function rhythmLevel(id, en, nb, meter, cells, lesson) {
  return {id, title:[en, nb], lesson, short:true, modes:['learn','quiz'],
    make() {
      let items = [];
      for (let bar = 0; bar < 2; bar++) {
        let left = meter;
        while (left > 0) {
          const fit = cells.filter(c => c.reduce((a, d) => a + Math.abs(d), 0) <= left);
          const cell = !items.length ? fit.find(c => c[0] > 0) : rand(fit);
          cell.forEach(d => items.push({d: Math.abs(d), rest: d < 0}));
          left -= cell.reduce((a, d) => a + Math.abs(d), 0);
        }
      }
      return {key: id, svg: (o, marks) => rhythmSVG(items, meter, marks), input:{kind:'tap', items, meter, bpm:72}, answerName: ''};
    }};
}

// ---------- 8. Melodic dictation and 10. Sight-singing ----------
function melody(length, maxLeap, range) {
  const out = [0];
  while (out.length < length) {
    const i = out[out.length - 1] + rand([...Array(maxLeap * 2 + 1).keys()].map(x => x - maxLeap).filter(x => x));
    if (i >= 0 && i <= range) out.push(i);
  }
  return out;
}
const scaleNotes = idx => idx.map(i => ({step: 28 + i, acc:0, clef:'t'}));
function dictationLevel(id, en, nb, length, leap, range, lesson) {
  return {id, title:[en, nb], lesson, ear:true, short:true, modes:['learn','quiz'],
    make() {
      const notes = scaleNotes(melody(length, leap, range)), ms = notes.map(midi);
      return {key: id, sound: () => playSeq(seqEvents(ms, .65)), answerName: notes.map(name).join(' '),
        revealSvg: o => staffSVG(notes.map(n => [n]), {...o, stem:true}),
        svg: o => staffSVG([[notes[0]], ...Array(length - 1).fill([])], {...o, stem:true}),
        input:{kind:'piano', count: length - 1}, correct: ms.slice(1)};
    }};
}
function singLevel(id, en, nb, length, leap, range, lesson) {
  return {id, title:[en, nb], lesson, short:true, modes:['learn','quiz'],
    make() {
      const notes = scaleNotes(melody(length, leap, range));
      return {key: id, svg: o => staffSVG(notes.map(n => [n]), {...o, stem:true}), answerName: notes.map(name).join(' '),
        input:{kind:'self', first: () => tone(midi(notes[0])), all: () => playSeq(seqEvents(notes.map(midi), .65))}};
    }};
}

// ---------- 9. Chord progressions ----------
const HARMONY = { // chord tones as semitones above the tonic, bass first
  major:{I:[0,4,7], ii:[2,5,9], iii:[4,7,11], IV:[5,9,12], V:[7,11,14], V7:[7,11,14,17], vi:[9,12,16]},
  minor:{i:[0,3,7], iv:[5,8,12], v:[7,10,14], V:[7,11,14], VI:[8,12,15], III:[3,7,10], VII:[10,14,17]}
};
function progressionLevel(id, en, nb, mode, chords, length, lesson) {
  const table = HARMONY[mode], home = mode === 'major' ? 'I' : 'i';
  const voice = (tonic, k) => {
    const root = table[k][0];
    const upper = table[k].map(s => { let m = tonic + s; while (m >= tonic + 12) m -= 12; while (m < tonic - 1) m += 12; return m; });
    return [tonic - 24 + root + (root > 7 ? 0 : 12), ...upper.sort((a, b) => a - b)];
  };
  return {id, title:[en, nb], lesson, ear:true, short:true, modes:['learn','quiz'],
    example: () => playSeq([home, ...chords.filter(c => c !== home), home].map(k => ({m: voice(60, k), d:1}))),
    make() {
      const tonic = int(57, 65), seq = [home];
      while (seq.length < length) seq.push(rand(chords.filter(c => c !== seq[seq.length - 1])));
      return {key: id, sound: () => playSeq(seq.map(k => ({m: voice(tonic, k), d:1.1}))), answerName: seq.join(' – '),
        input:{kind:'seq', length: length - 1, cols:4, given: home, options: chords.map(c => opt(c, c))}, correct: seq.slice(1)};
    }};
}

// ---------- 11. Perfect pitch ----------
function pitchLevel(id, en, nb, pcs, octaves, lesson) {
  return {id, title:[en, nb], lesson, ear:true, modes:['learn','quiz'],
    example: () => playSeq(seqEvents(pcs.map(p => 60 + p), .9)),
    make(w, prev) {
      const pc = weighted(pcs, p => id + p, w, prev), m = 12 * (rand(octaves) + 1) + pc;
      const label = p => { const n = spell(60 + p); return name(n); };
      return {key: id + pc, sound: () => tone(m), answerName: label(pc), revealSvg: o => staffSVG([[spell(m)]], o),
        input:{kind:'choice', cols: Math.min(6, pcs.length), options: pcs.map(p => opt(p, label(p)))}, correct: String(pc)};
    }};
}

const TRACKS = [
  {title:['Note reading','Notelesing'], levels:[
    noteLevel('t1','Treble: middle C to G','G-nøkkel: enstrøken C til G', span('t',28,32), ['Middle C sits on a short line below the treble staff. Each step up, line to space to line, is the next letter.','Enstrøken C står på en kort hjelpelinje under G-systemet. Hvert trinn opp, linje til mellomrom, er neste bokstav.']),
    noteLevel('t2','Treble: the lines','G-nøkkel: linjene', span('t',30,38,2), ['From the bottom the lines are E, G, B (H), D, F. The clef curls around the G line.','Nedenfra er linjene E, G, H, D, F. Nøkkelen snor seg rundt G-linjen.']),
    noteLevel('t3','Treble: the spaces','G-nøkkel: mellomrommene', span('t',31,37,2), ['From the bottom the spaces spell F, A, C, E.','Nedenfra staver mellomrommene F, A, C, E.']),
    noteLevel('t4','Treble: whole staff','G-nøkkel: hele systemet', span('t',28,39), ['Lines and spaces together. Use G on the second line as your landmark.','Linjer og mellomrom sammen. Bruk G på andre linje som holdepunkt.']),
    noteLevel('b1','Bass: F to middle C','F-nøkkel: F til enstrøken C', span('b',24,28), ['The two dots of the bass clef surround the F line. Middle C sits on a short line above the staff.','De to prikkene i F-nøkkelen omslutter F-linjen. Enstrøken C står på en hjelpelinje over systemet.']),
    noteLevel('b2','Bass: the lines','F-nøkkel: linjene', span('b',18,26,2), ['From the bottom the lines are G, B (H), D, F, A.','Nedenfra er linjene G, H, D, F, A.']),
    noteLevel('b3','Bass: the spaces','F-nøkkel: mellomrommene', span('b',19,25,2), ['From the bottom the spaces are A, C, E, G.','Nedenfra er mellomrommene A, C, E, G.']),
    noteLevel('b4','Bass: whole staff','F-nøkkel: hele systemet', span('b',16,28), ['Lines and spaces together, with F on the fourth line as your landmark.','Linjer og mellomrom sammen, med F på fjerde linje som holdepunkt.']),
    noteLevel('g1','Grand staff','Klaversystemet', grand, ['Both staves at once. Middle C is the hinge between them.','Begge systemene samtidig. Enstrøken C er hengslet mellom dem.']),
    noteLevel('g2','Ledger lines','Hjelpelinjer', [...span('b',14,17), ...span('b',27,30), ...span('t',26,29), ...span('t',39,42)], ['Short extra lines continue the staff. Count on from the nearest note you know.','Korte ekstra linjer forlenger systemet. Tell videre fra nærmeste tone du kan.']),
    noteLevel('g3','Sharps and flats','Kryss og b-er', altered, ['A sharp raises a note one key, a flat lowers it one key.','Et kryss hever tonen én tangent, en b senker den én tangent.']),
    keyedNotes]},
  {title:['Key signatures and scales','Faste fortegn og skalaer'], levels:[
    keyLevel('ks1','Sharp keys','Kryssetonearter', [0,1,2,3,4,5,6,7], false, ['Sharps arrive in the order F C G D A E B. The major key is one step above the last sharp.','Kryssene kommer i rekkefølgen F C G D A E H. Durtonearten ligger ett trinn over siste kryss.']),
    keyLevel('ks2','Flat keys','B-tonearter', [0,-1,-2,-3,-4,-5,-6,-7], false, ['Flats arrive in the order B E A D G C F. The second-to-last flat names the major key. One flat is F major.','B-ene kommer i rekkefølgen H E A D G C F. Nest siste b gir navnet på durtonearten. Én b er F-dur.']),
    keyLevel('ks3','Minor keys','Molltonearter', [-4,-3,-2,-1,0,1,2,3,4], true, ['The relative minor starts a minor third below the major tonic and shares its signature.','Parallell moll begynner en liten ters under grunntonen i dur og har samme fortegn.']),
    scaleLevel]},
  {title:['Intervals by sight','Intervaller på noter'], levels:[
    sightIntervalLevel('v1','Unison to fifth','Prim til kvint', upTo(5), null, [0], 0, ['Count both notes and every line and space between. Line to the next line is a third.','Tell begge tonene og alle linjer og mellomrom imellom. Linje til neste linje er en ters.']),
    sightIntervalLevel('v2','Up to the octave','Opp til oktaven', upTo(8), null, [0], 0, ['Odd numbers go line to line or space to space. Even numbers go line to space.','Oddetall går linje til linje eller mellomrom til mellomrom. Partall går linje til mellomrom.']),
    sightIntervalLevel('v3','Up to the twelfth','Opp til duodesim', upTo(12), null, [0], 0, ['Beyond the octave: a ninth is an octave plus a second.','Over oktaven: en none er en oktav pluss en sekund.']),
    sightIntervalLevel('v4','Quality, natural notes','Kvalitet med stamtoner', upTo(8), ['d','m','P','M','A'], [0], 0, ['Unisons, fourths, fifths and octaves are perfect; the others are major or minor. F to B is augmented, B to F diminished.','Prim, kvart, kvint og oktav er rene; de andre store eller små. F til H er forstørret, H til F forminsket.']),
    sightIntervalLevel('v5','With sharps and flats','Med kryss og b-er', upTo(8), ['m','P','M'], [-1,0,1], 2, ['Name the number first, then count semitones.','Finn tallet først, tell så halvtoner.']),
    sightIntervalLevel('v6','Augmented and diminished','Forstørret og forminsket', upTo(8), ['d','m','P','M','A'], [-1,0,1], 2, ['One semitone more than major or perfect is augmented. One less than minor or perfect is diminished. An augmented fourth and a diminished fifth sound alike but are spelled differently.','En halvtone mer enn stor eller ren er forstørret. En mindre enn liten eller ren er forminsket. Forstørret kvart og forminsket kvint klinger likt, men skrives ulikt.']),
    sightIntervalLevel('v7','Ninths to twelfths','None til duodesim', [9,10,11,12], ['d','m','P','M','A'], [-1,0,1], 2, ['Take away an octave: 9 is like 2, 10 like 3, 11 like 4, 12 like 5.','Trekk fra en oktav: 9 er som 2, 10 som 3, 11 som 4, 12 som 5.']),
    sightIntervalLevel('v8','Every interval','Alle intervaller', upTo(12), Object.keys(QUALITIES), [-2,-1,-1,0,0,0,1,1,2], 2, ['Unison to twelfth, including double sharps, double flats and doubly augmented or diminished.','Prim til duodesim, med dobbeltkryss, dobbelt-b og dobbelt forstørrede og forminskede.'])]},
  {title:['Chords by sight','Akkorder på noter'], levels:[
    chordLevel('c1','Major and minor','Dur og moll', ['maj','min'], [0], ['A triad stacks two thirds. In major the lower third is large (4 keys), in minor it is small (3 keys).','En treklang er to terser oppå hverandre. I dur er den nederste stor (4 tangenter), i moll liten (3).']),
    chordLevel('c2','Diminished and augmented','Forminsket og forstørret', ['maj','min','dim','aug'], [0], ['Diminished is two small thirds, augmented two large ones.','Forminsket er to små terser, forstørret to store.']),
    chordLevel('c3','1st inversion','1. omvending', ['maj','min'], [0,1], ['In 1st inversion the third is lowest and there is a fourth at the top. The root is the upper note of that fourth.','I 1. omvending ligger tersen nederst, og det er en kvart øverst. Grunntonen er øverste tone i kvarten.']),
    chordLevel('c4','2nd inversion','2. omvending', ['maj','min'], [0,1,2], ['In 2nd inversion the fifth is lowest and the fourth is at the bottom. The root is the middle note.','I 2. omvending ligger kvinten nederst, og kvarten er nederst. Grunntonen er den midterste.']),
    chordLevel('c5','Seventh chords','Firklanger', ['maj7','dom7','min7','hdim7','dim7'], [0], ['A third added on top of a triad gives a seventh chord.','En ters til oppå treklangen gir en firklang.']),
    chordLevel('c6','Seventh chord inversions','Omvendte firklanger', ['maj7','dom7','min7'], [0,1,2,3], ['Look for two neighbouring notes: the upper one is the root.','Se etter to nabotoner: den øverste er grunntonen.']),
    chordLevel('c7','Ninth chords','Noneakkorder', ['maj9','dom9','min9'], [0], ['One more third on a seventh chord gives a ninth chord.','Enda en ters på en firklang gir en noneakkord.']),
    chordLevel('c8','Suspended and rarer chords','Sus og sjeldnere akkorder', ['sus2','sus4','sus7','mmaj7','augmaj7','dom11'], [0], ['A suspended chord replaces the third with a second or a fourth.','En sus-akkord bytter ut tersen med en sekund eller kvart.']),
    chordLevel('c9','Ninth chord inversions','Omvendte noneakkorder', ['maj9','dom9','min9'], [0,1,2,3], ['Find the cluster, then rebuild the stack of thirds.','Finn nabotonene, og bygg opp tersstabelen igjen.']),
    chordLevel('c10','Open position','Spredt leie', ['maj','min','dim','aug'], [0,1,2], ['The notes are spread over more than an octave. Stack them back in thirds to name the chord.','Tonene er spredt over mer enn en oktav. Still dem opp i terser igjen for å navngi akkorden.'], true),
    chordLevel('c11','Everything','Alt sammen', Object.keys(CHORDS), [0,1,2,3], ['Every chord type and inversion, on either staff.','Alle akkordtyper og omvendinger, i begge systemer.'])]},
  {title:['Intervals by ear','Intervaller på gehør'], levels:[
    intervalLevel('i1','Octave, fifth, minor second','Oktav, kvint, liten sekund', ['m2','P5','P8'], 'up', ['Three very different sounds: the octave blends, the fifth is open, the minor second is tense and close.','Tre svært ulike klanger: oktaven smelter sammen, kvinten er åpen, liten sekund er trang og spent.']),
    intervalLevel('i2','Add major third and fourth','Med stor ters og kvart', ['m2','M3','P4','P5','P8'], 'up', ['The major third sounds bright. The fourth is how many anthems and calls begin.','Stor ters klinger lyst. Kvarten er slik mange signaler begynner.']),
    intervalLevel('i3','Add seconds, thirds, sixth','Med sekunder, terser, sekst', ['m2','M2','m3','M3','P4','P5','M6','P8'], 'up', ['Compare minor with major: the minor third is darker.','Sammenlign liten og stor: liten ters er mørkere.']),
    intervalLevel('i4','All twelve, rising','Alle tolv, stigende', Object.keys(INTERVALS), 'up', ['Every interval within the octave.','Alle intervaller innenfor oktaven.']),
    intervalLevel('i5','All twelve, falling','Alle tolv, fallende', Object.keys(INTERVALS), 'down', ['The same intervals, higher note first.','De samme intervallene, øverste tone først.']),
    intervalLevel('i6','All twelve, together','Alle tolv, samtidig', Object.keys(INTERVALS), 'together', ['Both notes at once. Try to hear the two pitches separately.','Begge tonene samtidig. Prøv å høre dem hver for seg.'])]},
  {title:['Chords by ear','Akkorder på gehør'], levels:[
    earChordLevel('e1','Major or minor','Dur eller moll', ['maj','min'], [0], ['Each chord is broken, then struck together. Listen to the colour of the third.','Akkorden spilles brutt og så samlet. Lytt til fargen i tersen.']),
    earChordLevel('e2','Diminished and augmented','Forminsket og forstørret', ['maj','min','dim','aug'], [0], ['Diminished sounds pinched, augmented sounds unsettled and wide.','Forminsket klinger sammenpresset, forstørret svevende og vid.']),
    earChordLevel('e3','Seventh chords','Firklanger', ['maj7','dom7','min7','hdim7','dim7'], [0], ['Listen first to the triad, then to the top note.','Lytt først til treklangen, så til topptonen.']),
    earChordLevel('e4','Inversions','Omvendinger', ['maj','min'], [0,1,2], ['Listen to the lowest note: is it the root, the third or the fifth?','Lytt til den nederste tonen: er den grunntone, ters eller kvint?'])]},
  {title:['Gehör: notes in a scale','Gehør: toner i skalaen'], levels:[
    degreeLevel('d1','1, 3 and 5','1, 3 og 5', [0,4,7], false, 1, ['A short cadence sets the key, then one note sounds. 1 is home, 3 is sweet, 5 is open.','En kort kadens setter tonearten, så klinger én tone. 1 er hjemme, 3 er mild, 5 er åpen.']),
    degreeLevel('d2','The whole major scale','Hele durskalaen', DEGREE_SEMIS.major, false, 1, ['Hear where the note wants to go: 7 pulls up to 1, 4 leans down to 3.','Hør hvor tonen vil: 7 trekker opp mot 1, 4 lener seg ned mot 3.']),
    degreeLevel('d3','Minor scale','Mollskalaen', DEGREE_SEMIS.minor, true, 1, ['The same seven places in a minor key.','De samme sju plassene i moll.']),
    degreeLevel('d4','All twelve notes','Alle tolv toner', [0,1,2,3,4,5,6,7,8,9,10,11], false, 1, ['Notes outside the scale are named by the step they bend: ♭2, ♭3, ♯4, ♭6, ♭7.','Toner utenfor skalaen har navn etter trinnet de bøyer: ♭2, ♭3, ♯4, ♭6, ♭7.']),
    degreeLevel('d5','Short melodies','Korte melodier', DEGREE_SEMIS.major, false, 4, ['Four notes after the cadence. Tap their places in order.','Fire toner etter kadensen. Trykk plassene i rekkefølge.'])]},
  {title:['Rhythm','Rytme'], levels:[
    rhythmLevel('r1','Quarters and halves','Firedeler og halvnoter', 4, [[1],[1],[2]], ['A quarter note lasts one beat, a half note two. Tap once where each note begins.','En firedel varer ett slag, en halvnote to. Tapp én gang der hver note begynner.']),
    rhythmLevel('r2','Eighths','Åttedeler', 4, [[1],[.5,.5],[2]], ['Two eighths share one beat: say “one and”.','To åttedeler deler ett slag: si «en og».']),
    rhythmLevel('r3','Rests','Pauser', 4, [[1],[.5,.5],[-1],[2]], ['A rest takes time but gets no tap.','En pause tar tid, men skal ikke tappes.']),
    rhythmLevel('r4','Dotted notes','Punkterte noter', 4, [[1],[1.5,.5],[.5,.5],[2]], ['A dot adds half the value again.','Et punktum legger til halve verdien.']),
    rhythmLevel('r5','Sixteenths','Sekstendedeler', 4, [[1],[.5,.5],[.25,.25,.25,.25],[.5,.25,.25]], ['Four sixteenths share one beat.','Fire sekstendedeler deler ett slag.']),
    rhythmLevel('r6','Three-four time','Tre fjerdedels takt', 3, [[1],[.5,.5],[2],[1.5,.5]], ['Three beats in each bar: strong, weak, weak.','Tre slag i hver takt: tung, lett, lett.'])]},
  {title:['Melodic dictation','Melodidiktat'], levels:[
    dictationLevel('m1','Three notes by step','Tre toner trinnvis', 3, 1, 4, ['The first note is shown. Play the rest on the piano.','Første tone vises. Spill resten på pianoet.']),
    dictationLevel('m2','Five notes','Fem toner', 5, 2, 4, ['Steps and small skips within C to G.','Trinn og små sprang fra C til G.']),
    dictationLevel('m3','Across the octave','Gjennom oktaven', 6, 3, 7, ['Longer lines with wider skips. Hold the shape in your head before you play.','Lengre linjer med større sprang. Hold formen i hodet før du spiller.'])]},
  {title:['Chord progressions','Akkordrekker'], levels:[
    progressionLevel('p1','I, IV and V','I, IV og V', 'major', ['I','IV','V'], 4, ['Every example starts on I, the home chord. Name the chords that follow.','Hvert eksempel begynner på I, hjemakkorden. Navngi akkordene som følger.']),
    progressionLevel('p2','Add vi and ii','Med vi og ii', 'major', ['I','ii','IV','V','vi'], 4, ['vi and ii are the minor chords of the major key.','vi og ii er mollakkordene i durtonearten.']),
    progressionLevel('p3','Add iii and V7','Med iii og V7', 'major', ['I','ii','iii','IV','V','V7','vi'], 5, ['V7 pulls harder towards home than V.','V7 trekker sterkere hjem enn V.']),
    progressionLevel('p4','Minor keys','Molltonearter', 'minor', ['i','III','iv','v','V','VI','VII'], 4, ['In minor, v is soft and V has the leading note.','I moll er v myk, mens V har ledetonen.'])]},
  {title:['Sight-singing','Prima vista-sang'], levels:[
    singLevel('s1','Steps','Trinnvis', 4, 1, 4, ['Hear the first note, sing the line, then compare. You are the judge.','Hør første tone, syng linjen, og sammenlign. Du er dommeren.']),
    singLevel('s2','Skips','Sprang', 5, 2, 4, ['Think of the notes you skip over.','Tenk på tonene du hopper over.']),
    singLevel('s3','Wider range','Større omfang', 6, 3, 7, ['A whole octave. Keep the home note in your ear.','En hel oktav. Behold grunntonen i øret.'])]},
  {title:['Perfect pitch (optional)','Absolutt gehør (valgfritt)'], levels:[
    pitchLevel('a1','C or F sharp','C eller Fiss', [0,6], [4], ['One note, no reference. Adults rarely develop this fully, so treat it as an experiment.','Én tone uten referanse. Voksne utvikler sjelden dette fullt ut, så se på det som et forsøk.']),
    pitchLevel('a2','C, E and G sharp','C, E og Giss', [0,4,8], [4], ['Three notes far apart.','Tre toner langt fra hverandre.']),
    pitchLevel('a3','The white keys','De hvite tangentene', [0,2,4,5,7,9,11], [4], ['All seven natural notes.','Alle sju stamtoner.']),
    pitchLevel('a4','All twelve, any octave','Alle tolv, alle oktaver', [0,1,2,3,4,5,6,7,8,9,10,11], [3,4,5], ['Every note, in three octaves.','Alle toner i tre oktaver.'])]}
];
const LEVELS = TRACKS.flatMap(t => t.levels);

// Learning order, one chart per track (same order as TRACKS). rows: top to bottom, null keeps a column empty.
// Edges "a>b": a is learnt before b. Nothing is locked.
const FLOWS = [
  {rows:[['t1'],['t2','t3'],['t4'],['b1'],['b2','b3'],['b4'],['g1'],['g2','g3'],[null,'g4']], edges:'t1>t2 t1>t3 t2>t4 t3>t4 t4>b1 b1>b2 b1>b3 b2>b4 b3>b4 b4>g1 g1>g2 g1>g3 g3>g4'},
  {rows:[['ks1','ks2'],['ks3'],['sc1']], edges:'ks1>ks3 ks2>ks3 ks3>sc1'},
  {rows:[['v1'],['v2'],['v3','v4'],[null,'v5'],[null,'v6'],['v7',null],['v8']], edges:'v1>v2 v2>v3 v2>v4 v4>v5 v5>v6 v3>v7 v6>v7 v7>v8'},
  {rows:[['c1'],['c2','c3'],['c5','c4'],['c6','c7','c10'],['c8','c9',null],['c11']], edges:'c1>c2 c1>c3 c2>c5 c3>c4 c5>c6 c5>c7 c4>c10 c6>c8 c7>c9 c8>c11 c9>c11 c10>c11'},
  {rows:[['i1'],['i2'],['i3'],['i4'],['i5','i6']], edges:'i1>i2 i2>i3 i3>i4 i4>i5 i4>i6'},
  {rows:[['e1'],['e2','e4'],['e3',null]], edges:'e1>e2 e1>e4 e2>e3'},
  {rows:[['d1'],['d2'],['d3','d4','d5']], edges:'d1>d2 d2>d3 d2>d4 d2>d5'},
  {rows:[['r1'],['r2','r6'],['r3','r4','r5']], edges:'r1>r2 r1>r6 r2>r3 r2>r4 r2>r5'},
  {rows:[['m1'],['m2'],['m3']], edges:'m1>m2 m2>m3'},
  {rows:[['p1'],['p2'],['p3','p4']], edges:'p1>p2 p2>p3 p2>p4'},
  {rows:[['s1'],['s2'],['s3']], edges:'s1>s2 s2>s3'},
  {rows:[['a1'],['a2'],['a3'],['a4']], edges:'a1>a2 a2>a3 a3>a4'}
];
// The map of all areas; numbers are positions in TRACKS.
const MAP = {rows:[[0,4,7],[1,5,6],[2,9,8],[3,10,11]], edges:'0>1 1>2 2>3 4>5 5>9 4>6 6>8 8>10 8>11'};
