/* Early data: start each page's first API requests right now, about a second before the app code
   has downloaded. src/lib/prefetch.js hands these responses to the app; a test keeps the URLs
   identical to the ones the pages build (each feature’s queries.js). Anything that doesn't match is
   simply ignored and requested normally. */
(function () {
  if (!window.fetch) return;
  var API = '/api';
  var ROUTES = {
    '/': [
      '/auctions?status=live&sort=ending_soon&limit=4',
      '/auctions?status=scheduled&sort=starting_soon&limit=4',
      '/auctions?status=ended&sort=recently_ended&limit=3',
      '/artworks?sort=newest&limit=24',
      '/artists?limit=12',
    ],
    '/artworks': [
      '/auctions?status=live&sort=ending_soon&limit=1',
      '/auctions?status=scheduled&sort=starting_soon&limit=1',
      '/artworks?limit=1',
      '/artists?limit=1',
      '/artworks?page=1&limit=12&sort=newest',
    ],
    '/auctions': [
      '/auctions?status=live&limit=1&sort=ending_soon',
      '/auctions?status=scheduled&limit=1&sort=starting_soon',
      '/auctions?status=ended&limit=1&sort=recently_ended',
      '/auctions?status=live&sort=ending_soon&page=1&limit=12',
    ],
  };
  var path = location.pathname.replace(/\/+$/, '') || '/';
  // filters in the URL change the page's requests, so only the session check is worth starting then
  var urls = ['/auth/me'].concat(location.search ? [] : ROUTES[path] || []);
  var store = (window.__artbidPrefetch = {});
  urls.forEach(function (u) {
    var startedAt = Date.now();
    store[API + u] = {
      at: startedAt,
      promise: fetch(API + u, { credentials: 'include', headers: { Accept: 'application/json' } })
        .then(function (r) {
          return r.json().then(function (body) {
            return { status: r.status, body: body, startedAt: startedAt, endedAt: Date.now() };
          });
        })
        .catch(function () {
          return null;
        }),
    };
  });
})();

/* Boot loader motion + honest progress. Progress moves on real milestones (html → fonts → app →
   shell → done) with a slow trickle in between that never passes the next milestone. */
(function () {
  var L = document.getElementById('boot-loader');
  if (!L) return;
  var q = function (s) { return L.querySelector(s); };
  var line = q('.bl-line'), pct = q('.bl-pct'), bar = q('.bl-bar'), hang = q('.bl-hang'), light = q('.bl-light'), cv = q('.bl-dust');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nav = navigator, lowEnd = (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2 || (nav.connection && nav.connection.saveData);

  // ---- progress
  var STAGES = { html: 0.12, fonts: 0.28, app: 0.52, shell: 0.72, done: 1 };
  var ORDER = [0.12, 0.28, 0.52, 0.72, 1];
  var target = 0, shown = 0, ceil = 0, lastPct = -1, finished = false;
  function mark(stage) {
    var v = STAGES[stage];
    if (v == null || v <= target) return;
    target = v;
    finished = v >= 1;
    var next = ORDER.filter(function (s) { return s > v; })[0];
    ceil = next ? (next >= 1 ? 0.92 : next - 0.03) : 1;
  }
  window.__artbidBoot = { mark: mark };
  mark('html');
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { mark('fonts'); });

  // ---- pointer: a spotlight and a gentle swing toward the cursor
  var W = innerWidth, H = innerHeight, px = W / 2, py = H * 0.44, lx = px, ly = py, angle = 0, vel = 0, lastMove = 0;
  addEventListener('resize', function () { W = innerWidth; H = innerHeight; sizeDust(); }, { passive: true });
  addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; lastMove = performance.now(); }, { passive: true });

  // ---- dust motes in the light (skipped on low-end devices and for reduced motion)
  var ctx = !reduce && !lowEnd && cv.getContext ? cv.getContext('2d') : null, motes = [], dpr = Math.min(devicePixelRatio || 1, 1.5);
  function sizeDust() {
    if (!ctx) return;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  if (ctx) {
    sizeDust();
    for (var i = 0; i < 28; i++) motes.push({ x: Math.random() * W, y: Math.random() * H, r: 0.5 + Math.random() * 1.2, v: 0.08 + Math.random() * 0.22, p: Math.random() * 6.3 });
  } else cv.remove();

  var prev = 0;
  function frame(now) {
    if (!L.isConnected) return;
    // Time-based easing, so slow or throttled devices still finish the line before the fade
    var dt = prev ? Math.min(now - prev, 250) : 16; prev = now;
    if (!finished && target < ceil) target += (ceil - target) * (1 - Math.exp(-dt / 4000)); // slow trickle
    shown = reduce ? target : shown + (target - shown) * (1 - Math.exp(-dt / (finished ? 40 : 160)));
    if (finished && 1 - shown < 0.003) shown = 1;
    line.style.strokeDashoffset = (1 - shown).toFixed(4);
    L.style.setProperty('--bl-mat', shown > 0.3 ? 1 : 0);
    L.style.setProperty('--bl-word', (0.18 + shown * 0.82).toFixed(3));
    var p = Math.round(shown * 100);
    if (p !== lastPct) { lastPct = p; pct.textContent = p + '%'; bar.setAttribute('aria-valuenow', p); }

    if (!reduce) {
      // light follows the cursor (or drifts when idle)
      var idle = now - lastMove > 2500;
      var tx = idle ? W / 2 + Math.sin(now / 2400) * W * 0.06 : px;
      var ty = idle ? H * 0.44 + Math.cos(now / 3100) * H * 0.04 : py;
      var e = 1 - Math.exp(-dt / 270); lx += (tx - lx) * e; ly += (ty - ly) * e;
      light.style.transform = 'translate3d(' + (lx - W / 2).toFixed(1) + 'px,' + (ly - H * 0.44).toFixed(1) + 'px,0)';
      // the frame hangs from its nail: a damped spring toward the cursor's side
      var goal = idle ? Math.sin(now / 1700) * 1.1 : (0.5 - (px / W)) * 7; // bottom swings toward the cursor
      var k60 = Math.min(dt / 16.7, 3); vel = (vel + (goal - angle) * 0.04 * k60) * Math.pow(0.88, k60); angle += vel * k60;
      var lift = ((py / H) - 0.5) * -6;
      hang.style.transform = 'translate3d(0,' + (idle ? 0 : lift).toFixed(2) + 'px,0) rotate(' + angle.toFixed(3) + 'deg)';
    }

    if (ctx) {
      ctx.clearRect(0, 0, W, H);
      var reach = Math.min(W, H) * 0.55;
      for (var k = 0; k < motes.length; k++) {
        var m = motes[k];
        var s60 = dt / 16.7; m.y -= m.v * s60; m.x += Math.sin(now / 1800 + m.p) * 0.12 * s60;
        var dx = m.x - px, dy = m.y - py, d2 = dx * dx + dy * dy;
        if (d2 < 6400) { var f = (6400 - d2) / 6400 * 0.6; m.x += dx * f * 0.05; m.y += dy * f * 0.05; } // drift away from the cursor
        if (m.y < -4) { m.y = H + 4; m.x = Math.random() * W; }
        var dl = Math.sqrt((m.x - lx) * (m.x - lx) + (m.y - ly) * (m.y - ly));
        var a = Math.max(0, 1 - dl / reach) * 0.7;
        if (a < 0.02) continue;
        ctx.globalAlpha = a; ctx.fillStyle = '#e9cf8f';
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.2832); ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
