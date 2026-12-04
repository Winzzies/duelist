// Core: namespace, persistent storage, default settings, profile, skins.
window.D = window.D || {};
(function (D) {
  const LS_KEY = 'duelist.v1';

  D.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  D.lerp = (a, b, t) => a + (b - a) * t;
  D.rand = (a, b) => a + Math.random() * (b - a);
  D.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  D.angleDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  D.esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  D.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  D.DEFAULT_BINDS = {
    forward: ['KeyW', 'ArrowUp'],
    back: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    jump: ['Space', ''],
    crouch: ['KeyC', 'ControlLeft'],
    walk: ['ShiftLeft', ''],
    fire: ['Mouse0', ''],
    scope: ['Mouse2', ''],
    reload: ['KeyR', ''],
    primary: ['Digit1', 'WheelUp'],
    knife: ['Digit3', 'WheelDown'],
    lastWeapon: ['KeyQ', ''],
    inspect: ['KeyF', ''],
    scoreboard: ['Tab', '']
  };
  D.ACTION_LABELS = {
    forward: 'Move forward', back: 'Move back', left: 'Strafe left', right: 'Strafe right',
    jump: 'Jump', crouch: 'Crouch', walk: 'Walk (silent)', fire: 'Fire', scope: 'Scope / alt attack',
    reload: 'Reload', primary: 'Primary weapon', knife: 'Knife', lastWeapon: 'Last weapon',
    inspect: 'Inspect weapon', scoreboard: 'Scoreboard'
  };

  D.DEFAULT_TOUCH_LAYOUT = {
    fire: { x: 0.86, y: 0.62, s: 1.25 },
    fire2: { x: 0.12, y: 0.40, s: 0.85 },
    scope: { x: 0.93, y: 0.40, s: 0.9 },
    jump: { x: 0.93, y: 0.83, s: 0.95 },
    crouch: { x: 0.78, y: 0.86, s: 0.85 },
    reload: { x: 0.74, y: 0.47, s: 0.8 },
    swap: { x: 0.63, y: 0.88, s: 0.8 },
    inspect: { x: 0.52, y: 0.90, s: 0.7 }
  };

  D.DEFAULT_SETTINGS = {
    sens: 1.0, scopeSens: 0.8, hand: 'left', aspect: '4:3', invertY: false, fov: 90, quality: 'high', volume: 0.7, showFps: true,
    binds: JSON.parse(JSON.stringify(D.DEFAULT_BINDS)),
    crosshair: {
      style: 'cross', color: '#3dff7a', size: 6, thickness: 2, gap: 4, outline: true,
      dot: false, dynamic: true, opacity: 1, tStyle: false
    },
    touch: {
      mode: 'auto', lookSens: 1.0, buttonScale: 1.0, opacity: 0.55, leftFire: true, autoFireHold: true,
      layout: JSON.parse(JSON.stringify(D.DEFAULT_TOUCH_LAYOUT))
    },
    serverUrl: ''
  };

  D.SKINS = [
    { id: 'galaxy', name: 'Galaxy', price: 0 },
    { id: 'factory', name: 'Factory New', price: 0 },
    { id: 'inferno', name: 'Inferno', price: 220 },
    { id: 'arctic', name: 'Arctic Camo', price: 180 },
    { id: 'toxic', name: 'Toxic Tiger', price: 260 },
    { id: 'neon', name: 'Neon Grid', price: 320 },
    { id: 'sakura', name: 'Sakura', price: 300 },
    { id: 'gold', name: 'Royal Gold', price: 650 }
  ];

  const AVATAR_COLORS = ['#7b5cff', '#ff4d6d', '#18c3a0', '#ffb020', '#2d9cff', '#ff7a2d', '#c64dff', '#45d16b'];
  D.AVATAR_COLORS = AVATAR_COLORS;

  function defaultProfile() {
    return {
      name: 'Player' + Math.floor(100 + Math.random() * 900),
      avatar: Math.floor(Math.random() * AVATAR_COLORS.length),
      rating: 1000, xp: 0, gold: 50,
      matches: 0, wins: 0, streak: [],
      skins: ['galaxy', 'factory'], skin: 'galaxy'
    };
  }

  function deepMerge(base, over) {
    if (!over || typeof over !== 'object') return base;
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const k of Object.keys(over)) {
      if (base && typeof base[k] === 'object' && base[k] !== null && !Array.isArray(base[k])) out[k] = deepMerge(base[k], over[k]);
      else out[k] = over[k];
    }
    return out;
  }

  D.load = function () {
    let data = {};
    try { data = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { data = {}; }
    D.settings = deepMerge(JSON.parse(JSON.stringify(D.DEFAULT_SETTINGS)), data.settings);
    D.profile = deepMerge(defaultProfile(), data.profile);
  };
  D.save = function () {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ settings: D.settings, profile: D.profile })); } catch (e) { /* storage unavailable */ }
  };

  D.levelInfo = function (xp) {
    let level = 1, need = 400, rest = xp;
    while (rest >= need) { rest -= need; level++; need = 400 + (level - 1) * 150; }
    return { level, cur: rest, need };
  };

  D.avatarHTML = function (avatarIdx, name, cls) {
    const c = AVATAR_COLORS[(avatarIdx | 0) % AVATAR_COLORS.length];
    const letter = (String(name || '?').trim()[0] || '?').toUpperCase();
    return '<span class="avatar ' + (cls || '') + '" style="--av:' + c + '">' + D.esc(letter) + '</span>';
  };

  D.keyLabel = function (code) {
    if (!code) return '—';
    const map = {
      Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'MB4', Mouse4: 'MB5', WheelUp: 'Wheel ↑', WheelDown: 'Wheel ↓',
      Space: 'SPACE', ControlLeft: 'CTRL', ControlRight: 'R-CTRL', ShiftLeft: 'SHIFT', ShiftRight: 'R-SHIFT',
      AltLeft: 'ALT', AltRight: 'R-ALT', Tab: 'TAB', Enter: 'ENTER', Backspace: 'BKSP', CapsLock: 'CAPS',
      ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`'
    };
    if (map[code]) return map[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
    return code.toUpperCase();
  };
})(window.D);
