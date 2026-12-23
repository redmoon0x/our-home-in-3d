/* The house and yard. Units are metres (estimated from the photos).
   x runs left to right as you face the front, y is up, z comes toward you.
   The front wall stands at z = 0, its left corner at x = 0. */
(function (root) {
  'use strict';

  // ---- Sizes worked out from the five photos ------------------------------
  const W = 10, D = 7.44;                       // walls: width and depth
  const RIDGE = { y: 5.247, z: -4.79, x1: 4.876, x2: 7.331 };
  const SLOPE = { front: .598, back: .672, left: .618, right: .599 };
  const EAVE = { front: 1.08, back: .7, left: .8, right: .9 };   // overhangs
  const TILE_W = .2045, TILE_ROW = .3256;

  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function noise2(x, y) {
    const f = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return lerp(lerp(f(i, j), f(i + 1, j), a), lerp(f(i, j + 1), f(i + 1, j + 1), a), b);
  }
  const fbm = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1 + 7, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3 + 3) * .15;

  // Ground falls a little toward the right and the back, as in the photos
  function ground(x, z) {
    const fx = clamp(x / W, -.4, 1.4), fz = clamp(-z / D, -.5, 1.5);
    const away = smooth(3, 12, Math.hypot(Math.max(0, Math.abs(x - 5) - 5), Math.max(0, Math.abs(z + 3.7) - 3.7)));
    return -.535 - .085 * fx - .075 * fz - .02 * fx * fz + (fbm(x * .35, z * .35) - .5) * (.05 + away * .55);
  }
  const roofY = {
    front: (x, z) => RIDGE.y - SLOPE.front * (z - RIDGE.z), back: (x, z) => RIDGE.y - SLOPE.back * (RIDGE.z - z),
    left: x => RIDGE.y - SLOPE.left * (RIDGE.x1 - x), right: x => RIDGE.y - SLOPE.right * (x - RIDGE.x2)
  };

  function build(THREE, tex, makeCanvas, shadowSize, lite) {   // lite: fewer small pieces, for phones
    const parts = { wet: [], leaves: [] };   // what moods.js needs to change for evening and rain
    if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;   // read hex colours as sRGB
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const scene = new THREE.Scene(), house = new THREE.Group(), yard = new THREE.Group(), trees = [];
    scene.add(house, yard);
    const R = rng(11);

    // ---- Small helpers -----------------------------------------------------
    const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: .93, metalness: 0 }, o));
    const lam = o => new THREE.MeshLambertMaterial(o);
    function canvasTex(w, h, draw, repeat) {
      const c = makeCanvas(w, h), g = c.getContext('2d'); draw(g, w, h);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }
    function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true, recv = true) {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; parent.add(m); return m;
    }
    const box = (p, mat, x0, x1, y0, y1, z0, z1, cast = true) =>
      add(p, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, cast);
    function meshFrom(pos, uv, idx, col) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, col.length / (pos.length / 3)));
      g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    function tube(p, mat, pts, r, seg = 40, rad = 6) {
      return add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), seg, r, rad), mat);
    }
    function rod(p, mat, a, b, r, r2 = r, rad = 7) {
      const A = V(...a), B = V(...b), m = add(p, new THREE.CylinderGeometry(r2, r, A.distanceTo(B), rad), mat);
      m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); return m;
    }

    // ---- Materials ---------------------------------------------------------
    const grain = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) { const v = 130 + R() * 110 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(R() * w, R() * h, 1 + R() * 5, 1 + R() * 3); }
    }, true);
    const woodTex = canvasTex(64, 256, (g, w, h) => {
      g.fillStyle = '#c4c0b8'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const v = 90 + R() * 150 | 0; g.fillStyle = `rgba(${v},${v * .97 | 0},${v * .92 | 0},.3)`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 20 + R() * 120); }
    }, true);
    const M = {
      dark: new THREE.MeshBasicMaterial({ color: 0x070605 }), room: new THREE.MeshBasicMaterial({ color: 0x0e0b09 }),
      under: std({ color: 0x3b2a1e, side: THREE.DoubleSide }), rafter: std({ color: 0x5c4431, map: woodTex }),
      frame: std({ color: 0x4a2d20, map: woodTex }), slat: std({ color: 0xa8977e, map: woodTex }), pale: std({ color: 0xc9bfae, map: woodTex }),
      grey: std({ color: 0x9b958b, map: grain }), cement: std({ color: 0x8b8375, map: grain }), stone: std({ color: 0x716a5e, map: grain }), moss: std({ color: 0x5d6147, map: grain }),
            metal: std({ color: 0x2b2d30, roughness: .5, metalness: .4 }), rubber: std({ color: 0x26211d }), soil: std({ color: 0x8a5236, map: grain })
    };
    // Everything that gets painted: its smooth painted surface, and how it looks in the photos
    const painted = { wall: [], base: [], steps: [] };
    function paintable(part, map, photoMap, photoColor, top) { const m = std({ map, side: THREE.DoubleSide }); painted[part].push({ m, map, photoMap, photoColor, top }); return m; }
    const wallMat = n => paintable('wall', tex[n], tex['photo_' + n], { left: 0xd3cdc0, back: 0xe8e4da }[n] || 0xffffff);
    const trim = color => paintable('wall', tex.front, grain, color), ledge = color => paintable('base', tex.plF, grain, color);
    const ST = { side: paintable('steps', grain, grain, 0x85504f), top: paintable('steps', grain, grain, 0xa67a72, true), foot: paintable('steps', grain, grain, 0x5d6147), footTop: paintable('steps', grain, grain, 0x8b8375, true) };
    M.white = trim(0x9b958b); M.whiteFront = trim(0xc78a4e); M.whiteRight = trim(0xa8703c);
    M.black = ledge(0x8b8375);
    const RED = [0x85504f, 0xa67a72, 0x5d6147, 0x8b8375];
    function paint(o) {                    // o: { wall, base, steps, photo }
      for (const part of ['wall', 'base']) painted[part].forEach(p => { p.m.map = o.photo ? p.photoMap : p.map; p.m.color.setHex(o.photo ? p.photoColor : o[part]); });
      painted.steps.forEach((p, i) => { p.m.color.setHex(o.steps === 'base' && !o.photo ? o.base : RED[i]); if (o.steps === 'base' && !o.photo) { p.m.color.multiplyScalar(1.7); if (p.top) p.m.color.lerp(new THREE.Color(0xffffff), .1); } });
    }

    // ---- Walls -------------------------------------------------------------
    // Each wall is drawn flat in (s, y) and stood up by `place`; holes get real depth.
    function wall(outline, holes, place, uvOf, mat, jambMat, depth) {
      const sh = new THREE.Shape(outline.map(p => new THREE.Vector2(...p)));
      holes.forEach(h => sh.holes.push(new THREE.Path([[h[0], h[2]], [h[0], h[3]], [h[1], h[3]], [h[1], h[2]]].map(p => new THREE.Vector2(...p)))));
      const g = new THREE.ShapeGeometry(sh), p = g.attributes.position, uv = [], out = [];
      for (let i = 0; i < p.count; i++) { const s = p.getX(i), y = p.getY(i); uv.push(...uvOf(s, y)); out.push(...place(s, y, 0)); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      // turn faces outward if the placing mirrored them
      const a = V(...place(0, 0, 0)), n = V(...place(1, 0, 0)).sub(a).cross(V(...place(0, 1, 0)).sub(a)), o = V(...place(0, 0, -1)).sub(a);
      if (n.dot(o) > 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
      g.computeVertexNormals(); add(house, g, mat);
      holes.forEach(h => {
        const c = [[h[0], h[2]], [h[1], h[2]], [h[1], h[3]], [h[0], h[3]]], pos = [], ix = [], u = [];
        for (let i = 0; i < 4; i++) { const A = c[i], B = c[(i + 1) % 4], b = pos.length / 3; pos.push(...place(...A, 0), ...place(...B, 0), ...place(...B, -depth), ...place(...A, -depth)); u.push(0, 0, 1, 0, 1, .3, 0, .3); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
        add(house, meshFrom(pos, u, ix), jambMat);
      });
    }
    const F = (s, y, d) => [s, y, d], L = (s, y, d) => [-d, y, -s], RT = (s, y, d) => [W + d, y, -s], B = (s, y, d) => [s, y, -D - d];
    const T0 = .075;                                   // roof thickness above the wall head
    // openings, [from, to, bottom, top]
    const H = { oL: [3.857, 5.955, .75, 2.2], door: [6.0, 6.76, 0, 2.2], oR: [7.074, 9.714, .767, 2.2], dL: [1.148, 2.014, 0, 2.08], wR: [.633, 1.686, .988, 1.802], w1: [3.725, 4.52, .846, 1.73], w2: [1.057, 1.884, .581, 1.526] };
    wall([[0, 0], [W, 0], [W, 2.31], [0, 2.31]], [H.oL, H.door, H.oR], F, (s, y) => [s / W, y / 2.5], wallMat('front'), M.whiteFront, .24);
    wall([[0, 0], [D, 0], [D, 2.16], [0, 2.16]], [H.dL], L, (s, y) => [1 - s / D, y / 2.5], wallMat('left'), M.white, .3);
    const uvR = (s, y) => [s / D, (y - .35) / 3.35], hz = z => roofY.front(0, z) - T0;
    const zt = 2.12, yt = roofY.right(W) - T0, yb = roofY.back(0, -D) - T0, py = 2.435, pz = 2.245;
    wall([[0, .3], [D, .3], [D, py], [pz, py], [pz, hz(-pz) > yt ? yt : hz(-pz)], [zt, yt], [0, hz(0)]], [H.wR], RT, uvR, wallMat('right'), M.whiteRight, .2);
    wall([[pz, py], [D, py], [D, yb], [D - .27, yt], [pz, yt]], [], (s, y, d) => RT(s, y, d - .07), uvR, wallMat('right'), M.white, .1);
    box(house, M.white, W - .07, W - .003, py - .012, py - .002, -D + .01, -pz); box(house, M.white, W - .07, W - .001, py, yt, -pz, -pz + .03);
    const uvB = (s, y) => [1 - s / W, y / 3.5], xl = 1.99, by = 2.336, bx = 2.67;
    wall([[0, 0], [W, 0], [W, by], [bx, by], [bx, yb], [xl, yb], [0, roofY.left(0) - T0]], [H.w1, H.w2], B, uvB, wallMat('back'), M.white, .2);
    wall([[bx, by], [W, by], [W, yb], [bx, yb]], [], (s, y, d) => B(s, y, d - .07), uvB, wallMat('back'), M.white, .1);
    box(house, M.white, bx, W - .01, by - .012, by - .002, -D + .003, -D + .07);

    box(house, M.white, bx - .004, bx + .012, by, yb, -D + .002, -D + .07);

    // ---- Plinth and the base course on the right side ------------------------
    function skirt(a, b, y0, y1, map, u0 = 0, u1 = 1, tint) {
      const n = 24, pos = [], uv = [], ix = [];
      for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); pos.push(x, y0, z, x, y1, z); uv.push(lerp(u0, u1, t), 0, lerp(u0, u1, t), 1); if (i < n) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
      add(house, meshFrom(pos, uv, ix), paintable('base', tex[map], tex['photo_' + map], tint || 0xffffff));
    }
    const e = .105, eb = .13;
    skirt([-e, e], [W + eb, e], -.72, 0, 'plF');
    skirt([-e, -D - eb], [-e, -2.6], -.95, .02, 'plB', .1, .52, 0xa39d95); skirt([-e, -2.6], [-e, -1.15], -.72, .02, 'plF', .34, .47, 0xf3ece2); skirt([-e, -1.15], [-e, e], -.72, 0, 'plF', .42, .545);
    skirt([W + eb, e], [W + eb, -D - eb], -.85, .33, 'plR');
    skirt([W + eb, -D - eb], [-e, -D - eb], -.82, .2, 'plB');
    box(house, ledge(0x716a5e), -e, W + eb, -.02, 0, 0, e - .001); box(house, M.black, -e, 0, -.02, 0, -D - eb, e); box(house, M.black, 0, W, .1, .2, -D - eb + .001, -D);
    box(house, ledge(0xb29a6c), W, W + eb - .001, .3, .33, -D - eb, .02); box(house, ledge(0xc78a4e), W - .01, W + eb - .002, 0, .325, -.2, .02);

    // Soft shade where walls meet roof and ground
    function shade(pts, h, a0) {           // pts: list of [x,y,z] along the dark edge; h: [dx,dy,dz] to the clear edge
      const pos = [], col = [], ix = [];
      pts.forEach((p, i) => { pos.push(...p, p[0] + h[0], p[1] + h[1], p[2] + h[2]); col.push(0, 0, 0, a0, 0, 0, 0, 0); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
      const m = add(house, meshFrom(pos, null, ix, col), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, false, false); m.renderOrder = 2; return m;
    }
    shade([[0, 2.3, .004], [W, 2.3, .004]], [0, -1.15, 0], .62);
    shade([[-.004, 2.16, 0], [-.004, 2.16, -D]], [0, -1.1, 0], .55);
    shade([[W + .004, hz(0), 0], [W + .004, yt, -zt], [W + .004, yt, -D]], [0, -1.2, 0], .5);
    shade([[W, yb, -D - .004], [xl, yb, -D - .004], [0, 2.16, -D - .004]], [0, -1.2, 0], .55);

    // ---- Openings ------------------------------------------------------------
    // the hall behind them is in hall.js
    box(house, M.dark, .1, W - .1, .02, 2.12, -D + .2, -4.95, false); box(house, M.dark, 2.2, W - .2, 2.1, 3, -D + .1, -4.95, false);      // the closed rooms at the back stay dark
    const slats = [], beam = (mat, ...b) => slats.push([mat, b]); parts.slats = slats;
    // right opening
    { const [a, b, y0, y1] = H.oR, m = (a + b) / 2;
      for (const x of [a, m - .035, b - .07]) beam('frame', x, x + .07, y0, y1, -.16, -.05);
      beam('frame', a, b, y0, y0 + .06, -.17, -.04); beam('frame', a, b, 1.36, 1.425, -.165, -.045);
      const n = 13; for (const [p, q] of [[a + .07, m - .035], [m + .035, b - .07]]) for (let i = 0; i < n; i++) { const x = lerp(p, q, (i + .5) / n) - .021; beam('slat', x, x + .042, y0 + .05, y1, -.12 - R() * .006, -.095); } }
    // left opening, with the paler gate in its lower half
    { const [a, b, y0, y1] = H.oL;
      beam('frame', a, a + .06, y0, y1, -.2, -.08); beam('frame', b - .05, b, y0, y1, -.2, -.08);
      const n = 19; for (let i = 0; i < n; i++) { const x = lerp(a + .1, b - .08, (i + .5) / n) - .02; beam('slat', x, x + .04, 1.36, y1, -.16, -.135); beam('slat', x, x + .04, y0 + .04, 1.38, -.105, -.075); }
      for (const x of [a + .045, (a + b) / 2, b - .06]) beam('pale', x, x + .05, y0 + .01, 1.43, -.1, -.045);
      beam('pale', a + .04, b, 1.37, 1.42, -.1, -.05); beam('pale', a + .04, b, y0 + .005, y0 + .06, -.1, -.04); }
    // front door
    beam('frame', 5.985, 6.06, 0, 2.2, -.2, .012); beam('frame', 6.7, 6.775, 0, 2.2, -.2, .012); beam('frame', 6.0, 6.76, 0, .045, -.2, .01);
    // small window on the right side
    { const [a, b, y0, y1] = H.wR, m = (a + b) / 2, z = (p, q) => [-q, -p];
      beam('frame', W - .17, W - .1, y0, y1, ...z(m - .03, m + .03)); for (const s of [a, b - .05]) beam('frame', W - .17, W - .1, y0, y1, ...z(s, s + .05));
      beam('frame', W - .17, W - .1, y0, y0 + .05, ...z(a, b)); beam('frame', W - .17, W - .1, y1 - .05, y1, ...z(a, b));
      for (let i = 0; i < 5; i++) { const y = lerp(y0 + .05, y1 - .05, .16 + .175 * i) - .025; beam('slat', W - .137, W - .083, y, y + .05, ...z(a + .05, m - .03)); beam('slat', W - .137, W - .083, y, y + .05, ...z(m + .03, b - .05)); } }
    // back windows
    for (const [a, b, y0, y1] of [H.w1, H.w2]) { const m = (a + b) / 2 - .03, f = 'cement';
      beam('frame', m, m + .055, y0, y1, -D + .1, -D + .15); beam('frame', a, a + .06, y0, y1, -D + .1, -D + .16); beam('frame', b - .04, b, y0, y1, -D + .1, -D + .16); beam(f, a, b, y0, y0 + .02, -D, -D + .16);
      for (let i = 1; i < 9; i++) { const y = lerp(y0, y1, i / 9); beam('metal', a, b, y, y + .012, -D + .13, -D + .142); } }
    // left door
    beam('frame', .1, .17, 0, 2.08, -2.02, -1.95); beam('frame', .1, .17, 0, 2.08, -1.21, -1.14); beam('stone', -.02, .3, 0, .03, -2.014, -1.148);
    // merge by material so the whole set costs a handful of draw calls
    { const by = {}; slats.forEach(([m, b]) => (by[m] = by[m] || []).push(b));
      for (const k in by) { const pos = [], nor = [], uv = [], ix = [];
        by[k].forEach(([x0, x1, y0, y1, z0, z1]) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), b0 = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ou = R();
          for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + (x0 + x1) / 2, p.getY(i) + (y0 + y1) / 2, p.getZ(i) + (z0 + z1) / 2); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i) * .3 + ou, u.getY(i) + ou * 3); }
          for (const i of g.index.array) ix.push(i + b0); });
        const g = meshFrom(pos, uv, ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); add(house, g, M[k]); } }
    // dark backing so the far windows don't show through the house
    box(house, M.dark, 3.6, 4.65, .7, 1.9, -D + .17, -D + .19, false); box(house, M.dark, .95, 2.0, .45, 1.7, -D + .17, -D + .19, false);
    // what the photo shows just inside the left door, including the cat
    function doorway(name, w, h, vMax, dark) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * vMax); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex[name], color: dark })); }
        const dL = doorway('doorL', .84, 1.72, .82, 0xffffff); dL.position.set(.26, .88, -1.58); dL.rotation.y = -Math.PI / 2; house.add(dL); parts.doors = [dL];
    box(house, M.dark, .27, .3, 1.7, 2.1, -2.0, -1.16, false);
    // round air holes high on the back wall
    for (const x of [8.81, 6.44]) { const r = add(house, new THREE.TorusGeometry(.13, .02, 6, 20), std({ color: 0x6b675f }), x, 2.74, -D + .065); add(house, new THREE.CircleGeometry(.12, 18), M.dark, x, 2.74, -D + .062, false).rotation.y = Math.PI; r.scale.y = .85; }

    // ---- Tiled roof ------------------------------------------------------------
    const sag = (x, z) => (fbm(x * .55 + 3, z * .55) - .5) * .075 - .05 * Math.exp(-((x - 6) ** 2) / 5) * Math.exp(-((z + 1) ** 2) / 9);
    const cos = s => Math.sqrt(1 + s * s);
    const faces = {
      front: { len: W + EAVE.left + EAVE.right, run: EAVE.front - RIDGE.z, s: SLOPE.front, at: (u, r) => [-EAVE.left + u, EAVE.front - r],
        lim: y => [Math.max(-EAVE.left, RIDGE.x1 - (RIDGE.y - y) / SLOPE.left) + EAVE.left, Math.min(W + EAVE.right, RIDGE.x2 + (RIDGE.y - y) / SLOPE.right) + EAVE.left] },
      back: { len: W + EAVE.left + EAVE.right, run: RIDGE.z + D + EAVE.back, s: SLOPE.back, at: (u, r) => [W + EAVE.right - u, -D - EAVE.back + r],
        lim: y => [W + EAVE.right - Math.min(W + EAVE.right, RIDGE.x2 + (RIDGE.y - y) / SLOPE.right), W + EAVE.right - (RIDGE.x1 - (RIDGE.y - y) / SLOPE.left)] },
      left: { len: D + EAVE.back + EAVE.front, run: RIDGE.x1 + EAVE.left, s: SLOPE.left, at: (u, r) => [-EAVE.left + r, -D - EAVE.back + u],
        lim: y => [Math.max(-D - EAVE.back, RIDGE.z - (RIDGE.y - y) / SLOPE.back) + D + EAVE.back, Math.min(EAVE.front, RIDGE.z + (RIDGE.y - y) / SLOPE.front) + D + EAVE.back] },
      right: { len: D + EAVE.back + EAVE.front, run: W + EAVE.right - RIDGE.x2, s: SLOPE.right, at: (u, r) => [W + EAVE.right - r, EAVE.front - u],
        lim: y => [EAVE.front - Math.min(EAVE.front, RIDGE.z + (RIDGE.y - y) / SLOPE.front), EAVE.front - Math.max(-D - EAVE.back, RIDGE.z - (RIDGE.y - y) / SLOPE.back)] }
    };
    const waveU = [0, .1, .25, .4, .5, .6, .75, .9, 1], waveH = [.0, .032, .036, .006, 0, .032, .036, .006, .0];
    for (const k in faces) {
      const f = faces[k], c = cos(f.s), slopeLen = f.run * c, rows = Math.round(slopeLen / TILE_ROW), rowL = slopeLen / rows, cols = Math.ceil(f.len / TILE_W);
      const y0 = RIDGE.y - f.s * f.run, pos = [], uv = [], ix = [];
      const nUp = V(...(k === 'front' ? [0, 1, f.s] : k === 'back' ? [0, 1, -f.s] : k === 'left' ? [-f.s, 1, 0] : [f.s, 1, 0])).normalize();
      const put = (u, v, h) => { const r = v / c, y = y0 + f.s * r, [x, z] = f.at(u, r), g = sag(x, z); pos.push(x + nUp.x * h, y + nUp.y * h + g, z + nUp.z * h); uv.push(u / f.len, v / slopeLen); };
      for (let r = 0; r < rows; r++) {
        const v0 = r * rowL, v1 = v0 + rowL + .03, l0 = f.lim(y0 + f.s * v0 / c), l1 = f.lim(y0 + f.s * Math.min(slopeLen, v1) / c);
        for (let i = 0; i < cols; i++) {
          const ua = i * TILE_W; if (ua > Math.max(l0[1], l1[1]) || ua + TILE_W < Math.min(l0[0], l1[0])) continue;
          const jh = (R() - .5) * .012, jv = (R() - .5) * .022, tilt = (R() - .5) * .01, b = pos.length / 3, n = waveU.length;
          for (let j = 0; j < n; j++) {
            const u = ua + waveU[j] * TILE_W, uf = clamp(u, l0[0], l0[1]), ut = clamp(u, l1[0], l1[1]), t = (waveU[j] - .5) * tilt, w = waveH[j];
            put(uf, v0 - .03 + jv, .042 + w + jh + t); put(ut, Math.min(slopeLen, v1), w * .9 - .004 + t); put(uf, v0 - .03 + jv, .042 + w + jh + t); put(uf, v0 + .0 + jv, -.02 + w * .4 + jh);
          }
          for (let j = 0; j < n - 1; j++) { const a = b + j * 4, d = a + 4; ix.push(a, d, a + 1, a + 1, d, d + 1, a + 2, a + 3, d + 2, d + 2, a + 3, d + 3); }
        }
      }
      const map = tex[k === 'right' ? 'roof_back' : 'roof_' + k];
      const tileMat = std({ map, side: THREE.DoubleSide, roughness: .95, color: k === 'front' ? 0xcfcdcd : 0xd2ccc8 }); parts.wet.push([tileMat, .62, .38]); add(house, meshFrom(pos, uv, ix), tileMat);
      // boards under the tiles
      const N = 8, up = [], ui = [];
      for (let r = 0; r <= N; r++) { const y = y0 + (RIDGE.y - y0) * r / N, l = f.lim(y); for (let j = 0; j <= 10; j++) { const [x, z] = f.at(lerp(l[0] + .015, l[1] - .015, j / 10), (y - y0) / f.s); up.push(x - nUp.x * .035, y - .035 + sag(x, z), z - nUp.z * .035); if (r < N && j < 10) { const q = r * 11 + j; ui.push(q, q + 1, q + 11, q + 1, q + 12, q + 11); } } }
      add(house, meshFrom(up, null, ui), M.under);
      // rafter ends showing under the eave
      for (let u = .35; u < f.len - .2; u += .62) {
        const l = f.lim(y0 + f.s * 1.4); if (u < l[0] + .1 || u > l[1] - .1) continue;
        const [xa, za] = f.at(u, .06), [xb, zb] = f.at(u, 1.35), a = V(xa, y0 + f.s * .06 - .1 + sag(xa, za), za), b = V(xb, y0 + f.s * 1.35 - .1 + sag(xb, zb), zb);
        const m = add(house, new THREE.BoxGeometry(.06, .085, a.distanceTo(b)), M.rafter); m.position.copy(a).lerp(b, .5); m.lookAt(b);
      }
    }
    // ridge and hip tiles
    { const capG = (() => { const pos = [], ix = [], n = 7, sec = [[0, 1.08, 0], [.09, 1.1, 0], [.1, .96, 0], [1, .86, 0]];
        sec.forEach(([t, r], q) => { for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pos.push(Math.cos(a) * .135 * r, Math.sin(a) * .1 * r - .012, t * .4); if (q && i < n) { const k = q * (n + 1) + i; ix.push(k - n - 1, k - n, k, k, k - n, k + 1); } } });
        const c = pos.length / 3; pos.push(0, -.02, 0); for (let i = 0; i < n; i++) ix.push(c, i + 1, i); return meshFrom(pos, null, ix); })();
      const y = RIDGE.y, zR = RIDGE.z, lines = [], corner = (y, sx, sz) => [sx < 0 ? RIDGE.x1 - (RIDGE.y - y) / SLOPE.left : RIDGE.x2 + (RIDGE.y - y) / SLOPE.right, y, sz > 0 ? zR + (RIDGE.y - y) / SLOPE.front : zR - (RIDGE.y - y) / SLOPE.back];
      const eF = roofY.front(0, EAVE.front), eB = roofY.back(0, -D - EAVE.back), eR = roofY.right(W + EAVE.right);
      lines.push([corner(eF, -1, 1), [RIDGE.x1, y, zR], .55], [corner(eR, 1, 1), [RIDGE.x2, y, zR], .3], [corner(Math.max(eB, eR), 1, -1), [RIDGE.x2, y, zR], .45], [corner(eB, -1, -1), [RIDGE.x1, y, zR], .5], [[RIDGE.x1 - .12, y + .02, zR], [RIDGE.x2 + .1, y + .02, zR], .4]);
      const list = []; lines.forEach(([a, b, red]) => { const A = V(...a), Bv = V(...b), d = A.distanceTo(Bv), n = Math.round(d / .33); for (let i = 0; i < n; i++) { const p = A.clone().lerp(Bv, i / n), q = A.clone().lerp(Bv, (i + 1) / n); p.y += sag(p.x, p.z); q.y += sag(q.x, q.z); list.push([p, q, red]); } });
      for (const s of [[RIDGE.x1 - .1, -1], [RIDGE.x2 + .08, 1]]) list.push([V(s[0] + s[1] * .16, y + .015, zR), V(s[0] - s[1] * .2, y + .1, zR), .8]);
      const capMat = std({ side: THREE.DoubleSide, map: grain }); parts.wet.push([capMat, .7, .4]); const im = new THREE.InstancedMesh(capG, capMat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
      list.forEach(([p, q, red], i) => { o.position.copy(p); o.position.y += .035 + R() * .012; o.lookAt(q.x, q.y + .035, q.z); o.rotateZ((R() - .5) * .12); o.rotateX(.05); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const v = .75 + R() * .5; if (R() < red) c.setRGB(.52 * v, .235 * v, .135 * v); else c.setRGB(.2 * v, .14 * v, .115 * v); im.setColorAt(i, c); });
      im.castShadow = im.receiveShadow = true; house.add(im); }
    // two clay smoke vents, a pole and a scrap of sheet on the left slope
    const onLeft = (x, z, h = 0) => [x - h * .5, roofY.left(x) + h, z];
    for (const z of [-6.45, -5.95]) { const g = new THREE.CylinderGeometry(.17, .19, .38, 12, 1, true, 0, Math.PI), m = add(house, g, std({ color: 0x5a4a40, side: THREE.DoubleSide, map: grain })); m.position.set(...onLeft(.62, z, .05)); m.rotation.set(0, 0, -Math.PI / 2 + Math.atan(SLOPE.left) - .15); add(house, new THREE.CircleGeometry(.15, 12), M.dark, .49, roofY.left(.55) + .05, z, false).rotation.y = -Math.PI / 2; }
    rod(house, M.rafter, onLeft(.43, -7.08, -.1), [.4, 3.05, -7.1], .035, .03);

    // ---- Things fixed to the house ------------------------------------------------
    box(house, std({ color: 0x4e4339, map: woodTex }), .87, 1.24, 1.2, 1.56, 0, .035); box(house, std({ color: 0x2c2c28 }), .9, 1.07, 1.31, 1.54, .03, .11); box(house, std({ color: 0x8f9a86, roughness: .4 }), .92, 1.05, 1.42, 1.52, .11, .115); box(house, std({ color: 0x3d3a34 }), 1.11, 1.2, 1.34, 1.52, .03, .09);
    rod(house, std({ color: 0x6d5a48 }), [1.04, 1.54, .025], [1.04, 2.28, .025], .014); rod(house, std({ color: 0x8c6b48 }), [0, 1.355, .02], [.88, 1.365, .02], .01);
    // cable that comes over the roof
    tube(house, std({ color: 0x4b3f33 }), [[6.34, 2.73, -0.4], [6.01, 3.72, -1.9], [5.55, 5.0, -3.8], [5.1, 6.12, -5.2], [4.6, 9.6, -18.2]].map(q => [q[0], Math.max(q[1], q[2] < 1 ? roofY.front(0, Math.max(q[2], RIDGE.z)) + .12 : 0), q[2]]), .009, 90, 5);
    // dish antenna on the right end of the front eave
    { const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector2(.36 * i / 8, .075 * (i / 8) ** 2)); const d = add(g, new THREE.LatheGeometry(pts, 26), std({ color: 0x34373a, roughness: .55, side: THREE.DoubleSide })); d.scale.x = .92;
      const b = V(0, .3, 0); rod(g, M.metal, [0, .02, -.34], [0, .33, 0], .01); add(g, new THREE.CylinderGeometry(.03, .035, .1, 8), std({ color: 0xb9b9b4 }), 0, .35, 0); g.position.set(10.12, 2.44, .34); g.rotation.set(1.05, 0, -.35); house.add(g); rod(house, M.metal, [10.14, 2.0, .3], [10.12, 2.42, .3], .02); }

    // ---- Front steps ------------------------------------------------------------
    { const x0 = 5.84, x1 = 6.98; box(house, ST.side, x0 + .02, x1, -.62, -.075, .08, .42); box(house, ST.top, x0 + .01, x1 + .005, -.085, -.06, .08, .435);
      box(house, ST.side, x0, x1, -.7, -.265, .1, .75); box(house, ST.top, x0 - .005, x1 + .005, -.275, -.25, .1, .765); box(house, ST.foot, x0 - .03, x1, -.75, -.43, .1, 1.08); box(house, ST.footTop, x0 - .035, x1 + .005, -.44, -.415, .1, 1.09); }

    // ---- Left side steps and paving --------------------------------------------
    box(yard, M.moss, -.62, -.1, -.7, -.13, -2.15, -1.15); box(yard, M.stone, -.64, -.1, -.14, -.1, -2.17, -1.13);
    box(yard, M.stone, -1.0, -.6, -.7, -.29, -1.72, -1.14); box(yard, M.stone, -1.35, -.95, -.7, -.45, -1.5, -.95);
    { const s = add(yard, new THREE.BoxGeometry(1.15, .06, 1.25), M.cement, -.75, ground(-.75, -2.3) + .02, -2.4); s.rotation.y = .05; const t = add(yard, new THREE.CylinderGeometry(.3, .32, .07, 7), M.stone, -.85, ground(-.8, -3.2) + .03, -3.3); t.scale.x = .8; }
    box(yard, M.cement, -1.45, -.85, -.7, -.29, -1.95, -1.35);
    // ---- Ground ----------------------------------------------------------------------------
    { const n = 110, S = 74, pos = [], uv = [], col = [], ix = [], C = (r, g, b) => [Math.pow(r / 255, 2.2) / .6, Math.pow(g / 255, 2.2) / .6, Math.pow(b / 255, 2.2) / .6];
      const yardC = C(152, 141, 120), red = C(104, 80, 63), rightC = C(136, 102, 78), grass = C(82, 84, 50), litter = C(112, 92, 66);
      const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
        const q = t => (t * .45 + t * t * t * .55), x = 5 + q(i / n * 2 - 1) * S / 2, z = -3 + q(j / n * 2 - 1) * S / 2, k = i * (n + 1) + j;
        pos.push(x, ground(x, z), z); uv.push(x / 1.35, z / 1.35);
        const N = fbm(x * .6, z * .6), n2 = fbm(x * 1.7 + 9, z * 1.7); let c = mix(yardC, red, smooth(1.6, -.6, x + (N - .5) * 2)); c = mix(c, rightC, smooth(9.6, 11.2, x + (N - .5)) * smooth(2.5, .5, z)); c = mix(c, mix(litter, grass, smooth(.35, .6, N)), smooth(-7.4, -8.6, z + (n2 - .5) * 1.5));
        const far = smooth(8.5, 12.5, Math.hypot((x - 5) * .85, z > 0 ? z * .5 + 2.5 : z + 2.5) + (N - .5) * 4); c = mix(c, mix(litter, grass, smooth(.3, .55, n2)), far); const v = .82 + n2 * .36; col.push(c[0] * v, c[1] * v, c[2] * v);
        if (i < n && j < n) ix.push(k, k + 1, k + n + 1, k + n + 1, k + 1, k + n + 2);
      }
      const g = meshFrom(pos, uv, ix, col); tex.earth.wrapS = tex.earth.wrapT = THREE.RepeatWrapping; const earthMat = std({ map: tex.earth, vertexColors: true, roughness: 1 }); parts.wet.push([earthMat, .5, .8]); add(yard, g, earthMat, 0, 0, 0, false);
      // the real surface of the front yard, taken from the photo and straightened
      const p2 = [], u2 = [], c2 = [], i2 = [], a = 48, b = 26; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const s = i / a, t = j / b, x = -1 + 12 * s, z = .1 + 6 * t, k = i * (b + 1) + j; p2.push(x, ground(x, z) + .006, z); u2.push(s, 1 - t); const f = smooth(0, .22, s) * smooth(1, .8, s) * smooth(1, .72, t); c2.push(.64, .59, .5, f); if (i < a && j < b) i2.push(k, k + 1, k + b + 1, k + b + 1, k + 1, k + b + 2); }
      const yardMat = std({ map: tex.yard, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); parts.wet.push([yardMat, .52, .8]); const m = add(yard, meshFrom(p2, u2, i2, c2), yardMat, 0, 0, 0, false); m.renderOrder = 1;
      // soft dark line where the house meets the ground
      const ring = [[-e, e], [W + eb, e], [W + eb, -D - eb], [-e, -D - eb]], out = [[-.8, .75], [W + .8, .75], [W + .8, -D - .8], [-.85, -D - .8]], rp = [], rc = [], ri = [];
      for (let s = 0; s < 4; s++) for (let i = 0; i <= 20; i++) { const t = i / 20, A = ring[s], Bq = ring[(s + 1) % 4], Oa = out[s], Ob = out[(s + 1) % 4], x = lerp(A[0], Bq[0], t), z = lerp(A[1], Bq[1], t), X = lerp(Oa[0], Ob[0], t), Z = lerp(Oa[1], Ob[1], t), k = rp.length / 3; rp.push(x, ground(x, z) + .012, z, X, ground(X, Z) + .012, Z); rc.push(.03, .02, .01, .5, .03, .02, .01, 0); if (i < 20) ri.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
      const sh = add(yard, meshFrom(rp, null, ri, rc), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, false, false); sh.renderOrder = 2;
    }
    // ---- Plants ------------------------------------------------------------------------------------
    const leafCard = (w, h, draw) => canvasTex(w, h, (g) => { g.clearRect(0, 0, w, h); draw(g, w, h); });
    const frondT = (hue, dry) => leafCard(128, 512, (g, w, h) => { const q = rng(hue * 7 + 1); g.lineCap = 'round';
      for (let i = 0; i < 66; i++) for (const s of [-1, 1]) { const t = i / 66, y = h - 8 - t * (h - 40), len = w * .47 * Math.pow(Math.sin(Math.PI * (.12 + t * .86)), .55), l = dry ? 26 + q() * 18 : 17 + q() * 16, c = `hsl(${dry ? 30 + q() * 8 : hue + q() * 16 - 8},${dry ? 24 : 30 + q() * 16}%,${l}%)`; g.strokeStyle = c; g.lineWidth = 4.6 - t * 1.6; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * len * .55, y - 16, w / 2 + s * len, y - 14 - q() * 12 + (dry ? 20 * q() : 0)); g.stroke(); }
      g.strokeStyle = dry ? '#7a6243' : '#8d9a4e'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 18); g.stroke(); });
    const leavesT = (hue, dark) => leafCard(256, 256, (g, w, h) => { const q = rng(hue * 13 + 3); for (let i = 0; i < 430; i++) { const a = q() * 6.28, r = Math.sqrt(q()) * w * (.3 + q() * .14), x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, l = dark + q() * 17 + (1 - y / h) * 9; g.save(); g.translate(x, y); g.rotate(q() * 6.28); g.fillStyle = `hsl(${hue + q() * 22 - 11},${24 + q() * 18}%,${l}%)`; g.beginPath(); g.ellipse(0, 0, 9 + q() * 5, 3.2 + q() * 2, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(210,220,150,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.stroke(); g.restore(); } });
    const broadT = leafCard(128, 512, (g, w, h) => { const q = rng(9); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#5f8c33'); gr.addColorStop(.5, '#86a94a'); gr.addColorStop(1, '#547f2e'); g.fillStyle = gr; g.beginPath(); g.ellipse(w / 2, h / 2, w * .44, h * .485, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(40,70,20,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 46; i++) { const y = h * (i / 46); g.beginPath(); g.moveTo(w / 2, y + 20); g.lineTo(0, y); g.moveTo(w / 2, y + 20); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#b9c77c'; g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 10); g.stroke(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 12; i++) { const y = q() * h, s = q() < .5 ? -1 : 1; g.beginPath(); g.moveTo(w / 2 + s * 14, y + 16); g.lineTo(w / 2 + s * w * .5, y - 8); g.lineTo(w / 2 + s * w * .5, y - 2); g.fill(); } });
    const papT = leafCard(256, 256, (g, w, h) => { g.translate(w / 2, h / 2); for (let i = 0; i < 9; i++) { g.save(); g.rotate(-2.5 + i * .625); g.fillStyle = i % 2 ? '#4f7f35' : '#5c8d3d'; g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(26, -40, 10, -58); g.lineTo(34, -70); g.lineTo(12, -84); g.lineTo(20, -104); g.lineTo(0, -122); g.lineTo(-20, -104); g.lineTo(-12, -84); g.lineTo(-34, -70); g.lineTo(-10, -58); g.quadraticCurveTo(-26, -40, 0, 8); g.fill(); g.strokeStyle = '#a7bd72'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -112); g.stroke(); g.restore(); } });
    const grassT = leafCard(128, 128, (g, w, h) => { const q = rng(21); for (let i = 0; i < 46; i++) { const x = w * (.2 + q() * .6), t = x + (q() - .5) * 70; g.strokeStyle = `hsl(${46 + q() * 38},${24 + q() * 14}%,${22 + q() * 20}%)`; g.lineWidth = 2 + q() * 2; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h * .5, t, h * (.08 + q() * .5)); g.stroke(); } });
    const barkT = canvasTex(128, 512, (g, w, h) => { const q = rng(4); g.fillStyle = '#6a5b49'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${40 + q() * 50 | 0},${35 + q() * 40 | 0},${25 + q() * 30 | 0},.4)`; g.fillRect(q() * w, q() * h, 2 + q() * 12, 1 + q() * 5); }
      for (let i = 0; i < 95; i++) { const v = 175 + q() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v - 12},.85)`; g.beginPath(); g.ellipse(q() * w, q() * h, 4 + q() * 11, 3 + q() * 10, 0, 0, 6.3); g.fill(); } for (let y = 0; y < h; y += 34) { g.fillStyle = 'rgba(45,35,25,.55)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(225,220,205,.35)'; g.fillRect(0, y + 3, w, 2); } }, true);
    // a little glow stands in for light passing through the leaves
    const leaf = (map, o) => lam(Object.assign({ map, alphaTest: .42, side: THREE.DoubleSide, emissive: 0x7d8a5a, emissiveMap: map }, o));
    const P = { areca: leaf(frondT(92)), coco: leaf(frondT(78)), dry: leaf(frondT(3, true)), l1: leaf(leavesT(92, 13)), l2: leaf(leavesT(76, 19)), l3: leaf(leavesT(104, 9)), ban: leaf(broadT, { color: 0xa9b093, emissiveIntensity: .6 }), pap: leaf(papT, { color: 0xb4bba0, emissiveIntensity: .6 }), grass: leaf(grassT, { side: THREE.FrontSide, emissiveIntensity: .25, color: 0xc4c0a8 }), bark: lam({ map: barkT }), trunk: lam({ color: 0x5d5044, map: woodTex }), shaft: lam({ color: 0x5f8a45 }), stem: lam({ color: 0x77804f, map: woodTex }) };

    parts.leaves = Object.values(P).filter(m => m.emissiveMap).map(m => [m, m.emissiveIntensity]);
    parts.wet.push([M.stone, .6, .5], [M.cement, .62, .5], [M.moss, .65, .6]);

    function frondGeo(list, segs = 7) {     // list: {yaw, pitch, len, wide, droop, y}
      const pos = [], uv = [], ix = [], nor = [];
      list.forEach(f => { const cy = Math.cos(f.yaw), sy = Math.sin(f.yaw); let r = .04, y = f.y || 0, p = f.pitch; const b = pos.length / 3;
        for (let i = 0; i <= segs; i++) { const t = i / segs, w = f.wide * (.55 + .45 * Math.sin(Math.PI * Math.min(1, t * .9 + .1))), dy = -w * .28; for (const s of [-1, 0, 1]) { pos.push(cy * r - sy * s * w, y + (s ? dy : 0), sy * r + cy * s * w); uv.push(.5 + s * .5, t); nor.push(cy * .25, 1, sy * .25); } if (i < segs) { const k = b + i * 3; ix.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); } r += Math.cos(p) * f.len / segs; y += Math.sin(p) * f.len / segs; p -= f.droop / segs; } });
      const g = meshFrom(pos, uv, ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor.map(v => v * .9), 3)); return g;
    }
    function trunkGeo(h, r0, r1, bend, vr) { const c = new THREE.CylinderGeometry(r1, r0, h, 9, 10, true), p = c.attributes.position, u = c.attributes.uv; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + .5; p.setX(i, p.getX(i) + bend * t * t); p.setY(i, t * h); u.setY(i, t * h / vr); u.setX(i, u.getX(i)); } c.computeVertexNormals(); return c; }
    function crownGeo(seed, blobs, n, size) { const q = rng(seed), pos = [], uv = [], nor = [], ix = []; for (let i = 0; i < n; i++) { const b = blobs[i % blobs.length], a = q() * 6.283, z = q() * 1.75 - .75, s = Math.sqrt(1 - Math.min(1, z * z)), k = .72 + q() * .32, d = [Math.cos(a) * s, z, Math.sin(a) * s], c = [b[0] + d[0] * b[3] * k, b[1] + d[1] * b[4] * k, b[2] + d[2] * b[3] * k], w = size * (.75 + q() * .5); const N = V(...d), U = V(q() - .5, q() - .5, q() - .5).cross(N).normalize(), Vv = N.clone().cross(U).applyAxisAngle(U, (q() - .5) * 1.4), o = pos.length / 3; for (const [e1, e2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(c[0] + (U.x * e1 + Vv.x * e2) * w, c[1] + (U.y * e1 + Vv.y * e2) * w, c[2] + (U.z * e1 + Vv.z * e2) * w); uv.push(e1 * .5 + .5, e2 * .5 + .5); nor.push(d[0] * .8, d[1] * .8 + .45, d[2] * .8); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = meshFrom(pos, uv, ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; }
    const ring = (n, o, q) => Array.from({ length: n }, (_, i) => o(i, i / n * 6.283 + q() * .5, q));
    const kinds = {
      areca: [0, 1, 2].map(k => { const q = rng(30 + k), h = 6.6 + k * 1.1, b = (k - 1) * .35; return [[trunkGeo(h, .085, .062, b, 1.6), P.bark], [new THREE.CylinderGeometry(.045, .075, .8, 9).translate(b, h + .4, 0), P.shaft], [frondGeo(ring(8, (i, a) => ({ yaw: a, pitch: 1.25 - (i % 4) * .33, len: 1.75 + q() * .3, wide: .36, droop: 1.5 + q() * .6, y: 0 }), q)).translate(b, h + .72, 0), P.areca]]; }),
      coco: [0, 1].map(k => { const q = rng(50 + k), h = 7.2 + k * 1.6, b = k ? -.9 : .8; return [[trunkGeo(h, .17, .11, b, 2.2), P.trunk], [frondGeo(ring(17, (i, a) => ({ yaw: a * 1.7, pitch: 1.2 - (i % 6) * .36, len: 3.1 + q() * .6, wide: .5, droop: 1.3 + q() * .7 }), q), 8).translate(b, h, 0), P.coco]]; }),
      broad: [0, 1, 2, 3].map(k => { const q = rng(70 + k), h = 3 + k * .45, j = () => (q() - .5) * .9, bl = [[0, h + 1.5, 0, 1.9, 1.5], [1.4 + j(), h + .6, .5, 1.4, 1.1], [-1.3, h + .8 + j(), -.5, 1.5, 1.2], [.2, h + .2, -1.4 + j(), 1.3, 1], [-.3 + j(), h + 2.6, .5, 1.1, 1], [.7, h - .8, .9, 1.1, .8], [-.8, h - 1.1 + j(), .6, 1, .8], [1.0, h + 2.1, -.6 + j(), 1, .9]]; return [[trunkGeo(h, .2, .12, .2, 2), P.trunk], [crownGeo(80 + k, bl, 290, .56), [P.l1, P.l2, P.l3, P.l1][k]]]; }),
      banana: [0, 1].map(k => { const q = rng(90 + k), h = 1.8 + k * .5; return [[trunkGeo(h, .13, .08, .1, 1), P.stem], [frondGeo(ring(8, (i, a) => ({ yaw: a, pitch: 1.35 - (i % 4) * .3, len: 1.9 + q() * .3, wide: .3, droop: 1.6 + q() * .5 }), q)).translate(.1, h, 0), P.ban]]; }),
      bush: [0, 1].map(k => [[crownGeo(95 + k, [[0, .5, 0, .9, .6], [.7, .35, .2, .7, .5], [-.6, .4, -.3, .7, .5]], 60, .42), [P.l2, P.l1][k]]]),
      papaya: [(() => { const q = rng(99), h = 2.9, cards = []; const pos = [], uv = [], ix = [], nor = [], stalks = []; for (let i = 0; i < 13; i++) { const a = i * 2.4, t = i / 13, r = .55 + t * .55, y = h + .35 - t * .75, s = .42, o = pos.length / 3, c = Math.cos(a), d = Math.sin(a); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(c * (r + v * s) - d * u * s, y - v * s * .55 - Math.abs(u) * .05, d * (r + v * s) + c * u * s); uv.push(u * .5 + .5, v * .5 + .5); nor.push(c * .3, 1, d * .3); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); stalks.push([a, r, y]); } const g = meshFrom(pos, uv, ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return [[trunkGeo(h, .08, .05, .05, 1), P.stem], [g, P.pap]]; })()],
      sapling: [[[frondGeo([[0, 1.25, 1.15], [.9, 1.0, 1.25], [2.2, .75, 1.3], [3.5, 1.1, 1.2], [4.5, .8, 1.25], [5.4, .95, 1.3]].map(([yaw, pitch, len]) => ({ yaw, pitch, len, wide: .3, droop: 1.15, y: .25 }))), P.coco], [trunkGeo(.42, .06, .035, .03, .5), P.stem]]]
    };
    function plant(kind, v, x, z, s = 1, rot = R() * 6.28, keep) { const g = new THREE.Group(); kinds[kind][v % kinds[kind].length].forEach(([geo, mat]) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = kind !== 'broad'; g.add(m); }); g.position.set(x, ground(x, z) - .04, z); g.rotation.y = rot; g.scale.setScalar(s); g.userData = { r: { broad: 2.6, coco: 2.6, areca: 1.3, banana: 1.6, papaya: 1.1, bush: 1.2, sapling: 1 }[kind] * s, keep: !!keep, kind }; scene.add(g); trees.push(g); return g; }
    // near the house, where the photos show them
    plant('areca', 0, 4.48, -9.78, 1, .2, true); plant('areca', 1, 2.17, -9.85, .96, 2.6, true); plant('sapling', 0, -2.3, -5.3, 1.35, .3, true);
    plant('banana', 1, -1.9, -8.9, 1, 1); plant('banana', 0, -3.3, -7.4, .95, 2); plant('papaya', 0, -3.1, -6.2, 1, .4); plant('papaya', 0, 12.6, -6.9, .95, 2); 
    // grove behind and to the left; taller trees all round
    [[-4.6, -8.8, 1], [-5.6, -6.6, 2], [-6.6, -9.6, 0], [-4.4, -11.4, 2], [-3.2, -13, 1], [-7.6, -5, 1], [-6.2, -2.8, 0], [-8.8, -7.6, 2], [-5.4, -14.5, 0], [-2, -18.5, 2], [1.4, -19.6, 0], [3.6, -18.4, 1], [6.6, -19.2, 2], [8.4, -18.2, 1], [12.6, -14.6, 2], [14.2, -9.5, 1], [15.2, -6.6, 2], [13.6, -11.6, 0]].forEach(([x, z, v]) => plant('areca', v, x, z, .92 + R() * .2));
    [[11.6, -17.4, 0], [15.6, -13.4, 1], [-9.8, -11, 0], [-10, -1.6, 1], [17.4, -10.4, 0], [5.2, -21, 1], [21, -1, 1], [-7.5, 12.5, 0]].forEach(([x, z, v]) => plant('coco', v, x, z, 1 + R() * .15));
    [[-9.5, -14.5, 0], [-5.6, -17, 1], [-.5, -18, 2], [9.5, -19.5, 0], [15, -17.5, 3], [19.5, -13.5, 1], [24, -6, 2], [25, 2, 0], [29, 9, 1], [-11.5, -6.5, 3], [-12, .8, 2], [-9.8, 5, 0], [-11, 10, 1], [27, 19, 3], [18, 30, 0], [-7.5, 14.5, 2], [9, 29, 1], [1, 28, 0], [-6, 24, 3], [22, -18, 2], [-15, -11, 1], [4, -22, 3]].forEach(([x, z, v]) => plant('broad', v, x, z, 1.25 + R() * .6));
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * .15, r = 14.5 + R() * 4; plant('bush', i, 5 + Math.cos(a) * r, -3.5 + Math.sin(a) * r, .9 + R() * .9); }
    // grass tufts and fallen leaves
    function scatter(geo, mat, n, where, fn) { if (lite) n = Math.round(n * .6); const im = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color(), q = rng(n); for (let i = 0; i < n; i++) { let x, z, t = 0; do { [x, z] = where(q); } while (((x > -.3 && x < W + .35 && z > -D - .35 && z < .3) || (z > .3 && z < 13 && Math.abs(x - 5.5) < 8.5 - z * .25)) && t++ < 30); o.position.set(x, ground(x, z), z); fn(o, c, q); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c); } im.receiveShadow = true; yard.add(im); return im; }
    const cross = (() => { const a = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0).toNonIndexed(), b = a.clone().rotateY(1.57), two = g => { const p = [...g.attributes.position.array], u = [...g.attributes.uv.array], n = p.length / 3; for (let i = 0; i < n; i += 3) for (const j of [i, i + 2, i + 1]) { p.push(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]); u.push(u[j * 2], u[j * 2 + 1]); } return [p, u]; }, A = two(a), Bz = two(b), pos = [...A[0], ...Bz[0]], uv = [...A[1], ...Bz[1]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); return g; })();
    const backish = q => q() < .5 ? [-3 + q() * 16, -8.3 - q() * 6] : (() => { const a = q() * 6.283, r = 9.8 + q() * 6; return [5 + Math.cos(a) * r, -3 + Math.sin(a) * r]; })();
    scatter(cross, P.grass, 1100, backish, (o, c, q) => { const s = .09 + q() * .15; o.rotation.set(0, q() * 6, 0); o.scale.set(s * 1.4, s, s * 1.4); const v = .75 + q() * .5; c.setRGB(v, v, v * .9); });
    scatter(new THREE.CircleGeometry(.6, 6).scale(1, .5, 1).rotateX(-Math.PI / 2), lam({ side: THREE.DoubleSide }), 420, q => q() < .4 ? [-3.4 + q() * 3.2, -8 + q() * 8.5] : q() < .6 ? [-2 + q() * 14, -8 - q() * 5] : (() => { const a = q() * 6.283, r = 8 + q() * 6; return [5 + Math.cos(a) * r, -2 + Math.sin(a) * r]; })(), (o, c, q) => { const s = .05 + q() * .07; o.position.y += .012; o.rotation.set((q() - .5) * .5, q() * 6, (q() - .5) * .5); o.scale.set(s, s, s); const v = .5 + q() * .8; c.setRGB(.2 * v, .13 * v, .075 * v); });
    // little green shoots in the front yard

    // ---- Far treeline and sky -------------------------------------------------------------------------
    { const t = canvasTex(2048, 256, (g, w, h) => { const q = rng(77); g.clearRect(0, 0, w, h); for (let l = 0; l < 3; l++) { const top = x => h * (.3 + l * .13) + (Math.sin(x / w * 6.283 * (3 + l) + l * 2) * .5 + Math.sin(x / w * 6.283 * 7 + l) * .35) * 34 + Math.sin(x / w * 6.283 * (17 + l * 2) + 1) * 12 + Math.sin(x / w * 6.283 * 41 + l) * 6; for (let i = 0; i < 5200; i++) { const x = q() * w, y0 = top(x), y = y0 + Math.pow(q(), 1.6) * (h - y0), r = 2.5 + q() * 6, L = 52 - l * 15 + q() * 13 - (y - y0) / h * 22; g.fillStyle = `hsl(${82 + q() * 22},${13 + l * 8 + q() * 6}%,${L}%)`; g.beginPath(); g.ellipse(x, y, r * .8, r * .6, q() * 3, 0, 6.3); g.fill(); if (x < 9) { g.beginPath(); g.ellipse(x + w, y, r * .8, r * .6, 0, 0, 6.3); g.fill(); } if (x > w - 9) { g.beginPath(); g.ellipse(x - w, y, r * .8, r * .6, 0, 0, 6.3); g.fill(); } } for (let x = 0; x < w; x += 3) { g.fillStyle = `hsl(92,${14 + l * 8}%,${40 - l * 13}%)`; g.fillRect(x, top(x) + 14, 3, h); } for (let i = 0; i < 2600; i++) { const x = q() * w, y0 = top(x) + 6, y = y0 + q() * (h - y0), r = 3 + q() * 6, L = 47 - l * 14 + q() * 12 - (y - y0) / h * 20; g.fillStyle = `hsl(${82 + q() * 22},${13 + l * 8}%,${L}%)`; g.beginPath(); g.ellipse(x, y, r * .8, r * .6, q() * 3, 0, 6.3); g.fill(); if (x < 9) { g.beginPath(); g.ellipse(x + w, y, r * .8, r * .6, 0, 0, 6.3); g.fill(); } if (x > w - 9) { g.beginPath(); g.ellipse(x - w, y, r * .8, r * .6, 0, 0, 6.3); g.fill(); } } } });
      t.wrapS = THREE.RepeatWrapping; t.repeat.x = 4; const m = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 13, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false })); m.position.set(5, 3.4, -3); m.renderOrder = -1; scene.add(m); parts.line = m;
      const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false, map: canvasTex(4, 256, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#7fb0dc'); k.addColorStop(.3, '#a9cbe6'); k.addColorStop(.47, '#e4e9e4'); k.addColorStop(.52, '#efe8d8'); k.addColorStop(1, '#cbbf9f'); g.fillStyle = k; g.fillRect(0, 0, w, h); }) })); sky.position.set(5, 0, -3); sky.renderOrder = -2; scene.add(sky); parts.sky = sky; }
    scene.fog = new THREE.Fog(0xb4bfa2, 20, 74);

    // Join everything that shares a material, so a phone has far fewer pieces to draw
    for (const grp of [house, yard]) { grp.updateMatrixWorld(true); const sets = new Map(), gone = [];
      grp.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.material.transparent || o.geometry.attributes.color) return; const k = o.material.uuid + o.castShadow + o.receiveShadow; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); });
      sets.forEach(list => { if (list.length < 2) return; const pos = [], nor = [], uv = [], ix = [], v = V(0, 0, 0), nm = new THREE.Matrix3(); list.forEach(o => { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, b = pos.length / 3, flip = o.matrixWorld.determinant() < 0; nm.getNormalMatrix(o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); } const a = g.index ? g.index.array : [...Array(p.count).keys()]; for (let i = 0; i < a.length; i += 3) ix.push(a[i] + b, a[i + (flip ? 2 : 1)] + b, a[i + (flip ? 1 : 2)] + b); gone.push(o); });
        const g = meshFrom(pos, uv, ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); add(grp, g, list[0].material, 0, 0, 0, list[0].castShadow, list[0].receiveShadow); });
      gone.forEach(o => o.parent.remove(o)); }

    // ---- Light ------------------------------------------------------------------------------------------
    const hemi = new THREE.HemisphereLight(0xe2e9ee, 0x9a8266, .95); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffdcae, 1.6); sun.position.set(17, 15, 14); sun.target.position.set(5, 0, -3.5); sun.castShadow = true;
    sun.shadow.mapSize.set(shadowSize || 2048, shadowSize || 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: -12, far: 62 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0xf0e4d2, .55); fill.position.set(-10, 8, -14); scene.add(fill);
    scene.updateMatrixWorld(true);
    paint({ wall: 0xf8e2b0, base: 0x7c352e, steps: 'red' });
    Object.assign(parts, { hemi, sun, fill });
    return { scene, trees, sun, paint, parts, size: { W, D }, RIDGE, SLOPE, EAVE, noise: noise2, center: V(5, .95, -3.4), ground };
  }
  // Which trees would stand between the viewer and the house from here?
  function clear(model, cam) {
    const c = model.center, dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = Math.hypot(dx, dz) || 1;
    model.trees.forEach(t => { const u = t.userData, x = t.position.x - cam.position.x, z = t.position.z - cam.position.z, along = (x * dx + z * dz) / d, side = Math.abs(x * dz - z * dx) / d;
      u.hide = u.keep ? Math.hypot(x, z) < u.r + .4 : (Math.hypot(x, z) < u.r + 1.6 || (along > 0 && along < d - 3.5 && side < 1 + 6.2 * along / d + u.r * .75)); t.visible = !u.hide; });
  }
  root.HomeModel = { build, clear, textures: ['front', 'left', 'right', 'back', 'plF', 'plR', 'plB', 'roof_front', 'roof_back', 'roof_left', 'doorL', 'earth', 'yard', 'photo_front', 'photo_left', 'photo_right', 'photo_back', 'photo_plF', 'photo_plR', 'photo_plB'] };
})(typeof globalThis !== 'undefined' ? globalThis : window);
