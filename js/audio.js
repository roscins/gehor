// Every pitched sound is a recorded grand piano (js/piano.js), tuned to equal temperament, A4 = 440 Hz.
let audio, bus, SOUND = true, turn = 0;
const samples = new Map(); // midi -> {buffer, cents}
let soundError = '';
const fail = e => { soundError = String(e?.message || e || 'decode failed'); };

const pianoBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
function decodeAll(decoder) {
  return Promise.all(Object.entries(PIANO).filter(([m]) => !samples.has(+m)).map(([m, [cents, b64]]) => new Promise(done => {
    const p = decoder.decodeAudioData(pianoBytes(b64),
      buffer => { samples.set(+m, {buffer, cents}); done(); }, e => { fail(e); done(); });
    p?.catch(() => {});
  })));
}
const pianoReady = (() => {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  try { if (Offline) return decodeAll(new Offline(1, 1, 44100)); } catch (e) { fail(e); }
  return Promise.resolve();
})();

function ctx() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { fail(e); }
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state !== 'running') audio.resume()?.catch(fail);
  return audio;
}

// iPhone: Web Audio alone is muted by the silent switch, above all inside another app's web view.
// A looping silent <audio> element puts the page in the "media playback" category, which is not.
let keeper;
function silentWav() {
  const rate = 8000, n = rate / 2, b = new DataView(new ArrayBuffer(44 + n));
  const text = (at, t) => [...t].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); b.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate, true);
  b.setUint16(32, 1, true); b.setUint16(34, 8, true); text(36, 'data'); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...new Uint8Array(b.buffer)));
}
// Must run inside a tap.
function unlock() {
  if (!SOUND) { keeper?.pause(); return; }
  try {
    const c = ctx();
    if (!keeper) {
      keeper = new Audio(silentWav()); keeper.loop = true; keeper.setAttribute('playsinline', '');
      const src = c.createBufferSource(); src.buffer = c.createBuffer(1, 1, 22050); src.connect(c.destination); src.start(0);
    }
    if (keeper.paused) keeper.play()?.catch(() => {});
    if (samples.size < Object.keys(PIANO).length) pianoReady.then(() => decodeAll(c)); // second try with the live context
  } catch (e) { fail(e); }
}
for (const type of ['touchend', 'click', 'keydown']) document.addEventListener(type, unlock, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) keeper?.pause(); });
const soundStatus = () => `audio ${audio?.state || 'off'} · piano ${samples.size}/${Object.keys(PIANO).length} · silent track ${keeper && !keeper.paused ? 'on' : 'off'}${soundError ? ' · ' + soundError : ''}`;

function output() {
  if (!bus) { bus = ctx().createGain(); bus.connect(audio.destination); }
  return bus;
}
// Silences everything that is playing or scheduled.
function stopSound() { turn++; if (bus) { bus.disconnect(); bus = null; } }

// Plays one piano note: the nearest recording, shifted to the exact pitch.
function strike(m, at, dur = 1.4, gain = .8) {
  let best;
  for (const k of samples.keys()) if (best === undefined || Math.abs(k - m) < Math.abs(best - m)) best = k;
  if (best === undefined) return;
  const c = ctx(), {buffer, cents} = samples.get(best), src = c.createBufferSource(), g = c.createGain();
  src.buffer = buffer;
  src.playbackRate.value = 2 ** ((m - best - cents / 100) / 12);
  g.gain.setValueAtTime(gain, at);
  g.gain.setValueAtTime(gain, at + dur);
  g.gain.exponentialRampToValueAtTime(.0001, at + dur + .3); // the damper falls
  src.connect(g).connect(output()); src.start(at); src.stop(at + dur + .35);
}
// A woodblock-like tick without a pitch, for counting in.
function click(at, accent) {
  const c = ctx(), length = Math.round(c.sampleRate * .03), buffer = c.createBuffer(1, length, c.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buffer; g.gain.value = accent ? .7 : .35;
  src.connect(g).connect(output()); src.start(at);
}
// events: list of {m: [midi…], d: seconds}. Plays them one after another.
function playSeq(events) {
  if (!SOUND) return;
  try {
    ctx();
    stopSound();
    const mine = turn;
    pianoReady.then(() => {
      if (mine !== turn) return;
      if (!samples.size) return fail(soundError || 'no piano notes decoded');
      let t = ctx().currentTime + .06;
      for (const e of events) {
        e.m.forEach(m => strike(m, t, Math.max(e.d * 1.2, .6), .9 / Math.sqrt(e.m.length)));
        t += e.d;
      }
    });
  } catch (e) { fail(e); }
}
const tone = m => playSeq([{m:[m], d:1.2}]);
