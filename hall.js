/* The hall inside the front door: its shape, worked out from three photos, and its light.
   The light on every surface was worked out beforehand (hall-light.js), so a phone only has to look it up. */
(function (root) {
  'use strict';
  const X0 = 5.391, X1 = 9.734, XL = 2.6, ZF = -.24, ZE = -2.1, ZP = -2.36, ZB = -4.674, YP = .262;   // hall walls, platform edge, pillar line, back wall, platform height
  const CEIL = 2.66, PX = 7.41, PASS = -.951, ATLAS = 1024;
  const slope = z => 5.247 - .598 * (z + 4.79) - .17;                       // underside of the low front roof
  const DOOR = [6.225, 6.868, YP + .13, 1.96], LAMPS = [[7.72, 2.36, ZB + .17], [X0 + .15, 2.2, -1.5]];
  const C = { lime: 0xc19468, dado: 0x44474a, low: 0x6a6d63, red: 0xa67c7a, riser: 0x865e5b, black: 0x4b5257, frame: 0x3f4447, board: 0xd6d3ca, under: 0x4a3b31, raft: 0x4c4a47, desk: 0x574b43, chair: 0x7f5052, white: 0xe4e0d4, tv: 0x0c0d10, door: 0x545c60, slat: 0x8f8271, brass: 0x8a7340 };

  // ---- The shape: flat surfaces with a light map, and smaller pieces lit at their corners ----
  function plan(model) {
    const surfs = [], pieces = [], { W } = model.size;
    // a flat surface: corner o, directions u and v with their lengths, and the parts of it that exist
    const surf = (tex, color, o, u, v, lu, lv, step, polys) => surfs.push({ tex, color, o, u, v, lu, lv, step, polys: polys || [[[0, 0], [lu, 0], [lu, lv], [0, lv]]] });
    const rect = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
    let P = null; const piece = (tex, color, gloss = 0) => { P = { tex, color, gloss, pos: [], nor: [], uv: [], idx: [] }; pieces.push(P); return P; };
    // a box in any direction: centre line start a, axes as unit vectors, size, cut along its length for smoother light
    function slab(o, ax, ay, az, sx, sy, sz, skip = '') {
      const at = (i, j, k) => [0, 1, 2].map(n => o[n] + ax[n] * i + ay[n] * j + az[n] * k), neg = a => a.map(v => -v);
      const face = (n, f, la, lb) => { const na = Math.max(1, Math.round(la / .22)), nb = Math.max(1, Math.round(lb / .22)), b = P.pos.length / 3; for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { P.pos.push(...f(i / na, j / nb)); P.nor.push(...n); P.uv.push(j / nb * lb * 1.9 + o[0] * .37 + o[2] * .21, i / na * la * .45 + o[1] * .3); if (i < na && j < nb) { const k = b + i * (nb + 1) + j; P.idx.push(k, k + nb + 1, k + 1, k + 1, k + nb + 1, k + nb + 2); } } };
      if (!skip.includes('x')) face(neg(ax), (a, b) => at(0, b * sy, (a) * sz), sz, sy); if (!skip.includes('X')) face(ax, (a, b) => at(sx, (1 - b) * sy, a * sz), sz, sy);
      if (!skip.includes('y')) face(neg(ay), (a, b) => at(a * sx, 0, b * sz), sx, sz); if (!skip.includes('Y')) face(ay, (a, b) => at(a * sx, sy, (1 - b) * sz), sx, sz);
      if (!skip.includes('z')) face(neg(az), (a, b) => at(a * sx, (1 - b) * sy, 0), sx, sy); if (!skip.includes('Z')) face(az, (a, b) => at(a * sx, b * sy, sz), sx, sy);
    }
    const E1 = [1, 0, 0], E2 = [0, 1, 0], E3 = [0, 0, 1], box = (x0, x1, y0, y1, z0, z1, skip) => slab([x0, y0, z0], E1, E2, E3, x1 - x0, y1 - y0, z1 - z0, skip);
    // a turned or many-sided post: [height, radius] pairs
    function turned(x, y, z, prof, n, spin = 0) {
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319 + spin, b = ((i + 1) / n) * 6.28319 + spin, m = (a + b) / 2, flat = n < 10; for (let j = 0; j + 1 < prof.length; j++) { const [h0, r0] = prof[j], [h1, r1] = prof[j + 1], cuts = Math.max(1, Math.round((h1 - h0) / .2)), t = (r0 - r1) / Math.hypot(h1 - h0, r0 - r1), c = Math.sqrt(1 - t * t);
        for (let q = 0; q < cuts; q++) { const k = P.pos.length / 3; for (const [f, w] of [[q / cuts, a], [q / cuts, b], [(q + 1) / cuts, b], [(q + 1) / cuts, a]]) { const h = h0 + (h1 - h0) * f, r = r0 + (r1 - r0) * f, d = flat ? m : w; P.pos.push(x + Math.cos(w) * r, y + h, z + Math.sin(w) * r); P.nor.push(Math.cos(d) * c, t, Math.sin(d) * c); P.uv.push(w * .3, h * .45); } P.idx.push(k, k + 2, k + 1, k, k + 3, k + 2); } } }
    }

    // floors: the low strip along the front, and the raised floor behind it
    const L = X1 - X0;
    surf('floor', C.red, [X0 - .2, 0, ZE], E1, [0, 0, 1], L + .2, ZF - ZE + .235, .02);
    surf('floor', C.red, [XL, 0, ZE], E1, [0, 0, 1], X0 - .2 - XL, ZF - ZE, .05);
    surf('floor', C.red, [X0, YP, ZB], E1, [0, 0, 1], L, ZE - ZB, .02);
    surf('floor', C.riser, [X0, 0, ZE], E1, E2, L, YP, .03);
    // right-hand wall, with the small window
    const zu = z => z - ZB, wall = [], dado = [], hz = [zu(-1.686), zu(-.633)], hy = [.988, 1.802], lu = zu(ZF);
    dado.push(rect(0, zu(ZE), YP, .56), rect(zu(ZE), lu, 0, .5));
    wall.push(rect(0, zu(ZP), .5, CEIL), rect(zu(ZP), zu(ZE), .5, 2.3), [[zu(ZP), 2.3], [zu(ZE), 2.3], [zu(ZE), slope(ZE)], [zu(ZP), slope(ZP)]], [[zu(ZE), .44], [hz[0], .44], [hz[0], slope(-1.686)], [zu(ZE), slope(ZE)]],
      rect(hz[0], hz[1], .44, hy[0]), [[hz[0], hy[1]], [hz[1], hy[1]], [hz[1], slope(-.633)], [hz[0], slope(-1.686)]], [[hz[1], .44], [lu, .44], [lu, slope(ZF)], [hz[1], slope(-.633)]]);
    surf('lime', C.lime, [X1, 0, ZB], E3, E2, lu, slope(ZP), .025, wall);
    surf('dark', C.dado, [X1 - .002, 0, ZB], E3, E2, lu, .56, .025, dado);
    // window reveal
    piece('lime', C.lime); { const [za, zb] = [-1.686, -.633], t = .012; box(X1, W - .19, hy[0] - t, hy[0], za, zb, 'xXyzZ'); box(X1, W - .19, hy[1], hy[1] + t, za, zb, 'xXYzZ'); box(X1, W - .19, ...hy, za - t, za, 'xXyYz'); box(X1, W - .19, ...hy, zb, zb + t, 'xXyYZ'); }
    // back wall and its door
    const [d0, d1, dy0, dy1] = DOOR, xu = x => x - X0;
    surf('lime', C.lime, [X0, 0, ZB], E1, E2, L, CEIL, .025, [rect(0, xu(d0), .54, CEIL), rect(xu(d0), xu(d1), dy1, CEIL), rect(xu(d1), L, .54, CEIL)]);
    surf('dark', C.dado, [X0, 0, ZB + .002], E1, E2, L, .6, .025, [rect(0, xu(d0), YP, .6), rect(xu(d1), L, YP, .6)]);
    piece('plain', 0x050505); box(d0 - .02, d1 + .02, dy0 - .02, dy1 + .02, ZB - .13, ZB - .115, 'zxXyY'); piece('wood', C.door); { const m = (d0 + d1) / 2; for (let i = 0; i < 6; i++) { const w = (d1 - d0) / 6; box(d0 + i * w + .003, d0 + (i + 1) * w - .003, dy0, dy1, ZB - .1, ZB - .07 + (i % 2) * .004, 'zyY'); } for (const y of [.62, 1.12, 1.66]) for (const [a, b] of [[d0, m - .012], [m + .012, d1]]) box(a, b, y, y + .11, ZB - .07, ZB - .045, 'zxX'); }
    piece('wood', C.frame); box(d0 - .135, d0, YP, dy1 + .16, ZB - .1, ZB + .055, 'zy'); box(d1, d1 + .135, YP, dy1 + .16, ZB - .1, ZB + .055, 'zy'); box(d0, d1, dy1, dy1 + .16, ZB - .1, ZB + .05, 'zxX'); box(d0 - .2, d1 + .2, dy1 + .16, dy1 + .2, ZB, ZB + .085, 'z'); box(d0 - .06, d1 + .06, YP, dy0, ZB - .1, ZB + .1, 'zy');
    piece('plain', C.brass, .4); turned((d0 + d1) / 2 + .06, 1.24, ZB - .035, [[0, .012], [.012, .02], [.05, .02], [.062, .012]], 10);
    // left-hand end wall, and the low partition in front of it
    surf('lime', C.lime, [X0, 0, ZB], E3, E2, zu(ZE), slope(ZP), .025, [rect(0, zu(ZP), .54, CEIL), rect(zu(ZP), zu(ZE), .54, 2.5), [[zu(ZP), 2.5], [zu(ZE), 2.5], [zu(ZE), slope(ZE)], [zu(ZP), slope(ZP)]]]);
    surf('dark', C.dado, [X0 + .002, 0, ZB], E3, E2, zu(ZE), .6, .025, [rect(0, zu(ZE), YP, .6)]);
    const pt = 1.794, pl = PASS - ZE;
    surf('lime', C.lime, [X0, 0, ZE], E3, E2, pl, pt, .025, [rect(0, pl, .24, pt)]); surf('dark', C.dado, [X0 + .002, 0, ZE], E3, E2, pl, .3, .025);
    surf('lime', C.lime, [X0 - .2, 0, PASS], E1, E2, .2, pt, .03); surf('lime', C.lime, [X0 - .2, 0, ZE], E3, E2, pl, pt, .05);
    surf('dark', 0x77736a, [X0 - .2, pt, PASS], E1, [0, 0, -1], .2, pl, .03);
    // slatted screen above the partition
    piece('wood', 0x6b6052); for (let i = 0; i < 11; i++) { const y = pt + .05 + i * .1; box(X0 - .11, X0 - .085, y, y + .055, ZE + .05, -1.62, i ? 'z' : 'z'); } piece('wood', 0x6d6a61); box(X0 - .13, X0 - .05, pt, slope(-2.06), ZE, ZE + .075, 'yz'); piece('wood', C.raft); box(X0 - .12, X0 - .07, pt, slope(-1.6), -1.64, -1.59, 'y');
    // the room beyond the partition is not in the photos: bare walls only, left in shade
    surf('lime', C.lime, [XL, 0, ZE], E1, E2, X0 - .2 - XL, slope(ZE), .05); surf('lime', C.lime, [XL, 0, ZE], E3, E2, ZF - ZE, slope(ZE), .05, [[[0, 0], [ZF - ZE, 0], [ZF - ZE, slope(ZF)], [0, slope(ZE)]]]);
    // front wall from inside: low wall, door and the two slatted openings
    const fx = x => X1 - x, top = slope(ZF), F = X1 - XL, oL = [3.857, 5.955, .75, 2.2], dr = [6, 6.76], oR = [7.074, 9.714, .767, 2.2];
    surf('lime', C.lime, [X1, 0, ZF], [-1, 0, 0], E2, F, top, .025, [rect(fx(oR[0]), fx(dr[1]), .7, 2.22), rect(fx(oL[0]), F, .7, 2.22), rect(fx(dr[0]), fx(oL[1]), .7, 2.22)]);
    surf('dark', C.low, [X1, 0, ZF], [-1, 0, 0], E2, F, .767, .025, [rect(0, fx(oR[1]), 0, .767), rect(fx(oR[1]), fx(oR[0]), 0, .767), rect(fx(oR[0]), fx(dr[1]), 0, .72), rect(fx(dr[0]), fx(oL[1]), 0, .72), rect(fx(oL[1]), fx(oL[0]), 0, .75), rect(fx(oL[0]), F, 0, .72)]);
    piece('wood', C.frame); box(XL, X1, 2.2, top + .03, ZF - .035, ZF + .02, 'YZxX');
    piece('dark', C.low); box(oR[0], X1, .72, .768, ZF - .05, ZF, 'ZX'); box(oL[0], oL[1], .705, .752, ZF - .05, ZF, 'Z');
    // inner edges of the openings
    { const t = .003, d = -.09, side = (a, b, c, e) => { box(a, a + t, c, e, ZF, d, 'xyYZz'); box(b - t, b, c, e, ZF, d, 'XyYZz'); }; piece('dark', C.low); side(...oR.slice(0, 2), oR[2], 2.2); side(...oL.slice(0, 2), oL[2], 2.2); box(oR[0], oR[1], oR[2], oR[2] + t, ZF, d, 'yxXzZ'); box(oL[0], oL[1], oL[2], oL[2] + t, ZF, d, 'yxXzZ'); piece('wood', C.frame); side(...dr, 0, 2.2); for (const [a, b] of [oR, oL, dr]) box(a, b, 2.2 - t, 2.2, ZF, d, 'YxXzZ'); }
    // the wooden slats, as seen from inside
    for (const [m, b] of model.parts.slats) { const [x0, x1, y0, y1, z0, z1] = b, g = .0012; if (z1 < .05 && z1 > -.25 && x1 < 9.75 && y1 < 2.3) { piece('wood', m === 'slat' ? C.slat : m === 'pale' ? 0xa89c89 : C.frame); box(x0 - g, x1 + g, y0 - g, y1 + g, z0 - g, (z0 + z1) / 2, 'Z'); } else if (x0 > 9.75 && x1 < W && z0 < -.55 && z1 > -1.75) { piece(m === 'metal' ? 'plain' : 'wood', m === 'slat' ? C.slat : m === 'metal' ? 0x3a3a3a : C.frame); box(x0 - g, (x0 + x1) / 2, y0 - g, y1 + g, z0 - g, z1 + g, 'X'); } }
    // the low roof over the front strip: boards, rafters and battens
    const sl = Math.hypot(1, .598), down = [0, -.598 / sl, 1 / sl], nrm = [0, -1 / sl, -.598 / sl], run = (ZF - ZP) * sl;
    surf('under', C.under, [XL, slope(ZP), ZP], E1, down, X1 - XL, run, .04);
    piece('wood', C.raft); for (let x = XL + .3; x < X1; x += .56) slab([x, slope(ZP), ZP], E1, nrm, down, .055, .085, run, 'yzZ'); piece('wood', 0x5b5046); for (let i = 1; i < 8; i++) { const t = i * .325; slab([XL, slope(ZP) + down[1] * t, ZP + down[2] * t], E1, nrm, down, X1 - XL, .02, .035, 'yxX'); }
    surf('wood', C.black, [XL, 2.45, ZP], E1, E2, X1 - XL, slope(ZP) - 2.45, .04);
    // flat ceiling over the raised floor: pale boards, battens and beams
    surf('board', C.board, [X0, CEIL, ZB], E1, E3, L, ZP - ZB, .03);
    piece('wood', 0x3f4346); for (let z = ZB + .42; z < ZP - .2; z += .46) box(X0, X1, CEIL - .035, CEIL, z, z + .05, 'YxX');
    piece('wood', C.black); for (const x of [5.75, 6.42, 7.08, 7.78, 8.44, 9.1]) box(x, x + .095, CEIL - .15, CEIL - .02, ZB, ZP + .02, 'YzZ');
    // main beam on its pillar, the bands along the walls and the wall posts
    piece('wood', C.black); box(X0, X1, 2.24, 2.5, ZP - .1, ZP + .1, 'xX'); box(PX - .5, PX + .5, 2.16, 2.24, ZP - .07, ZP + .07, 'Y'); box(PX - .36, PX + .36, 2.09, 2.16, ZP - .068, ZP + .068, 'Y'); box(PX - .22, PX + .22, 2.02, 2.09, ZP - .066, ZP + .066, 'Y'); box(PX - .1, PX + .1, 1.93, 2.02, ZP - .095, ZP + .095);
    piece('wood', C.black, .15); turned(PX, YP, ZP, [[0, .125], [.05, .125], [.065, .105], [.09, .118], [.115, .118], [.135, .098], [.16, .1], [.175, .092], [1.47, .084], [1.49, .1], [1.515, .1], [1.535, .08], [1.56, .096], [1.585, .096], [1.61, .082], [1.67, .098]], 8, .3927); box(PX - .13, PX + .13, YP, YP + .045, ZP - .13, ZP + .13, 'y');
    piece('wood', C.black); box(X1 - .045, X1, 2.31, CEIL, ZB, ZP - .1, 'XY'); box(X1 - .05, X1, 2.21, 2.31, ZB, ZB + .34, 'XY'); box(X1 - .05, X1, 2.16, 2.31, ZP - .36, ZP - .1, 'XY'); box(X0, X0 + .045, 2.23, CEIL, ZB, ZP - .1, 'xY'); box(X0, X1, 2.32, CEIL, ZB, ZB + .045, 'zYxX');
    for (const x of [X0, X1 - .055]) box(x, x + .055, YP, 2.24, ZP - .085, ZP + .085, 'yY'); box(7.3, 7.46, YP, 2.32, ZB, ZB + .05, 'zyY');
    piece('wood', 0x55504a); box(X0 + .02, X0 + .05, 2.12, 2.15, ZB + .1, ZP - .1, ''); 

    // furniture that belongs to the hall: the old desk, the television, two chairs, switches and lamps
    piece('wood', C.desk, .2); { const x0 = 9.08, x1 = 9.66, z0 = -4.1, z1 = -3.12, t = 1.06; box(x0 - .03, x1 + .03, t - .03, t, z0 - .04, z1 + .04); box(x0 + .02, x1, t - .22, t - .03, z0 + .02, z1 - .02, 'Y'); for (const z of [z0 + .09, z0 + .53]) box(x0 + .004, x0 + .02, t - .19, t - .055, z, z + .37, 'X');
      for (const x of [x0 + .05, x1 - .05]) for (const z of [z0 + .05, z1 - .05]) turned(x, YP, z, [[0, .018], [.05, .026], [.075, .02], [.1, .032], [.13, .024], [.16, .034], [.36, .026], [.4, .036], [.43, .024], [.46, .036], [.58, .036]], 10); }
    piece('plain', C.brass, .4); for (const z of [-3.83, -3.39]) turned(9.078, .93, z, [[0, .008], [.012, .014], [.024, .008]], 8);
    piece('plain', 0x17181a, .5); box(X1 - .075, X1 - .03, 1.655, 2.06, -3.71, -2.98, ''); piece('tv', C.tv, 1); box(X1 - .077, X1 - .076, 1.675, 2.045, -3.695, -2.995, 'XyYzZ');
    piece('plain', C.white, .2); box(X1 - .04, X1, 1.77, 1.89, -2.84, -2.62, 'X'); box(X1 - .025, X1, 1.89, 2.3, -2.74, -2.715, 'XyY'); box(X0, X0 + .045, 1.6, 1.79, ZE - .135, ZE + .065, 'x'); piece('plain', 0x2a2a2a); for (let i = 0; i < 3; i++) box(X0 + .045, X0 + .052, 1.71, 1.75, ZE - .11 + i * .06, ZE - .085 + i * .06, 'x'); for (let i = 0; i < 2; i++) box(X1 - .046, X1 - .04, 1.815, 1.845, -2.8 + i * .08, -2.775 + i * .08, 'X');
    piece('plain', 0x4a4a48); box(7.7, 7.74, 2.41, 2.46, ZB + .045, ZB + .19, 'z'); box(X0 + .145, X0 + .155, 2.27, slope(-1.5), -1.505, -1.495, 'yY'); box(X0 + .13, X0 + .17, 2.235, 2.29, -1.52, -1.48);
    chair(9.0, 0, -1.02, -2.2); chair(6.0, YP, -3.45, Math.PI / 2 - .25);
    // a moulded plastic armchair; turn 0 faces +z
    function chair(cx, cy, cz, turn) {
      piece('plain', C.chair, .35); const c = Math.cos(turn), s = Math.sin(turn), put = p => [cx + p[0] * c + p[2] * s, cy + p[1], cz - p[0] * s + p[2] * c], sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
      const sheet = (nu, nv, f, th) => { const grid = [], id = (i, j) => i * (nv + 1) + j; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) grid.push(f(i / nu, j / nv));
        const N = grid.map((_, k) => { const i = k / (nv + 1) | 0, j = k % (nv + 1), a = grid[id(Math.min(nu, i + 1), j)], b = grid[id(Math.max(0, i - 1), j)], d = grid[id(i, Math.min(nv, j + 1))], e = grid[id(i, Math.max(0, j - 1))], p = a.map((v, q) => v - b[q]), r = d.map((v, q) => v - e[q]), n = [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l); });
        for (const side of [1, -1]) { const b = P.pos.length / 3; grid.forEach((g, k) => { P.pos.push(...put(g.map((v, q) => v + N[k][q] * th * side / 2))); const n = put(N[k].map(v => v * side)); P.nor.push(n[0] - cx, n[1] - cy, n[2] - cz); P.uv.push(0, 0); }); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + id(i, j), q = b + id(i + 1, j); if (side > 0) P.idx.push(a, q, a + 1, a + 1, q, q + 1); else P.idx.push(a, a + 1, q, a + 1, q + 1, q); } } };
      const rim = a => { const k = Math.cos(a), back = sm(.15, .95, -k); return { h: .62 + .2 * back - .05 * sm(.2, .75, k), o: .285 + .02 * back }; };      // a = 0 at the front opening
      sheet(26, 7, (u, v) => { const a = .62 + u * (6.28319 - 1.24), q = rim(a), r0 = .225, r = r0 + (q.o - r0) * v ** .8 + .035 * sm(.8, 1, v), y = .4 + (q.h - .4) * v - .02 * sm(.86, 1, v); return [Math.sin(a) * r, y, Math.cos(a) * r * (Math.cos(a) > 0 ? .95 : 1)]; }, .014);
      sheet(10, 10, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = Math.sqrt(1 - .5 * b * b), m = Math.sqrt(1 - .5 * a * a); return [a * k * .245, .405 + .018 * (a * a + Math.max(0, -b) ** 2) - .022 * sm(.7, 1, b), b * m * .25]; }, .016);
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const t = put([x * .2, .42, z * .205]), f = put([x * .27, 0, z * .275]), d = f.map((v, i) => v - t[i]), l = Math.hypot(...d), y = d.map(v => v / l), x1 = [c * x, 0, -s * x], k = x1[0] * y[0] + x1[1] * y[1] + x1[2] * y[2]; let ax = x1.map((v, i) => v - y[i] * k); const q = Math.hypot(...ax); ax = ax.map(v => v / q); const az = [ax[1] * y[2] - ax[2] * y[1], ax[2] * y[0] - ax[0] * y[2], ax[0] * y[1] - ax[1] * y[0]]; slab(t.map((v, i) => v - ax[i] * .03 - az[i] * .022), ax, y, az, .046, l, .044, 'y'); }
      for (const x of [-1, 1]) { const t = put([x * .2, .585, .215]), f = put([x * .215, .4, .215]), d = f.map((v, i) => v - t[i]), l = Math.hypot(...d), y = d.map(v => v / l), ax = [c, 0, -s], az = [s, 0, c]; slab(t.map((v, i) => v - ax[i] * .022 - az[i] * .02), ax, y, az, .044, l, .04, 'yY'); }
    }
    // every triangle faces the way its corners do
    pieces.forEach(q => { const p = q.pos, n = q.nor, t = q.idx; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], g = cross([p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]); if (g[0] * n[a] + g[1] * n[a + 1] + g[2] * n[a + 2] < 0) { const k = t[i + 1]; t[i + 1] = t[i + 2]; t[i + 2] = k; } } });
    // floors look up, and the walls on the left look right
    surfs.forEach(q => { q.flip = q.tex === 'floor' && q.v[2] === 1 || (q.u[2] === 1 && q.v[1] === 1 && (q.o[0] === XL || Math.abs(q.o[0] - X0) < .01)); });
    // pack the light maps on one sheet, tallest first
    let x = 1, y = 1, h = 0; [...surfs].map(q => { q.w = Math.max(2, Math.ceil(q.lu / q.step)) + 1; q.h = Math.max(2, Math.ceil(q.lv / q.step)) + 1; q.turn = q.h > q.w; return q; }).sort((a, b) => b.h - a.h || b.w - a.w).forEach(q => { if (x + q.w + 2 > ATLAS) { x = 1; y += h + 2; h = 0; } q.x = x; q.y = y; x += q.w + 2; h = Math.max(h, q.h); q.end = y + h; });
    return { surfs, pieces };
  }

  function create(THREE, model, tex, makeCanvas) {
    const { surfs, pieces } = plan(model), light = root.HALL_LIGHT, sizeY = light.h, group = new THREE.Group(), U = { gain: { value: new THREE.Vector3(1, 0, 0) }, tint: { value: new THREE.Color(1, 1, 1) }, expo: { value: 1 }, lampK: { value: 0 }, skyK: { value: new THREE.Color(1, 1, 1) } };
    // The light was worked out twice, once with dark walls and once with pale ones; any wall colour lies between the two.
    // Three kinds of light (day, sun, lamps), three colours each, stored as square roots.
    const bytes = t => { const raw = atob(t), a = new Uint8Array(raw.length); for (let i = 0; i < a.length; i++) a[i] = raw.charCodeAt(i); return a; }, ends = [bytes(light.corners[0]), bytes(light.corners[1])], n = ends[0].length / 9;
    const sheets = ['day', 'sun', 'lamp'].map(k => [0, 1].map(e => { const im = tex['h_' + k + e].image, c = makeCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height); }));
    const blend = (a, b, out, step, w) => { for (let i = 0; i < a.length; i += step) for (let j = 0; j < 3; j++) { const p = a[i + j] * a[i + j], q = b[i + j] * b[i + j]; out[i + j] = Math.sqrt(Math.max(0, p + (q - p) * w[j])); } };
    const lin = c => new THREE.Color(c).convertSRGBToLinear(), wasLegacy = THREE.ColorManagement && THREE.ColorManagement.legacyMode === false, tone = c => { const k = new THREE.Color(c); return wasLegacy ? k : k.convertSRGBToLinear(); };
    const vert = flat => `attribute vec3 tone; ${flat ? 'attribute vec2 spot;' : 'attribute vec3 la, lb, lc;'} attribute float gloss; varying vec3 vT, vP, vN; varying vec2 vU${flat ? ', vS' : ''}; varying float vG; ${flat ? '' : 'varying vec3 vL; uniform vec3 gain;'}
      void main(){ vT = tone; vU = uv; vP = position; vN = normal; vG = gloss; ${flat ? 'vS = spot;' : `vL = la * la * gain.x + lb * lb * gain.y + lc * lc * gain.z;`} gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
    const frag = (flat, shiny) => `uniform sampler2D map; ${flat ? 'uniform sampler2D mapA, mapB, mapC; varying vec2 vS;' : 'varying vec3 vL;'} uniform vec3 gain, tint, skyK; uniform float expo, lampK; varying vec3 vT, vP, vN; varying vec2 vU; varying float vG;
      #include <common>
      float win(vec3 p, vec3 r, float x0, float x1, float y0, float y1, float s){ if (r.z < .02) return 0.; vec3 q = p + r * ((${ZF.toFixed(2)} - p.z) / r.z); s *= .5 + distance(p, q) * .35; return smoothstep(x0 - s, x0 + s, q.x) * smoothstep(x1 + s, x1 - s, q.x) * smoothstep(y0 - s, y0 + s, q.y) * smoothstep(y1 + s, y1 - s, q.y); }
      float bulb(vec3 p, vec3 r, vec3 l, float s){ vec3 d = l - p; float k = max(0., dot(normalize(d), r)); return pow(k, s); }
      void main(){ vec3 base = pow(texture2D(map, vU).rgb, vec3(2.2)) * vT; ${flat ? `vec3 a = texture2D(mapA, vS).rgb, b = texture2D(mapB, vS).rgb, c = texture2D(mapC, vS).rgb; vec3 vL = a * a * gain.x + b * b * gain.y + c * c * gain.z;` : ''}
        vec3 lit = base * vL * tint;
        float g = vG; ${shiny ? 'g = .55 + .5 * texture2D(map, vU).g;' : ''}
        if (g > .01) { vec3 v = normalize(vP - cameraPosition), nn = normalize(vN), r = reflect(v, nn); float f = .035 + .6 * pow(1. - clamp(-dot(v, nn), 0., 1.), 4.);
          float w = win(vP, r, 7.1, 9.7, .78, 2.18, .16) * .55 + win(vP, r, 6.05, 6.72, .1, 2.18, .13); float o = ${shiny ? '.55' : '1.'};
          lit += g * f * o * (skyK * w + lampK * vec3(1., .88, .7) * 5. * (bulb(vP, r, vec3(${LAMPS[0].map(v => v.toFixed(3)).join()}), ${shiny ? '70.' : '160.'}) + bulb(vP, r, vec3(${LAMPS[1].map(v => v.toFixed(3)).join()}), ${shiny ? '70.' : '160.'}))); }
        gl_FragColor = vec4(lit * expo, 1.);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`;
    const plain = (() => { const c = makeCanvas(4, 4), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); return new THREE.CanvasTexture(c); })();
    const maps = { floor: tex.h_floor, lime: tex.h_lime, dark: tex.h_dark, wood: tex.h_wood, under: tex.h_wood, board: tex.h_dark, plain, tv: plain }; for (const k in maps) { const t = maps[k]; t.encoding = THREE.LinearEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
    const lm = sheets.map(([a]) => { const c = makeCanvas(a.width, a.height), t = new THREE.CanvasTexture(c); t.encoding = THREE.LinearEncoding; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.anisotropy = 1; t.needsUpdate = true; return t; });
    const SCALE = { floor: [1 / 4.6, 1 / 4.6], lime: [1 / 3, 1 / 3], dark: [1 / 2, 1 / 2], wood: [.5, 1.2], under: [.4, 1.5], board: [1 / 2, 1 / 2] }, top = light.max;
    const mesh = (key, flat, B) => { const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); f('position', B.pos, 3); f('normal', B.nor, 3); f('uv', B.uv, 2); f('tone', B.tone, 3); f('gloss', B.gloss, 1); if (flat) f('spot', B.spot, 2); else ['la', 'lb', 'lc'].forEach((k, i) => f(k, B.l[i], 3)); g.setIndex(B.idx);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Object.assign({ map: { value: maps[key] } }, flat ? { mapA: { value: lm[0] }, mapB: { value: lm[1] }, mapC: { value: lm[2] } } : {}, U), vertexShader: vert(flat), fragmentShader: frag(flat, key === 'floor') })); m.raycast = () => {}; group.add(m); return g; };
    const bins = {}, bin = k => bins[k] = bins[k] || { pos: [], nor: [], uv: [], tone: [], gloss: [], spot: [], l: [[], [], []], idx: [] };
    surfs.forEach((s, id) => { const B = bin(s.tex + '|1'), c = tone(s.color), nr = cross(s.u, s.v), sg = s.flip ? -1 : 1, k = SCALE[s.tex] || [1, 1]; s.polys.forEach(p => { const b = B.pos.length / 3; p.forEach(([a, d]) => { for (let i = 0; i < 3; i++) { B.pos.push(s.o[i] + s.u[i] * a + s.v[i] * d); B.nor.push(nr[i] * sg); } B.uv.push(s.tex === 'floor' ? (s.o[0] + a - X0 + .2) * k[0] : a * k[0] + id * .31, s.tex === 'floor' ? (s.v[2] ? -(s.o[2] + d) : d) * k[1] : d * k[1] + id * .17); B.tone.push(c.r, c.g, c.b); B.gloss.push(0); B.spot.push((s.x + .5 + a / s.lu * (s.w - 1)) / ATLAS, (s.y + .5 + d / s.lv * (s.h - 1)) / sizeY); }); for (let i = 1; i + 1 < p.length; i++) B.idx.push(...(sg > 0 ? [b, b + i, b + i + 1] : [b, b + i + 1, b + i])); }); });
    let at = 0; pieces.forEach(p => { const B = bin(p.tex + '|0'), c = tone(p.color), b = B.pos.length / 3, m = p.pos.length / 3; (B.runs = B.runs || []).push([b, at, m]); for (const k of ['pos', 'nor', 'uv']) for (const v of p[k]) B[k].push(v); for (let i = 0; i < m; i++) { B.tone.push(c.r, c.g, c.b); B.gloss.push(p.gloss); for (let q = 0; q < 3; q++) for (let j = 0; j < 3; j++) B.l[q].push(0); } at += m; for (const i of p.idx) B.idx.push(i + b); });
    for (const k in bins) { const [t, f] = k.split('|'); bins[k].geo = mesh(t, f === '1', bins[k]); }
    function paint(color) {                  // new colour for the walls, and the light they throw back
      const c = tone(color), w = [c.r, c.g, c.b].map(v => (Math.pow(2.6, (v * .95 - light.walls[0]) / (light.walls[1] - light.walls[0])) - 1) / 1.6);
      sheets.forEach(([a, b], k) => { const t = lm[k], g = t.image.getContext('2d'), o = g.createImageData(a.width, a.height); blend(a.data, b.data, o.data, 4, w); for (let i = 3; i < o.data.length; i += 4) o.data[i] = 255; g.putImageData(o, 0, 0); t.needsUpdate = true; });
      const mixed = new Uint8Array(ends[0].length); blend(ends[0], ends[1], mixed, 3, w);
      for (const k in bins) { const B = bins[k], [kind, flat] = k.split('|'); if (kind === 'lime') { const t = B.geo.attributes.tone; for (let i = 0; i < t.count; i++) t.setXYZ(i, c.r, c.g, c.b); t.needsUpdate = true; }
        if (flat === '0') ['la', 'lb', 'lc'].forEach((name, q) => { const t = B.geo.attributes[name]; B.runs.forEach(([to, from, m]) => { for (let i = 0; i < m; i++) { const f = (q * n + from + i) * 3; t.setXYZ(to + i, mixed[f] / 255, mixed[f + 1] / 255, mixed[f + 2] / 255); } }); t.needsUpdate = true; }); }
    }
    paint(C.lime);
    // the two bulbs and the glow around them
    const halo = (() => { const c = makeCanvas(64, 64), g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 1, 32, 32, 32); k.addColorStop(0, 'rgba(255,240,214,1)'); k.addColorStop(.16, 'rgba(255,222,170,.55)'); k.addColorStop(.45, 'rgba(255,196,120,.13)'); k.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const bulbs = LAMPS.map(p => { const b = new THREE.Mesh(new THREE.SphereGeometry(.034, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); b.position.set(...p); h.position.set(...p); h.scale.setScalar(.75); b.raycast = h.raycast = () => {}; group.add(b, h); return [b, h]; });
    group.traverse(o => { o.castShadow = o.receiveShadow = false; }); model.scene.add(group); group.updateMatrixWorld(true);
    // inside runs from 0 (seen from the yard) to 1 (standing in the hall), as eyes adjust
    const S = { day: [26, 11, .5, .34], evening: [1.2, 0, 2.6, 1.7], rain: [32, 0, 1.15, .5] };
    let shown = S.day.slice(), goal = S.day, eye = 0;
    function apply() { U.gain.value.set(shown[0] * top[0], shown[1] * top[1], shown[2] * top[2]); U.lampK.value = shown[2] * .4; U.skyK.value.setRGB(.95, .98, 1).multiplyScalar(Math.min(1.6, shown[0] * .08)); U.expo.value = shown[3] + (1 - shown[3]) * eye; bulbs.forEach(([b, h]) => { b.material.color.setRGB(1, .93, .8).multiplyScalar(.35 + .65 * Math.min(1, shown[2] * .8)); h.material.opacity = Math.min(1, shown[2]) * .8; }); }
    apply();
    return { group, paint, inside: (x, z) => z < -.05 && z > ZB - .3 && x > XL && x < X1 + .1,
      set(name, quick) { goal = S[name]; if (quick) { shown = goal.slice(); apply(); } },
      tick(dt, within) { let busy = false; const e = 1 - Math.exp(-dt * 3); shown = shown.map((v, i) => { const d = goal[i] - v; if (Math.abs(d) < .002) return goal[i]; busy = true; return v + d * e; }); const w = within ? 1 : 0; if (Math.abs(w - eye) > .003) { eye += (w - eye) * (1 - Math.exp(-dt * 4)); busy = true; } else eye = w; if (busy) apply(); return busy; },
      settle(within) { eye = within ? 1 : 0; apply(); } };
  }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  root.HomeHall = { plan, create, ATLAS, LAMPS, size: { X0, X1, XL, ZF, ZE, ZP, ZB, YP, PX }, slope, LIME: C.lime, textures: ['h_floor', 'h_lime', 'h_dark', 'h_wood', 'h_day0', 'h_day1', 'h_sun0', 'h_sun1', 'h_lamp0', 'h_lamp1'] };
})(typeof globalThis !== 'undefined' ? globalThis : window);
