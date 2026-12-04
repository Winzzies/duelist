// Online play inside the Claude artifact page (no server): uses the page's `room` capability.
// Everyone who has this page open is in one lobby; players are paired there and each duel moves
// to its own named room. Only `presence` is used (anyone viewing may set it), so it also works for
// people the artifact is shared with as viewers. One player of each pair (the "host") runs the
// referee, exactly like the bots mode, and publishes the match events in its presence.
(function (D) {
  const APP = 'duelist1';
  const P = {
    available: false, room: null, mroom: null, state: 'idle', mode: null, code: null,
    host: false, partnerPeer: null, partnerInfo: null, matchName: null, useLobby: false,
    seq: 0, lists: { sh: [], hit: [], ev: [] }, seen: { sh: 0, hit: 0, ev: 0 },
    st: null, lastPres: null, lastFlush: 0, dirty: false,
    onStatus: null, onMatch: null, onPartnerLeft: null, onLobby: null
  };
  D.P2P = P;

  function myInfo() {
    const p = D.profile;
    return { app: APP, name: String(p.name || 'Player').slice(0, 16), av: p.avatar | 0, rating: p.rating | 0, lvl: D.levelInfo(p.xp).level };
  }
  function status(kind, text, extra) { if (P.onStatus) P.onStatus(kind, text, extra); }
  function safePresence(target, patch) { try { const r = target.presence(patch); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function byPeer(a, b) { return a.peer < b.peer ? -1 : a.peer > b.peer ? 1 : 0; }
  function duelists() {
    if (!P.room) return [];
    return P.room.peers().filter(p => p.kind === 'viewer' && p.presence && p.presence.app === APP);
  }

  P.diag = 'starting';      // why online is or is not available (shown in the Online panel)
  P.permState = null;
  P.init = async function () {
    if (!window.claude || typeof window.claude.use !== 'function') { P.diag = 'no-claude'; return false; }
    let room = null;
    try { room = await window.claude.use('room'); } catch (e) { room = null; }
    if (!room) {
      // find out whether the viewer still has to allow it, refused it, or it is not offered here
      try {
        const perms = await window.claude.use('permissions');
        P.perms = perms;
        P.permState = perms ? await perms.state('room') : null;
      } catch (e) { P.permState = null; }
      P.diag = 'room-' + (P.permState || 'null');
      if (P.onLobby) P.onLobby();
      return false;
    }
    P.diag = 'ok';
    P.room = room;
    P.available = true;
    room.onPeers(() => { P.tick(); if (P.onLobby) P.onLobby(); }, () => { P.available = false; if (P.onLobby) P.onLobby(); });
    safePresence(room, Object.assign(myInfo(), { lf: null, code: null, mid: null }));
    return true;
  };

  P.lobbyCount = () => duelists().length;
  // from the viewer's click: ask for the online permission (or open the Permissions panel after a refusal)
  P.allow = async function () {
    const perms = P.perms;
    if (!perms) return 'unavailable';
    try {
      if (P.permState === 'denied') { await perms.manage(); }
      else { await perms.request(['room']); }
      P.permState = await perms.state('room');
    } catch (e) { /* panel could not open */ }
    return P.permState;
  };

  P.quick = function () {
    if (!P.room || P.state === 'match') return;
    P.state = 'search'; P.mode = 'quick'; P.code = null;
    safePresence(P.room, Object.assign(myInfo(), { lf: 'quick', code: null, mid: null }));
    status('busy', 'Searching for an opponent…');
    P.tick();
  };
  P.createRoom = function () {
    if (!P.room || P.state === 'match') return;
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = ''; for (let i = 0; i < 5; i++) code += A[Math.floor(Math.random() * A.length)];
    P.state = 'search'; P.mode = 'host'; P.code = code;
    safePresence(P.room, Object.assign(myInfo(), { lf: 'host', code, mid: null }));
    status('code', code);
  };
  P.joinCode = function (code) {
    if (!P.room || P.state === 'match') return;
    P.state = 'search'; P.mode = 'join'; P.code = String(code).toUpperCase().slice(0, 8);
    safePresence(P.room, Object.assign(myInfo(), { lf: 'join', code: P.code, mid: null }));
    status('busy', 'Joining room ' + P.code + '…');
    P.tick();
    const c = P.code;
    setTimeout(() => {
      if (P.state === 'search' && P.mode === 'join' && P.code === c) {
        P.cancel(true);
        status('err', 'Room ' + c + ' not found. Your friend must have this page open with the room created.');
      }
    }, 12000);
  };
  P.cancel = function (silent) {
    if (P.state === 'match') return;
    P.state = 'idle'; P.mode = null; P.code = null;
    if (P.room) safePresence(P.room, { lf: null, code: null, mid: null });
    if (!silent) status('idle', 'Search cancelled');
  };

  // Deterministic pairing: every page sees the same list and picks the same partners.
  P.tick = function () {
    if (P.state !== 'search' || !P.room) return;
    const all = duelists().filter(p => p.presence.lf);
    const me = all.find(p => p.sameTab);
    if (!me) return;
    let partner = null;
    if (P.mode === 'quick') {
      const list = all.filter(p => p.presence.lf === 'quick' && !p.presence.mid && (!p.isMe || p.sameTab)).sort(byPeer);
      const i = list.indexOf(me);
      if (i >= 0) partner = (i % 2 === 0) ? list[i + 1] : list[i - 1];
    } else if (P.mode === 'host') {
      partner = all.filter(p => p.presence.lf === 'join' && p.presence.code === P.code && !p.isMe).sort(byPeer)[0];
    } else if (P.mode === 'join') {
      const hostPeer = all.find(p => p.presence.lf === 'host' && p.presence.code === P.code && !p.isMe);
      const joiners = all.filter(p => p.presence.lf === 'join' && p.presence.code === P.code).sort(byPeer);
      if (hostPeer && joiners[0] === me) partner = hostPeer;
    }
    if (partner) startPair(me, partner);
  };

  async function startPair(me, partner) {
    P.state = 'pairing';
    const ids = [me.peer, partner.peer].sort();
    const name = ('d-' + hash(ids.join('|')) + hash(ids[1] + ids[0])).toLowerCase().slice(0, 40);
    P.matchName = name;
    P.host = me.peer === ids[0];
    P.partnerPeer = partner.peer;
    const pr = partner.presence || {};
    P.partnerInfo = { name: String(pr.name || 'Player').slice(0, 16), avatar: (pr.av | 0) % 8, rating: (pr.rating | 0) || 1000, level: (pr.lvl | 0) || 1 };
    P.seq = 0; P.lists = { sh: [], hit: [], ev: [] }; P.seen = { sh: 0, hit: 0, ev: 0 }; P.st = null; P.lastPres = null;
    status('busy', 'Opponent found: ' + P.partnerInfo.name + '. Connecting…');
    safePresence(P.room, { lf: null, code: null, mid: name });
    let mr = null;
    try { mr = await P.room.join(name); } catch (e) { mr = null; }
    if (P.state !== 'pairing') { if (mr) mr.leave().catch(() => {}); return; }
    P.useLobby = !mr;
    P.mroom = mr || P.room;
    if (mr) {
      safePresence(mr, Object.assign(myInfo(), { mid: name }));
      mr.onPeers(ch => {
        if (P.state === 'match' && ch.left.some(p => p.peer === P.partnerPeer) && P.onPartnerLeft) P.onPartnerLeft();
      });
    } else {
      P.room.onPeers(ch => {
        if (P.state !== 'match') return;
        const gone = ch.left.some(p => p.peer === P.partnerPeer) || ch.updated.some(p => p.peer === P.partnerPeer && p.presence.mid !== P.matchName);
        if (gone && P.onPartnerLeft) P.onPartnerLeft();
      });
    }
    const t0 = Date.now();
    const wait = () => {
      if (P.state !== 'pairing') return;
      if (findPartner()) {
        P.state = 'match';
        status('idle', 'Connected!');
        if (P.onMatch) P.onMatch({ host: P.host, opp: P.partnerInfo });
        return;
      }
      if (Date.now() - t0 > 12000) {
        P.leaveMatch();
        status('err', 'The opponent did not connect. Try again.');
        return;
      }
      setTimeout(wait, 150);
    };
    wait();
  }

  function findPartner() {
    if (!P.mroom) return null;
    return P.mroom.peers().find(p => p.peer === P.partnerPeer && (!P.useLobby || (p.presence && p.presence.mid === P.matchName))) || null;
  }

  P.leaveMatch = function () {
    const mr = P.mroom;
    P.state = 'idle'; P.mode = null; P.code = null; P.mroom = null; P.partnerPeer = null;
    if (mr && mr !== P.room) mr.leave().catch(() => {});
    if (P.room) safePresence(P.room, { lf: null, code: null, mid: null, st: null, sh: null, hit: null, ev: null });
  };

  // ---- sending (all absolute state in presence; lists keep the last few items with sequence numbers)
  function push(key, item, cap) {
    item.s = ++P.seq;
    const l = P.lists[key];
    l.push(item);
    while (l.length > cap) l.shift();
    flush(true);
  }
  function flush(force) {
    if (P.state !== 'match' || !P.mroom) return;
    const now = performance.now();
    if (!force && now - P.lastFlush < 33) { P.dirty = true; return; }
    P.lastFlush = now; P.dirty = false;
    safePresence(P.mroom, { st: P.st, sh: P.lists.sh, hit: P.lists.hit, ev: P.lists.ev });
  }
  P.sendState = function (st) { P.st = st; flush(false); };
  P.sendShot = function (shot) { push('sh', shot, 4); };
  P.sendHit = function (hit) { push('hit', hit, 8); };
  P.hostEvent = function (ev) { push('ev', ev, 14); };

  // ---- receiving: called every frame by the game
  P.poll = function (h) {
    if (P.state !== 'match') return;
    if (P.dirty) flush(false);
    const pp = findPartner();
    if (!pp) return;
    const pr = pp.presence;
    if (!pr || pr === P.lastPres) return;
    P.lastPres = pr;
    if (Array.isArray(pr.st) && pr.st.length >= 8) h.state(pr.st);
    const keys = [['sh', h.shot], ['hit', h.hit], ['ev', h.event]];
    for (const [key, fn] of keys) {
      const list = pr[key];
      if (!Array.isArray(list)) continue;
      for (const it of list) {
        if (it && typeof it === 'object' && typeof it.s === 'number' && it.s > P.seen[key]) {
          P.seen[key] = it.s;
          try { fn(it); } catch (e) { /* ignore malformed data from the other page */ }
        }
      }
    }
  };
})(window.D);
