// Duelist online server: serves the game and runs 1v1 matches over WebSocket.
// Run: npm install && npm start   (PORT env var supported)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const RULES = require('./public/js/rules.js');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  if (p === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
let nextId = 1;
const queue = [];
const rooms = new Map();

function send(c, o) { if (c && c.ws.readyState === 1) c.ws.send(JSON.stringify(o)); }
function clean(s, max) { return String(s || '').replace(/[^\w\-. ]/g, '').slice(0, max || 16) || 'Player'; }
function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c; do { c = ''; for (let i = 0; i < 5; i++) c += A[Math.floor(Math.random() * A.length)]; } while (rooms.has(c));
  return c;
}
function profile(c) { return { name: c.name, avatar: c.avatar, rating: c.rating, level: c.level }; }

function createRoom(isPrivate) {
  const room = {
    code: makeCode(), private: isPrivate, players: [], score: [0, 0], hp: [100, 100], phase: 'waiting',
    weapon: null, round: 0, timers: [], lastHit: [0, 0], roundStart: 0
  };
  rooms.set(room.code, room);
  return room;
}
function later(room, sec, fn) { const t = setTimeout(fn, sec * 1000); room.timers.push(t); return t; }
function clearTimers(room) { room.timers.forEach(clearTimeout); room.timers = []; }
function broadcast(room, o) { room.players.forEach(p => send(p, o)); }

function joinRoom(room, c) {
  c.room = room; c.idx = room.players.length; room.players.push(c);
  if (room.players.length === 2) startMatch(room);
}

function startMatch(room) {
  room.weapon = RULES.MATCH_WEAPONS[Math.floor(Math.random() * RULES.MATCH_WEAPONS.length)];
  room.score = [0, 0]; room.round = 0; room.phase = 'roulette';
  room.players.forEach((p, i) => send(p, { t: 'match', you: i, weapon: room.weapon, opp: profile(room.players[1 - i]), code: room.code }));
  later(room, RULES.ROULETTE_TIME, () => startRound(room));
}

function startRound(room) {
  if (!rooms.has(room.code)) return;
  room.round++; room.hp = [RULES.MAX_HP, RULES.MAX_HP]; room.phase = 'countdown';
  broadcast(room, { t: 'round', n: room.round, score: room.score });
  later(room, RULES.COUNTDOWN, () => {
    room.phase = 'fight'; room.roundStart = Date.now();
    broadcast(room, { t: 'fight' });
    room.roundTimer = later(room, RULES.ROUND_TIME, () => {
      if (room.phase !== 'fight') return;
      const w = room.hp[0] > room.hp[1] ? 0 : room.hp[1] > room.hp[0] ? 1 : -1;
      endRound(room, w, 'time');
    });
  });
}

function endRound(room, winner, reason) {
  room.phase = 'roundEnd';
  clearTimeout(room.roundTimer);
  if (winner >= 0) room.score[winner]++;
  broadcast(room, { t: 'roundEnd', winner, score: room.score, reason });
  const done = room.score.some(s => s >= RULES.ROUNDS_TO_WIN);
  later(room, RULES.ROUND_END_DELAY, () => {
    if (done) {
      room.phase = 'ended';
      broadcast(room, { t: 'matchEnd', winner: room.score[0] > room.score[1] ? 0 : 1, score: room.score });
      closeRoom(room);
    } else startRound(room);
  });
}

function closeRoom(room) {
  clearTimers(room);
  room.players.forEach(p => { if (p.room === room) { p.room = null; p.idx = -1; } });
  rooms.delete(room.code);
}

function leave(c, notify) {
  const qi = queue.indexOf(c); if (qi >= 0) queue.splice(qi, 1);
  const room = c.room;
  if (!room) return;
  const other = room.players.find(p => p !== c);
  if (other && notify && room.phase !== 'ended' && room.phase !== 'waiting') send(other, { t: 'oppLeft', score: room.score });
  closeRoom(room);
}

function onHit(c, m) {
  const room = c.room;
  if (!room || room.phase !== 'fight') return;
  const a = c.idx, v = 1 - a;
  if (room.hp[a] <= 0 || room.hp[v] <= 0) return;
  const wpn = m.wpn === 'knife' ? 'knife' : room.weapon;
  const W = RULES.WEAPONS[wpn];
  const now = Date.now();
  const minGap = (m.alt && W.rate2 ? W.rate2 : W.rate) * 1000 * 0.55;
  if (now - room.lastHit[a] < minGap) return;
  if (wpn === 'knife' && typeof m.dist === 'number' && m.dist > W.range + 1.2) return;
  room.lastHit[a] = now;
  const zone = ['head', 'body', 'legs'].includes(m.zone) ? m.zone : 'body';
  const dmg = RULES.damage(wpn, zone, !!m.alt);
  room.hp[v] = Math.max(0, room.hp[v] - dmg);
  broadcast(room, { t: 'hp', victim: v, attacker: a, dmg, zone, wpn, hp: room.hp });
  if (room.hp[v] <= 0) endRound(room, a, 'kill');
}

wss.on('connection', ws => {
  const c = { id: nextId++, ws, name: 'Player', avatar: 0, rating: 1000, level: 1, room: null, idx: -1, alive: true, lastState: 0 };
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    switch (m.t) {
      case 'hello':
        c.name = clean(m.name); c.avatar = (m.avatar | 0) % 8; c.rating = Math.max(0, Math.min(5000, m.rating | 0)); c.level = Math.max(1, m.level | 0);
        send(c, { t: 'welcome', id: c.id, online: wss.clients.size });
        break;
      case 'ping': send(c, { t: 'pong', ts: m.ts }); break;
      case 'queue': {
        if (c.room || queue.includes(c)) return;
        const opp = queue.shift();
        if (opp && opp.ws.readyState === 1) {
          const room = createRoom(false);
          joinRoom(room, opp); joinRoom(room, c);
        } else { queue.push(c); send(c, { t: 'queued', online: wss.clients.size }); }
        break;
      }
      case 'create': {
        if (c.room) leave(c, false);
        const room = createRoom(true); joinRoom(room, c);
        send(c, { t: 'roomCreated', code: room.code });
        break;
      }
      case 'join': {
        const code = String(m.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room || !room.private || room.players.length !== 1) { send(c, { t: 'error', msg: 'Room not found or already full' }); return; }
        if (c.room) leave(c, false);
        joinRoom(room, c);
        break;
      }
      case 'cancel': leave(c, false); break;
      case 'leave': leave(c, true); break;
      case 'state': {
        const room = c.room; if (!room) return;
        const now = Date.now(); if (now - c.lastState < 25) return; c.lastState = now;
        const other = room.players[1 - c.idx];
        if (other) send(other, { t: 'opp', p: m.p, yaw: m.yaw, pitch: m.pitch, cr: m.cr, w: m.w, sc: m.sc, ts: now });
        break;
      }
      case 'shot': {
        const room = c.room; if (!room) return;
        const other = room.players[1 - c.idx];
        if (other) send(other, { t: 'oppShot', o: m.o, e: m.e, w: m.w, imp: m.imp });
        break;
      }
      case 'hit': onHit(c, m); break;
    }
  });
  ws.on('close', () => leave(c, true));
});

setInterval(() => {
  wss.clients.forEach(ws => {
    if (ws._dead) { ws.terminate(); return; }
    ws._dead = true; ws.ping();
  });
}, 15000);
wss.on('connection', ws => ws.on('pong', () => { ws._dead = false; }));

server.listen(PORT, () => console.log('Duelist server running on http://localhost:' + PORT));
