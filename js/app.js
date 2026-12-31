const KEY = 'gehor.v1';
// The single-file preview has no manifest and cannot download files.
const hosted = !!document.querySelector('link[rel=manifest]');
const $app = document.getElementById('app');
const norwegian = /^(nb|nn|no)/.test(navigator.language);
const fresh = () => ({app:'gehor', version:1, settings:{lang: norwegian ? 'nb' : 'en', names: norwegian ? 'de' : 'int', sound:true}, levels:{}, weights:{}});
const MODES = ['learn','quiz','sprint','piano'];

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// Accepts saved or imported data; returns null if it is not ours.
function clean(d) {
  if (!isObj(d) || d.app !== 'gehor') return null;
  const base = fresh(), s = isObj(d.settings) ? d.settings : {};
  if (s.lang === 'en' || s.lang === 'nb') base.settings.lang = s.lang;
  if (s.names === 'int' || s.names === 'de') base.settings.names = s.names;
  if (typeof s.sound === 'boolean') base.settings.sound = s.sound;
  for (const {id} of LEVELS) {
    const l = d.levels?.[id];
    if (isObj(l)) base.levels[id] = {...Object.fromEntries(MODES.map(m => [m, !!l[m]])), best: Number(l.best) || 0};
  }
  if (isObj(d.weights)) for (const [k, v] of Object.entries(d.weights))
    if (k !== '__proto__' && Number.isFinite(v)) base.weights[k] = Math.min(8, Math.max(1, v));
  return base;
}
let data = fresh();
try { data = clean(JSON.parse(localStorage.getItem(KEY))) || data; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
function applySettings() { LANG = data.settings.lang; NAMES = data.settings.names; SOUND = data.settings.sound; document.documentElement.lang = LANG; }
const title = l => L(...l.title);
const quizLength = l => l.short ? CONFIG.shortQuiz : CONFIG.quizLength;

let timers = [], session = null;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function screen(heading, body, back) {
  timers.forEach(clearTimeout); timers.forEach(clearInterval); timers = [];
  stopSound(); applySettings();
  $app.innerHTML = `<header>${back ? `<button id="back" class="back" aria-label="${T('back')}">‹</button>` : ''}<h1>${heading}</h1>${back ? '' : `<button id="gear">${T('settings')}</button>`}</header>${body}`;
  if (back) on('#back', back);
  window.scrollTo(0, 0);
}
const on = (sel, fn, root = $app) => root.querySelectorAll(sel).forEach(el => el.addEventListener('click', () => fn(el)));
const $ = id => document.getElementById(id);

// ---------- Menus ----------
const stars = (l, p = data.levels[l.id] || {}) => (p.quiz ? '★' : '☆') + (l.modes.includes('sprint') ? (p.sprint ? '★' : '☆') : '') + (p.piano ? ' ♪' : '');
const trackOf = l => TRACKS.findIndex(t => t.levels.includes(l));

// One line drawing per area, in TRACKS order.
const ICONS = [
  '<ellipse cx="17" cy="33" rx="7" ry="5" transform="rotate(-20 17 33)"/><path d="M23 31V9c2 6 12 7 10 17"/>',
  '<path d="M17 8v30M27 10v30M11 20l22-6M11 33l22-6"/>',
  '<ellipse cx="15" cy="33" rx="6" ry="4.5"/><ellipse cx="33" cy="15" rx="6" ry="4.5"/><path d="M19 28l10-9" stroke-dasharray="3 3"/>',
  '<ellipse cx="24" cy="12" rx="8" ry="5"/><ellipse cx="24" cy="24" rx="8" ry="5"/><ellipse cx="24" cy="36" rx="8" ry="5"/>',
  '<path d="M15 19c0-14 21-13 20 1 0 8-9 8-9 15 0 8-11 8-11 1M21 20c0-6 9-6 9 0"/>',
  '<path d="M7 24h3M14 16v16M20 9v30M26 15v18M32 20v8M38 24h3"/>',
  '<path d="M8 40h32M12 40v-8h6v-6h6v-6h6v-6h6v26"/><circle cx="33" cy="8" r="3"/>',
  '<path d="M6 26h9l4-14 8 26 5-17 3 5h7"/>',
  '<path d="M30 8l8 8-21 21-11 3 3-11zM26 12l8 8"/>',
  '<rect x="6" y="28" width="9" height="12" rx="2"/><rect x="19" y="19" width="9" height="21" rx="2"/><rect x="32" y="9" width="9" height="31" rx="2"/>',
  '<rect x="18" y="7" width="12" height="22" rx="6"/><path d="M12 23c0 16 24 16 24 0M24 35v7M17 42h14"/>',
  '<path d="M24 6l4 14 14 4-14 4-4 14-4-14-14-4 14-4z"/>'
];
const icon = i => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[i]}</svg>`;

// The front page is a stage of the future: a hologram score over a glass grand, and lit crystals for the areas.
function home() {
  session = null; applySettings();
  const next = LEVELS.find(l => !data.levels[l.id]?.quiz) || LEVELS[0];
  const pods = TRACKS.map((t, i) => {
    const done = t.levels.filter(l => data.levels[l.id]?.quiz).length;
    return `<button class="pod" data-track="${i}"><span class="orb" style="--p:${done / t.levels.length}">${icon(i)}</span><span class="podtitle">${L(...t.title)}</span><small>${done} / ${t.levels.length}</small></button>`;
  }).join('');
  let keys = '';
  for (let i = 0, whites = 0; i < 14; i++) {
    const step = 28 + i, m = midi({step, acc:0});
    keys += `<button class="white" data-key="${m}" aria-label="${fullName({step, acc:0})}"></button>`;
    whites++;
    if ([0,1,3,4,5].includes(step % 7) && i < 13) keys += `<button class="black" style="left:calc(${whites} * 100% / 14 - 3%)" data-key="${m + 1}" aria-label="${noteName(step % 7, 1)}"></button>`;
  }
  // The raised lid and the strings of a concert grand.
  const strings = Array.from({length: 33}, (_, i) => {
    const x = 26 + i * 9.6;
    return `<path d="M${x} 118L${x + 6} ${22 + 74 * (i / 33) ** 1.6}"/>`;
  }).join('');
  $app.innerHTML = '';
  screen('<img class="logo" src="icons/logo.svg" alt="">Gehör', `<section class="stage">
      <button class="holo" data-level="${next.id}"><span class="label">${T('next')}</span>
        <span class="piece">${title(next)}</span><span class="opus">${L(...TRACKS[trackOf(next)].title)}</span>
        ${staffSVG([[{step:28, acc:0, clef:'t'}], [{step:30, acc:0, clef:'t'}], [{step:32, acc:0, clef:'t'}]])}
        <span class="go">▶ ${T('tapStart')}</span></button>
      <div class="beam" aria-hidden="true"></div>
      <svg class="grand" viewBox="0 0 360 132" aria-hidden="true">
        <path class="body" d="M10 130V26Q12 6 48 6C120 4 150 20 182 48S262 70 312 78Q352 88 350 130Z"/>
        <g class="strings">${strings}</g>
        <ellipse class="lens" cx="180" cy="100" rx="22" ry="5"/>
      </svg>
      <div class="deck"><div class="keys">${keys}</div></div>
      <div class="floor" aria-hidden="true"></div>
    </section>
    <div class="pods">${pods}</div>
    <button class="mapbutton" id="map">✦ ${L('The whole path','Hele veien')}</button>
    <p class="credit">${L('Piano','Piano')}: Salamander Grand, Alexander Holm, CC BY 3.0</p>`);
  const gear = $('gear');
  gear.className = 'dial';
  gear.innerHTML = `<span class="knob"></span><span>${T('settings')}</span>`;
  on('#gear', settings);
  on('#map', mapMenu);
  on('[data-level]', el => levelMenu(LEVELS.find(l => l.id === el.dataset.level)));
  on('[data-track]', el => bookMenu(+el.dataset.track));
  on('[data-key]', el => { applySettings(); tone(+el.dataset.key); });
}

// ---------- Flowcharts ----------
const ROW = 118, NODE = 90; // px
// items: id -> {title, note, state, attrs}. Columns are as wide as the widest row.
function flowchart({rows, edges}, items) {
  const cols = Math.max(...rows.map(r => r.length)), pos = {};
  rows.forEach((row, y) => row.forEach((id, x) => {
    if (id !== null) pos[id] = {x: (x + .5 + (cols - row.length) / 2) * 100 / row.length * row.length / cols, y: y * ROW};
  }));
  const paths = edges.split(' ').map(e => {
    const [a, b] = e.split('>'), from = pos[a], to = pos[b], y1 = from.y + NODE, y2 = to.y;
    // Run straight down the parent's column, then turn in the gap just above the child.
    const turn = y2 - (ROW - NODE);
    const d = `M${from.x} ${y1}V${turn}C${from.x} ${turn + 18} ${to.x} ${y2 - 18} ${to.x} ${y2}`;
    const state = items[a].state === 'done' ? (items[b].state === 'done' ? 'done' : 'live') : '';
    return `<path class="${state}" d="${d}"/>`;
  }).join('');
  const nodes = Object.entries(pos).map(([id, p]) => {
    const it = items[id];
    return `<button class="node ${it.state}" style="left:${p.x}%;top:${p.y}px;width:calc(${100 / cols}% - 8px)" ${it.attrs}>
      <span class="nodetitle">${it.title}</span><small>${it.note}</small></button>`;
  }).join('');
  const height = (rows.length - 1) * ROW + NODE;
  return `<div class="flow cols${cols}" style="height:${height}px"><svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>${nodes}</div>
    <p class="legend"><span class="key done"></span>${L('Passed','Bestått')}<span class="key next"></span>${L('Next','Neste')}<span class="key ahead"></span>${L('Ahead','Senere')}</p>`;
}
// done: passed. next: everything leading to it is passed. ahead: not yet.
function states(edges, ids, isDone) {
  const before = edges.split(' ').map(e => e.split('>'));
  return Object.fromEntries(ids.map(id => [id, isDone(id) ? 'done' : before.filter(e => e[1] === String(id)).every(e => isDone(e[0])) ? 'next' : 'ahead']));
}
const passed = id => !!data.levels[id]?.quiz;
const STATE_NAME = () => ({done: L('Passed','Bestått'), next: L('Next','Neste'), ahead: L('Ahead','Senere')});

// An opened book: the chart of what to learn in one area.
function bookMenu(i) {
  session = null; applySettings();
  const t = TRACKS[i], flow = FLOWS[i], st = states(flow.edges, t.levels.map(l => l.id), passed);
  const items = Object.fromEntries(t.levels.map(l => [l.id, {title: title(l), note: stars(l), state: st[l.id],
    attrs: `data-level="${l.id}" aria-label="${title(l)}, ${STATE_NAME()[st[l.id]]}"`}]));
  screen(L(...t.title), `<div class="emblem">${icon(i)}</div>${flowchart(flow, items)}`, home);
  on('[data-level]', el => levelMenu(LEVELS.find(l => l.id === el.dataset.level)));
}

// How the areas feed into each other.
function mapMenu() {
  session = null; applySettings();
  const count = i => TRACKS[i].levels.filter(l => passed(l.id)).length;
  const done = i => count(+i) === TRACKS[+i].levels.length;
  const ids = TRACKS.map((_, i) => String(i)), st = states(MAP.edges, ids, done);
  const items = Object.fromEntries(ids.map(i => [i, {title: L(...TRACKS[i].title), note: `${count(+i)} / ${TRACKS[i].levels.length}`, state: st[i], attrs: `data-track="${i}"`}]));
  screen(L('The whole path','Hele veien'), flowchart(MAP, items), home);
  on('[data-track]', el => bookMenu(+el.dataset.track));
}

function passText(l, mode) {
  const n = quizLength(l), pct = Math.round(CONFIG.pass * 100);
  if (mode === 'sprint') return L(`${CONFIG.sprintSeconds} seconds. Pass: ${l.sprint} correct, ${pct}% accuracy.`, `${CONFIG.sprintSeconds} sekunder. Bestått: ${l.sprint} riktige, ${pct} % treff.`);
  const time = l.secs && mode === 'quiz' ? L(`, ${l.secs} s each on average`, `, ${l.secs} s per oppgave i snitt`) : '';
  return mode === 'piano' ? L(`Answer on the keyboard. ${n} rounds, pass: ${pct}%.`, `Svar på tangentene. ${n} oppgaver, bestått: ${pct} %.`)
    : L(`${n} questions. Pass: ${pct}% correct${time}.`, `${n} oppgaver. Bestått: ${pct} % riktig${time}.`);
}

function levelMenu(level) {
  session = null;
  screen(title(level), `<section class="lesson"><h2>${T('lesson')}</h2><p>${L(...level.lesson)}</p>
    ${level.example ? `<button id="example">♪ ${T('example')}</button>` : ''}</section>
    <div class="list">${level.modes.map(m => `<button class="row" data-mode="${m}"><span class="grow"><strong>${T(m)}</strong><small>${m === 'learn' ? T('learnD') : passText(level, m)}</small></span><span class="badges">${data.levels[level.id]?.[m] ? '★' : '›'}</span></button>`).join('')}</div>`, () => bookMenu(trackOf(level)));
  on('#example', () => level.example());
  on('[data-mode]', el => start(level, el.dataset.mode));
}

// ---------- Session ----------
function start(level, mode) {
  session = {level, mode, asked:0, right:0, total:0, time:0, missed:new Set(), q:null};
  screen(T(mode), `<div class="hud"><span id="count"></span><span id="clock"></span></div>
    <div class="staff" id="staff"></div><div id="listen"></div><div class="feedback" id="fb" aria-live="polite"></div><div id="answers"></div>`, () => levelMenu(level));
  if (SOUND) try { ctx(); } catch {} // unlock audio while we still have the tap
  if (mode === 'sprint') {
    const s = session, end = performance.now() + CONFIG.sprintSeconds * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      $('clock').textContent = left + ' s';
      if (!left && session === s) finish();
    };
    timers.push(setInterval(tick, 200)); tick();
  }
  next();
}

function next() {
  const s = session;
  if (s.mode !== 'learn' && s.mode !== 'sprint' && s.asked >= quizLength(s.level)) return finish();
  const q = s.q = s.level.make(data.weights, s.q?.key, s.mode);
  Object.assign(s, {first:true, locked:false, picked:[], since: performance.now()});
  showStaff();
  $('fb').textContent = ''; $('fb').className = 'feedback';
  if (s.level.ear) {
    $('listen').innerHTML = `<div class="seg center"><button id="replay">♪ ${T('replay')}</button>${q.replayShort ? `<button id="short">♩ ${L('Only the notes','Bare tonene')}</button>` : ''}</div>`;
    on('#replay', () => q.sound()); on('#short', () => q.replayShort());
    later(q.sound, 150);
  }
  // With several answer groups the music stays in view while scrolling.
  $('staff').classList.toggle('sticky', q.input.kind === 'multi');
  renderInput();
  count();
}

function showStaff(state, marks) {
  const q = session.q, color = state === 'bad' ? 'var(--bad)' : state === 'good' ? 'var(--good)' : undefined;
  const draw = state && q.revealSvg ? q.revealSvg : q.svg;
  $('staff').innerHTML = draw ? draw({color}, marks) : '<div class="listen" aria-hidden="true">𝄞</div>';
  if (!draw) $('staff').innerHTML = `<div class="listen" aria-hidden="true"><svg viewBox="-200 -1200 1100 2000">${`<path d="${GLYPHS.gClef.d}" fill="currentColor"/>`}</svg></div>`;
}

function count() {
  const s = session, n = s.mode === 'quiz' || s.mode === 'piano' ? `${Math.min(s.asked + 1, quizLength(s.level))} / ${quizLength(s.level)}` : '';
  $('count').textContent = `${n}  ✓ ${s.right}`.trim();
}

function choiceGrid(group, g) {
  if (group.letters) return `<div class="names">${group.options.map(o => o ? `<button data-g="${g}" data-v="${o.v}">${o.label}</button>` : '<span></span>').join('')}</div>`;
  return `<div class="choices" style="--cols:${group.cols || 2}">${group.options.map(o => `<button data-g="${g}" data-v="${o.v}">${o.label}${o.sub ? `<small>${o.sub}</small>` : ''}</button>`).join('')}</div>`;
}

function renderInput() {
  const s = session, q = s.q, input = q.input, box = $('answers');
  if (input.kind === 'choice') {
    box.innerHTML = choiceGrid(input, 0);
    on('[data-v]', el => answer(el.dataset.v === q.correct, el.dataset.v), box);
  } else if (input.kind === 'multi') {
    box.innerHTML = input.groups.map((g, i) => `<h2>${g.label}</h2>${choiceGrid(g, i)}`).join('');
    on('[data-v]', el => {
      if (s.locked) return;
      box.querySelectorAll(`[data-g="${el.dataset.g}"]`).forEach(b => b.classList.toggle('picked', b === el));
      s.picked[el.dataset.g] = el.dataset.v;
      if (input.groups.every((_, i) => s.picked[i] !== undefined)) answer(s.picked.join('|') === q.correct);
    }, box);
  } else if (input.kind === 'seq' || input.kind === 'piano') {
    const isPiano = input.kind === 'piano', length = isPiano ? input.count : input.length;
    box.innerHTML = `<div class="slots" id="slots"></div>${isPiano ? piano() : choiceGrid(input, 0)}${length > 1 ? `<p class="center"><button id="undo">${T('undo')}</button></p>` : ''}`;
    const labelOf = v => isPiano ? name(spell(+v)) : input.options.find(o => o.v === v).label;
    const slots = () => {
      if (length === 1) return;
      $('slots').innerHTML = [...(input.given ? [input.given] : []), ...Array.from({length}, (_, i) => s.picked[i] === undefined ? '·' : labelOf(s.picked[i]))].map(x => `<span>${x}</span>`).join('');
    };
    slots();
    const sel = isPiano ? '[data-midi]' : '[data-v]';
    on(sel, el => {
      if (s.locked || s.picked.length >= length) return;
      const v = isPiano ? +el.dataset.midi : el.dataset.v;
      if (isPiano && input.anyOrder && s.picked.includes(v)) return;
      s.picked.push(v); el.classList.add('picked');
      if (isPiano) tone(v);
      slots();
      if (s.picked.length < length) return;
      const got = input.anyOrder ? [...s.picked].sort() : s.picked, want = input.anyOrder ? [...q.correct].sort() : q.correct;
      answer(want.join() === got.join(), isPiano ? undefined : null, isPiano);
    }, box);
    on('#undo', () => { if (!s.locked) { s.picked.pop(); box.querySelectorAll('.picked').forEach(b => b.classList.remove('picked')); slots(); } }, box);
    if (isPiano) centrePiano();
  } else if (input.kind === 'tap') rhythmInput(input);
  else if (input.kind === 'self') {
    box.innerHTML = `<div class="stack"><button id="first">♪ ${T('giveNote')}</button><button id="sang" class="primary">${T('sangIt')}</button></div>`;
    on('#first', input.first, box);
    on('#sang', () => {
      input.all();
      box.innerHTML = `<div class="stack"><button id="hear">♪ ${T('replay')}</button><button id="yes" class="primary">${T('right')}</button><button id="no">${T('wrong')}</button></div>`;
      on('#hear', input.all, box); on('#yes', () => answer(true, null, true), box); on('#no', () => answer(false, null, true), box);
    }, box);
  }
}

// Records an answer and shows what was right. quiet: do not play the answer again.
function answer(ok, chosen, quiet, detail) {
  const s = session;
  if (!s || s.locked) return;
  const q = s.q, took = (performance.now() - s.since) / 1000;
  if (s.first) {
    s.total++; s.time += Math.min(took, 30);
    if (ok) s.right++; else if (q.answerName) s.missed.add(q.answerName);
    const w = data.weights[q.key] || 2;
    data.weights[q.key] = Math.min(8, Math.max(1, ok ? w - (took < 2 ? .5 : .1) : w + 2));
    save();
  }
  s.first = false;
  const fb = $('fb');
  fb.className = 'feedback ' + (ok ? 'good' : 'bad');
  fb.textContent = detail || (ok ? `${T('correct')}${q.answerName ? ': ' + q.answerName : ''}` : `${T('itIs')} ${q.answerName}`);
  if (q.input.kind !== 'tap') {
    showStaff(ok ? 'good' : 'bad');
    // Ear tasks keep sounding; reading tasks sound the answer.
    if (!quiet && !s.level.ear && s.mode !== 'sprint') q.sound?.();
    mark(ok, chosen);
    if (!ok && s.level.ear) later(q.replayShort || q.sound, 400);
  }
  const box = $('answers');
  if (!ok && s.mode === 'learn') {
    // Single taps: answer again. Everything else: read the answer, then continue.
    if (q.input.kind === 'choice' || (q.input.kind === 'piano' && q.input.count === 1)) { s.picked = []; fb.textContent += '. ' + T('tryIt'); return; }
    s.locked = true; s.asked++; count();
    fb.insertAdjacentHTML('beforeend', `<br><button class="primary" id="go">${T('go')}</button>`);
    on('#go', next, fb); return;
  }
  s.locked = true; s.asked++; count();
  const sprint = s.mode === 'sprint';
  const wait = ok ? (sprint ? 200 : s.level.ear || q.input.kind === 'tap' ? 1300 : 800) : (sprint ? 1200 : s.level.ear || q.input.kind === 'tap' ? 3200 : 2000);
  later(() => { if (session === s) { box.innerHTML = ''; next(); } }, wait);
}

function mark(ok, chosen) {
  const s = session, q = s.q, box = $('answers'), input = q.input;
  box.querySelectorAll('.hint,.wrong').forEach(e => e.classList.remove('hint','wrong'));
  const add = (sel, cls) => box.querySelector(sel)?.classList.add(cls);
  if (input.kind === 'choice') { add(`[data-v="${q.correct}"]`, 'hint'); if (!ok) add(`[data-v="${chosen}"]`, 'wrong'); }
  if (input.kind === 'multi') q.correct.split('|').forEach((v, g) => add(`[data-g="${g}"][data-v="${v}"]`, 'hint'));
  if (input.kind === 'piano') {
    box.querySelectorAll('.picked').forEach(e => { e.classList.remove('picked'); if (!ok) e.classList.add('wrong'); });
    q.correct.forEach(m => { add(`[data-midi="${m}"]`, 'hint'); box.querySelector(`[data-midi="${m}"]`)?.classList.remove('wrong'); });
  }
}

// ---------- Piano ----------
function piano() {
  let keys = '', whites = 0;
  for (let step = 14; step <= 42; step++) {
    const l = step % 7, n = {step, acc:0};
    keys += `<button class="white" data-midi="${midi(n)}" aria-label="${fullName(n)}">${l === 0 ? fullName(n) : ''}</button>`;
    whites++;
    if ([0,1,3,4,5].includes(l) && step < 42)
      keys += `<button class="black" style="left:${whites * 44 - 14}px" data-midi="${midi(n) + 1}" aria-label="${noteName(l, 1)}"></button>`;
  }
  return `<div class="instrument"><div class="felt"></div><div class="pianowrap"><div class="piano">${keys}</div></div></div>`;
}
// The keyboard keeps its position between questions, so it gives no clue.
function centrePiano() {
  const wrap = $app.querySelector('.pianowrap'), s = session;
  wrap.scrollLeft = s.scroll ?? wrap.querySelector('[data-midi="60"]').offsetLeft - (s.level.id[0] === 'm' ? 20 : wrap.clientWidth / 2 - 22);
  wrap.addEventListener('scroll', () => s.scroll = wrap.scrollLeft, {passive:true});
}

// ---------- Rhythm ----------
function rhythmInput({items, meter, bpm}) {
  const s = session, box = $('answers'), beat = 60 / bpm;
  box.innerHTML = `<p class="center dim">${T('countIn')}</p><button id="pad" class="pad">${T('tapStart')}</button>`;
  const pad = $('pad');
  let t0 = null, taps = [];
  const now = () => SOUND ? ctx().currentTime : performance.now() / 1000;
  pad.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (t0 !== null) { if (now() > t0 - beat / 2) taps.push(now() - t0); return; }
    stopSound();
    const begin = now() + .15;
    t0 = begin + meter * beat;
    const total = items.reduce((a, i) => a + i.d, 0);
    if (SOUND) for (let i = 0; i < meter + total; i++) click(begin + i * beat, i % meter === 0);
    pad.textContent = T('tapHere'); pad.classList.add('live');
    for (let i = 0; i < meter; i++) later(() => $('clock').textContent = i + 1, i * beat * 1000 + 150);
    later(() => $('clock').textContent = '', meter * beat * 1000 + 150);
    later(() => {
      if (session !== s) return;
      const onsets = []; let t = 0;
      for (const it of items) { if (!it.rest) onsets.push(t * beat); t += it.d; }
      // Remove a constant delay (screen and speaker lag) before judging.
      const diffs = onsets.map(o => taps.map(x => x - o).sort((a, b) => Math.abs(a) - Math.abs(b))[0]).filter(d => d !== undefined && Math.abs(d) < .3).sort((a, b) => a - b);
      const lag = diffs.length ? Math.max(-.2, Math.min(.2, diffs[diffs.length >> 1])) : 0;
      const tol = Math.min(.16, beat * .22), used = new Set(), errors = [];
      const marks = onsets.map(o => {
        const i = taps.findIndex((x, i) => !used.has(i) && Math.abs(x - lag - o) <= tol);
        if (i < 0) return false;
        used.add(i); errors.push(taps[i] - lag - o); return true;
      });
      const ok = marks.every(Boolean) && used.size === taps.length;
      const mean = errors.reduce((a, b) => a + b, 0) / (errors.length || 1);
      showStaff(null, marks);
      pad.classList.remove('live');
      const extra = taps.length - used.size;
      answer(ok, null, true, ok ? `${T('correct')}, ${Math.abs(mean) < .03 ? T('timing') : mean < 0 ? T('early') : T('late')}`
        : L(`${marks.filter(Boolean).length} of ${marks.length} notes on the beat, ${extra} extra taps`, `${marks.filter(Boolean).length} av ${marks.length} noter i takt, ${extra} ekstra tapp`));
    }, (meter + total) * beat * 1000 + 450);
  });
}

// ---------- Results ----------
function finish() {
  const s = session; session = null;
  const l = s.level, acc = s.total ? s.right / s.total : 0, avg = s.total ? s.time / s.total : 0;
  const passed = acc >= CONFIG.pass && (s.mode !== 'quiz' || !l.secs || avg <= l.secs) && (s.mode !== 'sprint' || s.right >= l.sprint);
  const p = data.levels[l.id] ||= {learn:false, quiz:false, sprint:false, piano:false, best:0};
  if (passed) p[s.mode] = true;
  if (s.mode === 'sprint') p.best = Math.max(p.best, s.right);
  save();
  const after = LEVELS[LEVELS.indexOf(l) + 1];
  screen(passed ? T('passed') : T('notYet'), `<section class="lesson center"><div class="ornament">${passed ? '❦ ★ ❦' : '❦'}</div>
    <p>${T('score')}: <strong>${s.right} / ${s.total}</strong></p><p>${T('accuracy')}: <strong>${Math.round(acc * 100)} %</strong></p>
    ${s.level.input !== 'tap' ? `<p>${T('time')}: <strong>${avg.toFixed(1)} s</strong></p>` : ''}
    ${s.mode === 'sprint' ? `<p>${L('Best','Rekord')}: <strong>${p.best}</strong></p>` : ''}
    ${s.missed.size ? `<p>${T('weak')}: <strong>${[...s.missed].slice(0, 8).join('; ')}</strong></p>` : ''}</section>
    <div class="stack"><button class="${passed ? '' : 'primary'}" id="again">${T('again')}</button>
    ${passed && after ? `<button class="primary" id="after">${T('next')}: ${title(after)}</button>` : ''}</div>`, () => levelMenu(l));
  on('#again', () => start(l, s.mode));
  on('#after', () => levelMenu(after));
}

function settings() {
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, label]) =>
    `<button data-set="${key}" data-value="${v}" aria-pressed="${String(data.settings[key]) === v}">${label}</button>`).join('')}</div>`;
  applySettings();
  screen(T('settings'), `<h2>${T('language')}</h2>${seg('lang', [['en','English'],['nb','Norsk']])}
    <h2>${T('names')}</h2>${seg('names', [['int','C D E F G A B'],['de','C D E F G A H']])}
    <h2>${T('sound')}</h2>${seg('sound', [['true', T('on')],['false', T('off')]])}
    <p><button id="test">♪ ${L('Test sound','Test lyden')}</button></p>
    <p class="dim">${L('No sound? Turn the volume up and turn silent mode off, then test again.','Ingen lyd? Skru opp volumet og slå av stillemodus, og test igjen.')}</p>
    <p class="dim" id="status"></p>
    <h2>${T('progress')}</h2><p class="dim">${T('progressD')}</p>
    <div class="seg">${hosted ? `<button id="file">${T('exportFile')}</button>` : ''}<button id="copy">${T('copy')}</button></div>
    <h2>${T('importT')}</h2><p class="dim">${T('importD')}</p><p><input type="file" id="pickfile" accept=".json,application/json"></p>
    <textarea id="text" aria-label="${T('importT')}"></textarea><p><button id="import">${T('importT')}</button></p>
    <p class="feedback" id="msg" aria-live="polite"></p>`, home);
  const msg = m => $('msg').textContent = m, text = $('text');
  on('#test', () => {
    playSeq([60, 64, 67].map(m => ({m:[m], d:.5})));
    setTimeout(() => { if ($('status')) $('status').textContent = soundStatus(); }, 900);
  });
  on('[data-set]', el => {
    data.settings[el.dataset.set] = el.dataset.set === 'sound' ? el.dataset.value === 'true' : el.dataset.value;
    save(); settings();
  });
  on('#file', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type:'application/json'}));
    a.download = `gehor-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  on('#copy', () => {
    text.value = JSON.stringify(data);
    navigator.clipboard?.writeText(text.value).then(() => msg(T('copied')), () => text.select());
  });
  let armed = null;
  on('#import', () => {
    let d = null;
    try { d = clean(JSON.parse(text.value)); } catch {}
    if (!d) return msg(T('badFile'));
    if (armed !== text.value) { armed = text.value; return msg(T('replace')); }
    data = d; save(); settings(); $('msg').textContent = T('imported');
  });
  $('pickfile').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (f) text.value = await f.text();
  });
}

// Computer keyboard: C D E F G A B (or H) for note names.
addEventListener('keydown', e => {
  if (!session || e.ctrlKey || e.metaKey || e.target.tagName === 'TEXTAREA' || session.q?.input.kind !== 'choice' || !session.q.input.letters) return;
  const k = e.key.toUpperCase();
  let l = LETTERS.indexOf(k);
  if (NAMES === 'de') l = k === 'H' ? 6 : l === 6 ? -1 : l;
  if (l >= 0) $app.querySelector(`[data-v="${l},0"]`)?.click();
});

home();
if ('serviceWorker' in navigator && location.protocol === 'https:' && hosted) navigator.serviceWorker.register('sw.js').catch(() => {});
