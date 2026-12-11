// Shared by Node (timeline for the key-click audio) and the browser (rendering).
'use strict';

const FPS = 60;
const lineText = (l) => (l.parts ? l.parts.join('') : l.code || '');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const easeOutQuint = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 5);
const noise = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function buildTimeline(cfg, an) {
  const duration = an.duration;
  const finale = duration - (cfg.finaleSeconds || 6.0);
  const half = an.beat / 2;
  const grid = [];
  for (let t = (an.downbeats[0] % half); t < duration; t += half) grid.push(t);
  const snap = (t) => grid.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a), grid[0]);

  const src = cfg.lines;
  const weight = src.map((l) => lineText(l).trim().length + 9 + (l.lens ? 16 : 0) + (l.complete ? 6 : 0) + (l.hover ? 6 : 0));
  const first = src[0].t ?? snap(0.45);
  const lastEnd = finale - 0.15;
  const starts = src.map((l) => l.t ?? null);
  starts[0] = first;
  for (let i = 1; i < src.length; i++) {
    if (starts[i] !== null) continue;
    let j = i;
    while (j < src.length && starts[j] === null) j++;
    const a = starts[i - 1];
    const b = j < src.length ? starts[j] : lastEnd;
    const total = weight.slice(i - 1, j).reduce((s, w) => s + w, 0);
    let acc = 0;
    for (let k = i; k < j; k++) {
      acc += weight[k - 1];
      const raw = a + (b - a) * (acc / total);
      const q = snap(raw);
      starts[k] = q > starts[k - 1] + 0.3 && q < b - 0.3 ? q : raw;
    }
    i = j - 1;
  }

  const events = [];
  const lines = src.map((l, i) => {
    const code = lineText(l);
    const start = starts[i];
    const next = i + 1 < src.length ? starts[i + 1] : lastEnd;
    const room = Math.max(0.2, next - start);
    const indent = code.length - code.trimStart().length;
    const dur = l.dur ?? Math.min(room * (l.lens ? 0.56 : l.hover ? 0.62 : 0.78), 0.1 * (code.length - indent) + 0.25);
    const keys = new Array(code.length).fill(start);

    const parts = l.parts || [code];
    let offset = 0;
    parts.forEach((part, p) => {
      let a = start + (dur * offset) / code.length;
      const b = start + (dur * (offset + part.length)) / code.length - (p < parts.length - 1 ? 0.12 : 0);
      if (p > 0) { const q = snap(a); if (q > keys[offset - 1] + 0.05 && q < b - 0.1) a = q; }
      const idx = [];
      for (let c = offset; c < offset + part.length; c++) if (c >= indent) idx.push(c);
      const w = idx.map((c) => (code[c] === ' ' ? 1.7 : 0.75 + 0.5 * noise(c + i * 97)));
      const sum = w.reduce((s, x) => s + x, 0);
      let acc = 0;
      idx.forEach((c, n) => { keys[c] = a + (acc / sum) * Math.max(0.05, b - a); acc += w[n]; });
      offset += part.length;
    });
    for (let c = 0; c < indent; c++) keys[c] = start - 0.03;

    let auto = null;
    const at = l.complete ? code.indexOf(l.complete) : -1;
    if (at >= 0 && l.complete.length > 2) {
      const from = at + 2, to = at + l.complete.length;
      const open = keys[at + 1];
      const hold = Math.min(0.52, room * 0.26);
      const tab = open + hold;
      const shift = tab - keys[from];
      const after = to < code.length ? keys[to] : null;
      for (let c = from; c < to; c++) keys[c] = tab;
      if (after !== null) {
        const end = Math.max(keys[code.length - 1] + Math.max(0, shift), tab + 0.1);
        const newEnd = Math.min(end, next - 0.2);
        const oldEnd = keys[code.length - 1];
        for (let c = to; c < code.length; c++) {
          const f = oldEnd > after ? (keys[c] - after) / (oldEnd - after) : 0;
          keys[c] = tab + 0.08 + f * Math.max(0, newEnd - tab - 0.08);
        }
      }
      auto = { from, to, open, tab, word: l.complete };
    }

    for (let c = indent; c < code.length; c++) {
      if (auto && c >= auto.from && c < auto.to) continue;
      events.push({ t: keys[c], type: code[c] === ' ' ? 'space' : 'key' });
    }
    if (auto) events.push({ t: auto.tab, type: 'tab' });
    const done = code.length ? keys[code.length - 1] : start;
    if (i < src.length - 1) events.push({ t: Math.max(done + 0.08, next - 0.24), type: 'enter' });
    if (l.lens) events.push({ t: done + 0.18, type: 'alert' });
    return { ...l, code, indent, start, next, keys, done, auto };
  });

  // All 4 problems pop in quickly before Terminal tab opens so counter never lags behind
  const problems = cfg.problems.map((p, i) => ({ ...p, t: finale + 0.22 + i * 0.28 }));
  problems.forEach((p) => events.push({ t: p.t, type: 'alert' }));

  const termAt = Math.min(finale + 1.65, duration - 4.35);
  const cmdStart = termAt + 0.45;
  const cmdKeys = [...cfg.command].map((_, i) => cmdStart + i * 0.068 + 0.018 * noise(i + 5));
  cmdKeys.forEach((t, i) => events.push({ t, type: cfg.command[i] === ' ' ? 'space' : 'key' }));
  const enterAt = cmdKeys[cmdKeys.length - 1] + 0.2;
  events.push({ t: enterAt, type: 'enter' });
  const logs = cfg.logs.map((l, i) => ({ ...l, text: l.text.replace('{bpm}', String(Math.round(an.bpm))), t: enterAt + 0.2 + i * 0.32 }));
  logs.forEach((l) => events.push({ t: l.t, type: 'log' }));
  const victoryAt = Math.min(logs[logs.length - 1].t + 0.45, duration - 0.95);
  events.push({ t: victoryAt, type: 'success' });
  events.sort((a, b) => a.t - b.t);

  return { duration, frames: Math.round(duration * FPS), finale, termAt, cmdKeys, enterAt, logs, victoryAt, problems, lines, events };
}

