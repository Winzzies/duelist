// Input: rebindable keyboard/mouse plus on-screen touch controls for tablets and phones.
(function (D) {
  const I = {
    down: Object.create(null),
    pressed: new Set(),
    mouseDX: 0, mouseDY: 0,
    enabled: false,          // game is capturing input
    capture: null,           // function(code) while rebinding
    touch: { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, btn: Object.create(null), btnPressed: new Set() },
    usingTouch: false
  };

  const TOUCH_ACTION = { fire: 'fire', fire2: 'fire', scope: 'scope', jump: 'jump', crouch: 'crouch', reload: 'reload', swap: 'lastWeapon', inspect: 'inspect' };

  I.is = function (action) {
    const b = D.settings.binds[action] || [];
    for (const c of b) if (c && I.down[c]) return true;
    for (const k in TOUCH_ACTION) if (TOUCH_ACTION[k] === action && I.touch.btn[k]) return true;
    return false;
  };
  I.just = function (action) {
    const b = D.settings.binds[action] || [];
    for (const c of b) if (c && I.pressed.has(c)) return true;
    for (const k in TOUCH_ACTION) if (TOUCH_ACTION[k] === action && I.touch.btnPressed.has(k)) return true;
    return false;
  };
  I.endFrame = function () {
    I.pressed.clear(); I.touch.btnPressed.clear();
    I.mouseDX = I.mouseDY = 0; I.touch.lookDX = I.touch.lookDY = 0;
  };
  I.releaseAll = function () {
    for (const k in I.down) I.down[k] = false;
    for (const k in I.touch.btn) I.touch.btn[k] = false;
    I.touch.moveX = I.touch.moveY = 0;
  };

  function press(code) {
    if (I.capture) { const f = I.capture; I.capture = null; f(code); return true; }
    if (!I.down[code]) I.pressed.add(code);
    I.down[code] = true;
    return false;
  }

  window.addEventListener('keydown', e => {
    if (I.capture) { e.preventDefault(); if (e.code === 'Escape') { I.capture(null); I.capture = null; } else press(e.code); return; }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (I.enabled) {
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || (e.ctrlKey && e.code !== 'KeyC' && e.code !== 'KeyV')) e.preventDefault();
    }
    press(e.code);
  });
  window.addEventListener('keyup', e => { I.down[e.code] = false; });
  window.addEventListener('blur', () => I.releaseAll());
  window.addEventListener('mousedown', e => {
    if (I.capture) { e.preventDefault(); press('Mouse' + e.button); return; }
    if (!I.enabled) return;
    press('Mouse' + e.button);
  });
  window.addEventListener('mouseup', e => { I.down['Mouse' + e.button] = false; });
  // wheel: ignore tiny trackpad scrolls and repeats so a weapon is not switched by accident
  let lastWheel = 0, wheelAcc = 0;
  window.addEventListener('wheel', e => {
    const code = e.deltaY < 0 ? 'WheelUp' : 'WheelDown';
    if (I.capture) { e.preventDefault(); press(code); return; }
    if (!I.enabled) return;
    e.preventDefault();
    const now = performance.now();
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) < 40 || now - lastWheel < 250) return;
    wheelAcc = 0; lastWheel = now;
    I.pressed.add(code);
  }, { passive: false });
  window.addEventListener('contextmenu', e => { if (I.enabled || I.capture) e.preventDefault(); });
  document.addEventListener('mousemove', e => {
    if (!I.enabled || (!document.pointerLockElement && !I.noLock)) return;
    // ignore rare giant spikes some browsers produce when locking
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
    I.mouseDX += e.movementX; I.mouseDY += e.movementY;
  });

  // ---------- Touch controls ----------
  const ICONS = {
    fire: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6" stroke="currentColor" stroke-width="2"/></svg>',
    scope: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>',
    jump: '<svg viewBox="0 0 24 24"><path d="M12 4l7 8h-4v8H9v-8H5z" fill="currentColor"/></svg>',
    crouch: '<svg viewBox="0 0 24 24"><path d="M12 20l-7-8h4V4h6v8h4z" fill="currentColor"/></svg>',
    reload: '<svg viewBox="0 0 24 24"><path d="M19 8a8 8 0 1 0 1 6" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M20 3v6h-6z" fill="currentColor"/></svg>',
    swap: '<svg viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
    inspect: '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>'
  };
  ICONS.fire2 = ICONS.fire;
  const LABELS = { fire: 'Fire', fire2: 'Fire', scope: 'Scope', jump: 'Jump', crouch: 'Crouch', reload: 'Reload', swap: 'Swap', inspect: 'Inspect' };

  const T = { layer: null, buttons: {}, touches: new Map(), joy: null, edit: false, selected: null };
  D.Touch = T;

  T.build = function (layer) {
    T.layer = layer;
    layer.innerHTML = '<div class="joy" id="joy"><div class="joy-knob"></div></div>';
    T.joyEl = layer.querySelector('#joy'); T.knob = T.joyEl.firstChild;
    for (const k of Object.keys(D.DEFAULT_TOUCH_LAYOUT)) {
      const b = document.createElement('div');
      b.className = 'tbtn tbtn-' + k; b.dataset.k = k;
      b.innerHTML = ICONS[k] + '<span>' + LABELS[k] + '</span>';
      layer.appendChild(b); T.buttons[k] = b;
    }
    T.applyLayout();
    layer.addEventListener('touchstart', onStart, { passive: false });
    layer.addEventListener('touchmove', onMove, { passive: false });
    layer.addEventListener('touchend', onEnd, { passive: false });
    layer.addEventListener('touchcancel', onEnd, { passive: false });
  };

  T.applyLayout = function () {
    const ts = D.settings.touch;
    for (const k in T.buttons) {
      const L = ts.layout[k] || D.DEFAULT_TOUCH_LAYOUT[k];
      const b = T.buttons[k];
      const size = 64 * L.s * ts.buttonScale;
      b.style.width = b.style.height = size + 'px'; b.style.setProperty('--sz', size + 'px');
      b.style.left = 'calc(' + (L.x * 100) + '% - ' + size / 2 + 'px)';
      b.style.top = 'calc(' + (L.y * 100) + '% - ' + size / 2 + 'px)';
      b.style.opacity = T.edit ? 0.9 : ts.opacity;
      b.hidden = (k === 'fire2' && !ts.leftFire);
      b.classList.toggle('sel', T.edit && T.selected === k);
    }
  };

  function onStart(e) {
    e.preventDefault();
    D.sfx.init();
    I.usingTouch = true;
    const W = window.innerWidth;
    for (const t of e.changedTouches) {
      const el = document.elementFromPoint(t.clientX, t.clientY);
      const btn = el && el.closest && el.closest('.tbtn');
      if (btn && T.layer.contains(btn)) {
        const k = btn.dataset.k;
        if (T.edit) {
          T.selected = k; T.applyLayout();
          T.touches.set(t.identifier, { kind: 'drag', k, x: t.clientX, y: t.clientY });
          if (T.onSelect) T.onSelect(k);
          continue;
        }
        T.touches.set(t.identifier, { kind: 'btn', k, x: t.clientX, y: t.clientY });
        if (!I.touch.btn[k]) I.touch.btnPressed.add(k);
        I.touch.btn[k] = true; btn.classList.add('on');
        continue;
      }
      if (T.edit) continue;
      if (t.clientX < W * 0.42 && !T.joy) {
        T.joy = { id: t.identifier, ox: t.clientX, oy: t.clientY };
        T.touches.set(t.identifier, { kind: 'joy' });
        T.joyEl.style.left = (t.clientX - 60) + 'px'; T.joyEl.style.top = (t.clientY - 60) + 'px';
        T.joyEl.classList.add('on'); T.knob.style.transform = 'translate(0px,0px)';
      } else {
        T.touches.set(t.identifier, { kind: 'look', x: t.clientX, y: t.clientY });
      }
    }
  }
  function onMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const st = T.touches.get(t.identifier);
      if (!st) continue;
      if (st.kind === 'joy') {
        let dx = t.clientX - T.joy.ox, dy = t.clientY - T.joy.oy;
        const len = Math.hypot(dx, dy), max = 55;
        if (len > max) { dx = dx / len * max; dy = dy / len * max; }
        I.touch.moveX = dx / max; I.touch.moveY = dy / max;
        T.knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      } else if (st.kind === 'look' || (st.kind === 'btn' && (st.k === 'fire' || st.k === 'fire2' || st.k === 'scope'))) {
        I.touch.lookDX += t.clientX - st.x; I.touch.lookDY += t.clientY - st.y;
        st.x = t.clientX; st.y = t.clientY;
      } else if (st.kind === 'drag') {
        const L = D.settings.touch.layout[st.k];
        L.x = D.clamp(t.clientX / window.innerWidth, 0.03, 0.97);
        L.y = D.clamp(t.clientY / window.innerHeight, 0.05, 0.95);
        T.applyLayout();
      }
    }
  }
  function onEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const st = T.touches.get(t.identifier);
      if (!st) continue;
      T.touches.delete(t.identifier);
      if (st.kind === 'joy') {
        T.joy = null; I.touch.moveX = I.touch.moveY = 0; T.joyEl.classList.remove('on');
      } else if (st.kind === 'btn') {
        I.touch.btn[st.k] = false; T.buttons[st.k].classList.remove('on');
      } else if (st.kind === 'drag') D.save();
    }
  }

  // Mouse dragging for layout editing on desktop (so it can be tested without a tablet)
  document.addEventListener('mousedown', e => {
    if (!T.edit) return;
    const btn = e.target.closest && e.target.closest('.tbtn');
    if (!btn) return;
    const k = btn.dataset.k; T.selected = k; T.applyLayout(); if (T.onSelect) T.onSelect(k);
    const mv = ev => {
      const L = D.settings.touch.layout[k];
      L.x = D.clamp(ev.clientX / window.innerWidth, 0.03, 0.97); L.y = D.clamp(ev.clientY / window.innerHeight, 0.05, 0.95);
      T.applyLayout();
    };
    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); D.save(); };
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
  });

  D.Input = I;
})(window.D);
