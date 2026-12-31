// Grand staff as SVG. 10 units = one staff space.
const trebleY = s => 100 - (s - 30) * 5, bassY = s => 180 - (s - 18) * 5;
const glyph = (g, x, y, k = 0.04, ky = k) => `<path transform="translate(${x} ${y}) scale(${k} ${ky})" d="${GLYPHS[g].d}" fill="currentColor"/>`;
const line = (x1, y1, x2, y2, w = 1) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${w}"/>`;

// columns: list of chords (each a list of notes). opts: key (+sharps/-flats), color, stem.
function staffSVG(columns, opts = {}) {
  const key = opts.key || 0;
  let s = '';
  for (let i = 0; i < 5; i++) s += line(30, 60 + i * 10, 290, 60 + i * 10, .8) + line(30, 140 + i * 10, 290, 140 + i * 10, .8);
  s += line(30, 60, 30, 180) + line(286, 60, 286, 180, .8) + line(290, 60, 290, 180, 2.5);
  s += glyph('brace', 16, 180, 0.08, 120 / 997) + glyph('gClef', 36, trebleY(32)) + glyph('fClef', 36, bassY(24));
  const sigSteps = key > 0 ? [38,35,39,36,33,37,34] : [34,37,33,36,32,35,31];
  for (let i = 0; i < Math.abs(key); i++) {
    const g = key > 0 ? 'sharp' : 'flat', x = 66 + i * 9.5;
    s += glyph(g, x, trebleY(sigSteps[i])) + glyph(g, x, bassY(sigSteps[i] - 14));
  }
  const left = 80 + Math.abs(key) * 9.5, width = (280 - left) / Math.max(1, columns.length);
  columns.forEach((notes, c) => {
    const x = opts.spread ? 120 + c * 90 : columns.length === 1 ? 170 : left + width * c + width / 2 - 6;
    s += `<g style="color:${opts.color || 'inherit'}">`;
    for (const clef of ['t','b']) {
      const group = notes.filter(n => n.clef === clef).sort((a, b) => a.step - b.step);
      if (!group.length) continue;
      const y = n => (clef === 't' ? trebleY : bassY)(n.step);
      const top = clef === 't' ? 60 : 140, bottom = top + 40;
      let prev = null, shifted = false, lastAcc = [];
      const heads = group.map(n => {
        shifted = prev !== null && n.step - prev === 1 && !shifted;
        prev = n.step;
        return {n, x: x + (shifted ? (opts.stem ? 11 : 15) : 0), y: y(n)};
      });
      for (const h of heads) {
        for (let ly = top - 10; ly >= h.y; ly -= 10) s += line(h.x - 4, ly, h.x + 21, ly, 1.2);
        for (let ly = bottom + 10; ly <= h.y; ly += 10) s += line(h.x - 4, ly, h.x + 21, ly, 1.2);
        s += opts.stem ? glyph('black', h.x, h.y) : glyph('whole', h.x, h.y);
      }
      if (opts.stem) {
        const lo = heads[0].y, hi = heads[heads.length - 1].y, up = (lo + hi) / 2 > top + 20;
        s += up ? line(x + 11.3, lo, x + 11.3, hi - 30, 1.2) : line(x + .6, hi, x + .6, lo + 30, 1.2);
      }
      // Accidentals, moved left when they would collide.
      for (const h of [...heads].reverse()) {
        if (!h.n.acc) continue;
        let col = 0;
        while (lastAcc[col] !== undefined && h.y - lastAcc[col] < 28) col++;
        lastAcc[col] = h.y;
        s += glyph({'-2':'dflat','-1':'flat',1:'sharp',2:'dsharp'}[h.n.acc], x - 13 - col * 11 - (h.n.acc === -2 ? 7 : 0), h.y);
      }
    }
    s += '</g>';
  });
  return `<svg viewBox="0 10 300 220" role="img" aria-label="${L('staff','notesystem')}">${s}</svg>`;
}

// Rhythm on a single line, one bar per row. items: {d: length in beats, rest}.
function rhythmSVG(items, meter, marks = []) {
  const bars = [[]];
  let filled = 0;
  for (const it of items) {
    if (filled >= meter - 1e-6) { bars.push([]); filled = 0; }
    bars[bars.length - 1].push(it); filled += it.d;
  }
  let s = glyph(meter === 3 ? 'n3' : 'n4', 14, 39) + glyph('n4', 14, 61), mark = 0;
  bars.forEach((bar, row) => {
    const y = 50 + row * 70, left = 42, width = 256;
    // Short notes get more room than their length alone would give them.
    const size = it => it.d ** .6, sum = bar.reduce((a, it) => a + size(it), 0);
    s += line(10, y, 310, y, .8);
    let x = left, t = 0, prevBeam = null;
    bar.forEach((it, i) => {
      let color = 'inherit';
      if (!it.rest && marks.length) color = marks[mark++] ? 'var(--good)' : 'var(--bad)';
      s += `<g style="color:${color}">`;
      if (it.rest) {
        if (it.d === 1) s += glyph('rest4', x, y);
        else if (it.d === .5) s += glyph('rest8', x, y);
        else s += `<rect x="${x}" y="${it.d >= 4 ? y - 10 : y - 5}" width="12" height="5" fill="currentColor"/>`;
      } else {
        s += glyph(it.d >= 4 ? 'whole' : it.d >= 2 ? 'half' : 'black', x, y);
        if (it.d < 4) s += line(x + 11.3, y - 1, x + 11.3, y - 34, 1.2);
        if (it.d === 1.5 || it.d === 3 || it.d === .75) s += `<circle cx="${x + 17}" cy="${y - 4}" r="2" fill="currentColor"/>`;
        if (it.d < 1) {
          // Beam to the neighbour inside the same beat, otherwise draw a flag.
          const beat = Math.floor(t + 1e-6), next = bar[i + 1];
          const joinsPrev = prevBeam && prevBeam.beat === beat;
          const joinsNext = next && !next.rest && next.d < 1 && Math.floor(t + it.d + 1e-6) === beat;
          if (joinsPrev) {
            s += line(prevBeam.x, y - 34, x + 11.3, y - 34, 4);
            if (it.d === .25) s += line(prevBeam.d === .25 ? prevBeam.x : x + 4, y - 28, x + 11.3, y - 28, 4);
          } else if (!joinsNext) s += glyph('flag8', x + 11.3, y - 34);
          if (it.d === .25 && !joinsPrev && joinsNext && next.d !== .25) s += line(x + 11.3, y - 28, x + 18, y - 28, 4);
          prevBeam = joinsNext || joinsPrev ? {beat, x: x + 11.3, d: it.d} : null;
        }
      }
      if (it.d >= 1 || it.rest) prevBeam = null;
      s += '</g>';
      t += it.d;
      x += width * size(it) / sum;
    });
    if (row < bars.length - 1) s += line(304, y - 20, 304, y + 20, .8);
    else s += line(304, y - 20, 304, y + 20, .8) + line(310, y - 20, 310, y + 20, 2.5);
  });
  return `<svg viewBox="0 0 320 ${20 + bars.length * 70}" role="img" aria-label="${L('rhythm','rytme')}">${s}</svg>`;
}
