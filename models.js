// Models: weapon skins, third-person characters (animated, with hitboxes) and the animated first-person viewmodel.
(function (D) {
  const skinCache = {};
  function seeded(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  // 0 before a, ramps to 1 between a-b, holds, ramps to 0 between c-d
  const win = (k, a, b, c, d) => k <= a || k >= d ? 0 : k < b ? ease((k - a) / (b - a)) : k > c ? 1 - ease((k - c) / (d - c)) : 1;

  function tex(c) { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }

  D.skinTexture = function (id) {
    if (skinCache[id]) return skinCache[id];
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); const W = 512, H = 512;
    const r = seeded(id.length * 977 + 13);
    if (id === 'galaxy') {
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#5a0cc0'); gr.addColorStop(0.5, '#d21fe6'); gr.addColorStop(1, '#7a10d0');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, rad = 40 + r() * 110; const rg = g.createRadialGradient(x, y, 0, x, y, rad); rg.addColorStop(0, r() < 0.5 ? 'rgba(255,110,245,0.55)' : 'rgba(50,0,120,0.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H); }
      for (let i = 0; i < 420; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.35 + r() * 0.65) + ')'; const s = r() < 0.92 ? 1.6 : 3.2; g.fillRect(r() * W, r() * H, s, s); }
      for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * H; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke(); }
    } else if (id === 'factory') {
      g.fillStyle = '#34373c'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 2400; i++) { g.fillStyle = 'rgba(255,255,255,' + r() * 0.05 + ')'; g.fillRect(r() * W, r() * H, 3, 3); }
    } else if (id === 'inferno') {
      const gr = g.createLinearGradient(0, H, W, 0); gr.addColorStop(0, '#6a0804'); gr.addColorStop(0.45, '#ff3b0f'); gr.addColorStop(0.8, '#ffb000'); gr.addColorStop(1, '#fff07a');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) { g.strokeStyle = 'rgba(60,0,0,0.35)'; g.lineWidth = 3 + r() * 6; g.beginPath(); const x = r() * W; g.moveTo(x, H); g.quadraticCurveTo(x + (r() - 0.5) * 160, H * 0.5, x + (r() - 0.5) * 120, r() * H * 0.4); g.stroke(); }
    } else if (id === 'arctic') {
      g.fillStyle = '#e9f2f7'; g.fillRect(0, 0, W, H);
      const cols = ['#9fb9c9', '#5f7f94', '#c8d9e3'];
      for (let i = 0; i < 160; i++) { g.fillStyle = cols[i % 3]; g.beginPath(); g.ellipse(r() * W, r() * H, 18 + r() * 50, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
    } else if (id === 'toxic') {
      g.fillStyle = '#7dff1a'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#0f1a07';
      for (let i = 0; i < 34; i++) { g.beginPath(); const y = r() * H; g.moveTo(0, y); g.lineTo(W * (0.3 + r() * 0.5), y + 12 + r() * 20); g.lineTo(0, y + 30 + r() * 24); g.fill(); g.beginPath(); const y2 = r() * H; g.moveTo(W, y2); g.lineTo(W * (0.5 - r() * 0.4), y2 + 16); g.lineTo(W, y2 + 40); g.fill(); }
    } else if (id === 'neon') {
      g.fillStyle = '#0b0d14'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ff2bd6'; for (let i = 0; i < 40; i++) g.fillRect(Math.floor(r() * 16) * 32 + 3, Math.floor(r() * 16) * 32 + 3, 26, 26);
      g.strokeStyle = '#18e6ff'; g.lineWidth = 3;
      for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, H); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(W, i * 32); g.stroke(); }
    } else if (id === 'sakura') {
      g.fillStyle = '#ffd3e4'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 110; i++) { const x = r() * W, y = r() * H; g.fillStyle = r() < 0.5 ? '#ff7fb0' : '#ffffff'; for (let k = 0; k < 5; k++) { g.beginPath(); const a = k / 5 * Math.PI * 2; g.ellipse(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 8, 5, a, 0, 7); g.fill(); } }
    } else if (id === 'gold') {
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#8a5a00'); gr.addColorStop(0.35, '#ffd34d'); gr.addColorStop(0.55, '#fff1a8'); gr.addColorStop(0.75, '#e0a800'); gr.addColorStop(1, '#7a4c00');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(120,70,0,0.35)'; g.lineWidth = 2; for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(r() * W, r() * H, 20 + r() * 60, 0, 7); g.stroke(); }
    }
    const t = tex(c);
    skinCache[id] = t;
    return t;
  };
  const SKIN_LOOK = { gold: { metal: 0.85, rough: 0.25 }, factory: { metal: 0.35, rough: 0.45 }, neon: { metal: 0.1, rough: 0.3 } };

  function canvasOf(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return tex(c); }
  const sleeveTex = () => canvasOf(64, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#ff1f3d'); gr.addColorStop(0.45, '#ff4a64'); gr.addColorStop(0.78, '#f6e9ee'); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 6) { g.fillStyle = 'rgba(0,0,0,0.04)'; g.fillRect(0, y, 64, 2); }
  });
  const camoTex = (base, c2, c3) => canvasOf(256, 256, (g, w, h) => {
    const r = seeded(base.length * 31);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? c2 : c3; g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 26, 6 + r() * 14, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = 'rgba(0,0,0,' + r() * 0.06 + ')'; g.fillRect(r() * w, r() * h, 2, 2); }
    for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(0, y, w, 1); }
  });

  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.7, metalness: 0 }, o)); }

  // geometry helpers
  const geoCache = {};
  function rbGeo(w, h, d, r) {
    const key = [w, h, d, r].join(',');
    if (!geoCache[key]) geoCache[key] = THREE.RoundedBoxGeometry ? new THREE.RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    return geoCache[key];
  }
  function rb(w, h, d, mat, x, y, z, r) {
    const m = new THREE.Mesh(rbGeo(w, h, d, r != null ? r : Math.min(w, h, d) * 0.22), mat);
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function cylZ(r1, r2, len, mat, x, y, z, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg || 14), mat);
    m.rotation.x = Math.PI / 2; m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function spring() { return { x: 0, v: 0 }; }
  function stepSpring(s, target, k, c, dt) { s.v += ((target - s.x) * k - s.v * c) * dt; s.x += s.v * dt; }

  // ======================= Third-person character =======================
  D.makeCharacter = function (opts) {
    opts = opts || {};
    const suitMat = std({ map: camoTex('#c98a3c', '#a86f2e', '#e0a85a'), roughness: 0.9 });
    const pantsMat = std({ map: camoTex('#4a4232', '#3a3426', '#5c5240'), roughness: 0.95 });
    const vestMat = std({ color: 0x5d5236, roughness: 0.85 });
    const darkMat = std({ color: 0x23241f, roughness: 0.8 });
    const skinMat = std({ color: 0xd9a77e, roughness: 0.75 });
    const helmetMat = std({ color: 0x5f5a3d, roughness: 0.6, metalness: 0.1 });
    const gunMat = std({ color: 0x1e1f23, roughness: 0.45, metalness: 0.6 });
    const lensMat = std({ color: 0x111111, roughness: 0.1, metalness: 0.9 });

    const CS = 1.12;   // characters a little bigger than real size (easier to see, like the reference)
    const group = new THREE.Group();
    const body = new THREE.Group(); group.add(body);
    body.scale.setScalar(CS);
    const hips = new THREE.Group(); hips.position.y = 0.92; body.add(hips);
    function leg(side) {
      const thigh = new THREE.Group(); thigh.position.set(side * 0.11, 0, 0);
      thigh.add(rb(0.18, 0.46, 0.2, pantsMat, 0, -0.22, 0));
      const knee = new THREE.Group(); knee.position.y = -0.45; thigh.add(knee);
      knee.add(rb(0.16, 0.44, 0.17, pantsMat, 0, -0.21, 0));
      knee.add(rb(0.17, 0.12, 0.08, darkMat, 0, -0.04, -0.09));      // knee pad
      knee.add(rb(0.18, 0.11, 0.28, darkMat, 0, -0.43, -0.04));      // boot
      hips.add(thigh);
      return { thigh, knee };
    }
    const legL = leg(-1), legR = leg(1);

    const torso = new THREE.Group(); torso.position.y = 0.92; body.add(torso);
    torso.add(rb(0.36, 0.18, 0.22, pantsMat, 0, 0.04, 0));
    torso.add(rb(0.38, 0.05, 0.24, darkMat, 0, 0.12, 0));            // belt
    const chest = new THREE.Group(); chest.position.y = 0.12; torso.add(chest);
    chest.add(rb(0.45, 0.5, 0.25, suitMat, 0, 0.26, 0));
    chest.add(rb(0.49, 0.36, 0.3, vestMat, 0, 0.27, 0));
    [-0.13, 0, 0.13].forEach(x => chest.add(rb(0.11, 0.12, 0.06, vestMat, x, 0.18, -0.17)));
    chest.add(rb(0.32, 0.36, 0.14, darkMat, 0, 0.3, 0.2));           // backpack
    const head = new THREE.Group(); head.position.y = 0.53; chest.add(head);
    head.add(rb(0.09, 0.08, 0.09, skinMat, 0, 0.02, 0));
    head.add(rb(0.23, 0.26, 0.24, skinMat, 0, 0.15, 0, 0.05));
    head.add(rb(0.235, 0.12, 0.08, darkMat, 0, 0.08, -0.09, 0.03));  // face mask
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), helmetMat);
    helm.scale.set(1, 0.9, 1.06); helm.position.y = 0.21; head.add(helm);
    head.add(rb(0.34, 0.03, 0.34, helmetMat, 0, 0.215, 0, 0.012));
    head.add(rb(0.2, 0.055, 0.04, lensMat, 0, 0.2, -0.125, 0.015));  // goggles

    const arms = new THREE.Group(); arms.position.y = 0.43; chest.add(arms);
    // right arm (holding grip)
    const rU = new THREE.Group(); rU.position.set(0.25, 0, 0); rU.rotation.set(-1.05, 0, -0.15); arms.add(rU);
    rU.add(rb(0.12, 0.3, 0.13, suitMat, 0, -0.14, 0));
    const rL = new THREE.Group(); rL.position.y = -0.28; rL.rotation.x = -0.9; rU.add(rL);
    rL.add(rb(0.11, 0.27, 0.11, suitMat, 0, -0.12, 0)); rL.add(rb(0.1, 0.1, 0.1, darkMat, 0, -0.27, 0));
    // left arm (supporting handguard)
    const lU = new THREE.Group(); lU.position.set(-0.25, 0, 0); lU.rotation.set(-1.15, -0.5, 0.25); arms.add(lU);
    lU.add(rb(0.12, 0.3, 0.13, suitMat, 0, -0.14, 0));
    const lL = new THREE.Group(); lL.position.y = -0.28; lL.rotation.x = -0.35; lU.add(lL);
    lL.add(rb(0.11, 0.3, 0.11, suitMat, 0, -0.13, 0)); lL.add(rb(0.1, 0.1, 0.1, darkMat, 0, -0.3, 0));

    const gun = new THREE.Group(); gun.position.set(0.09, -0.12, -0.34); arms.add(gun);
    gun.add(rb(0.07, 0.11, 0.5, gunMat, 0, 0, 0));
    gun.add(cylZ(0.018, 0.018, 0.36, gunMat, 0, 0.02, -0.42));
    gun.add(rb(0.05, 0.16, 0.08, gunMat, 0, -0.12, -0.06));
    gun.add(rb(0.06, 0.1, 0.22, gunMat, 0, -0.02, 0.33));
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, -0.62); gun.add(muzzle);
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: flashTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    flash.visible = false; flash.position.copy(muzzle.position); flash.rotation.y = Math.PI / 2; gun.add(flash);
    const flash2 = flash.clone(); flash2.rotation.set(Math.PI / 2, 0, 0); gun.add(flash2);

    // characters use a soft blob shadow (game.js) instead of the static shadow map

    const S = { phase: 0, legYaw: 0, air: 0, flinchX: spring(), flinchZ: spring(), kick: spring(), flashT: 0, breath: 0 };
    const ch = {
      group, body, head, gun, muzzle, crouch: 0, dead: false, deadT: 0,
      update(dt, s) {
        group.rotation.y = s.yaw;
        this.crouch = s.crouch;
        if (this.dead) { this.updateDeath(dt); return; }
        const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
        const vf = -s.vx * sy - s.vz * cy, vr = s.vx * cy - s.vz * sy;
        const sp = Math.hypot(vf, vr);
        const amp = clamp(sp / 7, 0, 1.15);
        let ang = Math.atan2(vr, vf), dir = 1;
        if (Math.abs(ang) > Math.PI / 2 + 0.25) { ang = ang - Math.PI * Math.sign(ang); dir = -1; }
        const targetYaw = sp > 0.5 ? clamp(-ang, -1.0, 1.0) : 0;
        S.legYaw += (targetYaw - S.legYaw) * Math.min(1, dt * 10);
        hips.rotation.y = S.legYaw;
        S.phase += dt * (sp * 1.35) * dir;
        S.air += ((s.onGround ? 0 : 1) - S.air) * Math.min(1, dt * 10);
        const c = s.crouch, ph = S.phase, a = amp * (1 - S.air);
        const tL = Math.sin(ph) * 0.8 * a, tR = Math.sin(ph + Math.PI) * 0.8 * a;
        const kL = -Math.max(0, Math.cos(ph)) * 1.25 * a - 0.08, kR = -Math.max(0, Math.cos(ph + Math.PI)) * 1.25 * a - 0.08;
        legL.thigh.rotation.x = tL + c * 1.25 + S.air * 0.75; legR.thigh.rotation.x = tR + c * 1.05 + S.air * 0.35;
        legL.knee.rotation.x = kL - c * 2.0 - S.air * 1.2; legR.knee.rotation.x = kR - c * 1.9 - S.air * 0.6;
        const hipY = 0.92 - c * 0.42 + Math.abs(Math.sin(ph)) * 0.05 * a - S.air * 0.05;
        hips.position.y = hipY; torso.position.y = hipY;
        S.breath += dt;
        stepSpring(S.flinchX, 0, 220, 14, dt); stepSpring(S.flinchZ, 0, 220, 14, dt); stepSpring(S.kick, 0, 300, 18, dt);
        torso.rotation.x = -0.16 * a - c * 0.22 + S.flinchX.x;
        torso.rotation.z = clamp(-vr / 9, -1, 1) * 0.16 + S.flinchZ.x;
        chest.rotation.x = s.pitch * 0.45 + Math.sin(S.breath * 1.8) * 0.015 + 0.16 * a + c * 0.22;
        arms.rotation.x = s.pitch * 0.5 + S.kick.x;
        head.rotation.x = s.pitch * 0.25;
        gun.visible = s.weapon !== 'knife';
        if (S.flashT > 0) { S.flashT -= dt; if (S.flashT <= 0) flash.visible = flash2.visible = false; }
      },
      fire() {
        S.kick.v += 6; S.flashT = 0.05;
        flash.visible = flash2.visible = true;
        flash.rotation.z = Math.random() * 6; flash2.rotation.z = Math.random() * 6;
        const sc = 0.8 + Math.random() * 0.5; flash.scale.setScalar(sc); flash2.scale.setScalar(sc);
      },
      flinch(zone) { S.flinchX.v += zone === 'head' ? 9 : 5; S.flinchZ.v += (Math.random() - 0.5) * 8; },
      hitboxes(pos) {
        const c = this.crouch;
        const headY = pos.y + (1.66 - c * 0.45) * CS;
        const top = pos.y + (1.52 - c * 0.45) * CS;
        const hipY = pos.y + (0.86 - c * 0.42) * CS;
        const hr = 0.17 * CS, bw = 0.3 * CS, bd = 0.25 * CS, lw = 0.25 * CS, ld = 0.2 * CS;
        return [
          { zone: 'head', min: [pos.x - hr, headY - hr, pos.z - hr], max: [pos.x + hr, headY + hr, pos.z + hr] },
          { zone: 'body', min: [pos.x - bw, hipY - 0.05, pos.z - bd], max: [pos.x + bw, top, pos.z + bd] },
          { zone: 'legs', min: [pos.x - lw, pos.y, pos.z - ld], max: [pos.x + lw, hipY - 0.05, pos.z + ld] }
        ];
      },
      die(dirX, dirZ) {
        this.dead = true; this.deadT = 0;
        this.fallSide = (Math.random() - 0.5) * 0.8;
      },
      revive() {
        this.dead = false; body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); group.visible = true;
        arms.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
      },
      updateDeath(dt) {
        this.deadT += dt;
        const t = Math.min(1, this.deadT / 0.55);
        // fall backwards with a small bounce at the end
        const fall = t < 1 ? t * t : 1;
        const bounce = this.deadT > 0.55 ? Math.sin(Math.min(1, (this.deadT - 0.55) / 0.25) * Math.PI) * 0.08 : 0;
        body.rotation.x = -(fall * Math.PI / 2) + bounce;
        body.rotation.z = this.fallSide * fall;
        body.position.y = fall * 0.12;
        legL.knee.rotation.x = -0.6 * fall; legR.knee.rotation.x = -0.3 * fall;
        legL.thigh.rotation.x = 0.4 * fall;
        arms.rotation.x = -1.2 * fall; head.rotation.x = -0.4 * fall;
        if (S.flashT > 0) { flash.visible = flash2.visible = false; S.flashT = 0; }
      }
    };
    return ch;
  };

  // Ray vs AABB; returns distance or -1
  D.rayAABB = function (o, d, min, max, maxDist) {
    let tmin = 0, tmax = maxDist;
    for (let i = 0; i < 3; i++) {
      const oi = i === 0 ? o.x : i === 1 ? o.y : o.z;
      const di = i === 0 ? d.x : i === 1 ? d.y : d.z;
      if (Math.abs(di) < 1e-8) { if (oi < min[i] || oi > max[i]) return -1; }
      else {
        let t1 = (min[i] - oi) / di, t2 = (max[i] - oi) / di;
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        if (tmin > tmax) return -1;
      }
    }
    return tmin;
  };

  let _flashTex = null;
  function flashTexture() {
    if (_flashTex) return _flashTex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,255,235,1)'); rg.addColorStop(0.18, 'rgba(255,220,120,0.95)'); rg.addColorStop(0.5, 'rgba(255,140,30,0.35)'); rg.addColorStop(1, 'rgba(255,100,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    g.translate(64, 64);
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      const sg = g.createLinearGradient(0, 0, 60, 0); sg.addColorStop(0, 'rgba(255,240,180,0.95)'); sg.addColorStop(1, 'rgba(255,160,40,0)');
      g.fillStyle = sg; g.beginPath(); g.moveTo(0, -5); g.lineTo(62, 0); g.lineTo(0, 5); g.fill();
    }
    _flashTex = new THREE.CanvasTexture(c);
    return _flashTex;
  }
  D.flashTexture = flashTexture;

  // ======================= First-person viewmodel =======================
  D.makeViewmodel = function () {
    const root = new THREE.Group();
    const pivot = new THREE.Group(); root.add(pivot);
    const look = SKIN_LOOK[D.profile.skin] || {};
    const skinMat = std({ map: D.skinTexture(D.profile.skin), roughness: look.rough || 0.32, metalness: look.metal || 0.12, envMapIntensity: 0.6 });
    const metal = std({ color: 0x141518, roughness: 0.42, metalness: 0.7, envMapIntensity: 0.45 });
    const poly = std({ color: 0x222327, roughness: 0.65, metalness: 0.1, envMapIntensity: 0.4 });
    const sleeveRed = std({ color: 0xff1f3d, roughness: 0.75, envMapIntensity: 0.3 });
    const sleeveMid = std({ color: 0xff8a9c, roughness: 0.75, envMapIntensity: 0.3 });
    const sleeveWhite = std({ color: 0xf2eef0, roughness: 0.8, envMapIntensity: 0.3 });
    const gloveMat = std({ color: 0x1e1f23, roughness: 0.85, envMapIntensity: 0.3 });
    const knuckleMat = std({ color: 0x33353b, roughness: 0.7, envMapIntensity: 0.3 });
    const brass = std({ color: 0xd4a64a, roughness: 0.28, metalness: 1, envMapIntensity: 1.2 });
    const bladeMat = std({ color: 0xe6eaef, roughness: 0.16, metalness: 1, envMapIntensity: 1.4 });
    const glass = std({ color: 0x1a2a4a, roughness: 0.05, metalness: 0.9, envMapIntensity: 2 });

    function partGroup(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

    // --- guns (barrel along -z, origin around the trigger) ---
    function m4() {
      const g = new THREE.Group();
      g.add(rb(0.068, 0.072, 0.34, skinMat, 0, 0.02, -0.02));
      g.add(rb(0.062, 0.06, 0.22, skinMat, 0, -0.04, 0.0));
      g.add(rb(0.048, 0.035, 0.17, skinMat, 0, 0.083, 0.0));
      g.add(rb(0.02, 0.05, 0.03, skinMat, 0, 0.06, -0.06)); g.add(rb(0.02, 0.05, 0.03, skinMat, 0, 0.06, 0.07));
      g.add(rb(0.014, 0.03, 0.02, metal, 0, 0.11, 0.06));
      g.add(cylZ(0.04, 0.04, 0.3, skinMat, 0, 0.015, -0.33, 16));
      for (let i = 0; i < 5; i++) g.add(cylZ(0.041, 0.041, 0.012, poly, 0, 0.015, -0.22 - i * 0.055, 16));
      g.add(cylZ(0.012, 0.012, 0.28, metal, 0, 0.018, -0.6));
      g.add(rb(0.016, 0.065, 0.024, skinMat, 0, 0.065, -0.47));
      g.add(cylZ(0.026, 0.026, 0.24, metal, 0, 0.018, -0.84, 18));
      g.add(rb(0.012, 0.028, 0.06, metal, 0.036, 0.025, -0.01));       // ejection port
      g.add(rb(0.008, 0.008, 0.09, poly, 0, -0.08, 0.04));             // trigger guard
      const grip = rb(0.044, 0.11, 0.058, skinMat, 0, -0.105, 0.1); grip.rotation.x = -0.35; g.add(grip);
      g.add(cylZ(0.018, 0.018, 0.12, poly, 0, 0.0, 0.18));
      g.add(rb(0.055, 0.075, 0.2, skinMat, 0, -0.025, 0.3));
      g.add(rb(0.06, 0.115, 0.03, poly, 0, -0.035, 0.41));
      const mag = partGroup(g, 0, -0.07, -0.08);
      const mm = rb(0.05, 0.17, 0.07, skinMat, 0, -0.08, 0); mm.rotation.x = 0.12; mag.add(mm);
      mag.add(rb(0.052, 0.02, 0.072, poly, 0, -0.165, 0.01));
      return { g, mag, muzzle: [0, 0.018, -0.97], eject: [0.05, 0.03, -0.01], grip: [0, -0.09, 0.1], fore: [0, -0.035, -0.32], base: [0.17, -0.185, -0.5] };
    }
    function ak() {
      const g = new THREE.Group();
      g.add(rb(0.07, 0.085, 0.42, skinMat, 0, 0, 0));
      g.add(rb(0.064, 0.03, 0.36, skinMat, 0, 0.05, 0.02, 0.012));     // dust cover
      g.add(rb(0.07, 0.065, 0.22, skinMat, 0, -0.005, -0.33));        // lower handguard
      g.add(cylZ(0.017, 0.017, 0.22, skinMat, 0, 0.05, -0.31));        // gas tube
      g.add(cylZ(0.013, 0.013, 0.3, metal, 0, 0.012, -0.58));
      g.add(rb(0.03, 0.065, 0.03, metal, 0, 0.04, -0.68));
      g.add(cylZ(0.022, 0.022, 0.06, metal, 0, 0.012, -0.76));
      g.add(rb(0.02, 0.03, 0.05, metal, 0, 0.06, -0.15));              // rear sight
      g.add(rb(0.012, 0.03, 0.07, metal, 0.04, 0.03, 0.04));           // charging handle
      g.add(rb(0.008, 0.008, 0.09, poly, 0, -0.08, 0.06));
      const grip = rb(0.044, 0.11, 0.055, skinMat, 0, -0.1, 0.13); grip.rotation.x = -0.35; g.add(grip);
      const stock = rb(0.055, 0.095, 0.3, skinMat, 0, -0.045, 0.37); stock.rotation.x = 0.09; g.add(stock);
      const mag = partGroup(g, 0, -0.04, -0.1);
      const m1 = rb(0.05, 0.12, 0.075, skinMat, 0, -0.06, 0); m1.rotation.x = 0.2; mag.add(m1);
      const m2 = rb(0.048, 0.11, 0.07, skinMat, 0, -0.16, 0.035); m2.rotation.x = 0.5; mag.add(m2);
      return { g, mag, muzzle: [0, 0.012, -0.8], eject: [0.05, 0.03, 0.0], grip: [0, -0.09, 0.12], fore: [0, -0.04, -0.33], base: [0.17, -0.185, -0.5] };
    }
    function awp() {
      const g = new THREE.Group();
      g.add(rb(0.076, 0.1, 0.5, skinMat, 0, 0, 0));
      g.add(cylZ(0.017, 0.015, 0.74, metal, 0, 0.02, -0.62));
      g.add(cylZ(0.026, 0.026, 0.08, metal, 0, 0.02, -1.0));
      g.add(cylZ(0.019, 0.019, 0.3, metal, 0, 0.09, -0.06, 18));
      g.add(cylZ(0.028, 0.019, 0.08, metal, 0, 0.09, -0.24, 18));
      g.add(cylZ(0.024, 0.019, 0.05, metal, 0, 0.09, 0.11, 18));
      const lensF = new THREE.Mesh(new THREE.CircleGeometry(0.025, 18), glass); lensF.position.set(0, 0.09, -0.281); lensF.rotation.y = Math.PI; g.add(lensF);
      g.add(rb(0.03, 0.045, 0.025, metal, 0, 0.065, -0.14)); g.add(rb(0.03, 0.045, 0.025, metal, 0, 0.065, 0.03));
      g.add(rb(0.03, 0.03, 0.03, metal, 0.03, 0.12, -0.05));            // turret
      g.add(rb(0.008, 0.008, 0.08, poly, 0, -0.08, 0.04));
      const grip = rb(0.046, 0.12, 0.06, skinMat, 0, -0.1, 0.13); grip.rotation.x = -0.3; g.add(grip);
      g.add(rb(0.068, 0.13, 0.32, skinMat, 0, -0.035, 0.38));
      g.add(rb(0.05, 0.05, 0.16, skinMat, 0, 0.055, 0.36));            // cheek rest
      const bolt = partGroup(g, 0.04, 0.03, 0.12);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.07, 8), metal); rod.rotation.z = Math.PI / 2; rod.position.x = 0.03; bolt.add(rod);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), metal); knob.position.x = 0.065; bolt.add(knob);
      const mag = partGroup(g, 0, -0.05, -0.04);
      mag.add(rb(0.05, 0.08, 0.09, poly, 0, -0.04, 0));
      return { g, mag, bolt, muzzle: [0, 0.02, -1.05], eject: [0.05, 0.04, 0.05], grip: [0, -0.09, 0.12], fore: [0, -0.04, -0.3], base: [0.17, -0.19, -0.5] };
    }
    const armMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const knifeTex = (() => {
      const W = 256, H = 1024;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'), r = seeded(4242);
      // blade: deep crimson with a lighter centre and a spider-web pattern
      const gr = g.createLinearGradient(0, 0, W, 0);
      gr.addColorStop(0, '#4a020b'); gr.addColorStop(0.35, '#a1101f'); gr.addColorStop(0.5, '#c8182c'); gr.addColorStop(0.65, '#a1101f'); gr.addColorStop(1, '#4a020b');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const cx = W * 0.5, cy = H * 0.42;
      g.strokeStyle = 'rgba(12,0,3,0.8)'; g.lineWidth = 2.2;
      const spokes = 14, rings = 9;
      const ang = []; for (let i = 0; i < spokes; i++) ang.push(i / spokes * Math.PI * 2 + (r() - 0.5) * 0.25);
      for (const a of ang) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 900, cy + Math.sin(a) * 900); g.stroke(); }
      for (let k = 1; k <= rings; k++) {
        const rad = k * 55 + (r() - 0.5) * 10;
        g.beginPath();
        for (let i = 0; i <= spokes; i++) {
          const a0 = ang[i % spokes], a1 = ang[(i + 1) % spokes] + (i + 1 >= spokes ? Math.PI * 2 : 0);
          const x0 = cx + Math.cos(a0) * rad, y0 = cy + Math.sin(a0) * rad, x1 = cx + Math.cos(a1) * rad, y1 = cy + Math.sin(a1) * rad;
          const am = (a0 + a1) / 2, sag = rad * 0.82;
          if (i === 0) g.moveTo(x0, y0);
          g.quadraticCurveTo(cx + Math.cos(am) * sag, cy + Math.sin(am) * sag, x1, y1);
        }
        g.stroke();
      }
      for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(255,120,140,' + r() * 0.12 + ')'; g.fillRect(r() * W, r() * H * 0.7, 2, 2); }
      // fuller groove highlight down the middle of the blade
      const fg = g.createLinearGradient(W * 0.47, 0, W * 0.53, 0); fg.addColorStop(0, 'rgba(30,0,6,0.0)'); fg.addColorStop(0.5, 'rgba(30,0,6,0.35)'); fg.addColorStop(1, 'rgba(30,0,6,0.0)');
      g.fillStyle = fg; g.fillRect(W * 0.46, H * 0.06, W * 0.08, H * 0.36);
      // handle wrap (bottom third)
      const hy = H * 0.67;
      const hg = g.createLinearGradient(0, 0, W, 0); hg.addColorStop(0, '#1c0205'); hg.addColorStop(0.5, '#4a0610'); hg.addColorStop(1, '#1c0205');
      g.fillStyle = hg; g.fillRect(0, hy, W, H - hy);
      for (let y = hy + 6; y < H; y += 22) {
        g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y - 12); g.stroke();
        g.strokeStyle = 'rgba(255,110,130,0.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y + 5); g.lineTo(W, y - 7); g.stroke();
      }
      return tex(c);
    })();
    const knifeEdge = std({ color: 0xa8101f, roughness: 0.16, metalness: 0.9, envMapIntensity: 1.1 });     // ground cutting edge
    const knifeSide = std({ color: 0x3c040b, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.5 });      // handle edges
    const gloveDark = std({ color: 0x0b0b0d, roughness: 0.8, envMapIntensity: 0.25 });
    const glovePad = std({ color: 0x1c1d21, roughness: 0.6, envMapIntensity: 0.3 });
    const sleeveMat2 = new THREE.MeshLambertMaterial({ vertexColors: true });
    const knifeMat = std({ map: knifeTex, roughness: 0.2, metalness: 0.5, envMapIntensity: 1.25 });
    const fistMat = new THREE.MeshLambertMaterial({ color: 0xd0050f });
    const fistDark = new THREE.MeshLambertMaterial({ color: 0x6a0000, toneMapped: false });
    // Skeleton knife built from two parts: a thin blade with a real V-ground (sharp) edge, and a flat handle with the finger ring
    function shapeUV(geo) {
      const uv = geo.attributes.uv, pos = geo.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 0.03) / 0.06, pos.getY(i) / 0.32);
    }
    function knifeBladeGeometry() {
      const e = 0.0022; // bevel size: the edge grows outward by this much at the mid-plane
      const sh = new THREE.Shape();
      sh.moveTo(0.0175 - e, 0.134);
      sh.bezierCurveTo(0.019 - e, 0.2, 0.016 - e, 0.258, 0, 0.318 - e * 1.5);
      sh.bezierCurveTo(-0.016 + e, 0.258, -0.019 + e, 0.2, -0.0175 + e, 0.134);
      sh.lineTo(0.0175 - e, 0.134);
      [[0.153, 0.0042], [0.1665, 0.0037], [0.178, 0.0032], [0.1875, 0.0028]].forEach(([y, r]) => { const h = new THREE.Path(); h.absarc(0, y, r, 0, Math.PI * 2, true); sh.holes.push(h); });
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.0006, bevelEnabled: true, bevelThickness: 0.0021, bevelSize: e, bevelSegments: 1, curveSegments: 24 });
      geo.translate(0, 0, -0.0003);
      shapeUV(geo); geo.computeVertexNormals();
      return geo;
    }
    function knifeHandleGeometry() {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.002);
      sh.quadraticCurveTo(0.012, -0.001, 0.013, 0.012);
      sh.bezierCurveTo(0.0155, 0.04, 0.0125, 0.07, 0.011, 0.094);
      sh.quadraticCurveTo(0.013, 0.101, 0.021, 0.107);
      sh.quadraticCurveTo(0.027, 0.12, 0.024, 0.132);
      sh.lineTo(0.027, 0.137);
      sh.quadraticCurveTo(0.019, 0.137, 0.0172, 0.143);
      sh.lineTo(-0.0172, 0.143);
      sh.quadraticCurveTo(-0.019, 0.137, -0.027, 0.137);
      sh.lineTo(-0.024, 0.132);
      sh.quadraticCurveTo(-0.027, 0.12, -0.021, 0.107);
      sh.quadraticCurveTo(-0.013, 0.101, -0.011, 0.094);
      sh.bezierCurveTo(-0.0125, 0.07, -0.0155, 0.04, -0.013, 0.012);
      sh.quadraticCurveTo(-0.012, -0.001, 0, -0.002);
      const hole = (x, y, rad) => { const h = new THREE.Path(); h.absarc(x, y, rad, 0, Math.PI * 2, true); sh.holes.push(h); };
      hole(0, 0.12, 0.0125); hole(0, 0.0085, 0.0034);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.0034, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.001, bevelSegments: 2, curveSegments: 24 });
      geo.translate(0, 0, -0.0017);
      shapeUV(geo); geo.computeVertexNormals();
      return geo;
    }
    // tapered forearm: dark glove cuff at the wrist, then the red-to-white sleeve
    function forearmGeometry(L) {
      const geo = new THREE.CylinderGeometry(0.052, 0.034, L, 16, 10);
      geo.rotateX(Math.PI / 2); geo.translate(0, 0, L / 2);
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const t = pos.getZ(i) / L;
        let c;
        if (t < 0.07) c = [0.14, 0.14, 0.16];
        else { const m = clamp((t - 0.12) / 0.45, 0, 1); c = [0.82 + 0.1 * m, 0.02 + 0.88 * m, 0.06 + 0.84 * m]; }
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    }
    // Hand like in the reference video: a plain red block fist (no fingers) around the handle,
    // and the same red-to-white bar forearm as on the rifles, coming out of the heel of the fist
    function knifeHand() {
      const h = new THREE.Group();
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.07, 0.115), fistMat);
      fist.position.set(0.012, -0.004, -0.028); h.add(fist);
      const wrap = new THREE.Group(); h.add(wrap);           // kept for the spin logic (nothing to open now)
      const forearm = new THREE.Group();
      forearm.position.set(0.03, -0.032, -0.03);
      forearm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.35, -1, 0.5).normalize());
      forearm.add(armBar(0.066, 0.066, 1.25, 0.0));
      h.add(forearm);
      return { h, wrap, forearm };
    }
    function knife() {
      const g = new THREE.Group();
      const knifeArm = new THREE.Group(); knifeArm.position.set(0.1, -0.05, 0); g.add(knifeArm);
      // hold: aims the blade up and toward the screen centre; roll: wrist turn; ring: knife rotating on the index finger
      const hold = new THREE.Group(); hold.rotation.order = 'YXZ'; hold.rotation.set(0.38, 0.95, 0); knifeArm.add(hold);
      const roll = new THREE.Group(); roll.rotation.z = 0; hold.add(roll);
      const ring = new THREE.Group(); ring.position.z = -0.1; roll.add(ring);
      const kg = new THREE.Group(); kg.rotation.x = -Math.PI / 2; kg.position.z = 0.12 * 1.22; kg.scale.setScalar(1.22); ring.add(kg);
      kg.add(new THREE.Mesh(knifeBladeGeometry(), [knifeMat, knifeEdge]));
      kg.add(new THREE.Mesh(knifeHandleGeometry(), [knifeMat, knifeSide]));
      const hand = knifeHand(); roll.add(hand.h);
      const forearm = hand.forearm;
      const fistR = new THREE.Group(); g.add(fistR);   // CS shows only the knife hand
      return { g, mag: null, knifeArm, hold, roll, ring, fistR, hand, forearm, muzzle: [0, 0, -0.3], eject: [0, 0, 0], grip: [0, 0, 0.05], fore: null, base: [0.02, -0.2, -0.42] };
    }
    const TAU = Math.PI * 2;
    const CH = ['x', 'y', 'z', 'ax', 'rx', 'ry', 'rz', 'roll', 'ring', 'fr'];
    const ZERO_KF = { x: 0, y: 0, z: 0, ax: 0, rx: 0, ry: 0, rz: 0, roll: 0, ring: 0, fr: 0 };
    // knife comes up from below the screen while spinning once around the finger ring, then settles with a small overshoot
    // channels: x/y/z/ax move the fist+forearm; rx/ry/rz turn the knife inside the fist; roll turns the flat; ring spins it on the finger
    // draw: the fist comes up from under the screen while the knife twirls twice around the finger ring, then snaps into the grip
    const KNIFE_DRAW = [
      [0, { y: -0.3, z: 0.05, ax: -0.55, rx: -0.3, ring: -TAU }],
      [0.35, { y: -0.03, ax: 0.05, rx: 0.15, ring: -0.35 * TAU }],
      [0.6, { y: 0.02, ring: -0.04 * TAU }],
      [0.8, { y: -0.006 }],
      [1, {}]
    ];
    // CS-style skeleton knife inspect: lift and turn the flat to the camera, rotate the knife once on the index finger,
    // turn the wrist to show the other side, a fast double spin on the finger, catch, settle
    const KNIFE_INSPECT = [
      [0, {}],
      [0.1, { x: -0.03, y: 0.04, z: -0.03, rx: 0.25, ry: -0.35, roll: -0.5 }],
      [0.25, { x: -0.035, y: 0.045, z: -0.035, rx: 0.3, ry: -0.45, roll: -0.65, ring: -1.6 }],
      [0.38, { x: -0.03, y: 0.045, z: -0.03, rx: 0.3, ry: -0.4, roll: -0.6, ring: -TAU }],
      [0.5, { x: -0.025, y: 0.04, z: -0.03, rx: 0.2, ry: -0.3, roll: 0.7, ring: -TAU }],
      [0.62, { x: -0.025, y: 0.045, z: -0.03, rx: 0.25, ry: -0.35, roll: 0.75, ring: -TAU }],
      [0.8, { x: -0.03, y: 0.05, z: -0.03, rx: 0.3, ry: -0.4, roll: 0.2, ring: -3 * TAU }],
      [0.87, { x: -0.03, y: 0.04, z: -0.03, rx: 0.28, ry: -0.38, roll: 0.1, ring: -3 * TAU - 0.2 }],
      [1, { ring: -3 * TAU }]
    ];
    function cat(a, b, c, d, t) { return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t); }
    function keyAnim(keys, k) {
      k = clamp(k, 0, 1);
      let i = 0; while (i < keys.length - 2 && k > keys[i + 1][0]) i++;
      const p0 = keys[Math.max(0, i - 1)][1], p1 = keys[i][1], p2 = keys[i + 1][1], p3 = keys[Math.min(keys.length - 1, i + 2)][1];
      const u = (k - keys[i][0]) / Math.max(1e-6, keys[i + 1][0] - keys[i][0]);
      const o = {};
      for (const c of CH) o[c] = cat(p0[c] || 0, p1[c] || 0, p2[c] || 0, p3[c] || 0, u);
      return o;
    }
    const guns = { m4: m4(), ak: ak(), awp: awp(), knife: knife() };
    for (const k in guns) {
      const G = guns[k]; G.g.visible = false; pivot.add(G.g);
      if (G.mag) G.magHome = G.mag.position.clone();
      if (G.bolt) G.boltHome = G.bolt.position.clone();
      G.muzzleObj = new THREE.Object3D(); G.muzzleObj.position.fromArray(G.muzzle); G.g.add(G.muzzleObj);
      G.ejectObj = new THREE.Object3D(); G.ejectObj.position.fromArray(G.eject); G.g.add(G.ejectObj);
    }

    // --- arms: plain blocky bars, red at the hand fading to white toward the elbow (as in the reference) ---
    function armBar(w, h, len, front) {
      const geo = new THREE.BoxGeometry(w, h, len, 1, 1, 8);
      geo.translate(0, 0, len / 2 - (front || 0));
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const t = clamp((pos.getZ(i) + (front || 0)) / len, 0, 1);
        const m = clamp((t - 0.06) / 0.42, 0, 1);
        col[i * 3] = 0.82 + (0.92 - 0.82) * m; col[i * 3 + 1] = 0.02 + (0.9 - 0.02) * m; col[i * 3 + 2] = 0.06 + (0.9 - 0.06) * m;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return new THREE.Mesh(geo, armMat);
    }
    function arm() {
      const a = new THREE.Group();
      a.add(armBar(0.072, 0.072, 1.25, 0.04));
      pivot.add(a);
      return a;
    }
    const armL = arm(), armR = arm();

    // --- muzzle flash & shells ---
    const flashMat = new THREE.MeshBasicMaterial({ map: flashTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const flash = new THREE.Group();
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), flashMat); flash.add(f1);
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), flashMat); f2.rotation.y = Math.PI / 2; f2.position.z = -0.1; flash.add(f2);
    const f3 = f2.clone(); f3.rotation.set(0, Math.PI / 2, Math.PI / 2); flash.add(f3);
    flash.visible = false; pivot.add(flash);
    const shellGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 8);
    const shells = [];
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(shellGeo, brass); m.visible = false; root.add(m); shells.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 9 }); }
    let shellIdx = 0;

    // --- animation state ---
    const P = { x: spring(), y: spring(), z: spring() }, R = { x: spring(), y: spring(), z: spring() };
    const A = {
      t: 0, bob: 0, swayX: 0, swayY: 0, draw: 9, drawDur: 0.5, reload: -1, reloadDur: 1, slapped: false,
      inspect: -1, inspectDur: 3.2, swing: -1, swingDur: 0.35, swingAlt: false, swingSide: 1, bolt: -1, boltDur: 0.9, flashT: 0
    };
    const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _zAxis = new THREE.Vector3(0, 0, 1), _e = new THREE.Euler();

    const vm = {
      root, pivot, guns, current: null, flash, skinMat,
      setSkin(id) {
        const l = SKIN_LOOK[id] || {};
        skinMat.map = D.skinTexture(id); skinMat.roughness = l.rough || 0.32; skinMat.metalness = l.metal || 0.12; skinMat.needsUpdate = true;
      },
      show(id, instant) {
        this.current = id;
        for (const k in guns) guns[k].g.visible = (k === id);
        const G = guns[id];
        // the reference holds rifles on the left side of the screen and the knife in the left fist
        const leftHand = (D.settings.hand || 'left') === 'left';
        const mirror = leftHand;
        const sx = mirror ? -1 : 1;
        root.scale.x = sx;
        root.position.set(G.base[0] * sx, G.base[1], G.base[2]);
        root.rotation.set(0.0, (id === 'knife' ? 0 : 0.11) * sx, (id === 'knife' ? 0 : 0.03) * sx);
        if (G.mag) { G.mag.position.copy(G.magHome); G.mag.visible = true; }
        if (G.bolt) { G.bolt.position.copy(G.boltHome); G.bolt.rotation.set(0, 0, 0); }
        flash.position.fromArray(G.muzzle);
        armL.visible = armR.visible = id !== 'knife';
        A.reload = -1; A.inspect = -1; A.swing = -1; A.bolt = -1;
        A.draw = instant ? 9 : 0; A.drawDur = id === 'awp' ? 0.85 : id === 'knife' ? 0.95 : 0.55;

      },
      fire(id) {
        const big = id === 'awp';
        P.z.v += big ? 0.8 : 0.28; P.y.v += big ? 0.1 : 0.03;
        R.x.v += big ? 3.5 : 0.9 + Math.random() * 0.4; R.z.v += (Math.random() - 0.5) * (big ? 1.0 : 0.6); R.y.v += (Math.random() - 0.5) * 0.3;
        A.inspect = -1;
        if (id !== 'knife') {
          A.flashT = id === 'm4' ? 0.035 : 0.05;
          flash.visible = true; flash.rotation.z = Math.random() * 6;
          const sc = (id === 'm4' ? 0.55 : big ? 1.4 : 1) * (0.85 + Math.random() * 0.3); flash.scale.setScalar(sc);
          if (!big) this.ejectShell();
          else { A.bolt = 0; }
        }
      },
      ejectShell() {
        const G = guns[this.current]; if (!G) return;
        const s = shells[shellIdx++ % shells.length];
        G.ejectObj.getWorldPosition(_v); root.worldToLocal(_v);
        s.m.position.copy(_v); s.m.visible = true; s.t = 0;
        s.v.set(0.9 + Math.random() * 0.6, 0.8 + Math.random() * 0.5, 0.15 + Math.random() * 0.2);
        s.w.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
      },
      reload(dur) { A.reload = 0; A.reloadDur = dur; A.slapped = false; A.inspect = -1; },
      cancelReload() { A.reload = -1; const G = guns[this.current]; if (G && G.mag) { G.mag.position.copy(G.magHome); G.mag.visible = true; } },
      inspect() { if (A.reload < 0 && A.draw >= A.drawDur && A.inspect < 0) { A.inspect = 0; A.inspectDur = this.current === 'knife' ? 3.4 : 3.2; } },
      swing(alt) { A.swing = 0; A.swingAlt = alt; A.swingDur = alt ? 0.6 : 0.36; A.swingSide = -A.swingSide; A.inspect = -1; },
      land(v) { P.y.v -= Math.min(2.2, v * 0.12); R.x.v -= Math.min(4, v * 0.3); },
      jump() { P.y.v -= 0.4; R.x.v += 1.2; },
      stopInspect() { A.inspect = -1; },
      // p: {speed, onGround, crouch, lookDX, lookDY, strafe, alive}
      update(dt, p) {
        A.t += dt;
        const G = guns[this.current]; if (!G) return;
        const id = this.current;
        const a = clamp(p.speed / 8, 0, 1.25) * (p.onGround ? 1 : 0.15);
        A.bob += dt * (2.2 + p.speed * 0.95) * (p.onGround ? 1 : 0.2);
        let tx = Math.sin(A.bob) * 0.016 * a, ty = -Math.abs(Math.cos(A.bob)) * 0.018 * a + Math.sin(A.t * 1.6) * 0.0028 - p.crouch * 0.014;
        let tz = 0, rx = Math.sin(A.bob * 2) * 0.012 * a, ry = 0, rz = Math.sin(A.bob) * 0.035 * a - clamp(p.strafe, -1, 1) * 0.06;
        if (!p.onGround) { ty += 0.012; rx += 0.05; }
        A.swayX += (clamp(-p.lookDX * 0.0011, -0.09, 0.09) - A.swayX) * Math.min(1, dt * 12);
        A.swayY += (clamp(-p.lookDY * 0.0011, -0.09, 0.09) - A.swayY) * Math.min(1, dt * 12);
        ry += A.swayX * 1.3; rx += A.swayY * 1.0; tx += A.swayX * 0.12; ty += A.swayY * 0.08;

        let kx = 0, ky = 0, kz = 0, krx = 0, kry = 0, krz = 0, kring = 0, kroll = 0;
        if (id === 'knife') {
          ky += Math.sin(A.t * 1.6) * 0.004; kroll += Math.sin(A.t * 0.9) * 0.04;
          // running: knife hand drops and tips forward (as in the reference)
          A.run = (A.run || 0) + ((p.onGround && p.speed > 6 ? 1 : 0) - (A.run || 0)) * Math.min(1, dt * 6);
          ky -= A.run * 0.06; krx -= A.run * 0.45; kx += A.run * 0.03; kry -= A.run * 0.15;
          ky += Math.sin(A.bob * 2) * 0.012 * A.run;
        }
        // draw
        if (A.draw < A.drawDur) {
          A.draw += dt;
          const e = 1 - ease(A.draw / A.drawDur);
          if (id !== 'knife') { ty -= e * 0.28; rx -= e * 0.9; rz += e * 0.5; tx += e * 0.05; }
        }
        // inspect
        if (A.inspect >= 0) {
          A.inspect += dt;
          const k = A.inspect / A.inspectDur;
          if (id === 'knife') {
            /* keyframed below */
          } else {
            const w1 = win(k, 0.03, 0.18, 0.4, 0.52), w2 = win(k, 0.45, 0.58, 0.8, 0.95);
            ry += w1 * 0.95 - w2 * 0.35; rz += w1 * 0.75 - w2 * 0.2; tx -= w1 * 0.06 + w2 * 0.03; ty += w1 * 0.05 + w2 * 0.06;
            rx += w2 * 0.55; tz -= w2 * 0.04;
          }
          if (A.inspect >= A.inspectDur) A.inspect = -1;
        }
        // knife swings
        if (A.swing >= 0 && id === 'knife') {
          A.swing += dt;
          const k = A.swing / A.swingDur, s = Math.sin(Math.min(1, k) * Math.PI);
          if (A.swingAlt) {
            // heavy: raise and pull back, then a hard forward stab with a wrist twist
            const pull = win(k, 0, 0.3, 0.34, 0.42), stab = win(k, 0.34, 0.44, 0.62, 1);
            kz += pull * 0.1 - stab * 0.34; ky += pull * 0.07 + stab * 0.05; kx += stab * 0.1;
            krx += pull * 0.45 - stab * 0.1; kry += stab * 0.95 - pull * 0.15; kroll += stab * 0.9;
            tz -= stab * 0.05; rx -= stab * 0.06;
          } else {
            // light: fast wide slash, alternating forehand / backhand, wrist rolls through the cut
            const sd = A.swingSide, wind = win(k, 0, 0.16, 0.18, 0.3), cut = win(k, 0.16, 0.36, 0.5, 1);
            kx += wind * 0.1 * sd - cut * 0.22 * sd; ky += wind * 0.08 - cut * 0.05; kz -= cut * 0.15;
            kry += wind * 0.45 * sd - cut * 1.25 * sd; krz += cut * 0.7 * sd; krx -= cut * 0.25; kroll += cut * 0.8 * sd;
            ry += cut * 0.12 * sd; rz += cut * 0.08 * sd;
          }
          if (A.swing >= A.swingDur) A.swing = -1;
        }
        // left hand target (on the handguard by default)
        let lx = G.fore ? G.fore[0] : 0, ly = G.fore ? G.fore[1] : 0, lz = G.fore ? G.fore[2] : 0;
        let rxh = G.grip[0], ryh = G.grip[1], rzh = G.grip[2];
        // reload
        if (A.reload >= 0 && G.mag) {
          A.reload += dt;
          const k = A.reload / A.reloadDur;
          const tilt = win(k, 0.03, 0.14, 0.8, 0.95);
          rz += tilt * 0.6; rx += tilt * 0.2; tx -= tilt * 0.025; ty += tilt * 0.015; ry -= tilt * 0.15;
          const home = G.magHome;
          if (k < 0.18) G.mag.position.copy(home), G.mag.visible = true;
          else if (k < 0.36) { const d = ease((k - 0.18) / 0.18); G.mag.position.set(home.x + d * 0.02, home.y - d * 0.4, home.z + d * 0.05); }
          else if (k < 0.5) G.mag.visible = false;
          else if (k < 0.7) { const d = 1 - ease((k - 0.5) / 0.2); G.mag.visible = true; G.mag.position.set(home.x, home.y - d * 0.3, home.z + d * 0.03); }
          else G.mag.position.copy(home);
          if (k >= 0.7 && !A.slapped) { A.slapped = true; P.y.v += 0.5; R.x.v += 3; }
          // left hand goes to the magazine
          const hw = win(k, 0.12, 0.22, 0.68, 0.8);
          const mp = G.mag.position;
          lx += (mp.x - 0.01 - lx) * hw; ly += (mp.y - 0.12 - ly) * hw; lz += (mp.z + 0.02 - lz) * hw;
          if (G.bolt) {
            const bk = win(k, 0.8, 0.85, 0.92, 0.97);
            G.bolt.rotation.x = 0; G.bolt.rotation.z = bk * 1.1;
            G.bolt.position.z = G.boltHome.z + win(k, 0.84, 0.87, 0.89, 0.93) * 0.09;
            const rw = win(k, 0.76, 0.82, 0.94, 0.99);
            rxh += (G.boltHome.x + 0.07 - rxh) * rw; ryh += (G.boltHome.y - ryh) * rw; rzh += (G.boltHome.z + 0.02 - rzh) * rw;
          }
          if (A.reload >= A.reloadDur) { A.reload = -1; G.mag.position.copy(home); G.mag.visible = true; }
        }
        // AWP bolt cycle after a shot
        if (A.bolt >= 0 && G.bolt) {
          A.bolt += dt;
          const k = A.bolt / A.boltDur;
          G.bolt.rotation.z = win(k, 0.2, 0.32, 0.72, 0.84) * 1.1;
          G.bolt.position.z = G.boltHome.z + win(k, 0.34, 0.46, 0.52, 0.66) * 0.1;
          const rw = win(k, 0.1, 0.22, 0.8, 0.95);
          rxh += (G.boltHome.x + 0.07 - rxh) * rw; ryh += (G.boltHome.y - ryh) * rw; rzh += (G.boltHome.z + 0.02 - rzh) * rw;
          rz -= rw * 0.15; ry += rw * 0.1;
          if (k > 0.45 && k < 0.5 && !A.boltShell) { A.boltShell = true; this.ejectShell(); }
          if (A.bolt >= A.boltDur) { A.bolt = -1; A.boltShell = false; G.bolt.position.copy(G.boltHome); G.bolt.rotation.set(0, 0, 0); }
        }
        // springs
        stepSpring(P.x, tx, 170, 15, dt); stepSpring(P.y, ty, 170, 15, dt); stepSpring(P.z, tz, 170, 15, dt);
        stepSpring(R.x, rx, 150, 13, dt); stepSpring(R.y, ry, 150, 13, dt); stepSpring(R.z, rz, 150, 13, dt);
        for (const sp of [P.x, P.y, P.z]) { sp.x = clamp(sp.x, -0.25, 0.25); sp.v = clamp(sp.v, -4, 4); }
        for (const sp of [R.x, R.y, R.z]) { sp.x = clamp(sp.x, -1.6, 1.6); sp.v = clamp(sp.v, -20, 20); }
        pivot.position.set(P.x.x, P.y.x, P.z.x);
        pivot.rotation.set(R.x.x, R.y.x, R.z.x);

        // arms follow hand targets (gun space == pivot space)
        if (id === 'knife') {
          if (!A.kn) A.kn = { x: spring(), y: spring(), z: spring(), rx: spring(), ry: spring(), rz: spring(), roll: spring() };
          const K = A.kn, kk = 260, kc = 22;
          stepSpring(K.x, kx, kk, kc, dt); stepSpring(K.y, ky, kk, kc, dt); stepSpring(K.z, kz, kk, kc, dt);
          stepSpring(K.rx, krx, kk, kc, dt); stepSpring(K.ry, kry, kk, kc, dt); stepSpring(K.rz, krz, kk, kc, dt);
          // keyframed draw / inspect on top of the spring-driven idle, run and attack motion
          const KF = A.draw < A.drawDur ? keyAnim(KNIFE_DRAW, A.draw / A.drawDur) : A.inspect >= 0 ? keyAnim(KNIFE_INSPECT, A.inspect / A.inspectDur) : ZERO_KF;
          G.knifeArm.position.set(0.1 + K.x.x + KF.x, -0.05 + K.y.x + KF.y, K.z.x + KF.z);
          G.knifeArm.rotation.set(K.rx.x + KF.ax, K.ry.x, K.rz.x);
          G.hold.rotation.set(0.38 + KF.rx, 0.95 + KF.ry, KF.rz);
          stepSpring(K.roll, kroll, 320, 24, dt);
          G.roll.rotation.z = (G.rollBase != null ? G.rollBase : -1.6) + K.roll.x + KF.roll;
          G.ring.rotation.y = kring + KF.ring;
          // fingers let go of the handle while the knife spins on the index finger
          const spinning = Math.abs(Math.sin((kring + KF.ring) / 2));
          G.hand.wrap.position.x = spinning * 0.03; G.hand.wrap.rotation.y = -spinning * 0.4;

          G.fistR.position.set(0.2 - kx * 0.2, -0.055 + KF.fr + Math.sin(A.bob + 1) * 0.006, 0.02 + (A.swing >= 0 ? 0.03 : 0) - KF.fr * 0.3);
          G.fistR.rotation.x = KF.fr * 2.5;
        } else {
          armR.position.set(rxh + 0.01, ryh - 0.01, rzh + 0.02); armR.rotation.set(0.85, 0.3, 0.1);
          armL.position.set(lx - 0.01, ly - 0.03, lz); armL.rotation.set(1.12, -0.4, -0.2);
        }
        // flash & shells
        if (A.flashT > 0) { A.flashT -= dt; if (A.flashT <= 0) flash.visible = false; }
        for (const s of shells) {
          if (s.t > 0.8) { s.m.visible = false; continue; }
          s.t += dt; s.v.y -= 5.5 * dt;
          s.m.position.addScaledVector(s.v, dt);
          s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt;
        }
      },
      muzzleWorld(out) { const G = guns[this.current]; return G.muzzleObj.getWorldPosition(out || new THREE.Vector3()); },
      isBusy() { return A.reload >= 0 || A.bolt >= 0; },
      _A: A
    };
    return vm;
  };
})(window.D);
