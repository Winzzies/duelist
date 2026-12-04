// Game: renderer, player controller, weapons, match flow (local referee for bots / server for online).
(function (D) {
  const $ = s => document.querySelector(s);
  const UI = D.UI, I = D.Input, W = RULES.WEAPONS;
  const G = { active: false };
  D.Game = G;

  D.load();
  if (!D.settings.touch.mode) D.settings.touch.mode = 'auto';

  // ---------- Renderer & scenes ----------
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: D.settings.quality !== 'low', powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 700);
  camera.rotation.order = 'YXZ';
  const vmScene = new THREE.Scene();
  const vmCamera = new THREE.PerspectiveCamera(62, 1, 0.01, 10);
  vmScene.add(new THREE.HemisphereLight(0xeaf4ff, 0x5a5a60, 0.55));
  const vmSun = new THREE.DirectionalLight(0xfff2dc, 1.0); vmSun.position.set(1.5, 2.5, 1); vmScene.add(vmSun);
  const vmFill = new THREE.DirectionalLight(0xbcd8ff, 0.35); vmFill.position.set(-2, 0.5, 1); vmScene.add(vmFill);
  const vmFlashLight = new THREE.PointLight(0xffc070, 0, 1.6); vmFlashLight.position.set(0.15, -0.05, -0.9); vmScene.add(vmFlashLight);
  vmScene.add(vmCamera);

  const world = D.buildMap(scene, D.settings.quality, renderer);
  vmScene.environment = scene.environment || null;
  // world-space muzzle light (lights up walls when shooting)
  const flashLight = new THREE.PointLight(0xffb860, 0, 9, 2);
  scene.add(flashLight);
  let flashLightT = 0;
  D.Nav.build(world.solids);
  const raycaster = new THREE.Raycaster();

  // Resolution scale adapts to keep at least 60 FPS: it drops when frames get slow and creeps back up when they are fast
  const PR_CAP = { high: 2, medium: 1.25, low: 0.9 };
  let prScale = 1, prCap = 1;
  G.applyQuality = function () {
    const q = D.settings.quality;
    prCap = Math.min(window.devicePixelRatio || 1, PR_CAP[q] || 1);
    prScale = prCap;
    renderer.setPixelRatio(prScale);
    renderer.shadowMap.enabled = q !== 'low';
    renderer.shadowMap.autoUpdate = false;     // the map is static: render the shadows once
    renderer.shadowMap.needsUpdate = true;
    G.onResize();
  };
  // Adaptive resolution: only lowers sharpness if that actually raises the frame rate (a phone or tablet
  // capped at 30 Hz, or a slow CPU, gains nothing from blur, so the old sharpness is restored).
  const perf = { acc: 0, frames: 0, goodSecs: 0, warm: 4, trial: null, blocked: 0 };
  function adaptResolution(rawDt) {
    if (document.hidden) { perf.acc = 0; perf.frames = 0; return; }
    perf.acc += rawDt; perf.frames++;
    if (perf.acc < 1) return;
    const fps = perf.frames / perf.acc;
    perf.acc = 0; perf.frames = 0;
    if (perf.warm > 0) { perf.warm--; return; }           // ignore shader warm-up after loading
    if (perf.blocked > 0) perf.blocked--;
    if (perf.trial) {
      const t = perf.trial; perf.trial = null;
      if (fps < t.fps * 1.08) {                             // no real gain: go back to the sharper picture
        prScale = t.prev; renderer.setPixelRatio(prScale); G.onResize();
        perf.blocked = 30;
      } else perf.blocked = 3;
      return;
    }
    const floor = Math.max(0.75, prCap * 0.6);
    if (fps < 55 && prScale > floor && perf.blocked === 0) {
      perf.trial = { fps, prev: prScale };
      prScale = Math.max(floor, prScale * 0.85);
      renderer.setPixelRatio(prScale); G.onResize();
      perf.goodSecs = 0;
    } else if (fps >= 58) {
      perf.goodSecs++;
      if (perf.goodSecs >= 4 && prScale < prCap) {
        prScale = Math.min(prCap, prScale + 0.15);
        renderer.setPixelRatio(prScale); G.onResize();
        perf.goodSecs = 0;
      }
    } else perf.goodSecs = 0;
  }
  G.perfInfo = () => ({ prScale, prCap });
  G.onResize = function () {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    // "stretched" resolution like in the reference: the game is rendered for a narrower aspect ratio
    // (4:3 by default) and then stretched to fill the screen, so everything looks wider
    const ratios = { native: 0, '4:3': 4 / 3, '5:4': 5 / 4, '16:10': 16 / 10 };
    const want = ratios[D.settings.aspect] || 0;
    const ra = want ? Math.min(want, w / h) : w / h;
    camera.aspect = ra; vmCamera.aspect = ra;
    document.documentElement.style.setProperty('--sx', ((w / h) / ra).toFixed(4));
    // keep the viewmodel the same apparent size on 4:3 tablets as on wide screens
    vmCamera.fov = D.clamp(2 * Math.atan(Math.tan(47.5 * Math.PI / 180) / ra) * 180 / Math.PI, 58, 80);
    camera.updateProjectionMatrix(); vmCamera.updateProjectionMatrix();
  };
  window.addEventListener('resize', G.onResize);
  G.applyQuality();

  function setHFov(hfovDeg) {
    // like CS: the FOV setting is the horizontal FOV of a 4:3 picture; wider screens see more to the sides,
    // and with "4:3 stretched" the 4:3 picture is stretched to the full width (everything looks wider)
    const v = 2 * Math.atan(Math.tan(hfovDeg * Math.PI / 360) / (4 / 3)) * 180 / Math.PI;
    if (Math.abs(camera.fov - v) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); }
  }

  // ---------- Viewmodel ----------
  const vm = D.makeViewmodel();
  G.vm = vm;
  vmCamera.add(vm.root);
  const camFx = { dipY: { x: 0, v: 0 }, roll: 0 };

  // ---------- Effects ----------
  const fx = [];
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.85, depthWrite: false });
  const decalMat = new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const decalGeo = new THREE.PlaneGeometry(0.08, 0.08);
  const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
  const decals = [];
  function addTracer(from, to) {
    const len = from.distanceTo(to);
    if (len < 0.5) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, len), tracerMat.clone());
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.lookAt(to);
    scene.add(m);
    fx.push({ m, t: 0, life: 0.07, kind: 'tracer' });
  }
  function addImpact(point, normal, color) {
    const d = new THREE.Mesh(decalGeo, decalMat);
    d.position.copy(point).addScaledVector(normal, 0.01);
    d.lookAt(point.clone().add(normal));
    scene.add(d); decals.push(d);
    if (decals.length > 60) scene.remove(decals.shift());
    burst(point, normal, color || 0xd8d2c0, 6);
  }
  const sparkMats = {};
  function burst(point, normal, color, n) {
    const mat = sparkMats[color] || (sparkMats[color] = new THREE.MeshBasicMaterial({ color }));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.copy(point);
      const v = new THREE.Vector3(D.rand(-1, 1), D.rand(-0.2, 1.2), D.rand(-1, 1)).multiplyScalar(2.2).addScaledVector(normal, 2);
      scene.add(m);
      fx.push({ m, t: 0, life: 0.35 + Math.random() * 0.2, kind: 'spark', v });
    }
  }
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt;
      if (f.kind === 'spark') { f.v.y -= 9 * dt; f.m.position.addScaledVector(f.v, dt); f.m.scale.setScalar(Math.max(0.01, 1 - f.t / f.life)); }
      else f.m.material.opacity = 0.85 * (1 - f.t / f.life);
      if (f.t >= f.life) { scene.remove(f.m); if (f.kind === 'tracer') { f.m.geometry.dispose(); f.m.material.dispose(); } fx.splice(i, 1); }
    }
  }
  function clearFx() { fx.forEach(f => scene.remove(f.m)); fx.length = 0; decals.forEach(d => scene.remove(d)); decals.length = 0; }

  // ---------- Fighters ----------
  function makeFighter() {
    return {
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, crouch: 0,
      radius: 0.35, height: 1.8, onGround: true,
      hp: 100, alive: true, weapon: 'ak', matchWeapon: 'ak', lastWeapon: 'knife',
      ammo: 30, reloadT: 0, nextFire: 0, drawT: 0, recoilP: 0, recoilY: 0, shots: 0, lastShot: -9,
      scope: 0, rescope: 0, stepDist: 0, wasGround: true,
      stats: { shots: 0, hits: 0, hs: 0, dmg: 0, kills: 0, deaths: 0 },
      get mag() { return this.weapon === 'knife' ? Infinity : this.ammo; },
      weaponDef() { return W[this.weapon]; }
    };
  }
  const player = makeFighter();
  const opp = makeFighter();
  const oppModel = D.makeCharacter({ color: 0xd8873a });
  scene.add(oppModel.group);
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const oppBlob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  oppBlob.rotation.x = -Math.PI / 2; oppBlob.renderOrder = 2;
  scene.add(oppBlob);
  G.player = player; G.opp = opp;

  // ---------- Match state ----------
  const M = {
    mode: null, local: false, phase: 'menu', me: 0, score: [0, 0], weapon: 'ak', toWin: 5, round: 0,
    timeLeft: null, oppInfo: { name: 'Bot', avatar: 1, rating: 1000, level: 1 }, diff: 'normal',
    paused: false, frozen: true, bot: null, timers: [], time: 0, forfeit: false, heard: null,
    oppSnaps: [], ending: false
  };
  G.M = M;

  function fighterByIdx(i) { return i === M.me ? player : opp; }

  // Local timers that respect pause (bots mode)
  function later(sec, fn) { M.timers.push({ t: M.time + sec, fn }); }
  function runTimers() {
    for (let i = 0; i < M.timers.length; i++) {
      if (M.timers[i].t <= M.time) { const f = M.timers[i].fn; M.timers.splice(i, 1); i--; f(); }
    }
  }

  // ---------- Presentation handlers (same for bots and online) ----------
  const H = {
    match(weapon, oppInfo) {
      M.weapon = weapon; M.score = [0, 0]; M.round = 0; M.oppInfo = oppInfo; M.phase = 'roulette'; M.ending = false; M.forfeit = false;
      player.stats = { shots: 0, hits: 0, hs: 0, dmg: 0, kills: 0, deaths: 0 };
      opp.stats = { shots: 0, hits: 0, hs: 0, dmg: 0, kills: 0, deaths: 0 };
      UI.setupHud(player, oppInfo); UI.setScore(0, 0);
      placeAtSpawns(); M.frozen = true;
      equip(player, 'knife', true); player.matchWeapon = weapon; opp.matchWeapon = weapon;
      UI.roulette(weapon, RULES.ROULETTE_TIME, () => {});
    },
    round(n, score) {
      M.round = n; M.score = score.slice(); M.phase = 'countdown'; M.frozen = true; M.timeLeft = RULES.ROUND_TIME;
      UI.setScore(score[M.me], score[1 - M.me]); UI.hideBanner();
      $('#roul').classList.add('hidden');
      placeAtSpawns();
      [player, opp].forEach(f => {
        f.hp = RULES.MAX_HP; f.alive = true; f.matchWeapon = M.weapon; f.ammo = W[M.weapon].mag; f.reloadT = 0;
        f.recoilP = f.recoilY = 0; f.shots = 0; f.scope = 0; f.vel.set(0, 0, 0); f.crouch = 0;
        f.nextFire = 0; f.lastShot = -9; f.rescope = 0; f.fireQueued = -9; f.drawT = 0;
        equip(f, M.weapon, true);
      });
      oppModel.revive();
      if (M.bot) M.bot.reset();
      M.heard = null;
      M.oppSnaps.length = 0;
      clearFx();
      let c = RULES.COUNTDOWN;
      const tick = () => { if (M.phase !== 'countdown') return; UI.count(c); D.sfx.beep(false); c--; if (c > 0) setTimeout(tick, 1000); };
      tick();
    },
    fight() {
      M.phase = 'fight'; M.frozen = false; UI.count(''); D.sfx.beep(true);
      UI.banner('FIGHT!', 'yel', null, 0.9);
    },
    hp(victim, attacker, dmg, zone, wpn, hpArr) {
      const vf = fighterByIdx(victim), af = fighterByIdx(attacker);
      vf.hp = hpArr[victim];
      af.stats.dmg += dmg;
      if (attacker === M.me) {
        UI.damageNumber(dmg, zone === 'head');
        if (M.mode === 'online') { /* hitmarker already shown on local trace */ }
      }
      if (victim === M.me) {
        D.sfx.hurt();
        const ang = Math.atan2(-(af.pos.x - player.pos.x), -(af.pos.z - player.pos.z));
        UI.hurt(-D.angleDiff(player.yaw, ang));
        player.recoilP += 0.02; // aim punch
      }
      if (vf === opp && vf.hp > 0) oppModel.flinch(zone);
      if (vf.hp <= 0 && vf.alive) {
        vf.alive = false; vf.stats.deaths++; af.stats.kills++;
        const names = [D.profile.name, M.oppInfo.name];
        const an = attacker === M.me ? names[0] : names[1], vn = victim === M.me ? names[0] : names[1];
        UI.feed(an, wpn, vn, attacker === M.me, zone === 'head');
        if (attacker === M.me) D.sfx.kill();
        if (vf === opp) oppModel.die(opp.pos.x - player.pos.x, opp.pos.z - player.pos.z);
        if (vf === player) { player.scope = 0; UI.scope(false); }
      }
    },
    roundEnd(winner, score, reason) {
      M.phase = 'roundEnd'; M.score = score.slice(); M.frozen = true;
      UI.setScore(score[M.me], score[1 - M.me]);
      const sub = reason === 'time' ? 'Time is up — more HP wins' : null;
      if (winner === M.me) { UI.banner('ROUND TO YOU', '', sub, RULES.ROUND_END_DELAY - 0.3); D.sfx.roundWin(); }
      else if (winner < 0) UI.banner('DRAW', 'yel', sub, RULES.ROUND_END_DELAY - 0.3);
      else { UI.banner('ROUND LOST', 'red', sub, RULES.ROUND_END_DELAY - 0.3); D.sfx.roundLose(); }
    },
    matchEnd(winner, score, forfeit) {
      if (M.ending) return;
      M.ending = true; M.phase = 'ended'; M.frozen = true; M.score = score.slice(); M.forfeit = !!forfeit;
      const won = winner === M.me;
      UI.banner(won ? 'VICTORY' : 'DEFEAT', won ? '' : 'red', forfeit ? 'Opponent left the match' : null, 0);
      won ? D.sfx.roundWin() : D.sfx.roundLose();
      setTimeout(() => finishMatch(won), 2600);
    }
  };
  G.H = H;

  function placeAtSpawns() {
    [0, 1].forEach(i => {
      const f = fighterByIdx(i), s = RULES.SPAWNS[i];
      f.pos.set(s.x, s.y, s.z); f.vel.set(0, 0, 0); f.yaw = s.yaw; f.pitch = 0; f.onGround = true;
    });
  }

  // ---------- Local referee (bots) ----------
  function hostEmit(ev) { if (M.mode === 'p2p' && M.local) D.P2P.hostEvent(ev); }
  const Ref = {
    start() {
      const weapon = D.pick(RULES.MATCH_WEAPONS);
      H.match(weapon, M.oppInfo);
      hostEmit({ k: 'match', w: weapon, tw: M.toWin });
      later(RULES.ROULETTE_TIME, () => Ref.round());
    },
    round() {
      H.round(M.round + 1, M.score);
      hostEmit({ k: 'round', n: M.round, sc: M.score.slice() });
      later(RULES.COUNTDOWN, () => { H.fight(); hostEmit({ k: 'fight' }); M.roundEndAt = M.time + RULES.ROUND_TIME; });
    },
    hit(att, zone, wpn, alt) {
      if (M.phase !== 'fight') return;
      const a = fighterByIdx(att), v = fighterByIdx(1 - att);
      if (!a.alive || !v.alive) return;
      const dmg = RULES.damage(wpn, zone, alt);
      const hp = [0, 0]; hp[att] = a.hp; hp[1 - att] = Math.max(0, v.hp - dmg);
      H.hp(1 - att, att, dmg, zone, wpn, hp);
      hostEmit({ k: 'hp', v: 1 - att, a: att, d: dmg, z: zone, w: wpn, hp });
      if (hp[1 - att] <= 0) Ref.endRound(att, 'kill');
    },
    endRound(winner, reason) {
      if (M.phase !== 'fight') return;
      if (winner >= 0) M.score[winner]++;
      H.roundEnd(winner, M.score, reason);
      hostEmit({ k: 'roundEnd', win: winner, sc: M.score.slice(), r: reason });
      const done = M.score.some(s => s >= M.toWin);
      later(RULES.ROUND_END_DELAY, () => {
        if (done) {
          const w = M.score[0] > M.score[1] ? 0 : 1;
          hostEmit({ k: 'matchEnd', win: w, sc: M.score.slice() });
          H.matchEnd(w, M.score);
        } else Ref.round();
      });
    },
    update() {
      if (M.phase === 'fight') {
        M.timeLeft = Math.max(0, M.roundEndAt - M.time);
        if (M.timeLeft <= 0) {
          const w = player.hp > opp.hp ? 0 : opp.hp > player.hp ? 1 : -1;
          Ref.endRound(w, 'time');
        }
      }
    }
  };

  // ---------- Starting / leaving ----------
  function useTouch() {
    const m = D.settings.touch.mode || 'auto';
    if (m === 'on') return true;
    if (m === 'off') return false;
    return D.isTouch && !(window.matchMedia && matchMedia('(pointer: fine)').matches);
  }

  function enterGame() {
    G.active = true;
    document.body.classList.add('ingame');
    $('#menu').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    UI.overlay(null);
    G.touch = useTouch();
    document.body.classList.toggle('touch', G.touch);
    if (G.touch) {
      if (!D.Touch.layer) D.Touch.build($('#touch'));
      D.Touch.applyLayout();
      $('#touch').classList.remove('hidden'); $('#tpause').classList.remove('hidden'); $('#tboard').classList.remove('hidden');
      I.enabled = true;
      try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* ignore */ }
      try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* ignore */ }
    } else {
      $('#touch').classList.add('hidden');
      lockPointer();
    }
    vm.setSkin(D.profile.skin);
    player.lastHp = 100;
  }

  G.startBots = function (diff, rounds) {
    M.mode = 'bots'; M.me = 0; M.diff = diff; M.toWin = rounds || 5; M.timers = []; M.time = 0; M.paused = false;
    const d = D.BOT_DIFF[diff];
    M.oppInfo = { name: D.pick(D.BOT_NAMES), avatar: Math.floor(Math.random() * 8), rating: d.rating, level: { easy: 3, normal: 12, hard: 25, insane: 40 }[diff] };
    M.bot = new D.Bot(opp, diff);
    M.local = true;
    enterGame();
    Ref.start();
  };

  G.connectOnline = async function () {
    await D.Net.connect(D.settings.serverUrl);
  };

  // ---------- Online inside the Claude page (room capability) ----------
  const WCODES = ['ak', 'm4', 'awp', 'knife'];
  const hitGap = [0, 0];
  G.startP2P = function (info) {
    M.mode = 'p2p'; M.local = !!info.host; M.me = info.host ? 0 : 1; M.toWin = RULES.ROUNDS_TO_WIN;
    M.timers = []; M.time = 0; M.paused = false; M.bot = null; M.lastPanel = 'online'; M.oppSnaps.length = 0;
    M.oppInfo = { name: info.opp.name, avatar: info.opp.avatar, rating: info.opp.rating, level: info.opp.level };
    enterGame();
    if (M.local) Ref.start();
    else { M.phase = 'roulette'; M.frozen = true; UI.setupHud(player, M.oppInfo); UI.banner('CONNECTING…', 'yel', 'Waiting for the match to start', 0); }
  };
  const p2pHandlers = {
    state(a) {
      if (a.some(v => typeof v !== 'number' || !isFinite(v))) return;
      M.oppSnaps.push({ rt: performance.now(), p: [a[0], a[1], a[2]], yaw: a[3], pitch: a[4], cr: D.clamp(a[5], 0, 1), w: WCODES[a[6] | 0] || 'ak', sc: a[7] | 0 });
      if (M.oppSnaps.length > 30) M.oppSnaps.shift();
    },
    shot(m) {
      if (!Array.isArray(m.o) || !Array.isArray(m.e)) return;
      onOppShot({ o: m.o.map(Number), e: m.e.map(Number), w: WCODES.includes(m.w) ? m.w : 'ak', imp: !!m.imp, n: Array.isArray(m.n) ? m.n.map(Number) : null });
    },
    hit(h) {
      if (!M.local || M.phase !== 'fight') return;
      const wpn = h.w === 'knife' ? 'knife' : M.weapon;
      const Wd = RULES.WEAPONS[wpn];
      const gap = ((h.alt && Wd.rate2) ? Wd.rate2 : Wd.rate) * 0.55;
      if (M.time - hitGap[1] < gap) return;
      hitGap[1] = M.time;
      const zone = ['head', 'body', 'legs'].includes(h.z) ? h.z : 'body';
      opp.stats.shots++;
      Ref.hit(1, zone, wpn, !!h.alt);
    },
    event(e) {
      if (M.local) return;
      const sc = Array.isArray(e.sc) ? e.sc.map(n => n | 0) : M.score;
      if (e.k === 'match' && RULES.WEAPONS[e.w]) { UI.hideBanner(); M.toWin = (e.tw | 0) || RULES.ROUNDS_TO_WIN; H.match(e.w, M.oppInfo); }
      else if (e.k === 'round') H.round(e.n | 0, sc);
      else if (e.k === 'fight') { H.fight(); M.roundEndAt = performance.now() / 1000 + RULES.ROUND_TIME; }
      else if (e.k === 'hp' && Array.isArray(e.hp)) H.hp(e.v | 0, e.a | 0, e.d | 0, e.z, RULES.WEAPONS[e.w] ? e.w : 'ak', e.hp.map(Number));
      else if (e.k === 'roundEnd') H.roundEnd(typeof e.win === 'number' ? e.win : -1, sc, e.r);
      else if (e.k === 'matchEnd') H.matchEnd(e.win | 0, sc);
    }
  };
  D.P2P.onMatch = info => G.startP2P(info);
  D.P2P.onPartnerLeft = () => {
    if (M.mode !== 'p2p' || M.ending || !G.active) return;
    const sc = M.score.slice(); sc[M.me] = Math.max(sc[M.me], M.toWin);
    H.matchEnd(M.me, sc, true);
  };

  G.startOnline = function (msg) {
    M.mode = 'online'; M.local = false; M.me = msg.you; M.toWin = RULES.ROUNDS_TO_WIN; M.timers = []; M.paused = false; M.bot = null;
    M.oppInfo = { name: msg.opp.name, avatar: msg.opp.avatar, rating: msg.opp.rating, level: msg.opp.level };
    enterGame();
    H.match(msg.weapon, M.oppInfo);
  };

  function leaveToMenu() {
    G.active = false; I.enabled = false; I.releaseAll();
    document.body.classList.remove('ingame');
    if (M.mode === 'online') D.Net.send({ t: 'leave' });
    if (M.mode === 'p2p') D.P2P.leaveMatch();
    M.mode = null; M.local = false; M.phase = 'menu'; M.timers = []; M.bot = null;
    if (document.pointerLockElement) document.exitPointerLock();
    $('#hud').classList.add('hidden'); $('#touch').classList.add('hidden'); $('#tpause').classList.add('hidden'); $('#tboard').classList.add('hidden');
    $('#clickplay').classList.add('hidden');
    UI.overlay(null); UI.scope(false); UI.hideBanner(); UI.count('');
    $('#menu').classList.remove('hidden');
    UI.renderProfile(); UI.showPanel(M.lastPanel || 'bots');
    clearFx();
    oppModel.revive();
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  G.leave = leaveToMenu;

  // ---------- Pointer lock & pause ----------
  function lockPointer() {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => showClickToPlay());
  }
  function showClickToPlay() {
    if (!G.active || G.touch || M.resultsOpen) return;
    UI.overlay(null);
    $('#clickplay').classList.remove('hidden');
  }
  $('#clickplay').addEventListener('click', () => { $('#clickplay').classList.add('hidden'); D.sfx.init(); lockPointer(); });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      I.enabled = true; $('#clickplay').classList.add('hidden');
      if (G.active && !M.resultsOpen) resume();
    } else if (G.active && !G.touch && !M.resultsOpen) {
      I.enabled = false; I.releaseAll();
      openPause();
    }
  });
  let lockFails = 0;
  document.addEventListener('pointerlockerror', () => {
    lockFails++;
    if (lockFails >= 2 && G.active && !G.touch) {
      I.noLock = true; I.enabled = true;
      $('#clickplay').classList.add('hidden');
      if (M.paused) resume();
      return;
    }
    showClickToPlay();
  });

  function openPause() {
    if (!G.active || M.resultsOpen) return;
    if (M.mode === 'bots') M.paused = true;
    I.releaseAll();
    UI.pauseMenu(() => { UI.overlay(null); if (G.touch) resume(); else lockPointer(); },
      () => UI.inGameSettings(openPause),
      () => leaveToMenu(), M.mode !== 'bots');
  }
  function resume() { M.paused = false; UI.overlay(null); I.enabled = true; }
  $('#tpause').addEventListener('click', openPause);
  $('#tpause').addEventListener('touchstart', e => { e.preventDefault(); openPause(); }, { passive: false });
  let boardHeld = false;
  $('#tboard').addEventListener('touchstart', e => { e.preventDefault(); boardHeld = true; }, { passive: false });
  $('#tboard').addEventListener('touchend', e => { e.preventDefault(); boardHeld = false; }, { passive: false });
  window.addEventListener('keydown', e => { if (e.code === 'Escape' && G.active && G.touch) openPause(); });

  // ---------- Weapons ----------
  function equip(f, id, instant) {
    if (f.weapon === id && !instant) return;
    if (f.weapon !== id) f.lastWeapon = f.weapon;
    f.weapon = id; f.reloadT = 0; f.scope = 0; f.rescope = 0;
    f.drawT = instant ? 0 : (id === 'knife' ? 0.35 : id === 'awp' ? 0.9 : 0.6);
    f.shots = 0;
    if (f === player) {
      vm.show(id, instant); UI.scope(false);
      if (!instant) D.sfx.draw();
    }
  }

  function spreadOf(f) {
    const w = f.weaponDef();
    if (w.kind === 'melee') return 0;
    const sp = Math.hypot(f.vel.x, f.vel.z);
    let s = (w.scope ? (f.scope ? w.scopedSpread : w.spread) : w.spread);
    s += w.moveSpread * D.clamp((sp - 1) / (RUN * 0.7), 0, 1);
    if (!f.onGround) s += w.airSpread;
    s += w.sprayGrow * Math.min(f.shots, 10);
    if (f.crouch > 0.6 && f.onGround) s *= 0.75;
    return s;
  }

  const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _tmp = new THREE.Vector3();
  function eyeOf(f) { return new THREE.Vector3(f.pos.x, f.pos.y + (f.height - 0.14), f.pos.z); }
  function dirFrom(yaw, pitch, out) {
    const cp = Math.cos(pitch);
    return (out || new THREE.Vector3()).set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  }

  // Trace a shot from origin along dir: returns nearest hit (map or target fighter)
  function trace(origin, dir, range, target) {
    raycaster.set(origin, dir); raycaster.far = range;
    const hits = raycaster.intersectObjects(world.meshes, false);
    let best = { dist: range, point: origin.clone().addScaledVector(dir, range), normal: null, zone: null, target: null };
    if (hits.length) {
      const h = hits[0];
      best = { dist: h.distance, point: h.point.clone(), normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0), zone: null, target: null };
    }
    if (target && target.alive) {
      const boxes = (target === opp ? oppModel : playerHitModel).hitboxes(target.pos);
      for (const b of boxes) {
        const t = D.rayAABB(origin, dir, b.min, b.max, best.dist);
        if (t >= 0 && (t < best.dist - 1e-4 || (best.zone && b.zone === 'head' && Math.abs(t - best.dist) < 0.05))) {
          best = { dist: t, point: origin.clone().addScaledVector(dir, t), normal: dir.clone().negate(), zone: b.zone, target };
        }
      }
    }
    return best;
  }
  // invisible hitbox helper for the local player (used when bots shoot at you)
  const playerHitModel = { crouch: 0, hitboxes(pos) { return oppModel.hitboxes.call({ crouch: this.crouch }, pos); } };

  function tryFire(f, fireHeld, firePressed, altPressed, now) {
    const w = f.weaponDef();
    if (!f.alive || M.frozen) return;
    if (f.drawT > 0 || f.reloadT > 0) return;
    const melee = w.kind === 'melee';
    const alt = melee && altPressed;
    if (firePressed) f.fireQueued = now;
    const queued = now - (f.fireQueued || -9) < 0.25;   // a click slightly before the weapon was ready still fires
    const want = melee ? (fireHeld || altPressed || queued) : (w.auto ? (fireHeld || queued) : (firePressed || queued));
    if (!want || now < f.nextFire) return;
    f.fireQueued = -9;
    if (!melee && f.ammo <= 0) {
      if (firePressed && f === player) D.sfx.empty();
      startReload(f); return;
    }
    f.nextFire = now + (alt ? w.rate2 : w.rate);
    if (!melee) f.ammo--;
    f.stats.shots++;
    const target = f === player ? opp : player;
    const origin = eyeOf(f);
    let hit;
    if (melee) {
      dirFrom(f.yaw, f.pitch, _d);
      hit = trace(origin, _d, w.range, target);
      if (f === player) vm.swing(alt); else if (f === opp) oppModel.fire();
      D.sfx.shot('knife', f === player ? null : spatial(f.pos));
    } else {
      const s = spreadOf(f);
      const yaw = f.yaw + f.recoilY, pitch = f.pitch + f.recoilP;
      dirFrom(yaw, pitch, _d);
      // random cone
      const ang = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * s;
      const right = _tmp.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const up = new THREE.Vector3().crossVectors(right, _d).normalize();
      _d.addScaledVector(right, Math.cos(ang) * rad).addScaledVector(up, Math.sin(ang) * rad).normalize();
      hit = trace(origin, _d, 300, target);
      // recoil
      const k = 1 + Math.min(f.shots, 8) * 0.08;
      f.recoilP = Math.min(0.16, f.recoilP + w.recoil * k);
      f.recoilY += (f.shots > 3 ? D.rand(-1, 1) * w.recoilSide * 2.2 : D.rand(-1, 1) * w.recoilSide * 0.5);
      f.shots++; f.lastShot = now;
      // visuals
      const muzzle = f === player ? muzzleWorld() : oppMuzzleWorld();
      addTracer(muzzle, hit.point);
      if (!hit.target && hit.normal) addImpact(hit.point, hit.normal);
      if (f === player) {
        vm.fire(w.id); flashWorld(muzzle, w.id);
        D.sfx.shot(w.id, null);
        if (w.id === 'awp') { if (f.scope) { f.rescope = f.scope; f.scope = 0; UI.scope(false); } D.sfx.boltCycle(); }
      } else {
        D.sfx.shot(w.id, spatial(f.pos));
        oppModel.fire(); flashWorld(muzzle, w.id);
      }
      if (f === player && (M.mode === 'online' || M.mode === 'p2p')) {
        const shotMsg = { o: [+muzzle.x.toFixed(2), +muzzle.y.toFixed(2), +muzzle.z.toFixed(2)], e: [+hit.point.x.toFixed(2), +hit.point.y.toFixed(2), +hit.point.z.toFixed(2)], w: w.id, imp: !hit.target && !!hit.normal, n: hit.normal ? [+hit.normal.x.toFixed(2), +hit.normal.y.toFixed(2), +hit.normal.z.toFixed(2)] : null };
        if (M.mode === 'online') D.Net.send(Object.assign({ t: 'shot' }, shotMsg)); else D.P2P.sendShot(shotMsg);
      }
    }
    if (hit.target) {
      f.stats.hits++;
      if (hit.zone === 'head') f.stats.hs++;
      burst(hit.point, hit.normal || new THREE.Vector3(0, 1, 0), 0xc01818, hit.zone === 'head' ? 10 : 6);
      if (f === player) { UI.hitmarker(hit.zone === 'head'); D.sfx.hit(hit.zone === 'head'); }
      const attIdx = f === player ? M.me : 1 - M.me;
      if (M.local) Ref.hit(attIdx, hit.zone, w.id, alt);
      else if (f === player && M.mode === 'p2p') D.P2P.sendHit({ z: hit.zone, w: w.id, alt: !!alt });
      else if (f === player) D.Net.send({ t: 'hit', zone: hit.zone, wpn: w.id, alt, dist: +hit.dist.toFixed(2) });
      if (f !== player && M.bot && hit.target === opp) { /* n/a */ }
    } else if (melee && hit.normal && hit.dist < w.range) addImpact(hit.point, hit.normal);
    if (f !== player && M.bot) { /* bot shot */ }
    // bots react to being shot at
    if (f === player && M.bot && !M.bot.visible) {
      M.heard = { x: player.pos.x, y: player.pos.y, z: player.pos.z, time: M.bot.time };
    }
  }

  function startReload(f) {
    const w = f.weaponDef();
    if (w.kind === 'melee' || f.reloadT > 0 || f.ammo >= w.mag) return;
    f.reloadT = w.reload; f.scope = 0; f.rescope = 0;
    if (f === player) { UI.scope(false); vm.reload(w.reload); D.sfx.reload(w.id); }
  }

  function updateWeaponTimers(f, dt) {
    const w = f.weaponDef();
    if (f.drawT > 0) f.drawT -= dt;
    if (f.reloadT > 0) { f.reloadT -= dt; if (f.reloadT <= 0) { f.reloadT = 0; f.ammo = w.mag; f.shots = 0; } }
    if (f.rescope && M.time >= f.nextFire - 0.05 && f.reloadT <= 0) { f.scope = f.rescope; f.rescope = 0; if (f === player) { UI.scope(true); } }
    // recoil recovery
    if (M.time - f.lastShot > (w.rate || 0.1) + 0.03) {
      const k = Math.min(1, dt * 9);
      f.recoilP -= f.recoilP * k; f.recoilY -= f.recoilY * k;
    }
    if (M.time - f.lastShot > 0.4) f.shots = Math.max(0, f.shots - dt * 25);
  }

  function spatial(pos) {
    const dx = pos.x - player.pos.x, dz = pos.z - player.pos.z;
    const dist = Math.hypot(dx, dz);
    const ang = Math.atan2(-dx, -dz);
    const rel = D.angleDiff(player.yaw, ang);
    return { dist, pan: D.clamp(-Math.sin(rel), -1, 1) * 0.85 };
  }

  const _mw = new THREE.Vector3();
  function muzzleWorld() {
    vm.muzzleWorld(_mw); // vm camera sits at the vmScene origin, so this is camera-local
    const local = vmCamera.worldToLocal(_mw.clone());
    camera.updateMatrixWorld();
    return camera.localToWorld(local);
  }
  function flashWorld(pos, wid) {
    if (wid === 'knife') return;
    flashLight.position.copy(pos);
    flashLight.intensity = wid === 'm4' ? 1.2 : wid === 'awp' ? 3.5 : 2.4;
    flashLightT = 0.05;
  }
  function oppMuzzleWorld() { oppModel.group.updateMatrixWorld(true); return oppModel.muzzle.getWorldPosition(new THREE.Vector3()); }

  // ---------- Movement ----------
  const RUN = 10.5;
  function moveFighter(f, input, dt, isPlayer) {
    const w = f.weaponDef();
    // crouch
    const cTarget = input.crouch ? 1 : 0;
    f.crouch += D.clamp(cTarget - f.crouch, -dt * 8, dt * 8);
    const newH = 1.8 - 0.55 * f.crouch;
    f.height = newH;
    let maxSpeed = RUN * w.speed * (f.scope ? 0.55 : 1);
    if (input.walk) maxSpeed *= 0.52;
    if (f.crouch > 0.5) maxSpeed *= 0.36;
    // wish direction
    let wx = 0, wz = 0;
    if (input.worldDir) { const l = Math.hypot(input.worldDir.x, input.worldDir.z) || 1; wx = input.worldDir.x / l; wz = input.worldDir.z / l; }
    else {
      const fwd = -(input.mz || 0), str = input.mx || 0; // mz: +1 back, mx: +1 right
      const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
      wx = -sy * fwd + cy * str; wz = -cy * fwd - sy * str;
      const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
    }
    if (M.frozen || !f.alive) { wx = wz = 0; }
    const wishSpeed = maxSpeed * Math.min(1, Math.hypot(wx, wz));
    const wl = Math.hypot(wx, wz) || 1; const dx = wx / wl, dz = wz / wl;
    if (f.onGround) {
      // friction
      const sp = Math.hypot(f.vel.x, f.vel.z);
      if (sp > 0) {
        const drop = Math.max(sp, 3) * 8 * dt;
        const ns = Math.max(0, sp - drop) / sp;
        f.vel.x *= ns; f.vel.z *= ns;
      }
      accelerate(f, dx, dz, wishSpeed, 13, dt);
      if (input.jump && f.alive && !M.frozen) { f.vel.y = 6.2; f.onGround = false; if (isPlayer) vm.jump(); }
    } else {
      accelerate(f, dx, dz, Math.min(wishSpeed, 1.3), 80, dt); // air strafe
    }
    const wasGround = f.onGround;
    const vyBefore = f.vel.y;
    const landed = D.moveBody(world.solids, f, dt);
    if (landed && isPlayer) { D.sfx.land(); vm.land(-vyBefore); camFx.dipY.v -= Math.min(1.6, -vyBefore * 0.12); }
    // footsteps
    const sp = Math.hypot(f.vel.x, f.vel.z);
    if (f.onGround && sp > 4.5 && !input.walk && f.crouch < 0.5) {
      f.stepDist += sp * dt;
      if (f.stepDist > 3.2) {
        f.stepDist = 0;
        if (isPlayer) D.sfx.step(null, false);
        else D.sfx.step(spatial(f.pos), false);
        if (isPlayer && M.bot && f.pos.distanceTo(opp.pos) < 26) M.heard = { x: f.pos.x, y: f.pos.y, z: f.pos.z, time: M.bot.time };
      }
    }
    return wasGround;
  }
  function accelerate(f, dx, dz, wishSpeed, accel, dt) {
    const cur = f.vel.x * dx + f.vel.z * dz;
    const add = wishSpeed - cur;
    if (add <= 0) return;
    const a = Math.min(add, accel * wishSpeed * dt);
    f.vel.x += a * dx; f.vel.z += a * dz;
  }

  // ---------- Player update ----------
  let lastSend = 0;
  function updatePlayer(dt) {
    const f = player;
    const scoped = f.scope > 0;
    const zoomMul = scoped ? (f.scope === 1 ? 40 / D.settings.fov : 15 / D.settings.fov) * D.settings.scopeSens : 1;
    // look (allowed during countdown, not when dead)
    if (f.alive) {
      const k = 0.0022 * D.settings.sens * zoomMul;
      f.yaw -= I.mouseDX * k;
      f.pitch -= I.mouseDY * k * (D.settings.invertY ? -1 : 1);
      const tk = 0.0055 * D.settings.touch.lookSens * zoomMul;
      f.yaw -= I.touch.lookDX * tk;
      f.pitch -= I.touch.lookDY * tk * (D.settings.invertY ? -1 : 1);
      f.pitch = D.clamp(f.pitch, -1.5, 1.5);
    }
    const input = {
      mx: (I.is('right') ? 1 : 0) - (I.is('left') ? 1 : 0) + I.touch.moveX,
      mz: (I.is('back') ? 1 : 0) - (I.is('forward') ? 1 : 0) + I.touch.moveY,
      walk: I.is('walk'), crouch: I.is('crouch'), jump: I.is('jump')
    };
    f.wasGround = f.onGround;
    playerHitModel.crouch = f.crouch;
    moveFighter(f, input, dt, true);

    if (!f.alive || M.frozen && M.phase !== 'countdown') { updateWeaponTimers(f, dt); return; }
    // weapon switching
    if (I.just('primary') && f.weapon !== f.matchWeapon) equip(f, f.matchWeapon);
    else if (I.just('knife') && f.weapon !== 'knife') equip(f, 'knife');
    else if (I.just('lastWeapon')) equip(f, f.weapon === 'knife' ? f.matchWeapon : 'knife');
    if (I.just('reload')) startReload(f);
    if (I.just('inspect') && f.reloadT <= 0 && f.drawT <= 0 && !f.scope) vm.inspect();
    // scope / alt
    const w = f.weaponDef();
    if (I.just('scope') && w.scope && f.reloadT <= 0 && f.drawT <= 0) {
      f.scope = (f.scope + 1) % 3; f.rescope = 0; UI.scope(f.scope > 0); D.sfx.scope();
    }
    if (M.phase === 'fight') tryFire(f, I.is('fire'), I.just('fire'), w.kind === 'melee' && I.just('scope'), M.time);
    if (I.is('fire') || I.is('scope')) vm.stopInspect();
    updateWeaponTimers(f, dt);
  }

  // ---------- Bot update ----------
  function updateBot(dt) {
    const f = opp, bot = M.bot;
    const out = bot.update(dt, {
      target: player, frozen: M.frozen, heard: M.heard,
      eye: x => eyeOf(x),
      canSee: (a, b) => {
        _o.set(a.x, a.y, a.z); _d.set(b.x - a.x, b.y - a.y, b.z - a.z);
        const dist = _d.length(); _d.normalize();
        raycaster.set(_o, _d); raycaster.far = dist;
        return raycaster.intersectObjects(world.meshes, false).length === 0;
      },
      fireReady: x => x.drawT <= 0 && x.reloadT <= 0 && M.time >= x.nextFire && (x.weapon === 'knife' || x.ammo > 0)
    });
    if (out.scope && f.weaponDef().scope && !f.scope && f.reloadT <= 0) f.scope = 1;
    if (!out.scope && f.scope) f.scope = 0;
    moveFighter(f, out, dt, false);
    if (out.reload) startReload(f);
    if (f.alive && M.phase === 'fight' && out.fire) tryFire(f, true, true, false, M.time);
    updateWeaponTimers(f, dt);
  }

  // ---------- Online sync ----------
  function sendState(now) {
    if (M.mode === 'p2p') {
      D.P2P.sendState([+player.pos.x.toFixed(2), +player.pos.y.toFixed(2), +player.pos.z.toFixed(2), +player.yaw.toFixed(3), +player.pitch.toFixed(3), +player.crouch.toFixed(2), Math.max(0, WCODES.indexOf(player.weapon)), player.scope | 0]);
      return;
    }
    if (now - lastSend < 0.05) return;
    lastSend = now;
    D.Net.send({ t: 'state', p: [+player.pos.x.toFixed(3), +player.pos.y.toFixed(3), +player.pos.z.toFixed(3)], yaw: +player.yaw.toFixed(3), pitch: +player.pitch.toFixed(3), cr: +player.crouch.toFixed(2), w: player.weapon, sc: player.scope });
  }
  function updateRemote() {
    const snaps = M.oppSnaps;
    if (!snaps.length) return;
    const renderT = performance.now() - 100;
    while (snaps.length > 2 && snaps[1].rt <= renderT) snaps.shift();
    const a = snaps[0], b = snaps[1] || snaps[0];
    let t = b.rt === a.rt ? 1 : D.clamp((renderT - a.rt) / (b.rt - a.rt), 0, 1);
    const prevX = opp.pos.x, prevZ = opp.pos.z;
    opp.pos.set(D.lerp(a.p[0], b.p[0], t), D.lerp(a.p[1], b.p[1], t), D.lerp(a.p[2], b.p[2], t));
    opp.yaw = a.yaw + D.angleDiff(a.yaw, b.yaw) * t;
    opp.pitch = D.lerp(a.pitch, b.pitch, t);
    opp.crouch = D.lerp(a.cr, b.cr, t);
    opp.weapon = b.w || opp.weapon; opp.scope = b.sc || 0;
    const dt = 1 / 60;
    opp.vel.set((opp.pos.x - prevX) / dt, 0, (opp.pos.z - prevZ) / dt);
    const sp = Math.hypot(opp.vel.x, opp.vel.z);
    if (sp > 4.5 && opp.crouch < 0.5) {
      opp.stepDist += sp * dt;
      if (opp.stepDist > 3.2) { opp.stepDist = 0; D.sfx.step(spatial(opp.pos), false); }
    }
  }

  D.Net.on('queued', m => { if (UI.netStatus) UI.netStatus.busy('Searching for an opponent… (' + m.online + ' online)'); });
  D.Net.on('roomCreated', m => {
    if (UI.netStatus) UI.netStatus.set('<div><div style="color:var(--mute);font-size:13px">Share this code with your friend:</div><div class="bigcode">' + D.esc(m.code) + '</div><div style="font-size:13px">Waiting for them to join…</div></div>');
  });
  D.Net.on('error', m => { if (UI.netStatus) UI.netStatus.err(m.msg); });
  D.Net.on('match', m => { M.lastPanel = 'online'; G.startOnline(m); });
  D.Net.on('round', m => { if (M.mode === 'online') H.round(m.n, m.score); });
  D.Net.on('fight', () => { if (M.mode === 'online') { H.fight(); M.roundEndAt = performance.now() / 1000 + RULES.ROUND_TIME; } });
  D.Net.on('hp', m => { if (M.mode === 'online') H.hp(m.victim, m.attacker, m.dmg, m.zone, m.wpn, m.hp); });
  D.Net.on('roundEnd', m => { if (M.mode === 'online') H.roundEnd(m.winner, m.score, m.reason); });
  D.Net.on('matchEnd', m => { if (M.mode === 'online') H.matchEnd(m.winner, m.score); });
  D.Net.on('oppLeft', m => {
    if (M.mode !== 'online' || M.ending) return;
    const sc = m.score.slice(); sc[M.me] = Math.max(sc[M.me], M.toWin);
    H.matchEnd(M.me, sc, true);
  });
  D.Net.on('opp', m => {
    if (M.mode !== 'online') return;
    M.oppSnaps.push({ rt: performance.now(), p: m.p, yaw: m.yaw, pitch: m.pitch, cr: m.cr, w: m.w, sc: m.sc });
    if (M.oppSnaps.length > 30) M.oppSnaps.shift();
  });
  D.Net.on('oppShot', m => { if (M.mode === 'online') onOppShot(m); });
  function onOppShot(m) {
    const o = new THREE.Vector3(m.o[0], m.o[1], m.o[2]), e = new THREE.Vector3(m.e[0], m.e[1], m.e[2]);
    const om = oppMuzzleWorld();
    addTracer(om, e); oppModel.fire(); flashWorld(om, m.w);
    if (m.imp && m.n) addImpact(e, new THREE.Vector3(m.n[0], m.n[1], m.n[2]));
    D.sfx.shot(m.w, spatial(o));
    if (M.mode === 'online') opp.stats.shots++;
  }
  D.Net.on('disconnect', () => {
    if (M.mode === 'online' && G.active && !M.ending) {
      UI.banner('CONNECTION LOST', 'red', 'Returning to menu', 2.5);
      setTimeout(leaveToMenu, 2500);
    } else if (UI.netStatus && document.querySelector('#netStatus')) UI.netStatus.err('Disconnected from server');
  });

  // ---------- Results ----------
  function finishMatch(won) {
    const p = D.profile;
    const st = player.stats;
    const roundsWon = M.score[M.me];
    const oppRating = M.oppInfo.rating || 1000;
    const E = 1 / (1 + Math.pow(10, (oppRating - p.rating) / 400));
    let delta = Math.round(48 * ((won ? 1 : 0) - E) + (won ? 1 : -1) * Math.abs(M.score[0] - M.score[1]) * 1.5);
    if (won) delta = Math.max(5, delta); else delta = Math.min(-5, delta);
    const ratingOld = p.rating;
    p.rating = Math.max(0, p.rating + delta);
    const lvOld = D.levelInfo(p.xp);
    const xpGain = 60 + roundsWon * 25 + (won ? 120 : 0);
    p.xp += xpGain;
    const lvNew = D.levelInfo(p.xp);
    const diffMul = M.mode === 'bots' ? { easy: 0.5, normal: 0.8, hard: 1, insane: 1.3 }[M.diff] : 1.2;
    const gold = Math.round(((won ? 26 : 8) + roundsWon * 2 + st.hs * 2 + Math.floor(Math.random() * 10)) * diffMul);
    p.gold += gold;
    const dropChance = Math.round((won ? 10 : 3) + roundsWon * 1);
    let drop = null;
    const unowned = D.SKINS.filter(s => !p.skins.includes(s.id));
    if (unowned.length && Math.random() * 100 < dropChance) { drop = D.pick(unowned).id; p.skins.push(drop); }
    p.matches++; if (won) p.wins++;
    p.streak.push(won ? 'W' : 'L'); if (p.streak.length > 6) p.streak.shift();
    D.save();
    M.resultsOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    I.enabled = false; I.releaseAll();
    $('#touch').classList.add('hidden');
    UI.hideBanner();
    UI.results({
      title: M.mode !== 'bots' ? 'RANKED DUEL' : 'BOT DUEL · ' + D.BOT_DIFF[M.diff].label.toUpperCase(),
      won, forfeit: M.forfeit, score: [M.score[M.me], M.score[1 - M.me]],
      acc: st.shots ? Math.round(st.hits / st.shots * 100) : 0, hs: st.hs, dmg: st.dmg,
      ratingNew: p.rating, ratingDelta: p.rating - ratingOld,
      levelNew: lvNew.level, levelUp: lvNew.level > lvOld.level, xpGain,
      xpFrom: lvNew.level > lvOld.level ? 0 : lvOld.cur / lvOld.need * 100, xpTo: lvNew.cur / lvNew.need * 100,
      gold, drop, dropChance
    }, again => {
      M.resultsOpen = false;
      const mode = M.mode, diff = M.diff, toWin = M.toWin;
      M.lastPanel = mode === 'bots' ? 'bots' : 'online';
      leaveToMenu();
      if (again) {
        if (mode === 'bots') G.startBots(diff, toWin);
        else { UI.showPanel('online'); const b = $('#qm'); if (b) b.click(); }
      }
    });
  }

  // ---------- Viewmodel animation ----------
  function updateViewmodel(dt) {
    const f = player;
    const sp = Math.hypot(f.vel.x, f.vel.z);
    const strafe = (f.vel.x * Math.cos(f.yaw) - f.vel.z * Math.sin(f.yaw)) / RUN;
    vm.update(dt, {
      speed: sp, onGround: f.onGround, crouch: f.crouch, strafe,
      lookDX: I.mouseDX + I.touch.lookDX * 0.7, lookDY: I.mouseDY + I.touch.lookDY * 0.7
    });
    vm.root.visible = f.alive && !f.scope;
    vmFlashLight.intensity = flashLightT > 0 ? 1.4 : 0;
  }

  // ---------- Opponent model ----------
  function updateOppModel(dt) {
    const f = opp;
    const gy = D.groundAt(world.solids, f.pos.x, f.pos.z, 0.3, f.pos.y + 0.3);
    oppBlob.position.set(f.pos.x, gy + 0.02, f.pos.z);
    const lift = Math.max(0, f.pos.y - gy);
    oppBlob.scale.setScalar(Math.max(0.4, 1 - lift * 0.3));
    oppBlob.material.opacity = Math.max(0.2, 1 - lift * 0.5);
    oppModel.group.position.copy(f.pos);
    const onGround = M.mode !== 'bots' ? f.pos.y - D.groundAt(world.solids, f.pos.x, f.pos.z, 0.3, f.pos.y + 0.6) < 0.08 : f.onGround;
    oppModel.update(dt, { yaw: f.yaw, pitch: f.pitch, crouch: f.crouch, vx: f.vel.x, vz: f.vel.z, onGround, weapon: f.weapon });
  }

  // ---------- Camera ----------
  let deathCam = 0;
  function updateCamera(dt) {
    const f = player;
    const eyeH = f.height - 0.14;
    if (!f.alive) deathCam = Math.min(1, deathCam + dt * 2); else deathCam = 0;
    const d = camFx.dipY;
    d.v += (-d.x * 200 - d.v * 16) * dt; d.x += d.v * dt;
    const strafe = (f.vel.x * Math.cos(f.yaw) - f.vel.z * Math.sin(f.yaw)) / RUN;
    camFx.roll += (-strafe * 0.012 - camFx.roll) * Math.min(1, dt * 8);
    camera.position.set(f.pos.x, f.pos.y + eyeH - deathCam * (eyeH - 0.35) + d.x * 0.12, f.pos.z);
    camera.rotation.set(f.pitch + f.recoilP * 0.5 + d.x * 0.03, f.yaw + f.recoilY * 0.5, deathCam * 0.35 + camFx.roll);
    let hfov = D.settings.fov;
    if (f.scope === 1) hfov = 40; else if (f.scope === 2) hfov = 15;
    setHFov(hfov);
    if (flashLightT > 0) { flashLightT -= dt; if (flashLightT <= 0) flashLight.intensity = 0; }
  }

  // Menu camera: slow orbit around the arena with the character posed in the middle
  let menuT = 0;
  function updateMenuCamera(dt) {
    menuT += dt * 0.05;
    const r = 14;
    camera.position.set(Math.sin(menuT) * r, 5.5 + Math.sin(menuT * 0.7) * 1, Math.cos(menuT) * r);
    camera.lookAt(0, 1.5, 0);
    setHFov(80);
    opp.pos.set(0, 1.5, 0); opp.vel.set(0, 0, 0); opp.crouch = 0;
    opp.yaw = menuT + Math.PI * 0.75; opp.pitch = 0; opp.weapon = 'ak';
    updateOppModel(dt);
  }

  // ---------- Main loop ----------
  let last = performance.now(), fpsAcc = 0, fpsN = 0, fpsShow = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const rawDt = Math.min(0.25, Math.max(0.001, (now - last) / 1000)); last = now;
    const dt = Math.min(0.05, rawDt);
    fpsAcc += rawDt; fpsN++;
    adaptResolution(rawDt);
    if (fpsAcc > 0.5) { fpsShow = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }

    if (!G.active) {
      updateMenuCamera(dt);
    } else {
      const running = !(M.mode === 'bots' && M.paused);
      if (M.mode === 'p2p') D.P2P.poll(p2pHandlers);
      if (running) {
        // fixed-size substeps keep physics and timers correct on slow devices
        const steps = Math.min(8, Math.ceil(rawDt / 0.034));
        const sdt = rawDt / steps;
        for (let i = 0; i < steps; i++) {
          M.time += sdt;
          if (M.local) { runTimers(); Ref.update(); }
          else if (M.phase === 'fight' && M.roundEndAt) M.timeLeft = Math.max(0, M.roundEndAt - now / 1000);
          updatePlayer(sdt);
          if (M.mode === 'bots') updateBot(sdt); else updateRemote();
          updateOppModel(sdt);
          updateViewmodel(sdt);
          if (i === 0) I.endFrame(); // one-shot inputs and look deltas only on the first substep
        }
        if (M.mode === 'online' || M.mode === 'p2p') sendState(now / 1000);
        updateFx(rawDt);
      } else updateViewmodel(0);
      updateCamera(dt);
      // HUD
      const w = player.weaponDef();
      UI.setHp(player.hp);
      UI.setAmmo(w.kind === 'melee' ? Infinity : player.ammo, w.mag, player.reloadT > 0);
      UI.setSlots(player.matchWeapon, player.weapon);
      UI.setTimer(M.phase === 'fight' ? M.timeLeft : null);
      const spreadPx = (spreadOf(player) + Math.abs(player.recoilP) * 0.3) * window.innerHeight * 0.9;
      UI.drawCrosshair(spreadPx, !player.alive || player.scope > 0 || (w.scope && !player.scope && false));
      UI.fps(fpsShow, M.mode === 'online' ? D.Net.ping : null);
      const showBoard = I.is('scoreboard') || boardHeld;
      if (showBoard !== G.boardOn || showBoard) {
        G.boardOn = showBoard;
        if (showBoard && (!G.boardT || now - G.boardT > 250)) {
          G.boardT = now;
          const row = (name, av, rating, s) => ({ name, avatar: av, rating, k: s.kills, d: s.deaths, hs: s.kills ? Math.round(s.hs / Math.max(1, s.hits) * 100) + '%' : '0%', dmg: s.dmg, acc: s.shots ? Math.round(s.hits / s.shots * 100) + '%' : '—' });
          UI.board(true, [row(D.profile.name, D.profile.avatar, D.profile.rating, player.stats), row(M.oppInfo.name, M.oppInfo.avatar, M.oppInfo.rating, opp.stats)]);
        } else if (!showBoard) UI.board(false);
      }
    }
    I.endFrame();

    renderer.clear();
    renderer.render(scene, camera);
    if (G.active && vm.root.visible) {
      renderer.clearDepth();
      renderer.render(vmScene, vmCamera);
    }
  }

  // ---------- Boot ----------
  UI.init();
  vm.show('ak');
  // online play inside the Claude page (when this page runs there)
  D.P2P.onLobby = () => UI.refreshOnline();
  D.P2P.init().then(() => UI.refreshOnline()).catch(() => { D.P2P.diag = 'error'; UI.refreshOnline(); });
  requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => { if (M.mode === 'online') D.Net.send({ t: 'leave' }); });
  // dev/test hook
  G._debug = { M, player, opp, world, Ref, scene, camera, renderer };
})(window.D);
