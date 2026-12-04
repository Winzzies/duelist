// UI: menu panels, settings (controls / crosshair / touch / video), HUD, roulette, results.
(function (D) {
  const $ = s => document.querySelector(s);
  const UI = {};
  D.UI = UI;

  // ---------- Weapon silhouettes ----------
  const SHAPES = {
    ak: [[2, 15, 24, 8], [24, 12, 40, 9], [64, 13, 20, 6], [84, 14, 30, 3], [108, 10, 3, 4], [56, 20, 8, 14, 20], [30, 20, 7, 11, -15]],
    m4: [[2, 13, 20, 10], [20, 15, 8, 5], [28, 11, 34, 10], [36, 6, 18, 4], [62, 12, 22, 8], [84, 14, 32, 4], [52, 21, 7, 13], [30, 21, 7, 11, -15]],
    awp: [[2, 12, 26, 12], [28, 12, 40, 9], [68, 14, 48, 3], [34, 4, 30, 6], [50, 21, 8, 8], [30, 20, 7, 10, -15]],
    knife: [[14, 15, 28, 7], [42, 11, 4, 15]]
  };
  UI.weaponSVG = function (id, fill, stroke) {
    const rects = SHAPES[id].map(r => {
      const tr = r[4] ? ' transform="rotate(' + r[4] + ' ' + (r[0] + r[2] / 2) + ' ' + (r[1] + r[3] / 2) + ')"' : '';
      return '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" rx="1"' + tr + '/>';
    }).join('');
    const blade = id === 'knife' ? '<path d="M46 13 L104 15 Q112 18 104 22 L46 22 Z"/>' : '';
    return '<svg viewBox="0 0 120 36" fill="' + (fill || 'currentColor') + '" stroke="' + (stroke || 'none') + '" stroke-width="1.4" stroke-linejoin="round">' + rects + blade + '</svg>';
  };

  // ---------- Profile ----------
  UI.renderProfile = function () {
    const p = D.profile, li = D.levelInfo(p.xp);
    $('#pAvatar').innerHTML = D.avatarHTML(p.avatar, p.name, 'big');
    $('#pName').textContent = p.name;
    $('#pLevel').textContent = 'Level ' + li.level + ' · ' + li.cur + ' / ' + li.need + ' XP';
    $('#pXp').style.width = (li.cur / li.need * 100) + '%';
    $('#pRating').textContent = p.rating;
    $('#pWin').textContent = p.matches ? Math.round(p.wins / p.matches * 100) + '%' : '—';
    $('#pGold').textContent = p.gold + ' G';
    $('#pStreak').innerHTML = p.streak.length ? '<span style="color:var(--mute);font-family:Inter;margin-right:6px">Last:</span>' + p.streak.map(s => '<span class="' + (s === 'W' ? 'w' : 'l') + '">' + s + '</span>').join('') : '';
  };

  // ---------- Menu panels ----------
  let curPanel = 'bots';
  let botDiff = 'normal', botRounds = 5;
  UI.showPanel = function (name) {
    curPanel = name;
    document.querySelectorAll('.mbtn').forEach(b => b.classList.toggle('on', b.dataset.panel === name));
    const el = $('#panel');
    if (name === 'bots') el.innerHTML = botsPanel();
    else if (name === 'online') el.innerHTML = onlinePanel();
    else if (name === 'locker') el.innerHTML = lockerPanel();
    else if (name === 'settings') el.innerHTML = settingsShell();
    bindPanel(name);
  };

  function botsPanel() {
    const bars = { easy: 1, normal: 2, hard: 3, insane: 4 };
    return '<h2>Play vs bots</h2><p class="sub">Same rules as ranked: random weapon roulette, first to ' + botRounds + ' rounds. Bots strafe, peek and react like real players.</p>' +
      '<div class="diffs">' + Object.keys(D.BOT_DIFF).map(k => {
        const d = D.BOT_DIFF[k];
        return '<button class="diff' + (k === botDiff ? ' on' : '') + '" data-diff="' + k + '"><b>' + d.label + '</b><span>Bot rating ' + d.rating + '</span><i>' + [1, 2, 3, 4].map(i => '<em class="' + (i <= bars[k] ? 'f' : '') + '"></em>').join('') + '</i></button>';
      }).join('') + '</div>' +
      '<div class="row"><span style="color:var(--mute)">Rounds to win</span><div class="seg" id="roundsSeg">' + [3, 5, 7].map(n => '<button data-r="' + n + '" class="' + (n === botRounds ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
      '<div class="row"><button class="go" id="startBots">Start duel</button></div>';
  }
  function onlinePanel() {
    if (window.claude && D.P2P && !D.P2P.available) {
      const d = D.P2P.diag, st = D.P2P.permState;
      let msg = 'Connecting to online play…', act = '';
      if (d !== 'starting') {
        if (st === 'prompt') { msg = 'Online play needs your permission on this page.'; act = '<button class="go" id="p2pAllow">Allow online play</button>'; }
        else if (st === 'denied') { msg = 'Online play was turned off for this page.'; act = '<button class="go" id="p2pAllow">Open permissions</button>'; }
        else if (st === 'granted') { msg = 'Online play is allowed but did not connect. Reload the page.'; act = '<button class="go" id="p2pReload">Reload page</button>'; }
        else { msg = 'Online play is not available in this view. Open the page while signed in to Claude (not through a public link).'; }
      }
      return '<h2>Play online</h2><p class="sub">Ranked 1v1 against anyone who has this page open right now.</p>' +
        '<div class="status" id="netStatus">' + (d === 'starting' ? '<span class="spin"></span>' : '') + '<span>' + D.esc(msg) + '</span></div>' +
        '<div class="row">' + act + '</div><p class="sub" style="margin-top:10px">Status code: ' + D.esc(d + (st ? '/' + st : '')) + '</p>';
    }
    if (D.P2P && D.P2P.available) {
      return '<h2>Play online</h2><p class="sub">Ranked 1v1 against anyone who has this page open right now. To duel a friend, share this page with them (Share menu); they open it while signed in to Claude.</p>' +
        '<div class="row" style="margin-top:0"><button class="go" id="qm">Quick match</button><button class="go ghost" id="mkroom">Create private room</button></div>' +
        '<div class="row"><input class="inp code" id="codeIn" maxlength="5" placeholder="CODE" autocomplete="off"><button class="go ghost" id="joinroom">Join room</button></div>' +
        '<div class="status" id="netStatus">Ready</div><p class="sub" id="lobbyCount" style="margin-top:10px"></p>';
    }
    return '<h2>Play online</h2><p class="sub">Ranked 1v1 against real players. Your rating moves with every match.</p>' +
      '<div class="row" style="margin-top:0"><button class="go" id="qm">Quick match</button><button class="go ghost" id="mkroom">Create private room</button></div>' +
      '<div class="row"><input class="inp code" id="codeIn" maxlength="5" placeholder="CODE" autocomplete="off"><button class="go ghost" id="joinroom">Join room</button></div>' +
      '<div class="status" id="netStatus">Not connected</div>' +
      '<details><summary>Server address</summary><div class="row"><input class="inp" style="flex:1" id="srvIn" placeholder="' + D.esc(D.Net.defaultUrl()) + '" value="' + D.esc(D.settings.serverUrl) + '"><button class="go ghost" id="srvSave">Save</button></div>' +
      '<p style="font-size:13px">Leave empty when the game is opened from the Duelist server itself. Otherwise paste the address of your deployed server (for example <code>my-duelist.onrender.com</code>).</p></details>';
  }
  function lockerPanel() {
    const p = D.profile;
    return '<h2>Locker</h2><p class="sub">Skins apply to every weapon you hold. Win matches for gold and random drops.</p><div class="skins">' +
      D.SKINS.map(s => {
        const own = p.skins.includes(s.id), eq = p.skin === s.id;
        const act = eq ? 'Equipped' : own ? 'Equip' : s.price + ' G';
        return '<button class="skin' + (eq ? ' eq' : '') + (own ? '' : ' locked') + '" data-skin="' + s.id + '"><canvas data-sk="' + s.id + '" width="256" height="64"></canvas><b>' + s.name + '</b><span>' + act + '</span></button>';
      }).join('') + '</div>';
  }

  let setTab = 'controls';
  function settingsShell() {
    const tabs = [['controls', 'Controls'], ['crosshair', 'Crosshair'], ['touch', 'Touch'], ['video', 'Video & audio']];
    return '<h2>Settings</h2><div class="tabs">' + tabs.map(t => '<button data-tab="' + t[0] + '" class="' + (t[0] === setTab ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><div id="setBody"></div>';
  }

  function slider(id, label, min, max, step, val, fmt) {
    return '<label for="' + id + '">' + label + '</label><div class="ctl"><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><output id="' + id + 'O">' + (fmt ? fmt(val) : val) + '</output></div>';
  }
  function toggle(id, label, on) {
    return '<label>' + label + '</label><div class="ctl"><button class="tog' + (on ? ' on' : '') + '" id="' + id + '" aria-pressed="' + on + '"></button></div>';
  }

  function renderSettings() {
    const s = D.settings, b = $('#setBody');
    if (!b) return;
    if (setTab === 'controls') {
      b.innerHTML = '<div class="set">' +
        slider('sSens', 'Mouse sensitivity', 0.1, 5, 0.05, s.sens, v => (+v).toFixed(2)) +
        slider('sScope', 'Scoped sensitivity', 0.2, 2, 0.05, s.scopeSens, v => (+v).toFixed(2)) +
        toggle('sInv', 'Invert vertical look', s.invertY) +
        '</div><h3 style="font:16px Russo One;margin:18px 0 8px">Key bindings</h3><p class="sub" style="margin-top:-4px">Click a slot, then press a key or mouse button. Esc cancels.</p>' +
        '<div class="binds"><span class="h">Action</span><span class="h">Primary</span><span class="h">Alternate</span>' +
        Object.keys(D.ACTION_LABELS).map(a => '<span>' + D.ACTION_LABELS[a] + '</span>' + [0, 1].map(i => '<button class="kb" data-act="' + a + '" data-i="' + i + '">' + D.keyLabel(s.binds[a][i]) + '</button>').join('')).join('') +
        '</div><div class="row"><button class="go ghost" id="resetBinds">Reset to defaults</button></div>';
    } else if (setTab === 'crosshair') {
      const c = s.crosshair;
      b.innerHTML = '<div class="chprev"><canvas id="chPrev"></canvas></div><div class="set">' +
        '<label>Style</label><div class="styles" id="chStyles">' + [['cross', 'Classic'], ['plus', 'Plus'], ['circle', 'Circle'], ['dot', 'Dot']].map(x => '<button data-st="' + x[0] + '" class="' + (c.style === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
        '<label for="chColor">Colour</label><div class="ctl"><input type="color" id="chColor" value="' + c.color + '"><div class="presets">' + ['#3dff7a', '#ffffff', '#ffd21f', '#00e5ff', '#ff3df2', '#ff3b3b'].map(col => '<button data-col="' + col + '" style="background:' + col + '" aria-label="' + col + '"></button>').join('') + '</div></div>' +
        slider('chSize', 'Length', 1, 20, 1, c.size) +
        slider('chThick', 'Thickness', 1, 6, 0.5, c.thickness) +
        slider('chGap', 'Gap', -2, 15, 1, c.gap) +
        slider('chOp', 'Opacity', 0.2, 1, 0.05, c.opacity, v => Math.round(v * 100) + '%') +
        toggle('chOutline', 'Outline', c.outline) + toggle('chDot', 'Centre dot', c.dot) + toggle('chT', 'T-shape (no top line)', c.tStyle) + toggle('chDyn', 'Dynamic (opens when moving/spraying)', c.dynamic) +
        '</div><div class="row"><button class="go ghost" id="chReset">Reset crosshair</button></div>';
      drawPreview();
    } else if (setTab === 'touch') {
      const t = s.touch;
      b.innerHTML = '<div class="set">' +
        '<label>Touch controls</label><div class="seg" id="tMode">' + [['auto', 'Auto'], ['on', 'Always'], ['off', 'Off']].map(x => '<button data-m="' + x[0] + '" class="' + ((t.mode || 'auto') === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
        slider('tSens', 'Look sensitivity', 0.2, 3, 0.05, t.lookSens, v => (+v).toFixed(2)) +
        slider('tScale', 'Button size', 0.6, 1.6, 0.05, t.buttonScale, v => Math.round(v * 100) + '%') +
        slider('tOp', 'Button opacity', 0.2, 1, 0.05, t.opacity, v => Math.round(v * 100) + '%') +
        toggle('tLeft', 'Second fire button on the left', t.leftFire) +
        '</div><p class="sub" style="margin-top:14px">Drag on the empty right side of the screen to aim. Dragging on the fire or scope button aims too, so you can shoot and track at once. The joystick appears wherever your left thumb lands.</p>' +
        '<div class="row"><button class="go" id="tEdit">Edit button layout</button><button class="go ghost" id="tReset">Reset layout</button></div>';
    } else {
      b.innerHTML = '<div class="set">' +
        slider('vFov', 'Field of view', 70, 120, 1, s.fov, v => v + '°') +
        '<label>Graphics quality</label><div class="seg" id="vQ">' + [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']].map(x => '<button data-q="' + x[0] + '" class="' + (s.quality === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
        '<label>Aspect ratio</label><div class="seg" id="vAsp">' + [['4:3', '4:3 stretched'], ['16:10', '16:10 stretched'], ['5:4', '5:4 stretched'], ['native', 'Native']].map(x => '<button data-a="' + x[0] + '" class="' + ((s.aspect || '4:3') === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
        '<label>Weapon hand</label><div class="seg" id="vHand">' + [['left', 'Left'], ['right', 'Right']].map(x => '<button data-h="' + x[0] + '" class="' + ((s.hand || 'left') === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
        slider('vVol', 'Master volume', 0, 1, 0.05, s.volume, v => Math.round(v * 100) + '%') +
        toggle('vFps', 'Show FPS and ping', s.showFps) +
        '</div><p class="sub" style="margin-top:14px">Quality changes shadows and resolution and applies on the next match.</p>';
    }
    bindSettings();
  }

  function onRange(id, fn) {
    const el = $('#' + id); if (!el) return;
    el.addEventListener('input', () => {
      const v = parseFloat(el.value); fn(v);
      const o = $('#' + id + 'O'); if (o) o.textContent = el.closest('.ctl').querySelector('output').dataset.fmt ? '' : o.textContent;
      D.save();
    });
  }
  function onToggle(id, fn) {
    const el = $('#' + id); if (!el) return;
    el.addEventListener('click', () => { const on = !el.classList.contains('on'); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); fn(on); D.save(); D.sfx.click(); });
  }
  function rangeOut(id, fmt) { const el = $('#' + id); if (el) el.addEventListener('input', () => { $('#' + id + 'O').textContent = fmt ? fmt(+el.value) : el.value; }); }

  function bindSettings() {
    const s = D.settings;
    if (setTab === 'controls') {
      rangeOut('sSens', v => v.toFixed(2)); rangeOut('sScope', v => v.toFixed(2));
      onRange('sSens', v => s.sens = v); onRange('sScope', v => s.scopeSens = v);
      onToggle('sInv', v => s.invertY = v);
      document.querySelectorAll('.kb').forEach(btn => btn.addEventListener('click', ev => {
        ev.stopPropagation();
        document.querySelectorAll('.kb.wait').forEach(x => { x.classList.remove('wait'); });
        btn.classList.add('wait'); btn.textContent = 'Press…';
        setTimeout(() => {
          D.Input.capture = code => {
            const a = btn.dataset.act, i = +btn.dataset.i;
            if (code) {
              // remove this code from any other action to avoid conflicts
              for (const k in s.binds) for (let j = 0; j < 2; j++) if (s.binds[k][j] === code) s.binds[k][j] = '';
              s.binds[a][i] = code; D.save();
            }
            renderSettings(); UI.updateHints();
          };
        }, 0);
      }));
      $('#resetBinds').onclick = () => { s.binds = JSON.parse(JSON.stringify(D.DEFAULT_BINDS)); D.save(); renderSettings(); UI.updateHints(); };
    } else if (setTab === 'crosshair') {
      const c = s.crosshair;
      const upd = () => { D.save(); drawPreview(); };
      document.querySelectorAll('#chStyles button').forEach(b => b.onclick = () => { c.style = b.dataset.st; document.querySelectorAll('#chStyles button').forEach(x => x.classList.toggle('on', x === b)); upd(); });
      $('#chColor').oninput = e => { c.color = e.target.value; upd(); };
      document.querySelectorAll('.presets button').forEach(b => b.onclick = () => { c.color = b.dataset.col; $('#chColor').value = c.color; upd(); });
      [['chSize', 'size'], ['chThick', 'thickness'], ['chGap', 'gap'], ['chOp', 'opacity']].forEach(([id, k]) => {
        rangeOut(id, k === 'opacity' ? v => Math.round(v * 100) + '%' : null);
        $('#' + id).addEventListener('input', e => { c[k] = parseFloat(e.target.value); upd(); });
      });
      onToggle('chOutline', v => { c.outline = v; drawPreview(); });
      onToggle('chDot', v => { c.dot = v; drawPreview(); });
      onToggle('chT', v => { c.tStyle = v; drawPreview(); });
      onToggle('chDyn', v => { c.dynamic = v; drawPreview(); });
      $('#chReset').onclick = () => { s.crosshair = JSON.parse(JSON.stringify(D.DEFAULT_SETTINGS.crosshair)); D.save(); renderSettings(); };
    } else if (setTab === 'touch') {
      const t = s.touch;
      document.querySelectorAll('#tMode button').forEach(b => b.onclick = () => { t.mode = b.dataset.m; D.save(); renderSettings(); });
      rangeOut('tSens', v => v.toFixed(2)); rangeOut('tScale', v => Math.round(v * 100) + '%'); rangeOut('tOp', v => Math.round(v * 100) + '%');
      onRange('tSens', v => t.lookSens = v); onRange('tScale', v => { t.buttonScale = v; if (D.Touch.layer) D.Touch.applyLayout(); });
      onRange('tOp', v => { t.opacity = v; if (D.Touch.layer) D.Touch.applyLayout(); });
      onToggle('tLeft', v => { t.leftFire = v; if (D.Touch.layer) D.Touch.applyLayout(); });
      $('#tEdit').onclick = UI.openTouchEditor;
      $('#tReset').onclick = () => { t.layout = JSON.parse(JSON.stringify(D.DEFAULT_TOUCH_LAYOUT)); D.save(); if (D.Touch.layer) D.Touch.applyLayout(); D.sfx.click(); };
    } else {
      rangeOut('vFov', v => v + '°'); rangeOut('vVol', v => Math.round(v * 100) + '%');
      onRange('vFov', v => { s.fov = v; if (D.Game) D.Game.onResize(); });
      onRange('vVol', v => { s.volume = v; D.sfx.setVolume(v); });
      onToggle('vFps', v => s.showFps = v);
      document.querySelectorAll('#vAsp button').forEach(b => b.onclick = () => { s.aspect = b.dataset.a; D.save(); renderSettings(); if (D.Game) D.Game.onResize(); });
      document.querySelectorAll('#vHand button').forEach(b => b.onclick = () => { s.hand = b.dataset.h; D.save(); renderSettings(); if (D.Game && D.Game.vm && D.Game.vm.current) D.Game.vm.show(D.Game.vm.current, true); });
      document.querySelectorAll('#vQ button').forEach(b => b.onclick = () => { s.quality = b.dataset.q; D.save(); renderSettings(); if (D.Game) D.Game.applyQuality(); });
    }
  }

  function drawPreview() {
    const cv = $('#chPrev'); if (!cv) return;
    const r = cv.getBoundingClientRect();
    cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio;
    const g = cv.getContext('2d'); g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    g.clearRect(0, 0, r.width, r.height);
    UI.paintCrosshair(g, r.width / 2, r.height / 2, 0, 2);
  }

  // ---------- Crosshair ----------
  UI.paintCrosshair = function (g, cx, cy, spread, scale) {
    const c = D.settings.crosshair; scale = scale || 1;
    const L = c.size * scale, T = c.thickness * scale, gap = (c.gap + (c.dynamic ? spread : 0)) * scale;
    g.globalAlpha = c.opacity;
    const rects = [];
    if (c.style === 'cross' || c.style === 'plus') {
      const gp = c.style === 'plus' ? -T / 2 : gap;
      rects.push([cx + gp + (c.style === 'plus' ? T / 2 : 0), cy - T / 2, L, T]);
      rects.push([cx - gp - L - (c.style === 'plus' ? T / 2 : 0), cy - T / 2, L, T]);
      rects.push([cx - T / 2, cy + gp + (c.style === 'plus' ? T / 2 : 0), T, L]);
      if (!c.tStyle) rects.push([cx - T / 2, cy - gp - L - (c.style === 'plus' ? T / 2 : 0), T, L]);
    }
    if (c.dot || c.style === 'dot') rects.push([cx - T / 2 - (c.style === 'dot' ? T * 0.5 : 0), cy - T / 2 - (c.style === 'dot' ? T * 0.5 : 0), T * (c.style === 'dot' ? 2 : 1), T * (c.style === 'dot' ? 2 : 1)]);
    if (c.outline) {
      g.fillStyle = 'rgba(0,0,0,0.85)';
      rects.forEach(r => g.fillRect(r[0] - scale, r[1] - scale, r[2] + 2 * scale, r[3] + 2 * scale));
    }
    if (c.style === 'circle') {
      const rad = Math.max(3, L + gap);
      if (c.outline) { g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = T + 2 * scale; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.stroke(); }
      g.strokeStyle = c.color; g.lineWidth = T; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.stroke();
    }
    g.fillStyle = c.color;
    rects.forEach(r => g.fillRect(r[0], r[1], r[2], r[3]));
    g.globalAlpha = 1;
  };
  let xhLast = '';
  UI.drawCrosshair = function (spreadPx, hidden) {
    const cv = $('#xh');
    const key = (hidden ? 'h' : Math.round(spreadPx)) + JSON.stringify(D.settings.crosshair);
    if (key === xhLast) return; xhLast = key;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== 160 * dpr) { cv.width = cv.height = 160 * dpr; cv.style.width = cv.style.height = '160px'; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, 160, 160);
    if (!hidden) UI.paintCrosshair(g, 80, 80, Math.min(40, spreadPx), 1);
  };

  // ---------- Touch layout editor ----------
  UI.openTouchEditor = function () {
    const layer = $('#touch');
    if (!D.Touch.layer) D.Touch.build(layer);
    layer.classList.remove('hidden');
    D.Touch.edit = true; D.Touch.selected = null; D.Touch.applyLayout();
    const bar = document.createElement('div'); bar.className = 'editbar';
    bar.innerHTML = '<b style="font-family:Russo One">Drag buttons to move</b><span style="color:var(--mute)" id="eSel">Select a button</span><input type="range" id="eSize" min="0.5" max="2" step="0.05" value="1" disabled><button class="go ghost" style="padding:10px 14px;min-height:0;font-size:14px" id="eReset">Reset</button><button class="go" style="padding:10px 18px;min-height:0;font-size:14px" id="eDone">Done</button>';
    document.body.appendChild(bar);
    const size = bar.querySelector('#eSize');
    D.Touch.onSelect = k => { bar.querySelector('#eSel').textContent = 'Size: ' + k; size.disabled = false; size.value = D.settings.touch.layout[k].s; };
    size.oninput = () => { const k = D.Touch.selected; if (!k) return; D.settings.touch.layout[k].s = +size.value; D.Touch.applyLayout(); D.save(); };
    bar.querySelector('#eReset').onclick = () => { D.settings.touch.layout = JSON.parse(JSON.stringify(D.DEFAULT_TOUCH_LAYOUT)); D.save(); D.Touch.applyLayout(); };
    bar.querySelector('#eDone').onclick = () => {
      D.Touch.edit = false; D.Touch.selected = null; D.Touch.onSelect = null; D.Touch.applyLayout();
      bar.remove(); if (!D.Game.active) layer.classList.add('hidden'); D.save();
    };
    $('#menu').classList.add('hidden');
    const back = () => { $('#menu').classList.remove('hidden'); };
    bar.querySelector('#eDone').addEventListener('click', () => { if (!D.Game.active) back(); });
  };

  function bindPanel(name) {
    if (name === 'bots') {
      document.querySelectorAll('.diff').forEach(b => b.onclick = () => { botDiff = b.dataset.diff; D.sfx.init(); D.sfx.click(); UI.showPanel('bots'); });
      document.querySelectorAll('#roundsSeg button').forEach(b => b.onclick = () => { botRounds = +b.dataset.r; UI.showPanel('bots'); });
      $('#startBots').onclick = () => { D.sfx.init(); D.Game.startBots(botDiff, botRounds); };
    } else if (name === 'online') {
      const st = $('#netStatus');
      const busy = (txt) => { st.className = 'status'; st.innerHTML = '<span class="spin"></span><span>' + txt + '</span>'; };
      const err = (txt) => { st.className = 'status err'; st.textContent = txt; };
      UI.netStatus = { busy, err, set: (html) => { st.className = 'status'; st.innerHTML = html; } };
      const allowBtn = $('#p2pAllow');
      if (allowBtn) allowBtn.onclick = async () => {
        const st2 = await D.P2P.allow();
        if (st2 === 'granted') { if (await D.P2P.init()) UI.showPanel('online'); else { location.reload(); } }
        else UI.showPanel('online');
      };
      const reloadBtn = $('#p2pReload');
      if (reloadBtn) reloadBtn.onclick = () => location.reload();
      if (window.claude && D.P2P && !D.P2P.available) return;
      if (D.P2P && D.P2P.available) {
        const P = D.P2P;
        const cancelBtn = () => {
          const b = document.createElement('button'); b.className = 'go ghost'; b.style.cssText = 'margin-left:auto;padding:8px 14px;min-height:0;font-size:14px'; b.textContent = 'Cancel';
          b.onclick = () => P.cancel(); st.appendChild(b);
        };
        P.onStatus = (kind, text) => {
          if (!document.querySelector('#netStatus')) return;
          if (kind === 'busy') { busy(D.esc(text)); cancelBtn(); }
          else if (kind === 'err') err(text);
          else if (kind === 'code') { UI.netStatus.set('<div><div style="color:var(--mute);font-size:13px">Share this code with your friend:</div><div class="bigcode">' + D.esc(text) + '</div><div style="font-size:13px">Waiting for them to join…</div></div>'); cancelBtn(); }
          else UI.netStatus.set(D.esc(text));
        };
        $('#qm').onclick = () => { D.sfx.init(); P.quick(); };
        $('#mkroom').onclick = () => { D.sfx.init(); P.createRoom(); };
        $('#joinroom').onclick = () => {
          const code = $('#codeIn').value.trim().toUpperCase();
          if (code.length < 4) { err('Enter the room code your friend sees.'); return; }
          D.sfx.init(); P.joinCode(code);
        };
        $('#codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinroom').click(); });
        UI.refreshOnline();
        return;
      }
      const go = async (fn) => {
        D.sfx.init();
        busy('Connecting to server…');
        try { await D.Game.connectOnline(); fn(); }
        catch (e) {
          if (window.claude && !D.settings.serverUrl) err('Online play on this page is not switched on yet. Play vs bots works now; online needs one more step from the page owner.');
          else err('Could not reach the server at ' + D.Net.normalize(D.settings.serverUrl) + '. Start it with "npm start" or set the server address below.');
        }
      };
      $('#qm').onclick = () => go(() => { busy('Searching for an opponent…'); D.Net.send({ t: 'queue' }); addCancel(); });
      $('#mkroom').onclick = () => go(() => { busy('Creating room…'); D.Net.send({ t: 'create' }); });
      $('#joinroom').onclick = () => {
        const code = $('#codeIn').value.trim().toUpperCase();
        if (code.length < 4) { err('Enter the room code your friend sees.'); return; }
        go(() => { busy('Joining room ' + D.esc(code) + '…'); D.Net.send({ t: 'join', code }); });
      };
      $('#codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinroom').click(); });
      $('#srvSave').onclick = () => { D.settings.serverUrl = $('#srvIn').value.trim(); D.save(); D.Net.close(); st.className = 'status'; st.textContent = 'Saved. Server: ' + D.Net.normalize(D.settings.serverUrl); };
      function addCancel() {
        const b = document.createElement('button'); b.className = 'go ghost'; b.style.cssText = 'margin-left:auto;padding:8px 14px;min-height:0;font-size:14px'; b.textContent = 'Cancel';
        b.onclick = () => { D.Net.send({ t: 'cancel' }); st.className = 'status'; st.textContent = 'Search cancelled'; };
        st.appendChild(b);
      }
    } else if (name === 'locker') {
      document.querySelectorAll('canvas[data-sk]').forEach(cv => {
        const tex = D.skinTexture(cv.dataset.sk); const g = cv.getContext('2d');
        g.drawImage(tex.image, 0, 0, 256, 64, 0, 0, 256, 64);
      });
      document.querySelectorAll('.skin').forEach(b => b.onclick = () => {
        const id = b.dataset.skin, sk = D.SKINS.find(s => s.id === id), p = D.profile;
        if (p.skins.includes(id)) { p.skin = id; D.sfx.select(); }
        else if (p.gold >= sk.price) { p.gold -= sk.price; p.skins.push(id); p.skin = id; D.sfx.coin(); }
        else { b.querySelector('span').textContent = 'Need ' + (sk.price - p.gold) + ' more G'; return; }
        D.save(); UI.renderProfile(); UI.showPanel('locker'); if (D.Game.vm) D.Game.vm.setSkin(p.skin);
      });
    } else if (name === 'settings') {
      document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { setTab = b.dataset.tab; UI.showPanel('settings'); });
      renderSettings();
    }
  }

  // ---------- HUD ----------
  UI.updateHints = function () {
    const k = a => D.keyLabel(D.settings.binds[a][0] || D.settings.binds[a][1]);
    $('#hints').textContent = [
      k('jump') + ' — JUMP', k('crouch') + ' — CROUCH', k('scope') + ' — SCOPE', k('primary') + ' — WEAPON',
      k('knife') + ' — KNIFE', k('inspect') + ' — INSPECT', k('reload') + ' — RELOAD', k('scoreboard') + ' — SCOREBOARD', 'ESC — MENU'
    ].join('   ·   ');
  };
  UI.setupHud = function (me, opp) {
    const li = D.levelInfo(D.profile.xp);
    $('#hAvMe').innerHTML = D.avatarHTML(D.profile.avatar, D.profile.name);
    $('#hAvMe2').innerHTML = D.avatarHTML(D.profile.avatar, D.profile.name);
    $('#hLvlMe').textContent = li.level;
    $('#hAvOpp').innerHTML = D.avatarHTML(opp.avatar, opp.name);
    $('#hLvlOpp').textContent = opp.level || '?';
    $('#feed').innerHTML = '';
    UI.updateHints();
  };
  UI.setScore = (a, b) => { $('#hScore').textContent = a + ' : ' + b; };
  UI.setTimer = (t) => {
    const txt = t == null ? '' : Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    if (txt !== lastTimerTxt) { lastTimerTxt = txt; $('#hTimer').textContent = txt; }
  };
  let lastHp = -1;
  UI.setHp = function (hp) {
    if (hp === lastHp) return; lastHp = hp;
    const el = $('#hHp');
    el.firstChild.nodeValue = Math.max(0, Math.ceil(hp));
    $('#hHpBar').style.width = Math.max(0, hp) + '%';
    el.classList.toggle('low', hp <= 30);
  };
  let lastAmmo = '';
  UI.setAmmo = function (mag, max, reloading) {
    const s = mag === Infinity ? '∞' : (reloading ? '…' : mag) + '<small> / ' + max + '</small>';
    if (s === lastAmmo) return; lastAmmo = s;
    $('#hAmmo').innerHTML = s;
  };
  let lastSlots = '';
  UI.setSlots = function (matchWpn, current) {
    const key = matchWpn + current; if (key === lastSlots) return; lastSlots = key;
    const k1 = D.keyLabel(D.settings.binds.primary[0]), k3 = D.keyLabel(D.settings.binds.knife[0]);
    $('#slots').innerHTML =
      '<div class="' + (current !== 'knife' ? 'on' : '') + '">' + k1 + ' ' + UI.weaponSVG(matchWpn, 'rgba(83,227,255,.12)', '#53e3ff') + '</div>' +
      '<div class="' + (current === 'knife' ? 'on' : '') + '">' + k3 + ' ' + UI.weaponSVG('knife', 'rgba(83,227,255,.12)', '#53e3ff') + '</div>';
  };
  UI.feed = function (killer, wpn, victim, mine, hs) {
    const f = $('#feed');
    const d = document.createElement('div');
    if (!mine) d.className = 'bad';
    d.innerHTML = '<b>' + D.esc(killer) + '</b>' + UI.weaponSVG(wpn) + (hs ? '<span style="color:var(--yel)">◉</span>' : '') + '<span>' + D.esc(victim) + '</span>';
    f.prepend(d);
    setTimeout(() => d.remove(), 6000);
  };
  let bannerT = null;
  UI.banner = function (text, cls, sub, dur) {
    const b = $('#banner');
    b.className = 'banner ' + (cls || '');
    b.innerHTML = D.esc(text) + (sub ? '<small>' + D.esc(sub) + '</small>' : '');
    void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerT);
    if (dur) bannerT = setTimeout(() => b.classList.remove('show'), dur * 1000);
  };
  UI.hideBanner = () => { $('#banner').classList.remove('show'); };
  UI.count = function (n) {
    const c = $('#count');
    c.textContent = n || '';
    c.classList.remove('pop'); void c.offsetWidth; if (n) c.classList.add('pop');
  };
  UI.hitmarker = function (hs) {
    const h = $('#hitm'); h.className = 'hitm' + (hs ? ' hs' : ''); void h.offsetWidth; h.classList.add('show');
  };
  UI.damageNumber = function (dmg, hs) {
    const el = document.createElement('div'); el.className = 'dmgnum' + (hs ? ' hs' : '');
    el.textContent = dmg; el.style.left = (50 + D.rand(-3, 3)) + '%'; el.style.top = 'calc(50% - 46px)';
    $('#hud').appendChild(el); setTimeout(() => el.remove(), 750);
  };
  UI.hurt = function (angle) {
    const v = $('#vign'); v.style.transition = 'none'; v.style.opacity = 1; void v.offsetWidth; v.style.transition = 'opacity .6s'; v.style.opacity = 0;
    const i = $('#dirind i'); i.style.transform = 'rotate(' + angle + 'rad)'; i.style.transition = 'none'; i.style.opacity = 1; void i.offsetWidth; i.style.transition = 'opacity 1.2s'; i.style.opacity = 0;
  };
  UI.scope = on => { $('#scope').classList.toggle('on', !!on); };
  let lastFpsTxt = '', lastTimerTxt = null;
  UI.fps = function (fps, ping) {
    const t = (D.settings.showFps ? 'FPS ' + fps : '') + '|' + (D.settings.showFps && ping != null ? '· PING ' + ping : '');
    if (t === lastFpsTxt) return; lastFpsTxt = t;
    const [a, b] = t.split('|');
    $('#hFps').textContent = a; $('#hPing').textContent = b;
  };

  UI.roulette = function (weapon, dur, done) {
    const r = $('#roul'), cards = $('#rcards');
    const list = RULES.MATCH_WEAPONS;
    cards.innerHTML = list.map(w => '<div class="rcard" data-w="' + w + '">' + UI.weaponSVG(w, RULES.WEAPONS[w].color) + '<b>' + RULES.WEAPONS[w].name + '</b></div>').join('');
    r.classList.remove('hidden');
    const els = [...cards.children];
    const target = list.indexOf(weapon);
    const spins = 3 * list.length + target;
    let i = 0, delay = 60;
    const total = dur * 1000 * 0.72;
    let elapsed = 0;
    function step() {
      els.forEach((e, k) => e.classList.toggle('on', k === i % list.length));
      D.sfx.tick();
      if (i >= spins) {
        els[target].classList.add('win'); D.sfx.select();
        setTimeout(() => { r.classList.add('hidden'); done && done(); }, Math.max(400, dur * 1000 - elapsed));
        return;
      }
      i++;
      const t = i / spins;
      delay = 50 + Math.pow(t, 3) * 330;
      elapsed += delay;
      setTimeout(step, Math.min(delay, Math.max(30, total / spins * 2)));
    }
    step();
  };

  UI.board = function (show, rows) {
    const b = $('#board');
    b.classList.toggle('hidden', !show);
    if (!show) return;
    b.innerHTML = '<table><thead><tr><th>Player</th><th>Rating</th><th>K</th><th>D</th><th>HS%</th><th>Dmg</th><th>Acc</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + D.avatarHTML(r.avatar, r.name) + D.esc(r.name) + '</td><td>' + r.rating + '</td><td>' + r.k + '</td><td>' + r.d + '</td><td>' + r.hs + '</td><td>' + r.dmg + '</td><td>' + r.acc + '</td></tr>').join('') + '</tbody></table>';
  };

  // ---------- Overlays ----------
  UI.overlay = function (html) {
    const o = $('#ovl');
    if (html == null) { o.classList.add('hidden'); o.innerHTML = ''; return null; }
    o.innerHTML = html; o.classList.remove('hidden');
    return o;
  };

  UI.pauseMenu = function (onResume, onSettings, onLeave, online) {
    const o = UI.overlay('<div class="pause card"><h2>Paused</h2>' + (online ? '<p class="sub" style="text-align:center;margin:-4px 0 6px">Online match keeps running</p>' : '') +
      '<button class="mbtn primary" id="pRes">Resume</button><button class="mbtn" id="pSet">Settings</button><button class="mbtn" id="pLeave">Leave match</button></div>');
    o.querySelector('#pRes').onclick = onResume;
    o.querySelector('#pSet').onclick = onSettings;
    o.querySelector('#pLeave').onclick = onLeave;
  };

  UI.inGameSettings = function (onBack) {
    const o = UI.overlay('<div class="card" style="width:min(760px,100%);max-height:92vh;overflow:auto"><div class="row" style="margin:0 0 8px;justify-content:space-between"><span></span><button class="go ghost" id="sBack" style="padding:8px 16px;min-height:0;font-size:14px">Back</button></div><div id="igs"></div></div>');
    const holder = o.querySelector('#igs');
    holder.innerHTML = settingsShell();
    const rebind = () => {
      holder.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { setTab = b.dataset.tab; holder.innerHTML = settingsShell(); rebind(); });
      renderSettings();
    };
    rebind();
    o.querySelector('#sBack').onclick = onBack;
  };

  UI.results = function (r, onDone) {
    const ratingLine = r.ratingDelta != null
      ? '<div class="big">' + r.ratingNew + '<em class="' + (r.ratingDelta >= 0 ? 'up' : 'dn') + '">' + (r.ratingDelta >= 0 ? '+' : '') + r.ratingDelta + '</em></div>'
      : '';
    const statLine = 'Score ' + r.score[0] + ' : ' + r.score[1] + ' · ' + (r.won ? 'Victory' : 'Defeat') + (r.forfeit ? ' (opponent left)' : '');
    const detail = 'Accuracy ' + r.acc + '% · Headshots ' + r.hs + ' · Damage ' + r.dmg;
    const o = UI.overlay('<div class="res"><div class="k">RATING</div><h4>' + D.esc(r.title) + '</h4><div class="line">' + statLine + '</div><div class="line">' + detail + '</div>' +
      ratingLine + '<div class="bar"><i id="rBar" style="width:' + r.xpFrom + '%"></i></div>' +
      '<div class="lv"><span class="lvl">' + r.levelNew + '</span> LEVEL ' + r.levelNew + (r.levelUp ? ' · LEVEL UP!' : '') + '</div><div class="line" style="margin-top:4px">+' + r.xpGain + ' XP</div>' +
      '<div class="acts"><button class="pri" id="rNext">NEXT</button></div></div>');
    setTimeout(() => { const b = o.querySelector('#rBar'); if (b) b.style.width = r.xpTo + '%'; }, 60);
    o.querySelector('#rNext').onclick = () => {
      D.sfx.click();
      const skin = r.drop ? D.SKINS.find(s => s.id === r.drop) : null;
      const o2 = UI.overlay('<div class="res"><div class="k">MATCH REWARD</div><h4>' + D.esc(r.title) + '</h4><div class="gbig" id="gNum">+0 G</div>' +
        '<div class="line">' + statLine + '</div><div class="line">' + detail + '</div>' +
        '<div class="drop">' + (skin ? '<b style="color:var(--grn)">DROP: ' + D.esc(skin.name) + ' skin!</b><span>Equip it in the Locker.</span>' : '<b>NO DROP THIS TIME</b><span>Drop chance this match was ' + r.dropChance + '%. Win more rounds to raise it.</span>') + '</div>' +
        '<div class="acts"><button id="rMenu">MAIN MENU</button><button class="pri" id="rAgain">PLAY AGAIN</button></div></div>');
      let g = 0; const step = Math.max(1, Math.ceil(r.gold / 25));
      const iv = setInterval(() => { g = Math.min(r.gold, g + step); const el = o2.querySelector('#gNum'); if (el) el.textContent = '+' + g + ' G'; if (g >= r.gold) { clearInterval(iv); D.sfx.coin(); } }, 40);
      o2.querySelector('#rMenu').onclick = () => { clearInterval(iv); UI.overlay(null); onDone(false); };
      o2.querySelector('#rAgain').onclick = () => { clearInterval(iv); UI.overlay(null); onDone(true); };
    };
  };

  // called when the in-page online mode becomes available or the lobby changes
  let onlineMode = null;
  UI.refreshOnline = function () {
    const p2p = !!(D.P2P && D.P2P.available);
    const key = p2p + '|' + (D.P2P ? D.P2P.diag + D.P2P.permState : '');
    if (curPanel === 'online' && onlineMode !== key && (!p2p || !document.querySelector('#netStatus .spin'))) { onlineMode = key; UI.showPanel('online'); return; }
    onlineMode = key;
    const el = document.querySelector('#lobbyCount');
    if (el && p2p) {
      const n = D.P2P.lobbyCount();
      el.textContent = n <= 1 ? 'Only you have this page open right now.' : n + ' players have this page open right now.';
    }
  };

  UI.init = function () {
    document.querySelectorAll('.mbtn[data-panel]').forEach(b => b.onclick = () => { D.sfx.init(); D.sfx.click(); UI.showPanel(b.dataset.panel); });
    $('#editName').onclick = () => {
      const span = $('#pName');
      const inp = document.createElement('input'); inp.className = 'inp'; inp.id = 'nameIn'; inp.maxLength = 16; inp.value = D.profile.name; inp.style.cssText = 'width:12em;padding:6px 10px';
      span.replaceWith(inp); inp.focus(); inp.select();
      const done = () => {
        const v = inp.value.replace(/[^\w\-. ]/g, '').trim().slice(0, 16);
        if (v) D.profile.name = v;
        D.save();
        const s = document.createElement('span'); s.id = 'pName'; inp.replaceWith(s); UI.renderProfile();
      };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
      inp.addEventListener('blur', done);
    };
    $('#pAvatar').onclick = () => { D.profile.avatar = (D.profile.avatar + 1) % D.AVATAR_COLORS.length; D.save(); UI.renderProfile(); };
    UI.renderProfile();
    UI.showPanel('bots');
  };
})(window.D);
