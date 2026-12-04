// Shared match rules: loaded by the browser (window.RULES) and by the Node server (require).
(function (root) {
  const WEAPONS = {
    ak: {
      id: 'ak', name: 'AK-47', kind: 'rifle', dmg: 36, hs: 4, legs: 0.75,
      rate: 0.1, mag: 30, reload: 2.5, auto: true,
      spread: 0.0035, moveSpread: 0.055, airSpread: 0.16, sprayGrow: 0.0016,
      recoil: 0.011, recoilSide: 0.005, speed: 0.9, color: '#e0622a'
    },
    m4: {
      id: 'm4', name: 'M4A1', kind: 'rifle', dmg: 33, hs: 4, legs: 0.75,
      rate: 0.09, mag: 20, reload: 3.0, auto: true,
      spread: 0.003, moveSpread: 0.045, airSpread: 0.15, sprayGrow: 0.0012,
      recoil: 0.008, recoilSide: 0.0035, speed: 0.92, color: '#5a7cff'
    },
    awp: {
      id: 'awp', name: 'AWP', kind: 'sniper', dmg: 115, hs: 2.5, legs: 0.75,
      rate: 1.45, mag: 5, reload: 3.6, auto: false,
      spread: 0.075, scopedSpread: 0.0006, moveSpread: 0.11, airSpread: 0.3, sprayGrow: 0,
      recoil: 0.028, recoilSide: 0.002, speed: 0.8, scope: true, color: '#56c23a'
    },
    knife: {
      id: 'knife', name: 'Knife', kind: 'melee', dmg: 40, dmg2: 65, hs: 1, legs: 1,
      rate: 0.45, rate2: 1.0, range: 2.1, mag: Infinity, auto: true, speed: 1.0, color: '#cccccc'
    }
  };

  const RULES = {
    ROUNDS_TO_WIN: 5,
    ROUND_TIME: 90,
    COUNTDOWN: 3,
    ROUND_END_DELAY: 2.8,
    ROULETTE_TIME: 4.4,
    MAX_HP: 100,
    WEAPONS,
    MATCH_WEAPONS: ['awp', 'ak', 'm4'],
    SPAWNS: [
      { x: 0, y: 0, z: -29, yaw: Math.PI },   // player 0 looks toward +z
      { x: 0, y: 0, z: 29, yaw: 0 }           // player 1 looks toward -z
    ],
    damage(wpnId, zone, alt) {
      const w = WEAPONS[wpnId];
      if (!w) return 0;
      if (w.kind === 'melee') return alt ? w.dmg2 : w.dmg;
      let m = 1;
      if (zone === 'head') m = w.hs;
      else if (zone === 'legs') m = w.legs;
      return Math.round(w.dmg * m);
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RULES;
  else root.RULES = RULES;
})(typeof window !== 'undefined' ? window : this);
