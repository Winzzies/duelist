// Online client: WebSocket connection to the Duelist server (server.js).
(function (D) {
  const N = { ws: null, connected: false, handlers: {}, ping: 0, _pingTimer: null };
  D.Net = N;

  N.defaultUrl = function () {
    if (D.settings.serverUrl) return D.settings.serverUrl;
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    }
    return 'ws://localhost:3000/ws';
  };

  N.normalize = function (u) {
    u = String(u || '').trim();
    if (!u) return N.defaultUrl();
    if (u.startsWith('http://')) u = 'ws://' + u.slice(7);
    else if (u.startsWith('https://')) u = 'wss://' + u.slice(8);
    else if (!/^wss?:\/\//.test(u)) u = (location.protocol === 'https:' ? 'wss://' : 'ws://') + u;
    if (!/\/ws\/?$/.test(u)) u = u.replace(/\/$/, '') + '/ws';
    return u;
  };

  N.on = function (t, fn) { N.handlers[t] = fn; };

  N.connect = function (url) {
    return new Promise((resolve, reject) => {
      if (N.ws && N.connected) { resolve(); return; }
      let ws;
      try { ws = new WebSocket(N.normalize(url)); } catch (e) { reject(e); return; }
      N.ws = ws;
      const to = setTimeout(() => { try { ws.close(); } catch (e) { /* ignore */ } reject(new Error('timeout')); }, 6000);
      ws.onopen = () => {
        clearTimeout(to); N.connected = true;
        N.send({ t: 'hello', name: D.profile.name, avatar: D.profile.avatar, rating: D.profile.rating, level: D.levelInfo(D.profile.xp).level });
        clearInterval(N._pingTimer);
        N._pingTimer = setInterval(() => N.send({ t: 'ping', ts: performance.now() }), 2000);
        resolve();
      };
      ws.onerror = () => { clearTimeout(to); if (!N.connected) reject(new Error('connect failed')); };
      ws.onclose = () => {
        const was = N.connected;
        N.connected = false; clearInterval(N._pingTimer);
        if (was && N.handlers.disconnect) N.handlers.disconnect();
      };
      ws.onmessage = ev => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 'pong') { N.ping = Math.round(performance.now() - m.ts); return; }
        const h = N.handlers[m.t];
        if (h) h(m);
      };
    });
  };

  N.send = function (o) { if (N.ws && N.connected && N.ws.readyState === 1) N.ws.send(JSON.stringify(o)); };
  N.close = function () { if (N.ws) { try { N.ws.close(); } catch (e) { /* ignore */ } } N.connected = false; };
})(window.D);
