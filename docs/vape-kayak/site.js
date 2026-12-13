// The site's few moving parts. No tracking, no cookies: the "your best" panel reads the game's own save,
// which lives in this browser (the game at play/ shares this address, so it can see it).
(() => {
  // ---- your best, from the game's save (refreshed when you come back out of the game)
  const best = () => {
    try {
      const s = JSON.parse(localStorage.getItem('vapekayak.v1') || 'null');
      if (s && (s.best || s.runs)) {
        document.getElementById('hs-body').innerHTML =
          'BEST <span>' + (s.best || 0) + '</span> VAPES<br>FURTHEST <span>' + (s.bestDist || 0) + 'M</span><br>' +
          'RUNS <span>' + (s.runs || 0) + '</span> &nbsp; WALLET <span>&pound;' + (s.cash || 0) + '</span>';
      }
    } catch { /* private mode: keep the default */ }
  };
  best();

  // ---- the ticker: the game's own loading-screen wisdom, twice round so it loops seamlessly
  const tips = ['ALWAYS CHECK WHICH HOME IS YOUR MAIN HOME', 'STAMP DUTY CANNOT BE DODGED. BARGES CAN', 'SPECIALIST ADVICE IS CHEAPER THAN RESIGNING',
    'AIRPODS GO ON EXPENSES. VAPES DO NOT', 'FREE CLOTHES ARE NOT A POWER-UP. DECLARE THEM', 'SAVE THE DANCING FOR THE IBIZA DJ BOOTH',
    'THE OPERA IS THE OTHER WAY. BRING CHAMPAGNE', 'DO NOT CALL THE SWANS SCUM. THEY REMEMBER', 'NO STAMP DUTY PAYABLE ON KAYAKS',
    "THE LIGHTHOUSE IS NOT A VAPE SHOP", 'HMRC FLEET SIGHTED OFF THE STARBOARD BOW'];
  const t = document.getElementById('ticker');
  if (t) t.innerHTML = [...tips, ...tips].map((s) => '<span>&#9670; ' + s + '</span>').join('');

  // ---- mobile menu
  const nav = document.querySelector('.nav'), btn = document.querySelector('.nav-toggle');
  btn.addEventListener('click', () => { const open = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', open); });
  nav.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', () => nav.classList.remove('open')));

  // ---- trailers: only one plays at a time
  const vids = [...document.querySelectorAll('video')];
  vids.forEach((v) => v.addEventListener('play', () => vids.forEach((o) => o !== v && o.pause())));

  // ---- up up down down left right left right b a
  const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let i = 0;
  addEventListener('keydown', (e) => {
    i = e.key === code[i] ? i + 1 : (e.key === code[0] ? 1 : 0);
    if (i < code.length) return;
    i = 0;
    document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake');
    const c = document.querySelector('.insert-coin'); if (c) c.textContent = '+30 LIVES (NOT REALLY)';
  });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- arcade beeps (only after you've clicked something: browsers insist)
  let ac = null;
  const beep = (f, d, delay = 0, type = 'square', vol = 0.05) => {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
    } catch { /* no audio: fine */ }
  };
  const coin = () => { beep(988, 0.08); beep(1319, 0.3, 0.08); };

  // ---- a beat of loading screen (once per visit)
  const boot = document.getElementById('boot');
  if (boot) {
    let seen = false; try { seen = sessionStorage.getItem('vk-boot'); sessionStorage.setItem('vk-boot', '1'); } catch { /* ok */ }
    if (seen || reduce) boot.classList.add('gone');
    else {
      const fill = document.getElementById('boot-fill'), txt = document.getElementById('boot-txt');
      const lines = ['LOADING VAPES...', 'INFLATING KAYAK...', 'DECLARING EXPENSES...', 'AVOIDING STAMP DUTY...', 'READY!'];
      let k = 0;
      const tick = setInterval(() => {
        k++; fill.style.width = Math.min(100, k * 10) + '%'; txt.textContent = lines[Math.min(lines.length - 1, (k / 2.5) | 0)];
        if (k >= 10) { clearInterval(tick); setTimeout(() => boot.classList.add('gone'), 220); }
      }, 85);
    }
  }

  // ---- Angie and the poster lean with your pointer
  const landing = document.getElementById('landing');
  if (landing && !reduce) addEventListener('pointermove', (e) => {
    landing.style.setProperty('--mx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
    landing.style.setProperty('--my', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
  });

  // ---- attract mode: the game's own sprites, drifting and marching behind the button
  const cv = document.getElementById('attract');
  if (cv && !reduce) {
    const g = cv.getContext('2d'), S = 3;                       // draw small, scale up: chunky pixels
    const load = (n) => { const i = new Image(); i.src = 'media/sprites/' + n + '.png'; return i; };
    const spr = { vape: load('vape'), big: load('bigvape'), kayak: load('kayak'), cash: load('cash'), tea: load('tea'),
      foes: ['swan', 'pap', 'piranha', 'croc', 'gull', 'puffer', 'mozzie', 'tumble'].map(load) };
    let W = 0, H = 0, on = true, last = 0;
    const size = () => { W = cv.width = Math.ceil(cv.clientWidth / S); H = cv.height = Math.ceil(cv.clientHeight / S); g.imageSmoothingEnabled = false; };
    size(); addEventListener('resize', size);
    const R = Math.random, parts = [], march = [];
    for (let i = 0; i < 26; i++) parts.push({ x: R() * 400, y: R() * 300, v: 6 + R() * 14, a: R() * 6, va: (R() - 0.5) * 3, k: R() < 0.12 ? 'big' : R() < 0.08 ? 'cash' : 'vape' });
    const clouds = [];
    const checker = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1, 1); x.fillRect(1, 1, 1, 1); return g.createPattern(c, 'repeat'); })();
    let kayakX = -40, marchT = 0;
    new IntersectionObserver((es) => { on = es[0].isIntersecting; if (on) requestAnimationFrame(frame); }).observe(cv);
    function frame(ts) {
      if (!on) return;
      const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
      g.clearRect(0, 0, W, H);
      // dithered vape clouds billowing up and fading
      if (R() < dt * 2.2) clouds.push({ x: R() * W, y: H * (0.4 + R() * 0.6), r: 2, life: 0, max: 2 + R() * 2 });
      for (let i = clouds.length - 1; i >= 0; i--) {
        const c = clouds[i]; c.life += dt; c.r += dt * 9; c.y -= dt * 6;
        if (c.life > c.max) { clouds.splice(i, 1); continue; }
        g.globalAlpha = Math.max(0, 0.55 * (1 - c.life / c.max)); g.fillStyle = checker;
        g.beginPath(); g.arc(c.x, c.y, c.r, 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;
      // vapes (and the odd cash bag) drifting up, spinning
      for (const p of parts) {
        p.y -= p.v * dt; p.a += p.va * dt;
        if (p.y < -20) { p.y = H + 10; p.x = R() * W; }
        if (p.x > W + 20) p.x = R() * W;
        const im = spr[p.k]; if (!im.complete || !im.naturalWidth) continue;
        const w = im.naturalWidth / 4, h = im.naturalHeight / 4;
        g.save(); g.translate(p.x | 0, p.y | 0); g.rotate(p.k === 'cash' ? Math.sin(p.a) * 0.3 : p.a); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
      }
      // a parade of the bestiary along the bottom, and Angie paddling past now and then
      marchT -= dt;
      if (marchT <= 0) { marchT = 0.9 + R() * 1.4; march.push({ x: W + 10, im: spr.foes[(R() * spr.foes.length) | 0], b: R() * 6 }); }
      for (let i = march.length - 1; i >= 0; i--) {
        const m = march[i]; m.x -= 14 * dt; if (m.x < -30) { march.splice(i, 1); continue; }
        if (!m.im.naturalWidth) continue;
        const w = m.im.naturalWidth / 4, h = m.im.naturalHeight / 4;
        g.drawImage(m.im, m.x | 0, (H - 12 - h + Math.round(Math.sin(ts / 200 + m.b))) | 0, w, h);
      }
      kayakX += 22 * dt; if (kayakX > W + 60) kayakX = -200 - R() * 200;
      if (spr.kayak.naturalWidth) { const w = spr.kayak.naturalWidth / 4, h = spr.kayak.naturalHeight / 4;
        g.save(); g.translate(kayakX | 0, (H - 34) | 0); g.rotate(Math.PI / 2); g.drawImage(spr.kayak, -w / 2, -h / 2, w, h); g.restore(); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ---- the cabinet: PLAY powers it on, counts you in, and the game runs right here
  const cab = document.getElementById('cabinet'), frameEl = document.getElementById('cab-frame');
  const power = document.getElementById('cab-power'), count = document.getElementById('cab-count');
  let timers = [];
  const openGame = (e) => {
    if (e) e.preventDefault();
    if (!cab) { location.href = 'play/'; return; }
    timers.forEach(clearTimeout); timers = [];
    cab.hidden = false; document.body.classList.add('locked');
    power.classList.remove('done'); count.textContent = 'READY'; coin();
    frameEl.src = 'play/';                                         // loads behind the power-on
    ['3', '2', '1', 'GO!'].forEach((n, i) => timers.push(setTimeout(() => { count.textContent = n; beep(n === 'GO!' ? 1760 : 880, n === 'GO!' ? 0.3 : 0.08); }, 550 + i * 420)));
    timers.push(setTimeout(() => { power.classList.add('done'); try { frameEl.focus(); } catch { /* ok */ } }, 550 + 4 * 420));
  };
  const closeGame = () => {
    if (!cab || cab.hidden) return;
    timers.forEach(clearTimeout); cab.hidden = true; document.body.classList.remove('locked');
    frameEl.src = 'about:blank';                                  // stops the game and its music
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    best(); beep(330, 0.12);
  };
  // the game has the keyboard while it runs: listen inside it too (same origin), so Esc still gets you out
  frameEl?.addEventListener('load', () => { try { frameEl.contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeGame(); }); } catch { /* ok */ } });
  document.getElementById('play-btn')?.addEventListener('click', openGame);
  document.querySelectorAll('[data-play]').forEach((a) => a.addEventListener('click', openGame));
  document.getElementById('cab-exit')?.addEventListener('click', closeGame);
  document.getElementById('cab-full')?.addEventListener('click', () => { const b = cab.querySelector('.cab-body'); (b.requestFullscreen ? b.requestFullscreen() : Promise.reject()).catch(() => window.open('play/', '_blank')); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeGame();
    else if ((e.key === 'Enter' || e.key === ' ') && cab && cab.hidden && document.activeElement === document.body && scrollY < innerHeight * 0.5) openGame(e);
  });
  document.getElementById('play-btn')?.addEventListener('pointerenter', () => ac && beep(660, 0.04, 0, 'square', 0.03));

  // ---- share
  const share = document.getElementById('share-btn');
  share?.addEventListener('click', async () => {
    const data = { title: "Angela Rayner's: Vape Kayak", text: 'Paddle. Vape. Melt the horde. A free parody arcade game.', url: location.href.split('#')[0] };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); share.textContent = 'LINK COPIED!'; setTimeout(() => { share.innerHTML = 'SHARE &#8599;'; }, 1800); } } catch { /* cancelled */ }
  });
})();
