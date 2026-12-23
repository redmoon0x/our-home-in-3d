/* Viewer: turning, zooming, the four side buttons, and drawing only when something moves. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), canvas = $('view'), wait = $('wait'), hint = $('hint'), buttons = [...document.querySelectorAll('#sides button[data-side]')];
  const tray = $('tray'), pairs = $('pairs'), steps = $('steps'), opener = $('colours'), walker = $('walk'), enter = $('enter'), rooms = $('rooms'), where = $('where'), outside = $('outside'), stick = $('stick'), knob = $('knob'), sound = $('sound'), moodButtons = [...document.querySelectorAll('#moods button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Wall and base pairs that sit well under a red-brown tiled roof
  const PAIRS = [
    { id: 'white-black', name: 'White and black', wall: 0xfffdf8, base: 0x1e1e20 },
    { id: 'white-oxide', name: 'White and red oxide', wall: 0xfffdf8, base: 0x7c352e },
    { id: 'cream-oxide', name: 'Cream and red oxide', wall: 0xf8e2b0, base: 0x7c352e },
    { id: 'sandal-brown', name: 'Sandal and brown', wall: 0xe9cda0, base: 0x573726 },
    { id: 'yellow-brown', name: 'Yellow and brown', wall: 0xf6d67e, base: 0x5f3a27 },
    { id: 'peach-maroon', name: 'Peach and maroon', wall: 0xf0b78e, base: 0x6b2a2c },
    { id: 'terracotta-charcoal', name: 'Terracotta and charcoal', wall: 0xdf9a68, base: 0x34302e },
    { id: 'mint-green', name: 'Pale green and dark green', wall: 0xbdd6a8, base: 0x31503a },
    { id: 'sky-blue', name: 'Pale blue and deep blue', wall: 0xaacfe2, base: 0x2b4a66 },
    { id: 'photo', name: 'As in the photos', wall: 0xe9b877, base: 0x5d5650, photo: true }
  ];
  // Wall colours for the hall
  const ROOMS = [
    { id: 'ochre', name: 'Ochre, as it is', wall: 0xc19468 }, { id: 'white', name: 'White', wall: 0xf4f1e9 }, { id: 'cream', name: 'Cream', wall: 0xf0e0bb }, { id: 'yellow', name: 'Pale yellow', wall: 0xf0d183 }, { id: 'peach', name: 'Peach', wall: 0xecb797 },
    { id: 'rose', name: 'Dusty rose', wall: 0xd9a8a0 }, { id: 'terracotta', name: 'Terracotta', wall: 0xc77f5c }, { id: 'green', name: 'Pale green', wall: 0xb9cfa6 }, { id: 'blue', name: 'Pale blue', wall: 0xa9c9da }, { id: 'grey', name: 'Soft grey', wall: 0xbdbab2 }
  ];
  const saved = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  pairs.innerHTML = PAIRS.map(p => `<button type="button" data-pair="${p.id}"><svg viewBox="0 0 62 44" aria-hidden="true"><path d="M0 19 18 3h26l18 16z" fill="#8a5a48"/><path d="M7 19h48v14H7z" fill="${hex(p.wall)}"/><path d="M5 33h52v9H5z" fill="${hex(p.base)}"/><path d="M27 20h8v13h-8z" fill="#2b1c14"/></svg>${p.name}</button>`).join('');

  rooms.innerHTML = ROOMS.map(p => `<button type="button" data-room="${p.id}"><svg viewBox="0 0 62 44" aria-hidden="true"><path d="M3 3h56v30H3z" fill="${hex(p.wall)}"/><path d="M3 3h56v5H3zM3 27h56v7H3z" fill="#34393c"/><path d="M3 34h56l3 8H0z" fill="#9c5f5b"/><path d="M41 8h5v28h-5z" fill="#23272a"/></svg>${p.name}</button>`).join('');

  function loadTextures() {
    return Promise.all(HomeModel.textures.concat(HomeHall.textures).map(name => new Promise((ok, no) => {
      const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; ok([name, t]); }; im.onerror = no; im.src = HOME_TEXTURES[name] || HALL_LIGHT.pictures[name];
    }))).then(Object.fromEntries);
  }

  async function start() {
    let renderer; const byFinger = matchMedia('(pointer: coarse)').matches, lite = byFinger || Math.min(screen.width, screen.height) < 700;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { wait.textContent = 'This browser can’t show 3D. Please open the page in Chrome, Edge, Firefox or Safari.'; return; }
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
    const tex = await loadTextures();
    await new Promise(r => setTimeout(r, 30));                       // let the page paint its first words
    const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const model = HomeModel.build(THREE, tex, makeCanvas, renderer.capabilities.maxTextureSize >= 4096 && Math.min(screen.width, screen.height) > 700 ? 4096 : 2048, lite);
    const camera = new THREE.PerspectiveCamera(40, 1, .1, 200), home = model.center.clone();
    model.trees.forEach(t => { t.userData.full = t.scale.x; t.userData.k = 1; });

    const mood = HomeMoods.create(THREE, model, makeCanvas, lite, calm), rain = HomeMoods.rainSound(), feet = HomeWalk.create(model), hall = HomeHall.create(THREE, model, tex, makeCanvas);
    let walking = false, blend = 1; const push = { ahead: 0, side: 0 }, keys = new Set();

    // --- Where the camera is and where it is going ---
    const QUARTER = Math.PI / 2, SIDES = { front: 0, right: QUARTER, back: Math.PI, left: -QUARTER };
    const now = { s: 0, a: .6, p: 1.25, d: 20, t: home.clone() }, to = { s: 0, a: 0, p: 1.45, d: 16, t: home.clone() };
    let dpr = Math.min(window.devicePixelRatio || 1, 2), W = 1, H = 1, dirty = true, slow = 0, last = 0;

    function fitDistance(a) {                                       // far enough back for that side to fill the screen
      const hv = Math.tan(camera.fov * Math.PI / 360), hh = hv * camera.aspect, s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
      const wide = 12.4 * c + 10 * s, deep = 3.9 * c + 5.6 * s, tight = camera.aspect < .8 ? .92 : 1.04;
      return clamp(Math.max(wide / 2 * tight / hh, 3.9 / hv * H / Math.max(200, H - to.s * 1.35)) + deep, 10, 27);
    }
    function goTo(side, quick) {
      const a = SIDES[side]; to.t.copy(home); to.p = camera.aspect < .8 ? 1.36 : 1.44;
      to.a = a + Math.round((to.a - a) / (2 * Math.PI)) * 2 * Math.PI; to.d = fitDistance(a);
      if (quick) { now.a = to.a; now.p = to.p; now.d = to.d; now.t.copy(to.t); }
      dirty = true;
    }
    const orbitLens = () => camera.aspect < .8 ? 58 : camera.aspect < 1.2 ? 48 : 40, lens = () => walking && blend >= 1 ? camera.aspect < .8 ? 76 : 62 : orbitLens();
    const lift = () => { to.s = tray.hidden || walking ? 0 : tray.offsetHeight + (camera.aspect < .8 ? 90 : 40); };
    function resize() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (!w || !h) return;
      const old = fitDistance(to.a); lift(); W = w; H = h; camera.aspect = W / H; camera.fov = lens(); camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); to.d = clamp(to.d * fitDistance(to.a) / old, 2, 30); dirty = true;
    }

    const pos = new THREE.Vector3();
    function place() {
      const sp = Math.sin(now.p); let d = now.d;
      for (let i = 0; i < 60; i++) {                                 // never end up inside the walls or the roof
        pos.set(now.t.x + Math.sin(now.a) * sp * d, now.t.y + Math.cos(now.p) * d, now.t.z + Math.cos(now.a) * sp * d);
        const roof = Math.min(5.25 - .6 * (pos.z + 4.79), 5.25 - .672 * (-4.79 - pos.z), 5.25 - .618 * (4.876 - pos.x), 5.25 - .599 * (pos.x - 7.331));
        if (pos.x > -.9 && pos.x < 11 && pos.z > -8.3 && pos.z < 1.2 && pos.y < roof + .45) d += .2; else break;
      }
      camera.setViewOffset(W, H, 0, now.s / 2, W, H);           // lift the house clear of the open colour menu
      pos.y = Math.max(pos.y, model.ground(pos.x, pos.z) + .35);
      camera.position.copy(pos); camera.lookAt(now.t); model.scene.fog.near = 6 + d; model.scene.fog.far = mood.far + d;
    }
    // walking: stand at eye level; going in or out glides between the two views
    const start0 = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 40 }, turn = new THREE.Euler(0, 0, 0, 'YXZ');
    function stand() { const m = feet.me; camera.position.set(m.x, feet.height(calm), m.z); camera.quaternion.setFromEuler(turn.set(m.pitch, m.yaw, 0)); if (camera.view) camera.view.enabled = false; model.scene.fog.near = 10; model.scene.fog.far = mood.far + 12; }
    function glide() { start0.p.copy(camera.position); start0.q.copy(camera.quaternion); start0.f = camera.fov; blend = calm ? 1 : 0; dirty = true; }
    function setLens(f) { if (Math.abs(camera.fov - f) > .01 || (camera.view && !camera.view.enabled)) { camera.fov = f; camera.updateProjectionMatrix(); } }
    function setWalking(on, side) {
      if (on === walking && !side) return; const was = walking && feet.inside; glide();
      if (on) { if (side) feet.stand(side); else feet.enter(camera.position.x, camera.position.z); }
      else { const m = feet.me; to.t.copy(home); to.p = camera.aspect < .8 ? 1.36 : 1.44; to.a = Math.atan2(m.x - home.x, m.z - home.z); }
      walking = on; if (was || (on && feet.inside)) { blend = 1; hall.settle(on && feet.inside); if (!calm && canvas.animate && !(was && feet.inside && on)) canvas.animate([{ filter: 'brightness(0)' }, { filter: 'brightness(1)' }], 500); }   // step through the wall in a blink, not in a glide
      keys.clear(); push.ahead = push.side = 0; knob.style.transform = ''; lift();
      if (!on) { to.d = fitDistance(to.a); Object.assign(now, { a: to.a, p: to.p, d: to.d, s: to.s }); now.t.copy(to.t); }
      walker.setAttribute('aria-pressed', String(on)); walker.textContent = on ? 'Stop walking' : 'Walk around'; stick.hidden = !on; hint.hidden = !tray.hidden; hint.classList.remove('gone');
      hint.textContent = on ? (byFinger ? 'Push the circle to walk. Drag anywhere else to look around.' : 'Walk with W A S D or the arrow keys. Drag to look around. Shift walks faster.') : 'Drag to turn. Pinch or scroll to zoom. ' + (byFinger ? 'Tap' : 'Click') + ' the front door to go in.';
      canvas.focus({ preventScroll: true });
    }
    function markSide() {
      const m = feet.me, a = walking ? Math.atan2((m.x - 5) / 5, (m.z + 3.7) / 3.7) : Math.atan2(Math.sin(now.a), Math.cos(now.a)); let best = 'front', far = 9;
      for (const s in SIDES) { const k = Math.abs(Math.atan2(Math.sin(a - SIDES[s]), Math.cos(a - SIDES[s]))); if (k < far) { far = k; best = s; } }
      const at = walking && feet.inside; if (enter.dataset.at !== String(at)) { enter.dataset.at = String(at); enter.textContent = at ? 'Go outside' : 'Go inside'; if (!tray.hidden) show(at); } buttons.forEach(b => { const v = String(!at && b.dataset.side === best && far < (walking ? .79 : .6)); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); });
    }
    function frame(time) {
      requestAnimationFrame(frame);
      const dt = Math.min(.05, (time - last) / 1000 || .016), gap = time - last; last = time;
      const e = calm ? 1 : 1 - Math.exp(-dt * 6.5), diff = Math.abs(to.a - now.a) + Math.abs(to.p - now.p) + Math.abs(to.d - now.d) * .1 + Math.abs(to.s - now.s) * .01 + to.t.distanceTo(now.t);
      let moving = diff > .0006;
      if (moving) { now.a += (to.a - now.a) * e; now.p += (to.p - now.p) * e; now.d += (to.d - now.d) * e; now.s += (to.s - now.s) * e; now.t.lerp(to.t, e); }
      const K = c => keys.has(c) ? 1 : 0; let strolling = false;
      if (walking) { const spin = K('ArrowLeft') - K('ArrowRight'); if (spin) { feet.look(spin * dt * 1.7, 0); strolling = true; } strolling = feet.step(dt, clamp(push.ahead + K('KeyW') + K('ArrowUp') - K('KeyS') - K('ArrowDown'), -1, 1), clamp(push.side + K('KeyD') - K('KeyA'), -1, 1), keys.has('ShiftLeft') || keys.has('ShiftRight')) || strolling; }
      if (blend < 1) { blend = Math.min(1, blend + dt / 1.1); strolling = true; }
      const indoors = walking && feet.inside, weather = [mood.tick(dt, camera), hall.tick(dt, indoors)].some(Boolean);
      if (!moving && !dirty && !strolling && !weather) return;
      moving = moving || strolling || weather;
      if (walking) stand(); else place();
      const wantLens = walking ? (camera.aspect < .8 ? 76 : 62) : orbitLens(), b3 = blend * blend * (3 - 2 * blend);
      if (blend < 1) { camera.position.lerpVectors(start0.p, camera.position.clone(), b3); camera.quaternion.slerpQuaternions(start0.q, camera.quaternion.clone(), b3); }
      setLens(start0.f + (wantLens - start0.f) * b3);
      if (walking) model.trees.forEach(t => { t.userData.hide = blend < 1 && t.position.distanceTo(camera.position) < t.userData.r + .5 && !t.userData.keep; }); else HomeModel.clear(model, camera);
      let trees = false;                                             // trees in the way shrink aside instead of blinking
      model.trees.forEach(t => { const u = t.userData, goal = u.hide ? 0 : 1; if (u.k !== goal) { u.k = calm ? goal : clamp(u.k + Math.sign(goal - u.k) * dt * 3.5, 0, 1); trees = true; } t.visible = u.k > .01; if (t.visible) t.scale.setScalar(u.full * u.k * u.k * (3 - 2 * u.k)); });
      renderer.render(model.scene, camera); markSide(); dirty = trees;
      // step the sharpness down on a phone that can't keep up
      if (moving && gap < 400) { slow = slow * .92 + gap * .08; if (slow > 34 && dpr > 1) { dpr = Math.max(1, dpr - .35); slow = 16; resize(); } }
    }

    // --- Day, evening and rain ---
    function setMood(name) {
      mood.set(name); hall.set(name, calm); renderer.shadowMap.needsUpdate = true; dirty = true; document.body.classList.toggle('dusk', name === 'evening');
      moodButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mood === name))); sound.hidden = name !== 'rain'; if (name !== 'rain') setSound(false);
    }
    function setSound(v) { const on = v || rain.on ? rain.set(v) : false; sound.setAttribute('aria-pressed', String(on)); sound.textContent = 'Rain sound: ' + (on ? 'on' : 'off'); }
    moodButtons.forEach(b => b.addEventListener('click', () => setMood(b.dataset.mood)));
    sound.addEventListener('click', () => setSound(!rain.on));
    document.addEventListener('visibilitychange', () => rain.pause(document.hidden));

    // --- Colours ---
    const pick = { pair: PAIRS.find(p => p.id === saved('home-pair-2')) || PAIRS.find(p => p.id === 'cream-oxide'), steps: saved('home-steps') === 'base' ? 'base' : 'red' };
    function repaint() {
      model.paint({ wall: pick.pair.wall, base: pick.pair.base, photo: pick.pair.photo, steps: pick.steps }); mood.colours(pick.pair.wall, pick.pair.base); dirty = true;
      pairs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pair === pick.pair.id)));
      steps.querySelectorAll('button').forEach(b => { b.disabled = !!pick.pair.photo; b.setAttribute('aria-pressed', String(b.dataset.steps === (pick.pair.photo ? 'red' : pick.steps))); });
    }
    pairs.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick.pair = PAIRS.find(p => p.id === b.dataset.pair); saved('home-pair-2', pick.pair.id); repaint(); });
    steps.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick.steps = b.dataset.steps; saved('home-steps', pick.steps); repaint(); });
    let room = ROOMS.find(p => p.id === saved('home-hall-wall')) || ROOMS[0];
    const redoHall = () => { hall.paint(room.wall); dirty = true; rooms.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.room === room.id))); };
    rooms.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; room = ROOMS.find(p => p.id === b.dataset.room); saved('home-hall-wall', room.id); redoHall(); });
    if (room !== ROOMS[0]) redoHall(); else rooms.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.room === room.id)));
    // the menu shows the colours for where you are; the two tabs switch it
    function show(inside) { outside.hidden = inside; rooms.hidden = !inside; where.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.where === 'inside') === inside))); const row = inside ? rooms : pairs, b = row.querySelector('[aria-pressed=true]'); if (b) row.scrollLeft = b.offsetLeft - row.offsetLeft - 100; lift(); dirty = true; }
    where.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const inside = b.dataset.where === 'inside'; show(inside); if (inside && !(walking && feet.inside)) setWalking(true, 'hall'); else if (!inside && walking && feet.inside) setWalking(true, 'door'); });
    opener.addEventListener('click', () => { tray.hidden = !tray.hidden; opener.setAttribute('aria-expanded', String(!tray.hidden)); const was = fitDistance(to.a); lift(); to.d = clamp(to.d * fitDistance(to.a) / was, 1.8, 30); dirty = true; if (tray.hidden) return; hint.hidden = true; show(walking && feet.inside); });
    repaint();

    // --- Touch, mouse and keys ---
    const touch = new Map(); let pinch = 0, mid = null, tapped = 0, tapAt = [0, 0], travelled = 0;
    const seen = () => hint.classList.add('gone');
    function pan(dx, dy) {
      const k = 2 * now.d * Math.tan(camera.fov * Math.PI / 360) / H, r = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0), u = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
      to.t.addScaledVector(r, -dx * k).addScaledVector(u, dy * k); to.t.set(clamp(to.t.x, -3, 13), clamp(to.t.y, -.3, 5), clamp(to.t.z, -11, 6));
    }
    const zoom = f => { if (f < 1 && Math.cos(now.a) > .75 && to.t.z + Math.cos(to.a) * Math.sin(to.p) * to.d < .9) { setWalking(true, 'hall'); return; } to.d = clamp(to.d * f, 1.8, 30); dirty = true; };
    const ray = new THREE.Raycaster();
    function aim(x, y) { const b = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (x - b.left) / b.width * 2 - 1, y: 1 - (y - b.top) / b.height * 2 }, camera); return ray.ray; }
    function onDoor(x, y) { const r = aim(x, y), o = r.origin, d = r.direction; if (o.z < .15 || d.z > -.01) return false; const k = -o.z / d.z, px = o.x + d.x * k, py = o.y + d.y * k; return px > 5.9 && px < 6.86 && py > -.1 && py < 2.3; }
    canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } touch.set(e.pointerId, [e.clientX, e.clientY]); travelled = 0; pinch = 0; mid = null; });
    canvas.addEventListener('pointermove', e => {
      const p = touch.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') canvas.style.cursor = onDoor(e.clientX, e.clientY) ? 'pointer' : ''; return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; travelled += Math.abs(dx) + Math.abs(dy);
      if (walking) { if (touch.size === 1) { feet.look(dx * 2.6 / Math.min(W, 900), dy * 2.2 / Math.min(H, 900)); } dirty = true; if (travelled > 60) seen(); return; }
      if (touch.size === 1) { if (e.buttons === 2 || e.shiftKey) pan(dx, dy); else { to.a -= dx * 3.6 / Math.min(W, 900); to.p = clamp(to.p - dy * 2.4 / Math.min(H, 900), .35, 1.62); } }
      else { const [a, b] = [...touch.values()], len = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pinch) { zoom(pinch / len); pan(m[0] - mid[0], m[1] - mid[1]); } pinch = len; mid = m; }
      dirty = true; if (travelled > 30) seen();
    });
    function closer(x, y) {
      aim(x, y);
      const hit = ray.intersectObjects(model.scene.children.filter(o => !o.isMesh && !model.trees.includes(o)), true)[0];
      if (!hit || now.d < 4.5) { to.t.copy(home); to.d = fitDistance(to.a); } else { to.t.copy(hit.point); to.t.set(clamp(to.t.x, -3, 13), clamp(to.t.y, -.3, 5), clamp(to.t.z, -11, 6)); to.d = 3.6; }
      dirty = true; seen();
    }
    function up(e) {
      if (!touch.delete(e.pointerId)) return; pinch = 0; mid = null; if (e.type === 'pointerup' && travelled < 10 && !touch.size && onDoor(e.clientX, e.clientY)) { setWalking(true, 'hall'); seen(); return; } if (walking) return;
      if (e.type === 'pointerup' && travelled < 10 && !touch.size) { const t = performance.now(); if (t - tapped < 340 && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 30) { closer(e.clientX, e.clientY); tapped = 0; } else { tapped = t; tapAt = [e.clientX, e.clientY]; } }
    }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (walking) { feet.step(.16, clamp(-e.deltaY, -1, 1), 0); dirty = true; return; } zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * .0016)); seen(); }, { passive: false });
    canvas.addEventListener('keydown', e => { if (walking) return; const k = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (k) { to.a += k[0]; to.p = clamp(to.p + k[1], .35, 1.62); } else if (e.key === '+' || e.key === '=') zoom(.88); else if (e.key === '-') zoom(1.14); else return; e.preventDefault(); dirty = true; seen(); });
    buttons.forEach(b => b.addEventListener('click', () => { if (walking) setWalking(true, b.dataset.side); else goTo(b.dataset.side); seen(); }));
    walker.addEventListener('click', () => setWalking(!walking));
    enter.addEventListener('click', () => { setWalking(true, walking && feet.inside ? 'door' : 'hall'); });
    const WALK_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
    document.addEventListener('keydown', e => { if (!walking || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { setWalking(false); return; } if (!WALK_KEYS.includes(e.code)) return; keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); if (!e.code.startsWith('Shift')) seen(); });
    document.addEventListener('keyup', e => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());
    // the round stick, for touch
    let thumb = null;
    const steer = e => { const b = stick.getBoundingClientRect(), r = b.width / 2 || 58; let x = (e.clientX - b.left - r) / (r * .62), y = (e.clientY - b.top - r) / (r * .62); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } push.side = Math.abs(x) < .12 ? 0 : x; push.ahead = Math.abs(y) < .12 ? 0 : -y; knob.style.transform = `translate(${x * r * .62}px, ${y * r * .62}px)`; };
    const release = e => { if (e.pointerId !== thumb) return; thumb = null; push.ahead = push.side = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerdown', e => { thumb = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } e.preventDefault(); steer(e); seen(); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === thumb) steer(e); }); stick.addEventListener('pointerup', release); stick.addEventListener('pointercancel', release);
    canvas.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; dirty = true; });

    new ResizeObserver(resize).observe(canvas); resize();
    const wanted = location.hash.slice(1); goTo(SIDES[wanted] === undefined ? 'front' : wanted, calm || wanted in SIDES);
    if (!(calm || wanted in SIDES)) { now.a = to.a + .75; now.p = 1.2; now.d = to.d * 1.12; }
    place(); renderer.compile(model.scene, camera); wait.hidden = true; last = performance.now(); requestAnimationFrame(frame);
    window.__home = { hall, model, camera, renderer, to, now, feet, mood };
  }
  if (!window.THREE || !window.HomeModel || !window.HOME_TEXTURES || !window.HomeMoods || !window.HomeWalk || !window.HomeHall || !window.HALL_LIGHT) wait.textContent = 'A file is missing. Keep all the files of this page together in one folder and open index.html again.';
  else start().catch(e => { console.error(e); wait.hidden = false; wait.textContent = 'The house could not be drawn here. Please reload the page, or try another browser.'; });
})();
