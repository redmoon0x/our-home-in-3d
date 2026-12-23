/* Walking around the yard and the hall at eye level: movement, and the things you cannot walk through. */
(function (root) {
  'use strict';
  const BODY = .3, EYE = 1.55, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function create(model) {
    const { W, D } = model.size, C = { x: 5, z: -3 }, REACH = 12.4;       // the yard: a circle around the house, inside the trees
    const H = root.HomeHall ? root.HomeHall.size : { X0: 5.391, X1: 9.734, ZF: -.24, ZE: -2.1, ZB: -4.674, YP: .262, ZP: -2.36, PX: 7.41 }, SLIM = .2, MID = 6.38;
    const rects = [[-1.45, -.1, -2.2, -.95]];      // side steps
    // the house, left open where the front door and the hall are; you pass closer to these than to things in the yard
    const walls = [[-.105, 6.05, H.ZF, .105], [6.71, W + .13, H.ZF, .105], [-.105, H.X0, -D - .13, H.ZF], [H.X1, W + .13, -D - .13, H.ZF], [H.X0, H.X1, -D - .13, H.ZB], [9.05, 9.69, -4.14, -3.08]];      // the last one is the desk
    const indoors = [[H.PX, H.ZP, .1], [9.0, -1.02, .3], [6.0, -3.45, .3]];                                                 // pillar and chairs
    const STEPS = [[.1, -.02], [.435, -.06], [.765, -.25], [1.09, -.415]];                                                   // front steps: how far out each one reaches, and its height
    const floor = (x, z) => { if (z < .1 && x > -.1 && x < W + .1 && z > -D) return z < H.ZE ? H.YP : 0; if (x > 5.8 && x < 7 && z < 1.09) for (const [far, y] of STEPS) if (z < far) return y; return model.ground(x, z); };
    const rounds = [];
    const trunk = { areca: .13, coco: .24, broad: .34, banana: .3, papaya: .14, bush: .95, sapling: .55 };
    model.trees.forEach(t => { const u = t.userData; rounds.push([t.position.x, t.position.z, trunk[u.kind] * (u.full || t.scale.x)]); });
    const me = { x: 5.4, z: 7.2, yaw: 0, pitch: 0, sway: 0, stride: 0, y: null };

    function settle(x, z) {                   // push a point out of anything solid; sliding along it comes for free
      for (let turn = 0; turn < 6; turn++) {
        let hit = false;
        for (const [x0, x1, z0, z1] of rects) { const a = x - x0 + BODY, b = x1 + BODY - x, c = z - z0 + BODY, d = z1 + BODY - z; if (a > 0 && b > 0 && c > 0 && d > 0) { const m = Math.min(a, b, c, d); if (m === a) x -= a; else if (m === b) x += b; else if (m === c) z -= c; else z += d; hit = true; } }
        for (const [x0, x1, z0, z1] of walls) { const a = x - x0 + SLIM, b = x1 + SLIM - x, c = z - z0 + SLIM, d = z1 + SLIM - z; if (a > 1e-9 && b > 1e-9 && c > 1e-9 && d > 1e-9) { const m = Math.min(a, b, c, d); if (m === a) x -= a; else if (m === b) x += b; else if (m === c) z -= c; else z += d; hit = true; } }
        if (z < 0) for (const [cx, cz, r0] of indoors) { const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz), e = r0 + SLIM; if (r < e * .9995) { if (r < 1e-4) x = cx + e; else { x = cx + dx * e / r; z = cz + dz * e / r; } hit = true; } }
        for (const [cx, cz, rx, rz = rx] of rounds) { const ex = rx + BODY, ez = rz + BODY, dx = (x - cx) / ex, dz = (z - cz) / ez, r = Math.hypot(dx, dz); if (r < .9995) { const k = r < 1e-4 ? 0 : 1 / r; x = k ? cx + dx * k * ex : cx + ex; z = k ? cz + dz * k * ez : cz; hit = true; } }
        const ox = x - C.x, oz = z - C.z, far = Math.hypot(ox, oz); if (far > REACH) { x = C.x + ox * REACH / far; z = C.z + oz * REACH / far; }
        if (!hit) break;
      }
      return [x, z];
    }
    // true when a point really is free; a corner between two things can leave settle() undecided
    const free = (x, z) => { const [a, b] = settle(x, z); return Math.hypot(a - x, b - z) < .02; };
    const within = (x, z) => z < .02 && x > H.X0 && x < H.X1 && z > H.ZB;
    const spots = { hall: [6.62, -.62, -.24], front: [6.38, 7.4, 0], door: [6.38, 3, 0], left: [-5.4, -2.6, -Math.PI / 2], back: [5.4, -14.6, Math.PI], right: [15.6, -3.6, Math.PI / 2] };
    return {
      me, settle,
      stand(side) { const s = spots[side]; [me.x, me.z] = settle(s[0], s[1]); me.yaw = s[2]; me.pitch = side === 'hall' ? -.06 : .05; me.y = null; },
      get inside() { return within(me.x, me.z); },
      enter(x, z) {                          // start on the side the viewer was looking from, facing the house
        const a = Math.atan2(x - C.x, z + 3.4), d = Math.min(REACH - .3, Math.hypot(x - C.x, z - C.z)); [me.x, me.z] = settle(C.x + Math.sin(a) * d, C.z + Math.cos(a) * d); if (Math.abs(a) < .75) { me.x = 6.38; me.yaw = 0; } else me.yaw = Math.atan2(me.x - 5, me.z + 3.4); me.pitch = .05; me.y = null;
      },
      look(dx, dy) { me.yaw += dx; me.pitch = clamp(me.pitch + dy, -1.1, 1.1); },
      step(dt, ahead, side, fast) {          // ahead and side run from -1 to 1
        const len = Math.hypot(ahead, side), rest = floor(me.x, me.z); let climbing = false; if (me.y === null) me.y = rest; if (Math.abs(rest - me.y) > .002) { me.y += (rest - me.y) * (1 - Math.exp(-dt * 9)); climbing = true; } else me.y = rest;
        if (len < .02) { me.sway *= .8; return climbing || Math.abs(me.sway) > .001; }
        const v = (within(me.x, me.z) ? fast ? 2.2 : 1.5 : fast ? 4.4 : 2.3) * Math.min(1, len) * dt / len, fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), px = me.x, pz = me.z;
        let gx = px + (fx * ahead - fz * side) * v, gz = pz + (fz * ahead + fx * side) * v;
        // walking toward the front door, or out of it, you are led to the middle of the doorway
        { const near = gz > 0 ? gz : -gz * 2, reach = gz > 0 ? .5 + gz * .42 : .5; if (gz < 3.2 && gz > -.85 && Math.abs(gx - MID) < reach && Math.abs(gz - pz) > Math.abs(gx - px) * .7) gx += Math.max(-v * .75, Math.min(v * .75, (MID - gx) * (near < 1.2 ? 1 : .25))); }
        const [nx, nz] = settle(gx, gz); if (free(nx, nz)) { me.x = nx; me.z = nz; }
        me.stride += Math.hypot(me.x - px, me.z - pz) * 4.4; me.sway = Math.sin(me.stride) * .016; return true;
      },
      height(calm) { return (me.y === null ? floor(me.x, me.z) : me.y) + EYE + (calm ? 0 : me.sway); }
    };
  }
  root.HomeWalk = { create };
})(typeof globalThis !== 'undefined' ? globalThis : window);
