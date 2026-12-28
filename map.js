// Rogue Flora — the ward seen from above. Both outbreak stages draw on it: rounds.js as the bacteria, desk.js as the hospital.
(function () {
  const W = window.RogueOutbreak, { BEDS, ROOMS, BAY } = W, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, RUB = '#c98bff';
  const SCRUB = ['#4c7bd9', '#8a63d2', '#2fa3a0', '#c06a4a'], STAFF = ['#e3b08c', '#c98d66', '#7a4b33', '#d9a27c'], HAIR = ['#2b2430', '#6b4a35', '#17131a', '#8c5a3a'];
  const TONE = ['#e3b08c', '#c98d66', '#7a4b33', '#d9a27c'], OLD = ['#d8d8de', '#6b5a4c', '#2b2430', '#a9a9b5'], COVER = ['#33508c', '#3b5f8f', '#46518f'];
  window.RogueMap = { calm, RUB, COL: { saureus: '#ffd24a', paer: '#4be3b2' }, SCRUB, STAFF, HAIR, make };
  function make(cv) {   // one canvas. The caller sets org and T (seconds, for movement), and calls size() when the space changes
  const g = cv.getContext('2d'); let w = 0, h = 0, K = 1, ox = 0, oy = 0, port = false, D = 1, bg = null;
  const M = { g, org: 'saureus', T: 0, day: false }, col = () => RogueMap.COL[M.org], X = (u, v) => port ? ox + v * K : ox + u * K, Y = (u, v) => port ? oy + u * K : oy + v * K;
  // ---------------------------------------------------------------- the floor, drawn once
  function size() {
    D = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * D; cv.height = h * D;
    port = h > w * 1.05; const a = port ? 578 : 998, b = port ? 998 : 578; K = Math.max(.1, Math.min((w - 14) / a, (h - 14) / b)); ox = (w - a * K) / 2 + 4 * K; oy = (h - b * K) / 2 + 4 * K; floor();
  }
  const box = (u0, v0, u1, v1) => { const x = X(u0, v0), y = Y(u0, v0), x1 = X(u1, v1), y1 = Y(u1, v1); return [Math.min(x, x1), Math.min(y, y1), Math.abs(x1 - x), Math.abs(y1 - y)]; };
  const rr = (q, x, y, a, b, r) => { q.beginPath(); q.roundRect(x, y, a, b, r); };
  function floor() {
    bg = document.createElement('canvas'); bg.width = cv.width || 1; bg.height = cv.height || 1; const q = bg.getContext('2d'); q.scale(D, D); q.fillStyle = '#04050c'; q.fillRect(0, 0, w, h);
    const P = M.day ? ['#243058', '#33437a', '#2e3d70', '#212c52', '#38477f', 'rgba(255,226,160,.30)', 'rgba(255,226,160,0)', '#ffe2a0', '#5b6ca8', '#93a3dc'] : ['#131a33', '#1a2342', '#18203c', '#10162b', '#1b2546', 'rgba(150,190,255,.20)', 'rgba(150,190,255,0)', '#a9c8ff', '#4a5a90', '#7485bd'], room = (u0, v0, u1, v1, c) => { q.fillStyle = c; q.fillRect(...box(u0, v0, u1, v1)); };
    room(0, 0, 990, 570, P[0]); for (let k = 0; k < 3; k++) room(k * BAY + 5, 5, k * BAY + 325, 326, k % 2 ? P[1] : P[2]); room(5, 334, 985, 426, P[3]); room(5, 434, 245, 565, P[1]); room(745, 434, 985, 565, P[1]); room(385, 434, 605, 565, P[4]);
    q.strokeStyle = 'rgba(160,185,255,.045)'; q.lineWidth = 1; q.beginPath(); for (let u = 0; u <= 990; u += 33) { q.moveTo(X(u, 0), Y(u, 0)); q.lineTo(X(u, 570), Y(u, 570)); } for (let v = 0; v <= 570; v += 33) { q.moveTo(X(0, v), Y(0, v)); q.lineTo(X(990, v), Y(990, v)); } q.stroke();
    for (let k = 0; k < 3; k++) for (const u of [70, 260]) {   // moonlight through each window
      const c = [[u - 40, 0], [u + 40, 0], [u + 66, 190], [u - 14, 190]].map(p => [X(...p), Y(...p)]), m = q.createLinearGradient(X(u, 0), Y(u, 0), X(u, 190), Y(u, 190)); c.forEach((p, i) => { p[0] += k * BAY * K * (port ? 0 : 1); p[1] += k * BAY * K * (port ? 1 : 0); });
      m.addColorStop(0, P[5]); m.addColorStop(1, P[6]); q.fillStyle = m; q.beginPath(); c.forEach((p, i) => i ? q.lineTo(...p) : q.moveTo(...p)); q.fill(); }
    for (const b of [...BEDS, ...ROOMS]) { const x = X(b.u, b.v), y = Y(b.u, b.v), r = 100 * K, m = q.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, 'rgba(255,214,150,.17)'); m.addColorStop(1, 'rgba(255,214,150,0)'); q.fillStyle = m; q.fillRect(x - r, y - r, 2 * r, 2 * r); }
    q.strokeStyle = 'rgba(120,150,230,.22)'; q.lineWidth = 3 * K; q.setLineDash([14 * K, 10 * K]); q.beginPath(); q.moveTo(X(20, 342), Y(20, 342)); q.lineTo(X(970, 342), Y(970, 342)); q.stroke(); q.setLineDash([]);
    const wall = (u0, v0, u1, v1) => { for (const [o, c, t] of [[2.5, 'rgba(0,0,0,.45)', 11], [0, P[8], 7], [-1, P[9], 2]]) { q.strokeStyle = c; q.lineWidth = t * K; q.lineCap = 'round'; q.beginPath(); q.moveTo(X(u0, v0) + o * K, Y(u0, v0) + o * K); q.lineTo(X(u1, v1) + o * K, Y(u1, v1) + o * K); q.stroke(); } };
    wall(0, 0, 990, 0); wall(0, 0, 0, 570); wall(990, 0, 990, 570); wall(0, 570, 990, 570); wall(330, 0, 330, 330); wall(660, 0, 660, 330);
    for (let k = 0; k < 3; k++) { wall(k * BAY, 330, k * BAY + 118, 330); wall(k * BAY + 212, 330, k * BAY + 330, 330); for (const u of [70, 260]) { q.strokeStyle = P[7]; q.lineWidth = 4 * K; q.beginPath(); q.moveTo(X(k * BAY + u - 40, 0), Y(k * BAY + u - 40, 0)); q.lineTo(X(k * BAY + u + 40, 0), Y(k * BAY + u + 40, 0)); q.stroke(); } }
    for (const u of [0, 740]) { wall(u, 430, u + 170, 430); wall(u + (u ? 0 : 250), 430, u + (u ? 0 : 250), 570); }
    for (const b of BEDS) {   // locker and drip monitor by each head, curtain along the wall
      const c = box(b.u + b.hd * 52 - 12, b.v + 40, b.u + b.hd * 52 + 12, b.v + 60); q.fillStyle = 'rgba(0,0,0,.35)'; rr(q, c[0] + 2 * K, c[1] + 3 * K, c[2], c[3], 3 * K); q.fill(); q.fillStyle = '#6d5a4c'; rr(q, ...c, 3 * K); q.fill(); q.fillStyle = '#8a7462'; rr(q, c[0] + 2 * K, c[1] + 2 * K, c[2] - 4 * K, c[3] - 4 * K, 2 * K); q.fill(); q.fillStyle = '#bfe3ff'; q.beginPath(); q.arc(c[0] + c[2] / 2, c[1] + c[3] / 2, 3.4 * K, 0, 7); q.fill();
      const m = box(b.u + b.hd * 54 - 6, b.v - 52, b.u + b.hd * 54 + 6, b.v - 38); q.fillStyle = '#0a1022'; rr(q, ...m, 2 * K); q.fill(); q.fillStyle = '#6ee7a8'; q.fillRect(m[0] + 2 * K, m[1] + m[3] / 2, m[2] - 4 * K, 1.5 * K); }
    const d = box(410, 490, 580, 535); q.fillStyle = 'rgba(0,0,0,.4)'; rr(q, d[0] + 3 * K, d[1] + 5 * K, d[2], d[3], 10 * K); q.fill(); q.fillStyle = '#39497f'; rr(q, ...d, 10 * K); q.fill(); q.fillStyle = '#4c5f9f'; rr(q, d[0], d[1], d[2] * (port ? .6 : 1), d[3] * (port ? 1 : .55), 10 * K); q.fill(); for (const u of [450, 540]) { q.fillStyle = '#9fd6ff'; q.fillRect(...box(u - 16, 498, u + 16, 514)); }
    const f = Math.max(11, 13 * K), t = (s, u, v) => q.fillText(s, X(u, v), Y(u, v)); q.fillStyle = '#93a2cf'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `600 ${f}px Inter,sans-serif`; if (port) t('Station', 410, 510); else t('Nurses’ station', 495, 552); for (let k = 0; k < 3; k++) t('Bay ' + (k + 1), k * BAY + 165, port ? 296 : 304); t('Room A', 60, 452); t('Room B', 925, 452);
  }

  // ---------------------------------------------------------------- the things on it
  function cells(q, n, x, y, r, seed, s, wob) {   // staph in clumps, Pseudomonas as thin rods
    q.fillStyle = q.strokeStyle = col(); q.lineCap = 'round'; q.lineWidth = s * 1.05;
    for (let i = 0; i < n; i++) { const a = i * 2.399 + seed, d = r * Math.sqrt((i + .5) / Math.max(n, 6)), k = calm ? 0 : Math.sin(M.T * 1.7 + i) * wob, cx = x + Math.cos(a) * d + k, cy = y + Math.sin(a) * d * .8 + k * .6;
      if (M.org === 'paer') { const b = a * 3 + k * .2; q.beginPath(); q.moveTo(cx - Math.cos(b) * s * 1.7, cy - Math.sin(b) * s * 1.7); q.lineTo(cx + Math.cos(b) * s * 1.7, cy + Math.sin(b) * s * 1.7); q.stroke(); }
      else for (let j = 0; j < 2 + (i * 7 + 3) % 4; j++) { q.beginPath(); q.arc(cx + Math.cos(j * 2.1 + i) * s * (j ? 1.25 : 0), cy + Math.sin(j * 2.1 + i) * s * (j ? 1.25 : 0), s * .78, 0, 7); q.fill(); } }
  }
  const GL = {}; function glow(x, y, r, c, a) {   // one soft sprite per colour, so a full ward stays cheap
    let z = GL[c]; if (!z) { z = GL[c] = document.createElement('canvas'); z.width = z.height = 96; const q = z.getContext('2d'), m = q.createRadialGradient(48, 48, 0, 48, 48, 48); m.addColorStop(0, c); m.addColorStop(1, c + '00'); q.fillStyle = m; q.fillRect(0, 0, 96, 96); }
    g.globalAlpha = Math.min(1, a); g.globalCompositeOperation = 'lighter'; g.drawImage(z, x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function bed(b, P, n, ang) {
    const x = X(P.u, P.v), y = Y(P.u, P.v), br = calm ? 0 : Math.sin(M.T * (b && b.mode === 'ill' ? 2.6 : 1.3) + n); g.save(); g.translate(x, y); g.rotate(ang); g.scale(K, K);
    g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, -56, -27, 116, 62, 8); g.fill(); g.fillStyle = '#7f8db8'; rr(g, -58, -31, 116, 62, 8); g.fill(); g.fillStyle = '#e9edf9'; rr(g, -53, -27, 106, 54, 6); g.fill(); g.fillStyle = '#566390'; rr(g, 54, -31, 6, 62, 3); g.fill();
    if (b) { g.globalAlpha = b.in; g.fillStyle = '#fff'; rr(g, 22, -19, 28, 38, 8); g.fill(); g.fillStyle = '#c9d2ea'; rr(g, 22, 8, 28, 11, 6); g.fill(); g.fillStyle = TONE[b.look[0]]; rr(g, 8, -15, 14, 30, 7); g.fill(); g.beginPath(); g.arc(33, 0, 11.5, 0, 7); g.fill(); g.fillStyle = OLD[b.look[1]]; g.beginPath(); g.arc(35, 0, 11.5, -1.45, 1.45); g.fill();
      if (b.mode === 'ill') { g.fillStyle = 'rgba(255,70,90,.6)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(27, s * 6, 3.6, 0, 7); g.fill(); } }
      const e = 27 + br * .8; g.fillStyle = COVER[b.look[2]]; g.beginPath(); g.moveTo(14, -27); g.quadraticCurveTo(8, 0, 14, 27); g.lineTo(-47, e); g.quadraticCurveTo(-53, e, -53, 21); g.lineTo(-53, -21); g.quadraticCurveTo(-53, -27, -47, -27); g.fill();
      g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(14, -27); g.quadraticCurveTo(8, 0, 14, 27); g.lineTo(5, 27); g.quadraticCurveTo(-1, 0, 5, -27); g.fill(); g.fillStyle = 'rgba(0,0,0,.16)'; rr(g, -50, 8, 52, 17, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.07)'; rr(g, -46, -14 + br, 40, 12, 6); g.fill(); g.globalAlpha = 1; }
    g.restore();
    if (b && b.load > 0) { const lo = b.mode === 'low'; glow(x, y, 80 * K, col(), (.1 + b.load / 100 * .5) * (lo ? .3 : 1)); g.globalAlpha = lo ? .35 : 1; cells(g, Math.ceil(b.load / 100 * 24), x, y, (lo ? 16 : 34) * K, n, Math.max(1.5, 2.7 * K), .7); g.globalAlpha = 1; }
  }
  function tag(s, x, y, c, bk) { const f = Math.max(11, 12.5 * K); g.font = `600 ${f}px Inter,sans-serif`; const a = g.measureText(s).width + 10, x0 = Math.max(2, Math.min(w - a - 2, x - a / 2)); g.fillStyle = bk || 'rgba(4,6,14,.86)'; rr(g, x0, y - f * .75, a, f * 1.5, 5); g.fill(); g.fillStyle = c; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, x0 + 5, y + .5); g.textAlign = 'center'; }
  const facing = c => { const p = c.st === 'stop' && (c.plan ? c.plan[0] : c.stops[0]); if (!p) return port ? Math.PI / 2 - c.a : c.a; const i = [p.bed, p.wipe, p.rub].find(x => x != null), q = i != null ? BEDS[i] : { u: c.u, v: 0 }; return Math.atan2(Y(q.u, q.v) - Y(c.u, c.v), X(q.u, q.v) - X(c.u, c.v)); };
  function figure(c, coat, skin, hair, a, glove, prop) {
    const stop = c.st === 'stop', st = c.st === 'walk' && !calm ? Math.sin(M.T * 9 + (c.k || 0)) : 0, reach = stop ? 23 + (calm ? 0 : Math.sin(M.T * 6) * 2) : 15;
    g.save(); g.translate(X(c.u, c.v), Y(c.u, c.v)); g.rotate(a); g.scale(K * 1.12, K * 1.12); g.fillStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(3, 5, 15, 20, 0, 0, 7); g.fill();
    if (prop === 'trolley') { g.fillStyle = '#5d6b98'; rr(g, 20, -17, 32, 34, 5); g.fill(); g.fillStyle = '#c7d1ee'; rr(g, 22, -15, 28, 30, 4); g.fill(); g.fillStyle = '#263056'; rr(g, 26, -10, 12, 12, 2); g.fill(); g.fillStyle = '#6ee7a8'; g.fillRect(28, -5, 8, 2); g.fillStyle = '#e06a7d'; rr(g, 40, 2, 7, 9, 2); g.fill(); }
    if (prop === 'swab') { g.fillStyle = '#dfe8ff'; rr(g, 18, -10, 14, 20, 3); g.fill(); g.strokeStyle = '#4ea8ff'; g.lineWidth = 2; for (const y of [-5, 0, 5]) { g.beginPath(); g.moveTo(20, y); g.lineTo(30, y); g.stroke(); } }
    if (prop === 'clean') { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(-22, 12, 9, 0, 7); g.fill(); g.fillStyle = '#7cc4ff'; g.beginPath(); g.arc(-22, 12, 6, 0, 7); g.fill(); g.strokeStyle = '#b98a55'; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 12); g.lineTo(32, -4); g.stroke(); g.fillStyle = '#e8eeff'; rr(g, 28, -12, 8, 16, 3); g.fill(); }
    g.lineCap = 'round'; for (const s of [-1, 1]) { const hx = reach + st * s * 5, hy = s * (prop ? 10 : 9); g.strokeStyle = coat; g.lineWidth = 8; g.beginPath(); g.moveTo(1, s * 14); g.lineTo(hx - 6, hy + s * 2); g.stroke(); g.fillStyle = glove && stop ? '#7cc4ff' : skin; g.beginPath(); g.arc(hx, hy, 5.2, 0, 7); g.fill(); }
    g.fillStyle = coat; g.beginPath(); g.ellipse(0, 0, 11, 19, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(2, -4, 6, 12, 0, 0, 7); g.fill(); g.fillStyle = hair; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.fillStyle = skin; g.beginPath(); g.arc(4.5, 0, 6.5, -1.3, 1.3); g.fill(); g.restore();
  }
  function drop(x, y, r, rub) { g.fillStyle = rub ? RUB : '#4ea8ff'; g.beginPath(); g.moveTo(x, y - r * 1.3); g.bezierCurveTo(x + r * 1.3, y + r * .1, x + r * .8, y + r, x, y + r); g.bezierCurveTo(x - r * .8, y + r, x - r * 1.3, y + r * .1, x, y - r * 1.3); g.fill(); }
  const frame = (b, m, c, lw) => { const x = X(b.u, b.v), y = Y(b.u, b.v), a = (62 + m) * K, d = (35 + m) * K; g.strokeStyle = c; g.lineWidth = lw; rr(g, ...(port ? [x - d, y - a, 2 * d, 2 * a] : [x - a, y - d, 2 * a, 2 * d]), 11 * K); g.stroke(); };
  function sink(k, n) { const x = X(k * BAY + 165, W.SINKV), y = Y(k * BAY + 165, W.SINKV); if (n) glow(x, y, 56 * K, col(), .2 + n / 130); g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, x - 19 * K, y - 11 * K, 42 * K, 30 * K, 8 * K); g.fill(); g.fillStyle = '#9aa8d2'; rr(g, x - 21 * K, y - 15 * K, 42 * K, 30 * K, 8 * K); g.fill(); g.fillStyle = '#e8eeff'; rr(g, x - 17 * K, y - 11 * K, 34 * K, 22 * K, 7 * K); g.fill(); g.fillStyle = '#35426f'; g.beginPath(); g.arc(x, y, 4 * K, 0, 7); g.fill(); if (n) cells(g, Math.ceil(n / 9), x, y, 13 * K, k, Math.max(1.4, 2.3 * K), .3); }
  function chain(S, cw, last) {   // the outbreak as a hospital would draw it: who carried you, when, and how it reached them
    const L = 46, R = 8, rh = 17, H = 12 * rh + 26, x = t => L + t / Math.max(S.t, 1) * (cw - L - R), y = i => 8 + i * rh + rh / 2, C = { hand: '#ffffff', trolley: '#ff9f5a', sink: '#4ea8ff', start: '#8b96b8' };
    return `<svg viewBox="0 0 ${cw} ${H}" width="100%" role="img" aria-label="Which bed carried it on which days">${S.beds.map((_, i) => `<text x="0" y="${y(i) + 4}">Bed ${i + 1}</text><path d="M${L} ${y(i)}H${cw - R}" stroke="#27304f"/>`).join('')}${S.eps.map(e => `<rect x="${x(e.a).toFixed(1)}" y="${y(e.bed) - 5}" width="${Math.max(3, x(e.z) - x(e.a)).toFixed(1)}" height="10" rx="4" fill="${col()}" opacity="${e.found === null ? .32 : .85}"/>${e.found != null ? `<rect x="${x(e.a).toFixed(1)}" y="${y(e.bed) - 5}" width="${Math.max(0, x(e.found) - x(e.a)).toFixed(1)}" height="10" fill="#0d1224" opacity=".62"/>` : ''}`).join('')}${S.eps.map(e => { const s = S.eps[e.src]; return `${s && s.bed !== e.bed ? `<path d="M${x(e.a).toFixed(1)} ${y(s.bed)}V${y(e.bed)}" stroke="${C[e.via]}" stroke-width="1.6" opacity=".75"/>` : ''}<circle cx="${x(e.a).toFixed(1)}" cy="${y(e.bed)}" r="4" fill="${C[e.via]}" stroke="#0d1224" stroke-width="1.5"/>`; }).join('')}<text x="${L}" y="${H - 3}">Day 1</text><text x="${cw - R}" y="${H - 3}" text-anchor="end">Day ${last}</text></svg><p class="key"><i style="background:#fff"></i>hands <i style="background:#ff9f5a"></i>trolley <i style="background:#4ea8ff"></i>sink</p>`;
  }

  function palm(q, skin, glove) { q.fillStyle = skin; rr(q, 30, 40, 78, 66, 26); q.fill(); rr(q, -20, 52, 70, 46, 14); q.fill(); for (const f of [[92, 27, 72, 17], [98, 46, 84, 17], [96, 65, 78, 17], [90, 84, 60, 15]]) { rr(q, ...f, 9); q.fill(); } q.save(); q.translate(58, 44); q.rotate(-.75); rr(q, 0, -10, 56, 19, 10); q.fill(); q.restore(); q.fillStyle = 'rgba(0,0,0,.10)'; rr(q, 30, 88, 78, 18, 9); q.fill(); q.strokeStyle = 'rgba(0,0,0,.18)'; q.lineWidth = 1.5; for (const y of [45.5, 64.5, 83]) { q.beginPath(); q.moveTo(88, y); q.lineTo(168, y); q.stroke(); } q.beginPath(); q.arc(62, 66, 26, .4, 2); q.stroke(); if (!glove) for (const [x, y] of [[149, 30], [167, 49], [159, 68], [137, 86]]) { q.fillStyle = 'rgba(255,235,225,.75)'; rr(q, x, y, 14, 11, 5); q.fill(); } }
  const clear = () => { g.setTransform(D, 0, 0, D, 0, 0); g.drawImage(bg, 0, 0, w, h); };
  return Object.assign(M, { X, Y, size: () => { size(); return { w, h, K, port, D }; }, floor, box, rr, cells, glow, bed, tag, facing, figure, drop, frame, sink, palm, chain, clear });
  }
})();
