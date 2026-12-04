// Arena map: visuals, collision solids and simple capsule-vs-box physics.
(function (D) {
  const YELLOW = 0xffe41a;
  let ANISO = 8;

  // ---------- procedural textures ----------
  function seeded(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function canvasTex(size, draw, opts) {
    opts = opts || {};
    const c = document.createElement('canvas'); c.width = size; c.height = opts.h || size;
    draw(c.getContext('2d'), c.width, c.height);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = ANISO;
    if (!opts.linear) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function grain(g, w, h, amt, n, r, rnd) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * amt;
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a + ')';
      const s = 1 + rnd() * r;
      g.fillRect(rnd() * w, rnd() * h, s, s);
    }
  }
  function stains(g, w, h, n, col, rnd) {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, rad = 20 + rnd() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }

  const TEX = {};
  function makeTextures() {
    // floor: 4m x 4m of 1m tiles with grout and a subtle checker (like the arena in the video)
    TEX.floor = canvasTex(512, (g, w, h) => {
      const rnd = seeded(11); const t = w / 4;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const base = (i + j) % 2 ? [148, 164, 154] : [139, 155, 145];
        const v = (rnd() - 0.5) * 8;
        g.fillStyle = 'rgb(' + (base[0] + v) + ',' + (base[1] + v) + ',' + (base[2] + v) + ')';
        g.fillRect(i * t, j * t, t, t);
        const gr = g.createLinearGradient(i * t, j * t, i * t + t, j * t + t);
        gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.05)');
        g.fillStyle = gr; g.fillRect(i * t, j * t, t, t);
      }
      grain(g, w, h, 0.06, 9000, 2, rnd);
      stains(g, w, h, 6, 'rgba(60,70,60,0.08)', rnd);
      g.fillStyle = 'rgba(40,50,45,0.45)';
      for (let i = 0; i <= 4; i++) { g.fillRect(i * t - 1.5, 0, 3, h); g.fillRect(0, i * t - 1.5, w, 3); }
      g.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i <= 4; i++) { g.fillRect(i * t + 1.5, 0, 1, h); g.fillRect(0, i * t + 1.5, w, 1); }
    });
    // light concrete wall panels (4m x 4m)
    TEX.wall = canvasTex(512, (g, w, h) => {
      const rnd = seeded(23);
      g.fillStyle = '#d6d7c6'; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      grain(g, w, h, 0.05, 12000, 2, rnd);
      stains(g, w, h, 10, 'rgba(120,110,80,0.07)', rnd);
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,85,70,' + rnd() * 0.06 + ')'; g.fillRect(rnd() * w, rnd() * h * 0.3, 1 + rnd() * 2, 40 + rnd() * 160); }
      g.fillStyle = 'rgba(70,70,60,0.35)'; g.fillRect(0, 0, 3, h); g.fillRect(w / 2 - 1, 0, 3, h); g.fillRect(0, h / 2 - 1, w, 3);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(3, 0, 1, h); g.fillRect(w / 2 + 2, 0, 1, h);
      // bolt holes
      g.fillStyle = 'rgba(60,60,50,0.4)';
      [[24, 24], [232, 24], [24, 232], [232, 232]].forEach(([x, y]) => [0, 256].forEach(ox => [0, 256].forEach(oy => { g.beginPath(); g.arc(x + ox, y + oy, 3, 0, 7); g.fill(); })));
    });
    TEX.wallBack = canvasTex(512, (g, w, h) => {
      const rnd = seeded(37);
      g.fillStyle = '#6f8897'; g.fillRect(0, 0, w, h);
      grain(g, w, h, 0.05, 10000, 2, rnd);
      stains(g, w, h, 8, 'rgba(30,50,60,0.12)', rnd);
      g.fillStyle = 'rgba(30,45,55,0.45)'; for (let i = 0; i < 4; i++) g.fillRect(i * w / 4, 0, 3, h); g.fillRect(0, h / 2, w, 3);
      g.fillStyle = 'rgba(255,255,255,0.15)'; for (let i = 0; i < 4; i++) g.fillRect(i * w / 4 + 3, 0, 1, h);
    });
    // teal concrete (2m tile)
    TEX.concrete = canvasTex(256, (g, w, h) => {
      const rnd = seeded(41);
      g.fillStyle = '#8aa19a'; g.fillRect(0, 0, w, h);
      grain(g, w, h, 0.06, 5000, 2, rnd);
      stains(g, w, h, 5, 'rgba(40,60,55,0.1)', rnd);
      g.strokeStyle = 'rgba(40,55,50,0.4)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1; g.strokeRect(4, 4, w - 8, h - 8);
    });
    TEX.lightWall = canvasTex(256, (g, w, h) => {
      const rnd = seeded(43);
      g.fillStyle = '#c3cbbd'; g.fillRect(0, 0, w, h);
      grain(g, w, h, 0.05, 5000, 2, rnd);
      g.strokeStyle = 'rgba(60,65,55,0.35)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    });
    // painted metal crate (whole face)
    TEX.orange = canvasTex(256, (g, w, h) => {
      const rnd = seeded(53);
      g.fillStyle = '#f0a83a'; g.fillRect(0, 0, w, h);
      for (let y = 30; y < h - 30; y += 14) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(28, y, w - 56, 6); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(28, y + 6, w - 56, 2); }
      g.fillStyle = '#d8902a'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22); g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 3, w, 3); g.fillRect(w - 3, 0, 3, h);
      g.fillStyle = 'rgba(0,0,0,0.25)'; [[11, 11], [w - 11, 11], [11, h - 11], [w - 11, h - 11]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); });
      grain(g, w, h, 0.07, 3000, 2, rnd);
      for (let i = 0; i < 25; i++) { g.strokeStyle = 'rgba(90,60,30,' + rnd() * 0.25 + ')'; g.lineWidth = 1; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 8); g.stroke(); }
    });
    TEX.wood = canvasTex(256, (g, w, h) => {
      const rnd = seeded(61);
      for (let i = 0; i < 6; i++) {
        const v = (rnd() - 0.5) * 20;
        g.fillStyle = 'rgb(' + (150 + v) + ',' + (112 + v) + ',' + (72 + v) + ')';
        g.fillRect(0, i * h / 6, w, h / 6);
        for (let k = 0; k < 14; k++) { g.strokeStyle = 'rgba(80,50,25,' + (0.1 + rnd() * 0.15) + ')'; g.lineWidth = 1; g.beginPath(); const y = i * h / 6 + rnd() * h / 6; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 6, w * 0.6, y + (rnd() - 0.5) * 6, w, y); g.stroke(); }
        g.fillStyle = 'rgba(40,25,10,0.5)'; g.fillRect(0, i * h / 6, w, 2);
      }
      g.fillStyle = '#7a5532';
      g.fillRect(0, 0, w, 24); g.fillRect(0, h - 24, w, 24); g.fillRect(0, 0, 24, h); g.fillRect(w - 24, 0, 24, h);
      g.save(); g.translate(w / 2, h / 2); g.rotate(Math.atan2(h, w)); g.fillRect(-w * 0.7, -11, w * 1.4, 22); g.restore();
      g.fillStyle = 'rgba(255,230,190,0.18)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
      g.fillStyle = 'rgba(60,60,60,0.8)'; [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); });
      grain(g, w, h, 0.06, 2500, 2, rnd);
    });
    TEX.ramp = canvasTex(256, (g, w, h) => {
      const rnd = seeded(71);
      g.fillStyle = '#93aaa3'; g.fillRect(0, 0, w, h);
      grain(g, w, h, 0.06, 4000, 2, rnd);
      for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(30,45,40,0.22)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, y + 3, w, 1); }
      g.fillStyle = '#ffd91a'; g.fillRect(w * 0.08, 0, w * 0.06, h); g.fillRect(w * 0.86, 0, w * 0.06, h);
    });
    TEX.soft = canvasTex(128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.filter = 'blur(14px)';
      g.fillStyle = 'rgba(0,0,0,1)'; g.fillRect(30, 30, w - 60, h - 60);
      g.filter = 'none';
    }, { linear: true });
    TEX.soft.wrapS = TEX.soft.wrapT = THREE.ClampToEdgeWrapping;
    TEX.sky = skyCanvas();
  }

  function skyCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const g = c.getContext('2d'), w = 1024, h = 512;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2f7fc6'); gr.addColorStop(0.32, '#5ea6db'); gr.addColorStop(0.49, '#bfe0f0'); gr.addColorStop(0.5, '#d6ecf3'); gr.addColorStop(1, '#a9bfc4');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // sun glow
    const sx = w * 0.62, sy = h * 0.18;
    const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 140); sg.addColorStop(0, 'rgba(255,250,225,0.95)'); sg.addColorStop(0.08, 'rgba(255,245,210,0.7)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sg; g.fillRect(0, 0, w, h);
    // clouds
    const rnd = seeded(97);
    for (let k = 0; k < 26; k++) {
      const cx = rnd() * w, cy = h * (0.22 + rnd() * 0.24), sc = 0.5 + rnd() * 1.1;
      for (let i = 0; i < 9; i++) {
        const x = cx + (rnd() - 0.5) * 110 * sc, y = cy + (rnd() - 0.5) * 14 * sc, r = (18 + rnd() * 30) * sc;
        [x, x - w, x + w].forEach(xx => {
          const cg = g.createRadialGradient(xx, y, 0, xx, y, r);
          cg.addColorStop(0, 'rgba(255,255,255,0.55)'); cg.addColorStop(0.6, 'rgba(255,255,255,0.25)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = cg; g.fillRect(xx - r, y - r, r * 2, r * 2);
        });
      }
    }
    return c;
  }

  // Box geometry with world-scale UVs (tile metres per texture repeat, 0 = whole face) and baked ground AO
  function boxGeo(w, h, d, tile, onGround) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv, pos = g.attributes.position, n = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      let su, sv;
      if (nx > 0.5) { su = d; sv = h; } else if (ny > 0.5) { su = w; sv = d; } else { su = w; sv = h; }
      if (tile) uv.setXY(i, uv.getX(i) * su / tile, uv.getY(i) * sv / tile);
      const y = pos.getY(i) + h / 2;
      let c = 1;
      if (ny < 0.5 && onGround) c = 0.5 + 0.5 * Math.min(1, y / Math.min(h, 1.4));
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }

  // Map layout for side A (z < 0); everything is mirrored through the centre for side B.
  const SIDE_A = {
    boxes: [
      // [x0,x1, y0,y1, z0,z1, kind, stripTop]
      [7.5, 10.5, 0, 2.6, -17.5, -14.5, 'orange', true],
      [-12.5, -9.5, 0, 2.2, -9, -6, 'orange', true],
      [-9, -7, 0, 1.7, -21, -19, 'wood', false],
      [5, 6.6, 0, 1.3, -25, -23.4, 'wood', false],
      [6.6, 8.0, 0, 2.2, -25, -23.6, 'wood', false],
      [-6, -3.8, 0, 3.2, -21, -18.8, 'concrete', true],
      [5, 5.7, 0, 2.0, -3, 5, 'light', true],
      [-9.5, -7.5, 0, 1.8, 1, 3, 'orange', true],
      [-6, -4, 0, 1.1, -30, -28.5, 'wood', false],
      [3, 4.5, 0, 1.4, -31, -29.5, 'orange', false],
      [11, 15, 0, 1.6, -6, 0, 'concrete', true]
    ],
    ramps: [
      [-3.5, 3.5, -11, -4, 1.5],
      [11, 15, -13, -6, 1.6]
    ]
  };
  const CENTER_BOXES = [
    [-3.5, 3.5, 0, 1.5, -4, 4, 'concrete', true],
    [-1.3, 1.3, 1.5, 2.7, -0.7, 0.7, 'orange', true]
  ];
  function mirrorBox(b) { return [-b[1], -b[0], b[2], b[3], -b[5], -b[4], b[6], b[7]]; }
  function mirrorRamp(r) { return [-r[1], -r[0], -r[2], -r[3], r[4]]; }

  function wedgeGeometry(x0, x1, zLow, zHigh, h) {
    const p = [], uv = [];
    const A = [x0, 0, zLow], B = [x1, 0, zLow], C = [x0, 0, zHigh], E = [x0, h, zHigh], F = [x1, h, zHigh], Dd = [x1, 0, zHigh];
    const flip = zHigh < zLow;
    const L = Math.hypot(zHigh - zLow, h) / 2;
    const zl = Math.abs(zHigh - zLow) / 2, hh = h / 2, wx = (x1 - x0) / 2;
    function tri(a, b, c, ua, ub, uc) {
      if (flip) { p.push(...a, ...c, ...b); uv.push(...ua, ...uc, ...ub); }
      else { p.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); }
    }
    tri(A, F, B, [0, 0], [1, L], [1, 0]); tri(A, E, F, [0, 0], [0, L], [1, L]);
    const topCount = p.length / 3;
    tri(A, C, E, [0, 0], [zl, 0], [zl, hh]); tri(B, F, Dd, [0, 0], [zl, hh], [zl, 0]);
    tri(C, Dd, F, [0, 0], [wx, 0], [wx, hh]); tri(C, F, E, [0, 0], [wx, hh], [0, hh]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const col = []; for (let i = 0; i < p.length / 3; i++) { const y = p[i * 3 + 1]; col.push(...(i < topCount ? [1, 1, 1] : [0.55 + 0.45 * Math.min(1, y / h), 0.55 + 0.45 * Math.min(1, y / h), 0.55 + 0.45 * Math.min(1, y / h)])); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.addGroup(0, topCount, 0); g.addGroup(topCount, p.length / 3 - topCount, 1);
    g.computeVertexNormals();
    return g;
  }

  D.buildMap = function (scene, quality, renderer) {
    ANISO = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    makeTextures();
    const meshes = [], solids = [];
    const shadows = quality !== 'low';
    const pbr = quality !== 'low';

    function mat(map, o) {
      o = o || {};
      if (!pbr) return new THREE.MeshLambertMaterial({ map, color: o.color || 0xffffff, vertexColors: true, side: o.side || THREE.FrontSide });
      return new THREE.MeshStandardMaterial({ map, color: o.color || 0xffffff, roughness: o.rough != null ? o.rough : 0.88, metalness: o.metal || 0, envMapIntensity: o.env != null ? o.env : 0.22, vertexColors: true, side: o.side || THREE.FrontSide });
    }
    const MATS = {
      floor: mat(TEX.floor, { rough: 0.82 }), wall: mat(TEX.wall), wallBack: mat(TEX.wallBack), concrete: mat(TEX.concrete),
      light: mat(TEX.lightWall), orange: mat(TEX.orange, { rough: 0.55, env: 0.35 }), wood: mat(TEX.wood, { rough: 0.8 }),
      ramp: mat(TEX.ramp, { side: THREE.DoubleSide }), rampSide: mat(TEX.concrete, { side: THREE.DoubleSide })
    };
    const TILE = { wall: 4, wallBack: 4, concrete: 2, light: 2, orange: 0, wood: 0 };

    // Sky dome + environment lighting from the same picture
    const skyMapTex = new THREE.CanvasTexture(TEX.sky); skyMapTex.encoding = THREE.sRGBEncoding;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.MeshBasicMaterial({ map: skyMapTex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    sky.rotation.y = Math.PI * 0.35;
    scene.add(sky);
    scene.background = new THREE.Color(0xbfe0f0);
    if (renderer && pbr) {
      try {
        const envTex = new THREE.CanvasTexture(TEX.sky); envTex.encoding = THREE.sRGBEncoding; envTex.mapping = THREE.EquirectangularReflectionMapping;
        const pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromEquirectangular(envTex).texture;
        pm.dispose();
      } catch (e) { /* environment map is optional */ }
    }
    scene.fog = new THREE.Fog(0xcfe6ef, 80, 230);

    // Lights
    scene.add(new THREE.HemisphereLight(0xdcefff, 0x7c7a6a, pbr ? 0.42 : 0.85));
    const sun = new THREE.DirectionalLight(0xffeccf, pbr ? 1.25 : 0.8);
    sun.position.set(16, 32, 10);
    if (shadows) {
      sun.castShadow = true;
      const sz = quality === 'high' ? 2048 : 1024;
      sun.shadow.mapSize.set(sz, sz);
      const sc = sun.shadow.camera; sc.left = -38; sc.right = 38; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 90;
      sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
    }
    scene.add(sun);
    D.sun = sun;

    // Floor
    const floorGeo = new THREE.PlaneGeometry(30, 68);
    const fuv = floorGeo.attributes.uv; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 30 / 4, fuv.getY(i) * 68 / 4);
    const fcol = new Float32Array(fuv.count * 3).fill(1); floorGeo.setAttribute('color', new THREE.BufferAttribute(fcol, 3));
    const floor = new THREE.Mesh(floorGeo, MATS.floor);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = shadows;
    scene.add(floor); meshes.push(floor);

    const stripMat = new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false });
    const softMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: TEX.soft, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });

    // Everything static is collected per material and merged into a few big meshes (far fewer draw calls)
    const geoByKind = {}, stripGeos = [], shadowGeos = [], farGeos = [[], []];
    function mergeGeos(list) {
      const names = ['position', 'normal', 'uv', 'color'].filter(n => list[0].attributes[n]);
      const out = {}; names.forEach(n => { out[n] = []; });
      const idx = []; let off = 0;
      for (const g of list) {
        const n = g.attributes.position.count;
        for (const name of names) { const arr = g.attributes[name].array; for (let i = 0; i < arr.length; i++) out[name].push(arr[i]); }
        if (g.index) { const ia = g.index.array; for (let i = 0; i < ia.length; i++) idx.push(ia[i] + off); }
        else for (let i = 0; i < n; i++) idx.push(i + off);
        off += n;
      }
      const m = new THREE.BufferGeometry();
      names.forEach(n => m.setAttribute(n, new THREE.Float32BufferAttribute(out[n], list[0].attributes[n].itemSize)));
      m.setIndex(idx);
      m.computeBoundingSphere(); m.computeBoundingBox();
      return m;
    }
    function contactShadow(x0, x1, z0, z1, pad) {
      const g = new THREE.PlaneGeometry(x1 - x0 + pad * 2, z1 - z0 + pad * 2);
      g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
      shadowGeos.push(g);
    }
    function addBox(x0, x1, y0, y1, z0, z1, kind) {
      const w = x1 - x0, h = y1 - y0, d = z1 - z0;
      const g = boxGeo(w, h, d, TILE[kind], y0 === 0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      (geoByKind[kind] = geoByKind[kind] || []).push(g);
      solids.push({ type: 'box', x0, x1, y0, y1, z0, z1 });
      if (y0 === 0 && kind !== 'wall' && kind !== 'wallBack') contactShadow(x0, x1, z0, z1, 0.45);
    }
    function strip(x0, x1, y0, y1, z0, z1) {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      stripGeos.push(g);
    }
    function topStrips(b) {
      const [x0, x1, , y1, z0, z1] = b, t = 0.07;
      strip(x0 - 0.01, x1 + 0.01, y1 - 0.01, y1 + 0.02, z0 - 0.01, z0 + t);
      strip(x0 - 0.01, x1 + 0.01, y1 - 0.01, y1 + 0.02, z1 - t, z1 + 0.01);
      strip(x0 - 0.01, x0 + t, y1 - 0.01, y1 + 0.02, z0, z1);
      strip(x1 - t, x1 + 0.01, y1 - 0.01, y1 + 0.02, z0, z1);
    }

    // Outer walls
    addBox(-17, -15, 0, 7, -35, 35, 'wall');
    addBox(15, 17, 0, 7, -35, 35, 'wall');
    addBox(-17, 17, 0, 6, -36, -34, 'wallBack');
    addBox(-17, 17, 0, 6, 34, 36, 'wallBack');
    contactShadow(-15, -15, -34, 34, 0.9); contactShadow(15, 15, -34, 34, 0.9);
    contactShadow(-15, 15, -34, -34, 0.9); contactShadow(-15, 15, 34, 34, 0.9);
    strip(-15.02, -14.96, 2.55, 2.65, -34, 34); strip(14.96, 15.02, 2.55, 2.65, -34, 34);
    strip(-15.02, -14.96, 0.02, 0.1, -34, 34); strip(14.96, 15.02, 0.02, 0.1, -34, 34);
    strip(-15, 15, 2.15, 2.25, -34.02, -33.96); strip(-15, 15, 2.15, 2.25, 33.96, 34.02);
    strip(-17, -15, 6.98, 7.05, -35, 35); strip(15, 17, 6.98, 7.05, -35, 35);

    // Distant backdrop blocks (outside the arena, purely visual)
    const farMat = pbr ? new THREE.MeshStandardMaterial({ color: 0x55707f, roughness: 0.95, envMapIntensity: 0.1 }) : new THREE.MeshLambertMaterial({ color: 0x7a95a5 });
    const farMat2 = pbr ? new THREE.MeshStandardMaterial({ color: 0x6b8696, roughness: 0.95, envMapIntensity: 0.1 }) : new THREE.MeshLambertMaterial({ color: 0x9bb2be });
    [[-60, -25, 14, -80, -50], [20, 55, 18, -90, -55], [-55, -20, 16, 50, 85], [25, 60, 12, 52, 80], [-70, -40, 22, -20, 20], [40, 70, 20, -25, 25],
      [-95, -70, 34, -60, -20], [70, 100, 28, 20, 60], [-30, 10, 26, -130, -110], [-10, 30, 30, 110, 130], [80, 110, 40, -80, -40], [-110, -85, 24, 30, 70]].forEach((b, i) => {
      const g = new THREE.BoxGeometry(b[1] - b[0], b[2], b[4] - b[3]);
      g.translate((b[0] + b[1]) / 2, b[2] / 2, (b[3] + b[4]) / 2);
      farGeos[i % 2].push(g);
    });

    CENTER_BOXES.concat(SIDE_A.boxes, SIDE_A.boxes.map(mirrorBox)).forEach(b => {
      addBox(b[0], b[1], b[2], b[3], b[4], b[5], b[6]);
      if (b[7]) topStrips(b);
    });

    SIDE_A.ramps.concat(SIDE_A.ramps.map(mirrorRamp)).forEach(r => {
      const [x0, x1, zLow, zHigh, h] = r;
      const m = new THREE.Mesh(wedgeGeometry(x0, x1, zLow, zHigh, h), [MATS.ramp, MATS.rampSide]);
      m.castShadow = shadows; m.receiveShadow = shadows;
      scene.add(m); meshes.push(m);
      solids.push({ type: 'ramp', x0, x1, z0: Math.min(zLow, zHigh), z1: Math.max(zLow, zHigh), zLow, zHigh, h, y0: 0, y1: h });
    });

    strip(-3.5, 3.5, 0.005, 0.02, -11.1, -11.0); strip(-3.5, 3.5, 0.005, 0.02, 11.0, 11.1);
    strip(-2, 2, 0.005, 0.02, -29.1, -29.0); strip(-2, 2, 0.005, 0.02, 29.0, 29.1);

    // build the merged meshes
    for (const kind in geoByKind) {
      const m = new THREE.Mesh(mergeGeos(geoByKind[kind]), MATS[kind]);
      m.castShadow = shadows; m.receiveShadow = shadows;
      scene.add(m); meshes.push(m);
    }
    const stripMesh = new THREE.Mesh(mergeGeos(stripGeos), stripMat); scene.add(stripMesh);
    const shadowMesh = new THREE.Mesh(mergeGeos(shadowGeos), softMat); shadowMesh.renderOrder = 1; scene.add(shadowMesh);
    scene.add(new THREE.Mesh(mergeGeos(farGeos[0]), farMat2), new THREE.Mesh(mergeGeos(farGeos[1]), farMat));
    return { meshes, solids };
  };

  // ---------- Physics ----------
  const STEP = 0.55, GRAVITY = 20;
  D.PHYS = { STEP, GRAVITY };

  function solidTop(s, x, z) {
    if (s.type === 'box') return s.y1;
    const t = D.clamp((D.clamp(z, s.z0, s.z1) - s.zLow) / (s.zHigh - s.zLow), 0, 1);
    return s.h * t;
  }
  function overlapXZ(s, x, z, r) { return x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1; }

  D.groundAt = function (solids, x, z, r, maxY) {
    let g = 0;
    for (const s of solids) {
      if (!overlapXZ(s, x, z, r)) continue;
      const top = solidTop(s, x, z);
      if (top <= maxY && top > g) g = top;
    }
    return g;
  };

  function blockedBy(solids, x, z, r, feet, height) {
    for (const s of solids) {
      if (!overlapXZ(s, x, z, r)) continue;
      const top = solidTop(s, x, z);
      if (top > feet + STEP && s.y0 < feet + height - 0.05) return s;
    }
    return null;
  }

  D.blockedAt = blockedBy;

  // body: {pos:Vector3 (feet), vel:Vector3, radius, height, onGround}
  D.moveBody = function (solids, b, dt) {
    const r = b.radius;
    let landed = false;
    // X axis
    let nx = b.pos.x + b.vel.x * dt;
    let s = blockedBy(solids, nx, b.pos.z, r, b.pos.y, b.height);
    if (s) {
      if (s.type === 'box') nx = b.vel.x > 0 ? Math.min(nx, s.x0 - r - 0.001) : Math.max(nx, s.x1 + r + 0.001);
      else nx = b.pos.x;
      if (blockedBy(solids, nx, b.pos.z, r, b.pos.y, b.height)) nx = b.pos.x;
      b.vel.x = 0;
    }
    b.pos.x = nx;
    // Z axis
    let nz = b.pos.z + b.vel.z * dt;
    s = blockedBy(solids, b.pos.x, nz, r, b.pos.y, b.height);
    if (s) {
      if (s.type === 'box') nz = b.vel.z > 0 ? Math.min(nz, s.z0 - r - 0.001) : Math.max(nz, s.z1 + r + 0.001);
      else nz = b.pos.z;
      if (blockedBy(solids, b.pos.x, nz, r, b.pos.y, b.height)) nz = b.pos.z;
      b.vel.z = 0;
    }
    b.pos.z = nz;
    // Vertical
    b.vel.y -= GRAVITY * dt;
    let ny = b.pos.y + b.vel.y * dt;
    const ground = D.groundAt(solids, b.pos.x, b.pos.z, r * 0.8, b.pos.y + STEP);
    if (b.onGround && b.vel.y <= 0 && ny - ground < 0.4) ny = ground; // stick to slopes / steps
    if (ny <= ground) {
      if (!b.onGround && b.vel.y < -4) landed = true;
      ny = ground; b.vel.y = 0; b.onGround = true;
    } else b.onGround = false;
    // ceilings (box undersides)
    if (b.vel.y > 0) {
      for (const so of solids) {
        if (so.type !== 'box' || !overlapXZ(so, b.pos.x, b.pos.z, r)) continue;
        if (so.y0 >= b.pos.y + b.height - 0.01 && ny + b.height > so.y0) { ny = so.y0 - b.height; b.vel.y = 0; }
      }
    }
    b.pos.y = ny;
    return landed;
  };
})(window.D);
