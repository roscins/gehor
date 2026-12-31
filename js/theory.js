// A note is {step, acc, clef}. step = octave*7 + letter (C=0), so middle C is 28.
const LETTERS = 'CDEFGAB';
const SEMI = [0,2,4,5,7,9,11];
let NAMES = 'int'; // 'int' = C…B, 'de' = C…H
const midi = n => 12 * (Math.floor(n.step / 7) + 1) + SEMI[n.step % 7] + n.acc;

function noteName(letter, acc) {
  if (NAMES !== 'de') return LETTERS[letter] + ({'-2':'𝄫','-1':'♭',0:'',1:'♯',2:'𝄪'})[acc];
  if (Math.abs(acc) === 2) { const one = noteName(letter, acc / 2); return one + (acc > 0 ? 'iss' : letter === 6 ? 'b' : 'ess'); }
  const n = letter === 6 ? 'H' : LETTERS[letter];
  if (!acc) return n;
  if (acc > 0) return n + 'iss';
  if (letter === 6) return 'B';
  return letter === 2 ? 'Ess' : letter === 5 ? 'Ass' : n + 'ess';
}
const name = n => noteName(n.step % 7, n.acc);
const fullName = n => name(n) + Math.floor(n.step / 7);
const clefFor = step => step >= 28 ? 't' : 'b';

// The note `letters` steps and `semis` semitones above root; null if it needs more than a double sharp or flat.
function above(root, letters, semis) {
  const step = root.step + letters;
  const acc = midi(root) + semis - midi({step, acc:0});
  return Math.abs(acc) <= 2 ? {step, acc, clef: root.clef} : null;
}

const rand = a => a[Math.floor(Math.random() * a.length)];
const int = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = int(0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// Spelled note for a midi number, preferring sharps or flats for black keys.
function spell(m, flats) {
  const pc = m % 12, oct = Math.floor(m / 12) - 1;
  let l = SEMI.indexOf(pc), acc = 0;
  if (l < 0) { acc = flats ? -1 : 1; l = SEMI.indexOf(pc - acc); }
  const step = oct * 7 + l;
  return {step, acc, clef: clefFor(step)};
}

// [letter steps, semitones]
const INTERVALS = {
  m2:[1,1,'minor second','liten sekund'], M2:[1,2,'major second','stor sekund'], m3:[2,3,'minor third','liten ters'], M3:[2,4,'major third','stor ters'],
  P4:[3,5,'perfect fourth','ren kvart'], TT:[3,6,'tritone','tritonus'], P5:[4,7,'perfect fifth','ren kvint'], m6:[5,8,'minor sixth','liten sekst'],
  M6:[5,9,'major sixth','stor sekst'], m7:[6,10,'minor seventh','liten septim'], M7:[6,11,'major seventh','stor septim'], P8:[7,12,'octave','oktav']
};
const CHORDS = {
  maj:[[[2,4],[4,7]],'major','dur'], min:[[[2,3],[4,7]],'minor','moll'], dim:[[[2,3],[4,6]],'diminished','forminsket'], aug:[[[2,4],[4,8]],'augmented','forstørret'],
  maj7:[[[2,4],[4,7],[6,11]],'major 7th','stor septim (maj7)'], dom7:[[[2,4],[4,7],[6,10]],'dominant 7th','dominantseptim'], min7:[[[2,3],[4,7],[6,10]],'minor 7th','mollseptim'],
  hdim7:[[[2,3],[4,6],[6,10]],'half-diminished','halvforminsket'], dim7:[[[2,3],[4,6],[6,9]],'diminished 7th','forminsket septim'],
  sus2:[[[1,2],[4,7]],'sus2','sus2'], sus4:[[[3,5],[4,7]],'sus4','sus4'],
  mmaj7:[[[2,3],[4,7],[6,11]],'minor-major 7th','moll med stor septim'], augmaj7:[[[2,4],[4,8],[6,11]],'augmented major 7th','forstørret med stor septim'],
  sus7:[[[3,5],[4,7],[6,10]],'7sus4','7sus4'], dom11:[[[2,4],[4,7],[6,10],[8,14],[10,17]],'dominant 11th','dominant-undesim'],
  maj9:[[[2,4],[4,7],[6,11],[8,14]],'major 9th','maj9'], dom9:[[[2,4],[4,7],[6,10],[8,14]],'dominant 9th','dominantnone'], min9:[[[2,3],[4,7],[6,10],[8,14]],'minor 9th','moll9']
};
const chordName = k => L(CHORDS[k][1], CHORDS[k][2]);
const INVERSIONS = [['root position','grunnstilling'],['1st inversion','1. omvending'],['2nd inversion','2. omvending'],['3rd inversion','3. omvending'], ['4th inversion','4. omvending']];

function chord(root, type, inversion = 0) {
  const notes = [root, ...CHORDS[type][0].map(([l, s]) => above(root, l, s))];
  if (notes.includes(null)) return null;
  for (let i = 0; i < inversion; i++) { const n = notes.shift(); notes.push({...n, step: n.step + 7}); }
  return notes;
}

// Major keys by number of sharps (+) or flats (-): [letter, acc] of the tonic.
const MAJOR_KEYS = {'-7':[0,-1],'-6':[4,-1],'-5':[1,-1],'-4':[5,-1],'-3':[2,-1],'-2':[6,-1],'-1':[3,0],0:[0,0],1:[4,0],2:[1,0],3:[5,0],4:[2,0],5:[6,0],6:[3,1],7:[0,1]};
function keyTonic(sig, minor) {
  const [l, a] = MAJOR_KEYS[sig];
  if (!minor) return [l, a];
  const t = above({step: 28 + l, acc: a}, 5, 9);
  return [t.step % 7, t.acc];
}
const keyName = (sig, minor) => {
  const n = noteName(...keyTonic(sig, minor));
  return L(`${n} ${minor ? 'minor' : 'major'}`, minor ? `${n.toLowerCase()}-moll` : `${n}-dur`);
};
// Accidental a key signature puts on a letter.
const keyAcc = (sig, letter) => sig > 0 ? ([3,0,4,1,5,2,6].slice(0, sig).includes(letter) ? 1 : 0) : ([6,2,5,1,4,0,3].slice(0, -sig).includes(letter) ? -1 : 0);

const SCALES = {
  major:[[0,2,4,5,7,9,11,12],'major','dur'], natural:[[0,2,3,5,7,8,10,12],'natural minor','ren moll'],
  harmonic:[[0,2,3,5,7,8,11,12],'harmonic minor','harmonisk moll'], melodic:[[0,2,3,5,7,9,11,12],'melodic minor (rising)','melodisk moll (oppover)']
};
const DEGREES = [['tonic','tonika'],['supertonic','supertonika'],['mediant','mediant'],['subdominant','subdominant'],['dominant','dominant'],['submediant','submediant'],['leading note','ledetone']];