function tokenize(code) {
  const cls = new Array(code.length).fill('p');
  const re = /(\/\/.*)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?)|([A-Za-z_$][\w$]*)|(\d+(?:\.\d+)?)/g;
  const kw = /^(const|let|var|if|else|for|while|return|await|async|function|export|import|from|new|type|interface|class|extends|try|catch|throw|of|in|true|false|null|undefined)$/;
  let m;
  while ((m = re.exec(code))) {
    let c = 'v';
    const before = code.slice(0, m.index).trimEnd();
    const after = code.slice(m.index + m[0].length).trimStart();
    if (m[1]) c = 'c';
    else if (m[2]) c = 's';
    else if (m[4]) c = 'n';
    else if (kw.test(m[3])) c = 'k';
    else if (after.startsWith('(')) c = 'f';
    else if (before.endsWith('.') || after.startsWith('.')) c = 'o';
    else if (/^[A-Z][a-z]/.test(m[3]) || /(^|\s)type$/.test(before)) c = 't';
    else if (after.startsWith(':') && /[{,]$/.test(before)) c = 'o';
    cls.fill(c, m.index, m.index + m[0].length);
  }
  return cls;
}

if (typeof module !== 'undefined') module.exports = { buildTimeline, tokenize, lineText, FPS };

// ---------------------------------------------------------------- browser ----
if (typeof window !== 'undefined') (async () => {
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, parent, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  const json = (u) => fetch(u, { cache: 'no-store' }).then((r) => r.json());
  const [cfg, an] = await Promise.all([json('/lyrics.json'), json('/assets/analysis.json')]);

  if (location.search.includes('tap')) return tapMode(cfg);

  await Promise.all([document.fonts.load('400 112px Mono'), document.fonts.load('700 52px Mono')]);
  const T = buildTimeline(cfg, an);
  const LH = 190;
  const COLORS = { k: [255, 138, 76], s: [255, 95, 174], f: [255, 209, 102], o: [89, 225, 255], t: [185, 154, 255], v: [238, 243, 255], n: [159, 242, 143], c: [150, 160, 200] };
  const PILL = { cyan: '#59e1ff', gold: '#ffd166', crimson: '#ff3d68' };

  $('#fname').textContent = cfg.filename;
  $('#crumbs').textContent = 'src › lyrics › ' + cfg.filename;
  const frameEl = $('#frame');
  const world = $('#world');

  // Inject DSLR Tilt-Shift Depth of Field + Floating Bokeh Dust Particles
  const tiltOverlay = el('div', '', frameEl);
  tiltOverlay.id = 'tiltShift';
  const bokehLayer = el('div', '', frameEl);
  bokehLayer.id = 'bokeh';
  const dust = Array.from({ length: 26 }, (_, idx) => {
    const d = el('span', 'dust', bokehLayer);
    const sz = 4 + (idx % 5) * 3;
    d.style.width = sz + 'px';
    d.style.height = sz + 'px';
    return {
      el: d,
      bx: noise(idx * 3.1) * 1080,
      by: noise(idx * 7.3) * 1920,
      sp: 0.4 + noise(idx * 1.9) * 0.9,
      ph: noise(idx * 5.7) * Math.PI * 2,
      op: 0.16 + noise(idx * 2.3) * 0.3
    };
  });

  const probe = el('span', '', document.body, '0'.repeat(50));
  probe.style.cssText = 'position:absolute;visibility:hidden;font:112px Mono;white-space:pre';
  const CW = probe.getBoundingClientRect().width / 50;
  probe.remove();

  const activeBox = el('div', '', world); activeBox.id = 'activeBox';
  const halo = el('div', '', world); halo.id = 'halo';

  const L = T.lines.map((line, i) => {
    const y = i * LH;
    const node = el('div', 'line', world);
    node.style.top = y + 'px';
    el('span', 'num', node, String(i + 1));
    const cls = tokenize(line.code);
    const chars = [...line.code].map((ch, c) => el('span', 'ch ' + cls[c], node, ch));

    // Real mirrored under-text reflection layer (100% reliable in Chromium 3D)
    const reflNode = el('div', 'reflect', world);
    reflNode.style.top = (y + 124) + 'px';
    const reflChars = [...line.code].map((ch, c) => el('span', 'ch ' + cls[c], reflNode, ch));

    const o = { line, y, node, cls, chars, reflNode, reflChars };

    const range = (sub) => { const a = sub ? line.code.indexOf(sub) : -1; return a < 0 ? null : [a, a + sub.length]; };
    if (line.pill && range(line.pill.text)) {
      const [a, b] = range(line.pill.text);
      const p = el('div', 'pill', world);
      p.style.cssText = `left:${a * CW - 22}px;top:${y + 20}px;width:${(b - a) * CW + 44}px;--pc:${PILL[line.pill.color] || PILL.gold}`;
      world.insertBefore(p, node);
      o.pill = { node: p, t: line.keys[b - 1] };
    }
    if (line.lens) {
      const [a, b] = range(line.lens.on) || [line.indent, line.code.length];
      const w = (b - a) * CW;
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'squiggle');
      svg.setAttribute('width', w); svg.setAttribute('height', 30);
      svg.style.left = a * CW + 'px'; svg.style.top = y + 152 + 'px';
      const color = line.lens.type === 'error' ? '#ff4d6d' : '#ffb62e';
      let d = 'M0 15';
      for (let x = 0, k = 0; x < w; x += 18, k++) d += ` Q${x + 9} ${k % 2 ? 31 : -1} ${Math.min(x + 18, w)} 15`;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('style', `fill:none;stroke:${color};stroke-width:7;stroke-linecap:round;filter:drop-shadow(0 0 14px ${color})`);
      svg.appendChild(p); world.appendChild(svg);
      const pill = el('div', 'lens ' + line.lens.type, world, (line.lens.type === 'error' ? '✖ ' : '▲ ') + line.lens.msg);
      pill.style.left = line.code.length * CW + 64 + 'px';
      pill.style.top = y + 40 + 'px';
      o.lens = { svg, pill, t: line.done + 0.18, svgT: line.keys[b - 1] + 0.05, width: pill.offsetWidth };
    }
    return o;
  });

  const caret = el('div', '', world); caret.id = 'caret';

  L.forEach((o) => {
    const { line, y } = o;
    if (line.auto) {
      const a = line.auto;
      const ghost = el('div', 'ghost', world, line.code.slice(a.from, a.to));
      ghost.style.left = a.from * CW + 'px'; ghost.style.top = y + 'px';
      const pop = el('div', 'popup', world);
      [a.word, a.word + "Async", a.word + "Options"].forEach((name, k) => {
        const row = el('div', k === 0 ? 'sel' : '', pop);
        el('i', '', row, '◆'); el('span', '', row, name.length > 17 ? name.slice(0, 16) + '…' : name);
        if (k === 0) el('kbd', '', row, 'Tab');
      });
      pop.style.top = y + LH + 6 + 'px';
      o.auto = { ghost, pop };
    }
    if (line.hover) {
      const a = line.code.indexOf(line.hover.on);
      if (a >= 0) {
        const tip = el('div', 'hover', world);
        const m = line.hover.text.match(/^(\w+)(\s+)([\w$]+)(:\s*)(.*)$/);
        if (m) ['k', 'v', 'o', 'p', 't'].forEach((c, k) => el('span', c, tip, m[k + 1]));
        else tip.textContent = line.hover.text;
        const end = a + line.hover.on.length;
        tip.style.top = y - 128 + 'px';
        const mark = el('div', 'pill', world);
        mark.style.cssText = `left:${a * CW - 10}px;top:${y + 28}px;width:${(end - a) * CW + 20}px;height:134px;--pc:#59e1ff`;
        world.insertBefore(mark, o.node);
        const t = line.keys[end - 1] + 0.25;
        o.hover = { tip, mark, t, until: Math.max(t + 1.1, line.next - 0.2) };
      }
    }
  });

  // Finale DOM: Pre-populated terminal context + live final command
  const probList = $('#problems');
  const probs = T.problems.map((p) => {
    const row = el('div', 'prob ' + p.sev, probList);
    el('span', 'badge', row, p.sev);
    const body = el('p', '', row, p.msg);
    el('small', '', body, p.loc);
    return { row, t: p.t };
  });
  const term = $('#term');
  el('div', 'prelog', term, `$ checking ${cfg.filename}...`);
  el('div', 'prelog', term, `[sync] ${Math.round(an.bpm)} BPM · 13 blocks ready`);

  const cmdRow = el('div', 'cmd', term);
  el('span', 'n', cmdRow, '❯ ');
  const cmdText = el('span', 'f', cmdRow);
  const cmdCur = el('span', 'cur', cmdRow);
  const logs = T.logs.map((l) => { const d = el('div', '', term, l.text); d.style.color = l.color; return { d, t: l.t }; });
  const win = el('div', 'win', term, cfg.victory);

  // ---- Balanced Macro Cursor-Chase Camera (Zero Left/Right Clipping) --------
  const spring = (x0) => ({ x: x0, v: 0 });
  const step = (s, target, w, dt) => {
    const y = s.x - target, tmp = (s.v + w * y) * dt, e = Math.exp(-w * dt);
    s.v = (s.v - w * tmp) * e;
    s.x = target + (y + tmp) * e;
    return s.x;
  };

  const typedCount = (line, t) => { let n = 0; while (n < line.keys.length && line.keys[n] <= t) n++; return n; };
  const caretAt = (t) => {
    let i = 0;
    while (i + 1 < T.lines.length && t >= T.lines[i + 1].start - 0.22) i++;
    const line = T.lines[i];
    const n = typedCount(line, t);
    let x = Math.max(n, line.indent) * CW, p = 1;
    if (n > line.indent) {
      p = easeOutQuint((t - line.keys[n - 1]) / 0.075);
      const jump = line.auto && n === line.auto.to && line.keys[n - 1] === line.auto.tab ? line.auto.to - line.auto.from : 1;
      x = (n - jump + jump * p) * CW;
    }
    const idle = n ? t - line.keys[n - 1] : 1;
    const typing = t < line.done + 0.3 && t >= line.start - 0.05 && !(line.auto && t > line.auto.open + 0.1 && t < line.auto.tab);
    return { i, n, x, p, idle, typing };
  };

  const MACRO_ANGLES = [
    { rx: 11,  ry: -12, rz: -1.8, s: 0.94 }, // 1. Clean intro framing
    { rx: 7,   ry: 12,  rz: 1.8,  s: 1.16 }, // 2. Right swing + Macro on "bestFriend"
    { rx: -8,  ry: -10, rz: -1.5, s: 0.94 }, // 3. Bottom-up pull-back
    { rx: 10,  ry: 12,  rz: 2.0,  s: 1.14 }, // 4. Top-Right chase
    { rx: -7,  ry: -11, rz: -1.6, s: 0.96 }, // 5. Bottom-Left pull-back
    { rx: 9,   ry: 13,  rz: 2.1,  s: 1.18 }, // 6. Right macro on "lipstick"
    { rx: -10, ry: -11, rz: -1.8, s: 0.94 }, // 7. Bottom-up pause
    { rx: 8,   ry: 13,  rz: 2.0,  s: 1.20 }, // 8. Macro on "pillowCase"
    { rx: -11, ry: -13, rz: -2.2, s: 1.22 }, // 9. Dramatic Bottom-Left on "CONFESS"
    { rx: 9,   ry: 11,  rz: 1.7,  s: 0.96 }, // 10. Top-Right pull-back
    { rx: -8,  ry: -12, rz: -2.0, s: 1.18 }, // 11. Bottom-Left on "lovers"
    { rx: 10,  ry: 11,  rz: 1.8,  s: 0.98 }, // 12. Top-Right angle
    { rx: -6,  ry: -11, rz: -1.5, s: 1.18 }  // 13. Hero Macro on "dearestFriend"
  ];

  const S = { x: spring(0), y: spring(0), s: spring(0.92), rx: spring(12), ry: spring(-13), rz: spring(-2.0), f: spring(0) };
  const col = [spring(238), spring(243), spring(255)];
  const cx = spring(0), cy = spring(0);
  const minX = (s) => (540 / s) - 210;
  S.x.x = minX(0.94);
  const sim = [];
  let lastLine = 0, sweepUntil = 0;
  for (let f = 0; f < T.frames; f++) {
    const t = f / FPS, dt = 1 / FPS;
    const c = caretAt(t);
    const o = L[c.i];
    if (c.i !== lastLine) { lastLine = c.i; sweepUntil = t + 0.48; }

    const ang = MACRO_ANGLES[c.i % MACRO_ANGLES.length];
    const progress = clamp((t - o.line.start) / Math.max(0.4, o.line.done - o.line.start), 0, 1);
    const isPause = t > o.line.done + 0.25 && t < o.line.next - 0.22;

    let s = ang.s + 0.06 * easeOutQuint(progress) - (isPause ? 0.12 : 0);
    // Keep right edge of typed text comfortably inside frame (never clipped)
    const maxRightX = (o.line.code.length * CW + 140) - (540 / s);
    let x = clamp(c.x - 140 / s, minX(s), Math.max(minX(s), maxRightX));
    let y = o.y + 95 + 10;
    let rx = ang.rx + 2.0 * Math.sin(t * 1.4);
    let ry = ang.ry + 2.6 * Math.cos(t * 1.1);
    let rz = ang.rz + 0.6 * Math.sin(t * 1.6);

    if (o.lens && t > o.lens.t - 0.12 && t < o.line.next - 0.22) {
      const right = o.line.code.length * CW + 64 + o.lens.width + 70;
      s = clamp(980 / (o.lens.width + 420), 0.66, 0.86);
      x = right - 540 / s;
      ry *= 0.35; rz *= 0.4;
    }
    if (t > T.finale - 0.15) {
      s = 0.72;
      x = minX(s) + 35;
      y = o.y + 610;
      rx = 16; ry = -10; rz = -2.0;
    }

    step(S.x, x, 9.0, dt); step(S.y, y, 7.8, dt); step(S.s, s, 5.6, dt);
    step(S.rx, rx, 3.8, dt); step(S.ry, ry - clamp(S.x.v * 0.0022, -6, 6), 4.4, dt); step(S.rz, rz, 3.5, dt);
    step(S.f, c.i, 10.0, dt);

    const nextCls = o.cls[Math.max(0, c.n - 1)] || 'v';
    const rgb = COLORS[nextCls] || COLORS[c.n > 1 ? o.cls[c.n - 2] : 'v'] || COLORS.v;
    col.forEach((sp, k) => step(sp, rgb[k], 24, dt));

    if (t < sweepUntil - 0.25) { step(cx, c.x, 34, dt); step(cy, o.y, 34, dt); }
    else { cx.x = c.x; cx.v = 0; cy.x = o.y; cy.v = 0; }
    const speed = Math.abs(S.x.v) * S.s.x;
    const blur = t < sweepUntil ? clamp((speed - 1050) / 220, 0, 11) : 0;
    sim.push({ x: S.x.x, y: S.y.x, s: S.s.x, rx: S.rx.x, ry: S.ry.x, rz: S.rz.x, f: S.f.x, blur,
      col: col.map((sp) => Math.round(clamp(sp.x, 0, 255))), cx: cx.x, cy: cy.x });
  }

  // Clamp popups & hover tooltips so they never clip off left/right screen edges
  const camAt = (t) => sim[clamp(Math.round(t * FPS), 0, sim.length - 1)];
  L.forEach((o) => {
    if (o.auto) {
      const m = camAt(o.line.auto.tab - 0.1);
      const pw = o.auto.pop.offsetWidth;
      const rawLeft = m.x - pw / 2;
      const safeLeft = clamp(rawLeft, m.x - 460 / m.s, m.x + 460 / m.s - pw);
      o.auto.pop.style.left = safeLeft + 'px';
    }
    if (o.hover) {
      const m = camAt(o.hover.t + 0.5);
      const tw = o.hover.tip.offsetWidth;
      const rawLeft = m.x - tw / 2;
      const safeLeft = clamp(rawLeft, m.x - 460 / m.s, m.x + 460 / m.s - tw);
      o.hover.tip.style.left = safeLeft + 'px';
    }
  });

  const beatPulse = (t) => {
    let last = -9, strong = 0;
    for (const b of an.beats) { if (b > t) break; last = b; }
    if (an.downbeats.some((d) => Math.abs(d - last) < 0.01)) strong = 1;
    return Math.exp(-(t - last) * 7) * (0.7 + 0.3 * strong) * clamp((t - last) / 0.035, 0, 1);
  };
  const pop = (node, age, extra = '') => {
    const p = easeOutQuint(age / 0.3);
    node.style.visibility = age >= 0 ? 'visible' : 'hidden';
    node.style.opacity = p;
    node.style.transform = `translateY(${(1 - p) * 26}px) scale(${0.9 + 0.1 * p}) ${extra}`;
  };
  const whip = $('#whipBlur'), blurWrap = $('#blur'), panel = $('#panel');

  window.renderFrame = (f) => {
    const t = f / FPS, m = sim[clamp(f, 0, sim.length - 1)], c = caretAt(t), beat = beatPulse(t);
    const hx = 4.5 * Math.sin(t * 1.9) + 2.5 * Math.sin(t * 3.7 + 1), hy = 5.5 * Math.sin(t * 1.4 + 2) + 2 * Math.sin(t * 4.3);
    const s = m.s * (1 + 0.018 * beat);
    world.style.transform = `translate(${540 + hx}px, ${870 + hy}px) rotateX(${m.rx + 0.4 * Math.sin(t * 1.1)}deg) ` +
      `rotateY(${m.ry + 0.5 * Math.sin(t * 0.8 + 1)}deg) rotateZ(${m.rz + 0.2 * Math.sin(t * 1.3)}deg) scale(${s}) translate(${-m.x}px, ${-m.y}px)`;
    whip.setAttribute('stdDeviation', `${m.blur.toFixed(2)} 0`);
    blurWrap.style.filter = m.blur > 0.35 ? 'url(#whip)' : 'none';
    const color = `rgb(${m.col.join(',')})`;
    world.style.setProperty('--c', color);

    dust.forEach((d) => {
      const dx = (d.bx - m.x * 0.18 + 25 * Math.sin(t * d.sp + d.ph) + 2160) % 1080;
      const dy = (d.by - t * 38 * d.sp - m.y * 0.12 + 3840) % 1920;
      d.el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(0.85 + 0.35 * beat).toFixed(2)})`;
      d.el.style.opacity = (d.op * (0.7 + 0.3 * Math.sin(t * 2.5 + d.ph))).toFixed(2);
    });

    L.forEach((o, i) => {
      const { line } = o;
      const dist = Math.abs(i - m.f);
      const far = t > T.finale ? 0 : clamp((dist - 0.85) * 2.2, 0, 5.5);
      const started = t >= line.start - 0.22;
      const isActive = i === c.i;
      o.node.style.visibility = started || i <= c.i + 4 ? 'visible' : 'hidden';
      o.node.style.filter = far > 0.2 ? `blur(${far.toFixed(2)}px)` : 'none';
      o.node.style.opacity = t > T.finale ? 1 : clamp(1 - (dist - 1.0) * 0.16, 0.32, 1);
      o.node.classList.toggle('active', isActive);

      // Show glossy mirrored reflection strongly under active line and softly under nearby lines
      o.reflNode.style.visibility = started && dist < 2.2 ? 'visible' : 'hidden';
      o.reflNode.style.opacity = isActive ? (0.34 + 0.08 * beat).toFixed(2) : clamp(0.16 - dist * 0.08, 0, 0.16).toFixed(2);

      o.chars.forEach((ch, k) => {
        const rch = o.reflChars[k];
        const age = t - line.keys[k];
        if (age < 0) {
          ch.style.visibility = 'hidden';
          rch.style.visibility = 'hidden';
          return;
        }
        ch.style.visibility = 'visible';
        rch.style.visibility = 'visible';
        const shown = isActive ? clamp((c.x - k * CW) / CW, 0, 1) : 1;
        const clip = shown < 0.999 ? `inset(-40% ${((1 - shown) * 100).toFixed(2)}% -40% -30%)` : 'none';
        ch.style.clipPath = clip;
        rch.style.clipPath = clip;
        const flash = Math.exp(-age / 0.07);
        ch.style.filter = flash > 0.03 ? `brightness(${(1 + 1.15 * flash).toFixed(3)})` : 'none';
        ch.style.top = flash > 0.03 ? `${(5 * flash).toFixed(2)}px` : '0';
      });
      if (o.pill) {
        const a = easeOutQuint((t - o.pill.t) / 0.35);
        o.pill.node.style.opacity = t < o.pill.t ? 0 : a * (0.85 + 0.15 * beat) * clamp(1 - (dist - 1) * 0.35, 0.25, 1);
        o.pill.node.style.transform = `scale(${0.92 + 0.08 * a + 0.035 * beat})`;
      }
      if (o.lens) {
        const draw = clamp((t - o.lens.svgT) / 0.3, 0, 1);
        o.lens.svg.style.visibility = t >= o.lens.svgT ? 'visible' : 'hidden';
        o.lens.svg.style.clipPath = `inset(-20px ${(1 - draw) * 100}% -20px -10px)`;
        pop(o.lens.pill, t - o.lens.t);
        o.lens.pill.style.filter = far > 0.2 ? `blur(${far.toFixed(2)}px)` : 'none';
      }
      if (o.auto) {
        const a = line.auto, on = t >= a.open && t < a.tab;
        o.auto.ghost.style.visibility = on ? 'visible' : 'hidden';
        o.auto.pop.style.visibility = on ? 'visible' : 'hidden';
        if (on) pop(o.auto.pop, t - a.open);
      }
      if (o.hover) {
        const on = t >= o.hover.t && t < o.hover.until;
        o.hover.tip.style.visibility = on ? 'visible' : 'hidden';
        o.hover.mark.style.visibility = on ? 'visible' : 'hidden';
        if (on) pop(o.hover.tip, t - o.hover.t);
      }
    });

    const blink = c.typing || c.idle < 0.4 ? 1 : 0.58 + 0.42 * Math.cos((c.idle - 0.4) * 2 * Math.PI / 1.05);
    caret.style.left = m.cx + 2 + 'px';
    caret.style.top = m.cy + 26 + 'px';
    caret.style.opacity = blink;
    halo.style.left = m.cx - 260 + 'px';
    halo.style.top = m.cy - 110 + 'px';
    halo.style.opacity = blink * (0.9 + 0.1 * beat);
    activeBox.style.top = m.f * LH + 7 + 'px';

    // Silky 3D Flip & Hinge Entrance for the Finale Panel
    const age = t - T.finale;
    const slide = age <= 0 ? 0 : 1 - (1 + 6.5 * age) * Math.exp(-6.5 * age);
    const flipX = (1 - slide) * 48;
    const flipY = (1 - slide) * -10;
    const panelScale = 0.88 + 0.12 * slide;
    panel.style.transformOrigin = '50% 100%';
    panel.style.transform = `perspective(1600px) translateY(${1920 - 1260 * slide + (slide > 0.98 ? hy * 0.4 : 0)}px) rotateX(${flipX.toFixed(2)}deg) rotateY(${flipY.toFixed(2)}deg) scale(${panelScale.toFixed(3)})`;
    panel.style.opacity = clamp(slide * 1.6, 0, 1);
    panel.style.visibility = age > 0 ? 'visible' : 'hidden';

    // Smooth 3D tab flip between Problems and Terminal (with subtle 3D perspective preserved)
    const tabAge = t - T.termAt;
    const tabFlip = tabAge <= 0 ? 0 : 1 - (1 + 8 * tabAge) * Math.exp(-8 * tabAge);
    const inTerm = t >= T.termAt;
    document.querySelector('[data-tab=problems]').className = inTerm ? '' : 'on';
    document.querySelector('[data-tab=terminal]').className = inTerm ? 'on' : '';
    probList.style.visibility = !inTerm && age > 0 ? 'visible' : 'hidden';
    $('#terminal').style.visibility = inTerm ? 'visible' : 'hidden';
    $('#terminal').style.transformOrigin = '50% 0%';
    $('#terminal').style.transform = `perspective(1500px) rotateX(${((1 - tabFlip) * -32 + 3.5).toFixed(2)}deg) rotateY(${(-3.0 + 1.2 * Math.sin(t * 1.3)).toFixed(2)}deg) scale(${(0.94 + 0.06 * tabFlip).toFixed(3)})`;
    $('#terminal').style.opacity = clamp(tabFlip * 1.8, 0, 1);

    let count = 0;
    probs.forEach((p) => {
      const a = t - p.t;
      if (a >= 0) count++;
      pop(p.row, a);
      p.row.style.visibility = !inTerm && a >= 0 ? 'visible' : 'hidden';
    });
    $('#pcount').textContent = t >= T.victoryAt ? 0 : count;

    let typed = 0;
    while (typed < T.cmdKeys.length && T.cmdKeys[typed] <= t) typed++;
    cmdText.textContent = cfg.command.slice(0, typed);
    cmdCur.style.opacity = t < T.enterAt ? 1 : 0;
    logs.forEach((l) => pop(l.d, t - l.t));
    pop(win, t - T.victoryAt);

    // Keep terminal zoom gentle so prelogs and command never clip on the right
    const back = (() => { const a = Math.max(0, t - T.enterAt); return 1 - (1 + 6 * a) * Math.exp(-6 * a); })();
    let px = 0;
    for (const k of T.cmdKeys) { const a = t - k; if (a > 0) px += 1 - (1 + 14 * a) * Math.exp(-14 * a); }
    const zoom = 1.24 - 0.24 * back + 0.012 * beat + 0.025 * clamp((t - T.victoryAt) / 2, 0, 1);
    const curX = (px + 2) * 30.0;
    const follow = Math.min(0, 720 - 44 - curX * zoom) * (1 - back);
    term.style.transform = `translate(${follow + hx * 0.4}px, ${70 * (1 - back)}px) scale(${zoom})`;

    $('#pos').textContent = `Ln ${c.i + 1}, Col ${c.n + 1}`;
    const shownErr = L.filter((o) => o.lens && t >= o.lens.t).length;
    $('#errcount').textContent = t >= T.victoryAt ? '✓ 0 problems' : `⊗ ${shownErr}`;
  };

  const frameAt = (t) => clamp(Math.round(t * FPS), 0, T.frames - 1);
  const ac = T.lines.find((l) => l.auto), lens = L.find((o) => o.lens), str = T.lines.find((l) => /["']/.test(l.code) && l.indent === 0) || T.lines[0];
  window.previews = [
    ['1-typing', frameAt(T.lines[1].start + (T.lines[1].done - T.lines[1].start) * 0.8)],
    ['2-autocomplete', frameAt(ac ? ac.auto.tab - 0.08 : 3)],
    ['2b-hover', frameAt((L.find((o) => o.hover) || L[0]).hover?.t + 0.5 || 5)],
    ['3-string-caret', frameAt(str.keys[Math.max(0, str.code.search(/["']/) + 2)] + 0.03)],
    ['4-line-sweep', frameAt(T.lines[2].start - 0.1)],
    ['5-error-lens', frameAt(lens ? lens.line.next - 0.3 : 12)],
    ['6-problems', frameAt(T.termAt - 0.1)],
    ['7-terminal-typing', frameAt(T.enterAt - 0.15)],
    ['8-terminal-done', frameAt(T.duration - 0.4)],
  ];
  window.totalFrames = T.frames;
  window.renderFrame(0);
  window.ready = true;

  if (location.search.includes('play')) {
    const audio = new Audio('/assets/audio_clip.mp3');
    document.body.style.zoom = Math.min(1, innerHeight / 1920);
    document.body.onclick = () => { audio.currentTime = 0; audio.play(); };
    (function loop() { window.renderFrame(Math.floor(audio.currentTime * FPS)); requestAnimationFrame(loop); })();
  }

  function tapMode(config) {
    const box = $('#tap');
    box.style.display = 'block';
    document.body.style.zoom = Math.min(1, innerHeight / 1920);
    const audio = new Audio('/assets/audio_clip.mp3');
    const times = [];
    let note = '';
    const draw = () => {
      box.textContent = 'TAP SYNC\nEnter = play from start · Space = start of next line\nBackspace = undo · S = save to lyrics.json\n' + note + '\n\n' +
        config.lines.map((l, i) => `${i === times.length ? '▶' : ' '} ${times[i] !== undefined ? times[i].toFixed(2).padStart(5) : '  -  '}  ${lineText(l)}`).join('\n');
    };
    addEventListener('keydown', async (e) => {
      e.preventDefault();
      if (e.key === 'Enter') { times.length = 0; note = ''; audio.currentTime = 0; audio.play(); }
      else if (e.code === 'Space' && !e.repeat && times.length < config.lines.length) times.push(audio.currentTime);
      else if (e.key === 'Backspace') times.pop();
      else if (e.key.toLowerCase() === 's' && times.length) {
        const r = await fetch('/tap', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(times) });
        note = r.ok ? `Saved ${times.length} start times.` : 'Save failed.';
      }
      draw();
    });
    draw();
  }
})();