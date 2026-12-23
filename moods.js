/* Day, evening and monsoon rain: light, sky, lamps behind the slats, falling rain and wet ground. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const MOODS = {
    day: { hemi: [0xe2e9ee, 0x9a8266, .95], sun: [0xffdcae, 1.6], at: [17, 15, 14], fill: [0xf0e4d2, .55], fog: 0xb4bfa2, far: 60, line: 0xffffff, leaf: 1, lamp: 0, wet: 0 },
    evening: { hemi: [0x93a6d6, 0x5a4a4c, .62], sun: [0xffa25c, 1.3], at: [27, 6.2, 8.5], fill: [0x7a86c0, .34], fog: 0x6f6878, far: 55, line: 0x9a8c9c, leaf: .26, lamp: 1, wet: 0 },
    rain: { hemi: [0xc6d1d6, 0x716a5f, .92], sun: [0xd6e0e6, .34], at: [9, 22, 6], fill: [0xb8c6ce, .36], fog: 0x9aa6a4, far: 30, line: 0xa2aeab, leaf: .5, lamp: 0, wet: 1 }
  };

  function create(THREE, model, makeCanvas, lite, calm) {
    const p = model.parts, { W, D } = model.size, { RIDGE, SLOPE, EAVE, ground, scene } = model;
    const paintSky = draw => { const c = makeCanvas(1024, 512); draw(c.getContext('2d'), 1024, 512); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; };
    const grade = (g, h, stops) => { const k = g.createLinearGradient(0, 0, 0, h); stops.forEach(([a, c]) => k.addColorStop(a, c)); return k; };
    let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    // ---- Skies ---------------------------------------------------------------------
    const skies = { day: p.sky.material.map }, sunX = Math.atan2(MOODS.evening.at[2] + 3.5, -(MOODS.evening.at[0] - 5)) / 6.2832;
    const makeSky = {
      evening: () => paintSky((g, w, h) => {
        g.fillStyle = grade(g, h, [[0, '#36436f'], [.2, '#5d6190'], [.33, '#a07b93'], [.42, '#dc9b80'], [.48, '#f3bd84'], [.52, '#c08a6c'], [1, '#4c3a34']]); g.fillRect(0, 0, w, h);
        for (const x of [sunX * w, sunX * w - w, sunX * w + w]) { const k = g.createRadialGradient(x, h * .465, 4, x, h * .465, 240); k.addColorStop(0, 'rgba(255,238,190,.95)'); k.addColorStop(.12, 'rgba(255,205,130,.7)'); k.addColorStop(.45, 'rgba(250,160,95,.28)'); k.addColorStop(1, 'rgba(240,140,90,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h); }
        for (let i = 0; i < 34; i++) { const x = rnd() * w, y = h * (.2 + rnd() * .22), l = 50 + rnd() * 130; g.fillStyle = `rgba(${235 + rnd() * 20 | 0},${150 + rnd() * 40 | 0},${130 + rnd() * 30 | 0},${.05 + rnd() * .09})`; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(x + (rnd() - .5) * l, y + (rnd() - .5) * 8, l * (.4 + rnd() * .5), 3 + rnd() * 5, 0, 0, 6.3); g.fill(); } }
      }),
      rain: () => paintSky((g, w, h) => {
        g.fillStyle = grade(g, h, [[0, '#6f7a82'], [.3, '#8b969b'], [.47, '#b2babb'], [.55, '#a5aba6'], [1, '#77766c']]); g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) { const x = rnd() * w, y = h * rnd() * .42, r = 24 + rnd() * 70, d = rnd() < .55, k = g.createRadialGradient(x, y, 1, x, y, r); k.addColorStop(0, d ? 'rgba(78,88,96,.16)' : 'rgba(190,198,200,.13)'); k.addColorStop(1, 'rgba(120,130,136,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); }
      })
    };

    // ---- Lamplight behind the side door and back windows: a glow and nothing more ------------
    const glows = [], glowTex = spots => { const c = makeCanvas(256, 128), g = c.getContext('2d'); g.fillStyle = '#1a0b03'; g.fillRect(0, 0, 256, 128); g.globalCompositeOperation = 'lighter'; spots.forEach(([x, y, r, a]) => { const k = g.createRadialGradient(x * 256, y * 128, 1, x * 256, y * 128, r * 128); k.addColorStop(0, `rgba(255,206,128,${a})`); k.addColorStop(.35, `rgba(240,150,66,${a * .62})`); k.addColorStop(1, 'rgba(120,50,14,0)'); g.fillStyle = k; g.fillRect(0, 0, 256, 128); }); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; };
    function glow(w, h, x, y, z, turn, spots, power) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glowTex(spots), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); m.position.set(x, y, z); m.rotation.y = turn; m.visible = false; m.raycast = () => {}; scene.add(m); glows.push([m, power]); }
    const one = [[.5, .4, 2.3, .8]];
    glow(.84, 2.06, .254, 1.04, -1.58, -Math.PI / 2, one, .7);
    glow(.79, .88, 4.12, 1.288, -D + .167, Math.PI, one, .7); glow(.82, .94, 1.47, 1.054, -D + .167, Math.PI, one, .55);
    const lamps = (lite ? [[6.38, 1.5, -.02, 1.1]] : [[5.1, 1.45, -.03, .7], [8.3, 1.45, -.03, .7]]).concat([[.1, 1.3, -1.58, 1.1]]).map(([x, y, z, power]) => { const l = new THREE.PointLight(0xffa04a, 0, 8, 1.5); l.position.set(x, y, z); l.visible = false; scene.add(l); return [l, power]; });

    // ---- Rain ---------------------------------------------------------------------------------
    const uni = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uK: { value: 0 }, uWall: { value: new THREE.Color() }, uBase: { value: new THREE.Color() } };
    const ROOF = `float roofY(vec3 q){ return min(min(${RIDGE.y.toFixed(3)} - ${SLOPE.front.toFixed(3)} * (q.z + ${(-RIDGE.z).toFixed(3)}), ${RIDGE.y.toFixed(3)} - ${SLOPE.back.toFixed(3)} * (${RIDGE.z.toFixed(3)} - q.z)), min(${RIDGE.y.toFixed(3)} - ${SLOPE.left.toFixed(3)} * (${RIDGE.x1.toFixed(3)} - q.x), ${RIDGE.y.toFixed(3)} - ${SLOPE.right.toFixed(3)} * (q.x - ${RIDGE.x2.toFixed(3)}))); }
      bool under(vec3 q){ return q.x > ${(-EAVE.left).toFixed(2)} && q.x < ${(W + EAVE.right).toFixed(2)} && q.z > ${(-D - EAVE.back).toFixed(2)} && q.z < ${EAVE.front.toFixed(2)} && q.y < roofY(q); }`;
    const shader = (vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial(Object.assign({ uniforms: uni, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }, extra));
    function quads(n, fill, mat) { const pos = [], sd = [], pl = [], ix = []; for (let i = 0; i < n; i++) { const [a, b] = fill(i); for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, y, 0); sd.push(...a); pl.push(...b); } const k = i * 4; ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 4)); g.setAttribute('aPlace', new THREE.Float32BufferAttribute(pl, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 6; return m; }
    let wetGroup = null;
    function makeRain() {
      const G = new THREE.Group();
      const sideways = `vec3 side = normalize(cross(q - cameraPosition, vec3(0., 1., 0.)));`;
      const frag = `precision mediump float; varying float vA; varying vec2 vP; void main(){ float a = vA * (1. - vP.x * vP.x) * smoothstep(0., .25, vP.y) * smoothstep(1., .6, vP.y); gl_FragColor = vec4(.83, .87, .89, a); }`;
      // falling streaks, always around the viewer, never under the roof
      G.add(quads(lite ? 1100 : 2600, () => [[rnd(), rnd(), rnd(), rnd()], [0, 0, 0, 0]], shader(`attribute vec4 aSeed; uniform float uT, uK; uniform vec3 uCam; varying float vA; varying vec2 vP; ${ROOF}
        void main(){ const float S = 26.; const float H = 12.; vec3 q; q.y = uCam.y - 5. + mod(aSeed.y * H - uT * (8.5 + aSeed.w * 3.), H); q.xz = mod(aSeed.xz * S - uCam.xz + S * .5, S) - S * .5 + uCam.xz;
          float d = distance(q, uCam); ${sideways} vP = position.xy; vA = uK * (.2 + .22 * aSeed.w) * smoothstep(.5, 1.6, d); bool off = under(q) || q.y < -.62;
          q += side * position.x * (.0035 + d * .00062) + vec3(.05, 1., .02) * position.y * (.3 + .28 * aSeed.w); gl_Position = off ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(q, 1.); }`, frag)));
      // water running off every trough of the eaves
      const edge = []; const run = (n, f) => { for (let i = 0; i < n; i++) edge.push(f((i + .5) / n)); }, TW = .2045, yF = RIDGE.y - SLOPE.front * (EAVE.front - RIDGE.z), yL = RIDGE.y - SLOPE.left * (RIDGE.x1 + EAVE.left), yB = RIDGE.y - SLOPE.back * (RIDGE.z + D + EAVE.back), yR = RIDGE.y - SLOPE.right * (W + EAVE.right - RIDGE.x2);
      const xb = RIDGE.x1 - (RIDGE.y - yB) / SLOPE.left, zr = RIDGE.z + (RIDGE.y - yR) / SLOPE.front, L = W + EAVE.left + EAVE.right, zb = -D - EAVE.back;
      run(Math.round(L / TW), t => [-EAVE.left + L * t, yF, EAVE.front + .03]); run(Math.round((EAVE.front - zb) / TW), t => [-EAVE.left - .03, yL, zb + (EAVE.front - zb) * t]);
      run(Math.round((W + EAVE.right - xb) / TW), t => [xb + (W + EAVE.right - xb) * t, yB, zb - .03]); run(Math.round((zr - zb) / TW), t => [W + EAVE.right + .03, yR, zb + (zr - zb) * t]);
      const per = lite ? 2 : 4;
      G.add(quads(edge.length * per, i => { const e = edge[i / per | 0]; return [[rnd(), rnd(), rnd(), ground(e[0], e[2])], [e[0], e[1], e[2], 0]]; }, shader(`attribute vec4 aSeed, aPlace; uniform float uT, uK; varying float vA; varying vec2 vP;
        void main(){ float f = fract(uT * (1.25 + aSeed.y * .5) + aSeed.x), h = aPlace.y - aSeed.w; vec3 q = aPlace.xyz; q.y -= h * f * f; q.xz += (aSeed.zy - .5) * .05 + f * .02; ${sideways} float d = distance(q, cameraPosition); vP = position.xy; vA = uK * (.5 + .3 * aSeed.z) * (1. - smoothstep(16., 34., d) * .5);
          float len = min(.07 + .42 * f, h * f * f + .05); q += side * position.x * (.0055 + d * .0006); q.y += position.y * len; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`, frag)));
      // rings where the drops land
      const spots = edge.filter((e, i) => !lite || i % 2).map(e => [e[0], e[2]]); for (let i = 0; i < (lite ? 160 : 420);) { const x = -6 + rnd() * 22, z = -12 + rnd() * 20; if (x > -EAVE.left && x < W + EAVE.right && z > zb && z < EAVE.front) continue; spots.push([x, z]); i++; }
      G.add(quads(spots.length, i => [[rnd(), rnd(), rnd(), rnd()], [spots[i][0], ground(...spots[i]) + .03, spots[i][1], 0]], shader(`attribute vec4 aSeed, aPlace; uniform float uT, uK; varying float vA; varying vec2 vP;
        void main(){ float f = fract(uT * (1.3 + aSeed.y) + aSeed.x); vec3 q = aPlace.xyz; vP = vec2(position.x, position.y * 2. - 1.); q.xz += vP * (.02 + .1 * f); vA = uK * (1. - f) * .6; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
        `precision mediump float; varying float vA; varying vec2 vP; void main(){ float r = length(vP); gl_FragColor = vec4(.86, .89, .9, vA * smoothstep(.55, .8, r) * smoothstep(1., .85, r)); }`)));
      // puddles that mirror the sky, the walls and the roof
      { const n = 60, m = 54, pos = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const x = -8 + 26 * i / n, z = -14 + 24 * j / m; pos.push(x, ground(x, z) + .014, z); if (i < n && j < m) { const k = i * (m + 1) + j; ix.push(k, k + 1, k + m + 1, k + m + 1, k + 1, k + m + 2); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
        const mat = shader(`varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `precision highp float; varying vec3 vW; uniform float uT, uK; uniform vec3 uWall, uBase;
          float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
          float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
          void main(){ vec2 p = vW.xz; float house = step(-.2, p.x) * step(p.x, 10.2) * step(-7.7, p.y) * step(p.y, .2);
            float m = n2(p * .62 + 3.1) * .72 + n2(p * 1.9) * .28, wet = smoothstep(.54, .62, m) * (1. - house) * smoothstep(13., 9., length((p - vec2(5., -2.)) * vec2(.95, 1.)));
            if (wet < .01) discard;
            vec3 v = normalize(vW - cameraPosition); vec2 rip = (vec2(n2(p * 9. + uT * 1.7), n2(p * 9. + 40. - uT * 1.5)) - .5) * .05; vec3 r = normalize(vec3(v.x + rip.x, -v.y, v.z + rip.y));
            float fr = .1 + .78 * pow(1. - clamp(-v.y, 0., 1.), 2.6); vec3 sky = mix(vec3(.62, .66, .67), vec3(.5, .55, .59), clamp(r.y * 1.4, 0., 1.)); sky = mix(vec3(.26, .32, .26), sky, smoothstep(.18, .42, r.y));
            vec3 lo = (vec3(-.1, -.7, -7.55) - vW) / r, hi = (vec3(10.1, 3., .1) - vW) / r, a = min(lo, hi), b = max(lo, hi); float t0 = max(max(a.x, a.y), a.z), t1 = min(min(b.x, b.y), b.z);
            if (t1 > max(t0, 0.) && t0 > 0.) { float y = vW.y + r.y * t0; sky = y < .05 ? uBase * .75 : uWall * .8; if (vW.z > 0. && y > 1.7) sky = vec3(.2, .16, .14); }
            float den = r.y + ${SLOPE.front.toFixed(3)} * r.z, tr = (${(RIDGE.y + SLOPE.front * RIDGE.z).toFixed(3)} - ${SLOPE.front.toFixed(3)} * vW.z - vW.y) / den; vec3 q = vW + r * tr;
            if (vW.z > .9 && tr > 0. && q.y > 1.7 && q.y < 5.2 && q.x > ${RIDGE.x1.toFixed(2)} - (${RIDGE.y.toFixed(2)} - q.y) / ${SLOPE.left.toFixed(2)} && q.x < ${RIDGE.x2.toFixed(2)} + (${RIDGE.y.toFixed(2)} - q.y) / ${SLOPE.right.toFixed(2)}) sky = vec3(.23, .185, .165);
            gl_FragColor = vec4(mix(vec3(.2, .17, .13), sky, clamp(fr * 1.15, 0., 1.)), wet * uK * (.42 + .5 * fr)); }`, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const o = new THREE.Mesh(g, mat); o.renderOrder = 3; o.raycast = () => {}; G.add(o); }
      return G;
    }

    // ---- Moving from one to another -----------------------------------------------------------
    const col = c => new THREE.Color(c), read = m => ({ h1: col(m.hemi[0]), h2: col(m.hemi[1]), hi: m.hemi[2], s: col(m.sun[0]), si: m.sun[1], f: col(m.fill[0]), fi: m.fill[1], fog: col(m.fog), far: m.far, line: col(m.line), leaf: m.leaf, lamp: m.lamp, wet: m.wet });
    const state = read(MOODS.day), dryLook = p.wet.map(([m]) => [m.color.clone(), m.roughness]), doorLook = p.doors.map(d => d.material.color.clone());
    let from = read(MOODS.day), to = read(MOODS.day), k = 1, name = 'day', long = 1;
    function apply() {
      const mix = (a, b, t) => a + (b - a) * t, e = smooth(0, 1, k);
      for (const c of ['h1', 'h2', 's', 'f', 'fog', 'line']) state[c].copy(from[c]).lerp(to[c], e);
      for (const v of ['hi', 'si', 'fi', 'far', 'leaf', 'wet']) state[v] = mix(from[v], to[v], e);
      state.lamp = mix(from.lamp, to.lamp, to.lamp > from.lamp ? smooth(.35, 1, k) : e);        // the lamps come on after the sun has gone low
      p.hemi.color.copy(state.h1); p.hemi.groundColor.copy(state.h2); p.hemi.intensity = state.hi; p.sun.color.copy(state.s); p.sun.intensity = state.si; p.fill.color.copy(state.f); p.fill.intensity = state.fi; scene.fog.color.copy(state.fog); p.line.material.color.copy(state.line);
      p.leaves.forEach(([m, base]) => { m.emissiveIntensity = base * state.leaf; });
      glows.forEach(([m, power]) => { m.visible = state.lamp > .01; m.material.color.setScalar(state.lamp * power); }); lamps.forEach(([l, power]) => { l.intensity = state.lamp * power; l.visible = state.lamp > .01; });
      p.doors.forEach((d, i) => d.material.color.copy(doorLook[i]).multiplyScalar(1 - .4 * state.lamp));
      p.wet.forEach(([m, dark, rough], i) => { m.color.copy(dryLook[i][0]).multiplyScalar(mix(1, dark, state.wet)); m.roughness = mix(dryLook[i][1], rough, state.wet); });
      uni.uK.value = state.wet; if (wetGroup) wetGroup.visible = state.wet > .01;
    }
    return {
      get name() { return name; }, get far() { return state.far; }, get raining() { return state.wet > .01; },
      colours(wall, base) { uni.uWall.value.set(wall).convertLinearToSRGB(); uni.uBase.value.set(base).convertLinearToSRGB(); },
      set(next, quick) {                    // the caller redraws the shadows after this
        if (next === name) return; name = next; const m = MOODS[next];
        from = read(MOODS.day); for (const v in from) { if (from[v].isColor) from[v].copy(state[v]); else from[v] = state[v]; } to = read(m); k = quick || calm ? 1 : 0; long = next === 'evening' ? 2.6 : .9;
        if (!skies[next]) skies[next] = makeSky[next](); p.sky.material.map = skies[next];
        if (next === 'rain' && !wetGroup) { wetGroup = makeRain(); scene.add(wetGroup); wetGroup.updateMatrixWorld(true); }
        p.sun.position.set(...m.at);
        model.trees.forEach(t => { if (t.userData.kind === 'broad' || t.userData.kind === 'coco') t.traverse(o => { if (o.isMesh) o.castShadow = next !== 'evening'; }); });   // or their shade would hide the evening sun completely
        apply();
      },
      tick(dt, camera) { let busy = false; if (k < 1) { k = Math.min(1, k + dt / long); apply(); busy = true; } if (state.wet > .01) { uni.uT.value += calm ? 0 : dt; uni.uCam.value.copy(camera.position); busy = busy || !calm; } return busy; }
    };
  }

  // Rain sound, made from filtered noise; silent until the viewer turns it on
  function rainSound() {
    let ctx = null, gain = null, on = false;
    return {
      get on() { return on; },
      set(v) {
        if (v && !ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ctx = new A(); const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
          for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = .97 * b + .03 * w; d[i] = w * .22 + b * 2.4 + (Math.random() < .0006 ? w * .9 : 0); } for (let i = 0; i < 4000; i++) { const t = i / 4000; d[i] = d[i] * t + d[len - 4000 + i] * (1 - t); } }
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = (len - 4000) / ctx.sampleRate; const hi = ctx.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = 220; const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 5200; gain = ctx.createGain(); gain.gain.value = 0; src.connect(hi); hi.connect(lo); lo.connect(gain); gain.connect(ctx.destination); src.start(); }
        on = !!v; if (ctx) { if (on) ctx.resume(); gain.gain.setTargetAtTime(on ? .3 : 0, ctx.currentTime, .35); } return on;
      },
      pause(hidden) { if (ctx && on) hidden ? ctx.suspend() : ctx.resume(); }
    };
  }
  root.HomeMoods = { create, rainSound };
})(typeof globalThis !== 'undefined' ? globalThis : window);
