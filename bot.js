// Bots: grid navigation graph + aiming/strafing duel AI with difficulty profiles.
(function (D) {
  D.BOT_DIFF = {
    easy:   { label: 'Easy',   react: 0.7,  turn: 3.2, err: 0.10, settle: 0.9,  hs: 0.12, strafe: 0.35, burst: 3, counter: 0.2, rating: 800,  notice: 1.0 },
    normal: { label: 'Normal', react: 0.42, turn: 5.5, err: 0.06, settle: 0.6,  hs: 0.3,  strafe: 0.65, burst: 4, counter: 0.5, rating: 1100, notice: 1.3 },
    hard:   { label: 'Hard',   react: 0.27, turn: 9,   err: 0.035, settle: 0.38, hs: 0.5, strafe: 0.85, burst: 5, counter: 0.8, rating: 1450, notice: 1.6 },
    insane: { label: 'Insane', react: 0.17, turn: 15,  err: 0.02, settle: 0.22, hs: 0.72, strafe: 1.0,  burst: 7, counter: 0.95, rating: 1850, notice: 2.0 }
  };
  D.BOT_NAMES = ['chosen_castle', 'kr1sp', 'nova', 'dusty', 'm0nk', 'zenith', 'blitz', 'frostbyte', 'v1per', 'quill', 'tango', 'r3m', 'saltyhawk', 'oblivion'];

  // ---------- Navigation ----------
  const Nav = { nodes: [], solids: null };
  D.Nav = Nav;
  const BOT_R = 0.38, BOT_H = 1.8;

  function walkable(a, b) {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(dist / 0.25);
    let y = a.y;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (D.blockedAt(Nav.solids, x, z, BOT_R, y, BOT_H)) return false;
      y = D.groundAt(Nav.solids, x, z, BOT_R * 0.8, y + D.PHYS.STEP);
    }
    return Math.abs(y - b.y) < 0.35;
  }

  Nav.build = function (solids) {
    Nav.solids = solids;
    const nodes = [];
    for (let x = -13.5; x <= 13.51; x += 3) {
      for (let z = -32; z <= 32.01; z += 2.9) {
        const y = D.groundAt(solids, x, z, BOT_R, 100);
        if (D.blockedAt(solids, x, z, BOT_R, y, BOT_H)) continue;
        nodes.push({ x, y, z, links: [] });
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const a = nodes[i], b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d > 4.3) continue;
        if (walkable(a, b)) a.links.push({ n: j, d });
      }
    }
    Nav.nodes = nodes;
  };

  Nav.nearest = function (p, needVisible) {
    let best = -1, bd = 1e9;
    for (let i = 0; i < Nav.nodes.length; i++) {
      const n = Nav.nodes[i];
      const d = Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - p.y) * 3;
      if (d < bd && (!needVisible || d < 6 && walkable({ x: p.x, y: p.y, z: p.z }, n))) { bd = d; best = i; }
    }
    if (best < 0 && needVisible) return Nav.nearest(p, false);
    return best;
  };

  Nav.path = function (from, to) {
    const s = Nav.nearest(from, true), g = Nav.nearest(to, false);
    if (s < 0 || g < 0) return [];
    const N = Nav.nodes, open = [s], came = {}, gs = { [s]: 0 }, fs = { [s]: 0 };
    const h = i => Math.hypot(N[i].x - N[g].x, N[i].z - N[g].z);
    const closed = new Set();
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (fs[open[i]] < fs[open[bi]]) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur === g) {
        const out = [cur]; let c = cur; while (came[c] !== undefined) { c = came[c]; out.unshift(c); }
        return out.map(i => N[i]);
      }
      closed.add(cur);
      for (const l of N[cur].links) {
        if (closed.has(l.n)) continue;
        const ng = gs[cur] + l.d;
        if (gs[l.n] === undefined || ng < gs[l.n]) {
          came[l.n] = cur; gs[l.n] = ng; fs[l.n] = ng + h(l.n);
          if (!open.includes(l.n)) open.push(l.n);
        }
      }
    }
    return [];
  };

  // ---------- Bot brain ----------
  // fighter: shared object with pos/vel/yaw/pitch/crouch/alive/weapon state (see main.js)
  D.Bot = function (fighter, diffKey) {
    this.f = fighter;
    this.d = D.BOT_DIFF[diffKey] || D.BOT_DIFF.normal;
    this.reset();
  };
  D.Bot.prototype.reset = function () {
    this.path = []; this.goal = null; this.repath = 0;
    this.seenT = 0; this.visible = false; this.lastSeen = null; this.lastSeenTime = -99;
    this.aimOff = { y: 0, p: 0 }; this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeT = 0;
    this.burst = 0; this.burstPause = 0; this.stuckT = 0; this.lastPos = null;
    this.crouchWant = false; this.holdT = 0; this.wantScope = false; this.time = 0;
    this.peekWait = D.rand(0, 1.2);
  };

  // world: { time, target (fighter), canSee(fromEye, toPoint) -> bool, eye(f), fireReady(f), fire(f), reload(f) }
  D.Bot.prototype.update = function (dt, world) {
    const f = this.f, d = this.d, tg = world.target;
    this.time += dt;
    const out = { mx: 0, mz: 0, walk: false, jump: false, crouch: false, fire: false, scope: false };
    if (!f.alive) return out;
    if (world.frozen) { this.faceToward(world.eye(tg), dt, 0.6); return out; }

    const eye = world.eye(f);
    const headPt = { x: tg.pos.x, y: tg.pos.y + 1.66 - tg.crouch * 0.5, z: tg.pos.z };
    const chestPt = { x: tg.pos.x, y: tg.pos.y + 1.2 - tg.crouch * 0.45, z: tg.pos.z };
    let vis = false;
    if (tg.alive) {
      const toT = Math.atan2(-(chestPt.x - eye.x), -(chestPt.z - eye.z));
      const inCone = Math.abs(D.angleDiff(f.yaw, toT)) < 1.15 || this.visible || (this.time - this.lastSeenTime) < 1.5;
      if (inCone && (world.canSee(eye, headPt) || world.canSee(eye, chestPt))) vis = true;
    }
    if (vis && !this.visible) {
      // just spotted: big initial aim error that settles over time
      const e = d.err * D.rand(1.2, 2.4);
      const a = Math.random() * Math.PI * 2;
      this.aimOff.y = Math.cos(a) * e; this.aimOff.p = Math.sin(a) * e * 0.6;
      this.seenT = 0; this.burst = 0;
      this.useHead = Math.random() < d.hs;
    }
    this.visible = vis;
    if (vis) { this.seenT += dt; this.lastSeen = { x: tg.pos.x, y: tg.pos.y, z: tg.pos.z }; this.lastSeenTime = this.time; }

    // heard footsteps / shots
    if (!vis && world.heard && world.heard.time > this.lastSeenTime) {
      this.lastSeen = { x: world.heard.x, y: world.heard.y, z: world.heard.z }; this.lastSeenTime = world.heard.time;
      this.path = [];
    }

    const decay = Math.exp(-dt / d.settle);
    this.aimOff.y *= decay; this.aimOff.p *= decay;

    const w = f.weaponDef();
    const sniper = w.id === 'awp';

    if (vis) {
      const aimPt = this.useHead || sniper && d.hs > 0.5 ? headPt : chestPt;
      const dx = aimPt.x - eye.x, dy = aimPt.y - eye.y, dz = aimPt.z - eye.z;
      const hd = Math.hypot(dx, dz);
      const wantYaw = Math.atan2(-dx, -dz) + this.aimOff.y;
      const wantPitch = Math.atan2(dy, hd) + this.aimOff.p;
      this.turnTo(wantYaw, wantPitch - f.recoilP * (0.4 + d.counter * 0.6), dt);
      const errY = Math.abs(D.angleDiff(f.yaw + f.recoilY, Math.atan2(-dx, -dz)));
      const errP = Math.abs(f.pitch + f.recoilP - Math.atan2(dy, hd));
      const dist = Math.hypot(hd, dy);
      const tol = Math.atan2(this.useHead ? 0.14 : 0.24, dist) * 1.1 + 0.004;
      const aligned = errY < tol && errP < tol * 1.2;

      if (sniper) this.wantScope = true;
      const ready = this.seenT > d.react && world.fireReady(f);
      // movement while engaged: strafe, stop to shoot
      this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafeDir *= -1; this.strafeT = D.rand(0.25, 0.75) / d.strafe; }
      const stopping = aligned && ready && (sniper || Math.random() < d.counter || dist > 14);
      if (!stopping && Math.random() < d.strafe) { out.mx = this.strafeDir; }
      if (this.burstPause > 0) this.burstPause -= dt;
      if (aligned && ready && this.burstPause <= 0) {
        const speed = Math.hypot(f.vel.x, f.vel.z);
        const steady = sniper ? speed < 1.2 : (dist < 9 || speed < 1.6 + 25 / dist * d.strafe * 0.2);
        if (steady) {
          out.fire = true;
          this.burst++;
          const maxBurst = dist > 30 ? 1 : dist > 18 ? Math.max(2, d.burst - 2) : d.burst;
          if (w.auto && this.burst >= maxBurst) { this.burst = 0; this.burstPause = D.rand(0.18, 0.45) + (dist > 30 ? 0.25 : 0); }
        }
      }
      if (d.counter > 0.7 && this.seenT > 1.2 && !sniper && f.mag > 4) out.crouch = this.crouchWant;
      if (this.seenT > 0.2 && Math.random() < dt * 0.5) this.crouchWant = !this.crouchWant && Math.random() < 0.6;
      out.scope = this.wantScope;
      if (f.mag === 0) out.reload = true;
      this.path = [];
      return this.finish(out, dt);
    }

    // not visible: move
    this.wantScope = sniper && (this.time - this.lastSeenTime) < 3;
    out.scope = this.wantScope;
    if (f.mag < Math.ceil(w.mag * 0.5) && w.mag !== Infinity && (this.time - this.lastSeenTime) > 1.2) out.reload = true;

    let goal;
    if (this.lastSeen && this.time - this.lastSeenTime < 7) goal = this.lastSeen;
    else {
      // roam toward the opponent's half with some randomness (it is a duel, so bots push)
      if (!this.goal || this.repath <= 0) {
        const n = D.pick(Nav.nodes);
        this.goal = Math.random() < 0.6 ? { x: tg.pos.x + D.rand(-6, 6), y: tg.pos.y, z: tg.pos.z + D.rand(-6, 6) } : n;
        this.repath = D.rand(3, 6);
        this.path = [];
      }
      goal = this.goal;
    }
    this.repath -= dt;
    if (this.peekWait > 0) { this.peekWait -= dt; this.faceToward(goal, dt, 0.5); return this.finish(out, dt); }

    if (!this.path.length || this.pathGoal !== goal) { this.path = Nav.path(f.pos, goal); this.pathGoal = goal; }
    let next = this.path[0];
    while (next && Math.hypot(next.x - f.pos.x, next.z - f.pos.z) < 0.7) { this.path.shift(); next = this.path[0]; }
    if (!next) {
      if (goal === this.lastSeen) { this.lastSeen = null; }
      this.goal = null; this.repath = 0;
      this.faceToward(world.eye(tg), dt, 0.4);
      return this.finish(out, dt);
    }
    const ang = Math.atan2(-(next.x - f.pos.x), -(next.z - f.pos.z));
    // look ahead along the path, slightly toward the opponent's last area
    this.turnTo(ang, 0, dt, 0.5);
    // move in world direction toward the next node regardless of facing
    out.worldDir = { x: next.x - f.pos.x, z: next.z - f.pos.z };
    out.walk = this.d.counter > 0.8 && Math.hypot(tg.pos.x - f.pos.x, tg.pos.z - f.pos.z) < 12 && Math.random() < 0.02;

    // stuck detection
    if (this.lastPos) {
      const mv = Math.hypot(f.pos.x - this.lastPos.x, f.pos.z - this.lastPos.z);
      if (mv < 0.5 * dt) this.stuckT += dt; else this.stuckT = 0;
      if (this.stuckT > 0.6) { out.jump = true; this.path = []; this.goal = null; this.repath = 0; this.stuckT = 0; }
    }
    this.lastPos = { x: f.pos.x, z: f.pos.z };
    return this.finish(out, dt);
  };

  D.Bot.prototype.finish = function (out, dt) { return out; };

  D.Bot.prototype.turnTo = function (yaw, pitch, dt, speedMul) {
    const f = this.f, sp = this.d.turn * (speedMul || 1);
    const dy = D.angleDiff(f.yaw, yaw), dp = pitch - f.pitch;
    // ease-out turning: fast far away, precise near
    const ky = Math.min(1, dt * sp * 2.2), kp = Math.min(1, dt * sp * 2.2);
    let sy = dy * ky, spp = dp * kp;
    const maxStep = sp * dt;
    sy = D.clamp(sy, -maxStep, maxStep); spp = D.clamp(spp, -maxStep, maxStep);
    f.yaw += sy; f.pitch = D.clamp(f.pitch + spp, -1.4, 1.4);
  };
  D.Bot.prototype.faceToward = function (p, dt, mul) {
    const f = this.f;
    const yaw = Math.atan2(-(p.x - f.pos.x), -(p.z - f.pos.z));
    this.turnTo(yaw, 0, dt, mul);
  };
})(window.D);
