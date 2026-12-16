'use strict';
/* Back to the Island — original PewPlay game.
   Cross each island to the checkered tile while shadow creatures patrol
   straight up and down, turning where their lane meets water or rock.
   Zero-bar HUD: island top-left, big time/score top-centre, red
   fullscreen + pause/sound top-right; touch is a floating joystick
   plus a small ghost DASH button.
   Everything (code, art, sound) is generated here; no external assets. */
(function () {
  var GAME_ID = 'back-to-the-island';
  var COLS = 18, ROWS = 11;

  /* Legend: ~ water, # rock, T palm (all solid), . sand, S start, G goal,
     o shell. Enemies: [column, row, direction, speed in cells/second]. */
  var LEVELS = [
    { name: 'First Shore', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~~~............~~~',
      '~~..S........G..~~',
      '~................~',
      '~....##....##....~',
      '~....##....##....~',
      '~................~',
      '~~......o.......~~',
      '~~~............~~~',
      '~~~~..........~~~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[8, 2, 1, 1.0], [13, 7, -1, 1.1]] },
    { name: 'Palm Hollow', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~~.....T......o.~~',
      '~..S....T.....G..~',
      '~.......T........~',
      '~..##...T...##...~',
      '~..##.......##...~',
      '~.......T........~',
      '~....o..T........~',
      '~~......T......~~~',
      '~~~............~~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[5, 2, 1, 1.15], [11, 8, -1, 1.25], [14, 3, 1, 1.05]] },
    { name: 'Twin Lagoons', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~......~~~~......~',
      '~..S...~~~~...G..~',
      '~......~~~~......~',
      '~..o...~~~~...o..~',
      '~......~~~~......~',
      '~.##...~~~~...##.~',
      '~.##..........##.~',
      '~......~~~~......~',
      '~~.....~~~~.....~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[4, 2, 1, 1.3], [13, 8, -1, 1.3], [11, 7, -1, 1.5]] },
    { name: 'Rocky Teeth', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~~..#....#....#~~~',
      '~..S....#....G...~',
      '~....#.....#.....~',
      '~..#....o....#...~',
      '~......#.........~',
      '~..#......#..#...~',
      '~....#...........~',
      '~~......#....o..~~',
      '~~~............~~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[6, 2, 1, 1.4], [10, 8, -1, 1.45], [14, 3, 1, 1.3], [3, 7, -1, 1.2]] },
    { name: 'The Narrows', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~~~~~~......~~~~~~',
      '~..S.......o...G.~',
      '~....T....T......~',
      '~~~..T....T...~~~~',
      '~~~~.T....T..~~~~~',
      '~~~..T....T...~~~~',
      '~....T....T......~',
      '~..o.......o.....~',
      '~~~~~~......~~~~~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[7, 2, 1, 1.55], [11, 8, -1, 1.55], [12, 2, 1, 1.4]] },
    { name: 'Shell Bay', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~..o....##....o..~',
      '~..S....##....G..~',
      '~.......##.......~',
      '~..T....##....T..~',
      '~.......##.......~',
      '~..o....##....o..~',
      '~.......##.......~',
      '~..T..........T..~',
      '~~..............~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[5, 2, 1, 1.6], [12, 8, -1, 1.6], [3, 6, 1, 1.45], [14, 5, -1, 1.45]] },
    { name: 'Serpent Sandbar', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~..S...~~~~~~....~',
      '~......~~~~~~.G..~',
      '~..##..........#.~',
      '~..##..~~~~~~....~',
      '~......~~~~~~.##.~',
      '~..o...~~~~~~....~',
      '~......~~~~~~.o..~',
      '~..##..........#.~',
      '~~.....~~~~~~...~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[5, 2, 1, 1.7], [13, 8, -1, 1.7], [16, 3, 1, 1.55], [6, 8, -1, 1.8]] },
    { name: 'Last Light', map: [
      '~~~~~~~~~~~~~~~~~~',
      '~~.T...#....#..T~~',
      '~..S...#....#..G.~',
      '~......#....#....~',
      '~..##......##....~',
      '~..##..o...##.o..~',
      '~......#....#....~',
      '~..T...#....#....~',
      '~......#....#..T.~',
      '~~~............~~~',
      '~~~~~~~~~~~~~~~~~~'],
      enemies: [[5, 2, 1, 1.85], [9, 8, -1, 1.9], [13, 3, 1, 1.75], [15, 6, -1, 1.65], [3, 8, 1, 1.5]] }
  ];

  var DIFFS = { gentle: 0.78, normal: 1, fierce: 1.28 };
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('board'), ctx = canvas.getContext('2d');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

  function load(key, fallback) {
    try { var v = localStorage.getItem(GAME_ID + ':' + key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(GAME_ID + ':' + key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }

  var difficulty = load('difficulty', 'normal');
  if (!DIFFS[difficulty]) difficulty = 'normal';
  var muted = !!load('muted', false);
  var unlocked = Math.min(LEVELS.length, Math.max(1, load('unlocked', 1) | 0));
  var bestLoop = Math.max(0, load('bestLoop', 0) | 0);
  var totalEscapes = Math.max(0, load('escapes', 0) | 0);
  var endlessBest = Math.max(0, load('endlessBest', 0) | 0);

  var screen = 'start';           // start | playing | paused | cleared
  var levelIdx = 0, loop = 0;
  var mode = 'campaign';          // campaign | endless
  var endlessScore = 0, endlessCrossed = 0;
  var grid = [], startTile = { x: 1, y: 1 }, goalTile = { x: 16, y: 1 };
  var shells = [], shellsGot = 0;
  var player = { x: 1.5, y: 1.5, fx: 1, fy: 0, walk: 0 };
  var enemies = [];
  var deaths = 0, runTime = 0, levelTime = 0;
  var invuln = 0, dashCd = 0, dashT = 0, clearT = 0, flashT = 0;
  var particles = [];
  var keys = {};
  var stick = null;               // floating joystick {id, ox, oy, dx, dy}
  var theme = (window.PewPlayTheme && PewPlayTheme.get()) || 'light';
  window.addEventListener('pewplay-theme', function (e) { theme = e.detail.theme; });

  /* ---------- sound: small original WebAudio synth ---------- */
  var AC = null, master = null, waveGain = null;
  function audio() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    AC = new Ctor();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(AC.destination);
    // gentle surf: looped filtered noise with a slow swell
    var len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    var src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    var filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    waveGain = AC.createGain(); waveGain.gain.value = 0.05;
    var lfo = AC.createOscillator(); lfo.frequency.value = 0.09;
    var lfoGain = AC.createGain(); lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain); lfoGain.connect(waveGain.gain);
    src.connect(filt); filt.connect(waveGain); waveGain.connect(master);
    src.start(); lfo.start();
    return AC;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!audio()) return;
    var t = AC.currentTime + (delay || 0);
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  var sfx = {
    click: function () { tone(660, 0.08, 'triangle', 0.12); },
    dash: function () { tone(300, 0.16, 'sawtooth', 0.05, 720); },
    shell: function () { tone(1180, 0.12, 'sine', 0.14); tone(1560, 0.16, 'sine', 0.12, null, 0.07); },
    caught: function () { tone(220, 0.34, 'square', 0.1, 70); tone(110, 0.4, 'triangle', 0.16, 55, 0.03); },
    clear: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.15, null, i * 0.09); }); }
  };

  /* ---------- level setup ---------- */
  function isSolid(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return true;
    var ch = grid[cy][cx];
    return ch === '~' || ch === '#' || ch === 'T';
  }
  function loadLevel(idx, keepRun) {
    levelIdx = idx;
    var def = LEVELS[idx];
    grid = def.map.map(function (row) { return row.split(''); });
    shells = []; shellsGot = 0;
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      if (grid[y][x] === 'S') startTile = { x: x, y: y };
      if (grid[y][x] === 'G') goalTile = { x: x, y: y };
      if (grid[y][x] === 'o') shells.push({ x: x + 0.5, y: y + 0.5, got: false });
    }
    var speedMul = DIFFS[difficulty] * (1 + 0.14 * loop) *
      (mode === 'endless' ? 1 + 0.03 * endlessCrossed : 1);
    enemies = def.enemies.map(function (e) {
      return { x: e[0] + 0.5, y: e[1] + 0.5, dir: e[2], speed: e[3] * speedMul, phase: (e[0] * 1.7 + e[1]) % 6.28 };
    });
    respawn();
    levelTime = 0; invuln = 0.6; dashCd = 0; dashT = 0; particles = []; $('btn-dash').disabled = false;
    if (!keepRun) { deaths = 0; runTime = 0; }
    if (mode !== 'endless' && idx + 1 > unlocked) { unlocked = idx + 1; save('unlocked', unlocked); }
    updateHud();
  }
  function respawn() {
    player.x = startTile.x + 0.5; player.y = startTile.y + 0.5;
    player.fx = 1; player.fy = 0;
  }

  /* ---------- HUD / panels ---------- */
  function fmt(t) { var m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }
  var DIFF_NAMES = { gentle: 'Gentle', normal: 'Normal', fierce: 'Fierce' };
  function updateHud() {
    $('hud-mode-name').textContent = mode === 'endless'
      ? 'Endless crossing'
      : 'Island ' + (levelIdx + 1) + ' \u00b7 ' + LEVELS[levelIdx].name;
    $('hud-mode-sub').textContent = mode === 'endless'
      ? 'Island ' + (endlessCrossed + 1) + ' \u00b7 ' + LEVELS[levelIdx].name + ' \u00b7 ' + DIFF_NAMES[difficulty]
      : DIFF_NAMES[difficulty] + (loop ? ' \u00b7 Round ' + (loop + 1) : ' \u00b7 ' + LEVELS.length + ' islands');
    $('sb-main-label').textContent = mode === 'endless' ? 'Score' : 'Time';
    $('stat-time').textContent = mode === 'endless' ? endlessScore : fmt(runTime);
    $('stat-deaths').textContent = deaths;
    $('stat-shells').textContent = shellsGot + '/' + shells.length;
  }
  function showHud(on) {
    $('hud-mode').classList.toggle('hidden', !on);
    $('scoreboard').classList.toggle('hidden', !on);
    $('hint').classList.toggle('hidden', !on);
    document.body.classList.toggle('in-game', on);
  }
  function announce(msg) { $('live').textContent = msg; }
  function banner(msg) {
    var b = $('banner'); b.textContent = msg; b.classList.remove('hidden');
  }
  function hideBanner() { $('banner').classList.add('hidden'); }

  function showStart() {
    screen = 'start';
    showHud(false);
    hideBanner();
    $('overlay').classList.add('hidden');
    $('start').classList.remove('hidden');
    document.querySelectorAll('[data-diff]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.diff === difficulty ? 'true' : 'false');
    });
    var cont = $('btn-continue');
    if (unlocked > 1) {
      cont.textContent = 'Continue on island ' + unlocked + ' — ' + LEVELS[unlocked - 1].name;
      cont.classList.remove('hidden');
    } else cont.classList.add('hidden');
    $('btn-endless').textContent = endlessBest
      ? 'Endless crossing \u2014 best ' + endlessBest
      : 'Endless crossing';
    var bits = [];
    if (totalEscapes) bits.push(totalEscapes + (totalEscapes === 1 ? ' island escaped' : ' islands escaped'));
    if (bestLoop) bits.push('reached round ' + (bestLoop + 1));
    else if (unlocked > 1) bits.push('furthest island: ' + unlocked + ' of ' + LEVELS.length);
    if (endlessBest) bits.push('endless best: ' + endlessBest);
    $('record').textContent = bits.join(' \u00b7 ');
    $('btn-play').focus({ preventScroll: true });
  }
  function startRun(fromLevel, runMode) {
    audio(); sfx.click();
    mode = runMode === 'endless' ? 'endless' : 'campaign';
    loop = 0; endlessScore = 0; endlessCrossed = 0;
    $('start').classList.add('hidden');
    $('overlay').classList.add('hidden');
    showHud(true);
    resize();
    loadLevel(fromLevel, false);
    screen = 'playing';
    banner(mode === 'endless'
      ? 'Endless crossing \u2014 island 1, ' + LEVELS[0].name
      : 'Island ' + (levelIdx + 1) + ' \u2014 ' + LEVELS[levelIdx].name);
    setTimeout(function () { if (screen === 'playing') hideBanner(); }, 1600);
    announce((mode === 'endless' ? 'Endless crossing. ' : '') +
      'Island ' + (levelIdx + 1) + ', ' + LEVELS[levelIdx].name + '. Reach the checkered tile.');
  }
  function pauseGame() {
    if (screen !== 'playing') return;
    screen = 'paused'; keys = {}; stick = null;
    $('ov-title').textContent = 'Paused';
    $('ov-text').textContent = (mode === 'endless'
      ? 'Endless crossing, island ' + (endlessCrossed + 1) + ' \u2014 ' + LEVELS[levelIdx].name +
        '. Score ' + endlessScore + ' (best ' + endlessBest + '), time ' + fmt(runTime) +
        ', caught ' + deaths + (deaths === 1 ? ' time' : ' times') + '.'
      : 'Island ' + (levelIdx + 1) + ' \u2014 ' + LEVELS[levelIdx].name +
        '. Time ' + fmt(runTime) + ', caught ' + deaths + (deaths === 1 ? ' time' : ' times') + '.');
    $('ov-primary').textContent = 'Resume';
    $('overlay').classList.remove('hidden');
    $('ov-primary').focus({ preventScroll: true });
  }
  function resumeGame() {
    if (screen !== 'paused') return;
    $('overlay').classList.add('hidden');
    screen = 'playing'; sfx.click();
  }

  /* ---------- gameplay ---------- */
  function inputVector() {
    var x = 0, y = 0;
    if (keys.ArrowLeft || keys.KeyA) x -= 1;
    if (keys.ArrowRight || keys.KeyD) x += 1;
    if (keys.ArrowUp || keys.KeyW) y -= 1;
    if (keys.ArrowDown || keys.KeyS) y += 1;
    if (stick && (stick.dx || stick.dy)) { x = stick.dx; y = stick.dy; }
    var m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x: x, y: y, mag: Math.min(1, m) };
  }
  function tryDash() {
    if (screen !== 'playing' || dashCd > 0) return;
    dashT = 0.16; dashCd = 1.1; sfx.dash();
    $('btn-dash').disabled = true;
  }
  function moveAxis(dx, dy) {
    var r = 0.31;
    player.x += dx; player.y += dy;
    var x0 = Math.floor(player.x - r), x1 = Math.floor(player.x + r);
    var y0 = Math.floor(player.y - r), y1 = Math.floor(player.y + r);
    for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
      if (!isSolid(cx, cy)) continue;
      var nx = Math.max(cx, Math.min(player.x, cx + 1));
      var ny = Math.max(cy, Math.min(player.y, cy + 1));
      var ddx = player.x - nx, ddy = player.y - ny;
      var d2 = ddx * ddx + ddy * ddy;
      if (d2 < r * r) {
        if (d2 > 1e-9) {
          var d = Math.sqrt(d2);
          player.x = nx + ddx / d * r; player.y = ny + ddy / d * r;
        } else if (dx > 0) player.x = cx - r;
        else if (dx < 0) player.x = cx + 1 + r;
        else if (dy > 0) player.y = cy - r;
        else if (dy < 0) player.y = cy + 1 + r;
      }
    }
  }
  function burst(x, y, color, n) {
    if (reduced) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, sp = 0.8 + Math.random() * 2.2;
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, t: 0.55, color: color });
    }
  }
  function caught() {
    deaths++; flashT = 0.28; sfx.caught();
    burst(player.x, player.y, '#23232e', 16);
    respawn(); invuln = 1.1; dashT = 0;
    announce('Caught! Back to the shore. Caught ' + deaths + (deaths === 1 ? ' time.' : ' times.'));
    updateHud();
  }
  function cleared() {
    screen = 'cleared'; clearT = 1.5; sfx.clear();
    if (mode === 'endless') {
      endlessCrossed++;
      endlessScore += 100 + shellsGot * 25;
      if (endlessScore > endlessBest) { endlessBest = endlessScore; save('endlessBest', endlessBest); }
    } else { totalEscapes++; save('escapes', totalEscapes); }
    burst(goalTile.x + 0.5, goalTile.y + 0.5, '#f2c14e', 26);
    var last = levelIdx === LEVELS.length - 1;
    banner(mode === 'endless'
      ? 'Crossed! Score ' + endlessScore
      : last ? 'You escaped the last island!' : 'Island cleared!');
    announce(mode === 'endless'
      ? 'Island crossed. Score ' + endlessScore + ', best ' + endlessBest + '.'
      : last ? 'Last island cleared. The islands return, faster.' : 'Island cleared.');
  }
  function nextLevel() {
    hideBanner();
    if (levelIdx === LEVELS.length - 1) {
      loop++;
      if (mode !== 'endless' && loop > bestLoop) { bestLoop = loop; save('bestLoop', bestLoop); }
      loadLevel(0, true);
      banner('Round ' + (loop + 1) + ' — they are faster now');
    } else {
      loadLevel(levelIdx + 1, true);
      banner('Island ' + (levelIdx + 1) + ' — ' + LEVELS[levelIdx].name);
    }
    screen = 'playing';
    setTimeout(function () { if (screen === 'playing') hideBanner(); }, 1600);
    announce('Island ' + (levelIdx + 1) + ', ' + LEVELS[levelIdx].name + '.');
  }

  function update(dt) {
    if (flashT > 0) flashT -= dt;
    particles = particles.filter(function (p) {
      p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; return p.t > 0;
    });
    if (screen === 'cleared') {
      clearT -= dt;
      if (clearT <= 0) nextLevel();
      return;
    }
    if (screen !== 'playing') return;
    runTime += dt; levelTime += dt;
    if (invuln > 0) invuln -= dt;
    if (dashCd > 0) { dashCd -= dt; if (dashCd <= 0) $('btn-dash').disabled = false; }
    if (dashT > 0) dashT -= dt;

    var v = inputVector();
    if (v.mag > 0.05) { player.fx = v.x / (v.mag || 1); player.fy = v.y / (v.mag || 1); player.walk += dt * 9; }
    var speed = 3.45 * (dashT > 0 ? 2.25 : 1);
    var steps = Math.max(1, Math.ceil(speed * dt / 0.08));
    for (var i = 0; i < steps; i++) {
      moveAxis(v.x * speed * dt / steps, 0);
      moveAxis(0, v.y * speed * dt / steps);
    }
    if (dashT > 0 && !reduced && Math.random() < 0.7)
      particles.push({ x: player.x, y: player.y, vx: -v.x, vy: -v.y, t: 0.3, color: '#ff9a8a' });

    enemies.forEach(function (e) {
      var ny = e.y + e.dir * e.speed * dt;
      var ahead = Math.floor(ny + e.dir * 0.34);
      if (isSolid(Math.floor(e.x), ahead)) {
        e.dir *= -1;
        ny = e.y + e.dir * e.speed * dt;
      }
      e.y = ny;
    });

    shells.forEach(function (s) {
      if (!s.got && Math.hypot(player.x - s.x, player.y - s.y) < 0.52) {
        s.got = true; shellsGot++; sfx.shell(); burst(s.x, s.y, '#ffb7c9', 10); updateHud();
      }
    });

    if (invuln <= 0) {
      for (var j = 0; j < enemies.length; j++) {
        if (Math.hypot(player.x - enemies[j].x, player.y - enemies[j].y) < 0.58) { caught(); break; }
      }
    }
    if (screen === 'playing' &&
        Math.hypot(player.x - (goalTile.x + 0.5), player.y - (goalTile.y + 0.5)) < 0.46) cleared();
    updateHud();
  }

  /* ---------- drawing ---------- */
  var view = { w: 0, h: 0, tile: 32, ox: 0, oy: 0 };
  function resize() {
    var r = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    view.w = Math.max(50, r.width); view.h = Math.max(50, r.height);
    canvas.width = Math.round(view.w * dpr); canvas.height = Math.round(view.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.tile = Math.min(view.w / COLS, view.h / ROWS);
    view.ox = (view.w - view.tile * COLS) / 2;
    view.oy = (view.h - view.tile * ROWS) / 2;
  }
  window.addEventListener('resize', resize);

  var PAL = {
    light: { sea1: '#2b8fb8', sea2: '#1d6f96', foam: 'rgba(255,255,255,0.85)', sand1: '#f4d98f', sand2: '#eecf7e',
             speck: 'rgba(180,140,70,0.35)', rock: '#8d93a5', rockDark: '#6d7285', trunk: '#8a5a2b', leaf: '#2e9e6b', leafDark: '#237a52' },
    dark: { sea1: '#14425e', sea2: '#0c2c42', foam: 'rgba(190,230,245,0.55)', sand1: '#c9a869', sand2: '#bb9a5c',
            speck: 'rgba(120,90,40,0.4)', rock: '#5d6274', rockDark: '#454a5c', trunk: '#6e4520', leaf: '#1f7a52', leafDark: '#175c3e' }
  };
  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }

  function draw(now) {
    var p = PAL[theme] || PAL.light, t = view.tile;
    var grad = ctx.createLinearGradient(0, 0, 0, view.h);
    grad.addColorStop(0, p.sea1); grad.addColorStop(1, p.sea2);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
    // drifting wave marks on the open sea
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = Math.max(1.4, t * 0.045); ctx.lineCap = 'round';
    var drift = reduced ? 0 : (now * 0.012) % (t * 2);
    for (var wy = 0; wy < view.h / (t * 1.4) + 1; wy++) for (var wx = -1; wx < view.w / (t * 2) + 1; wx++) {
      var px = wx * t * 2 + drift + (wy % 2) * t, py = wy * t * 1.4 + t * 0.7;
      if (px > view.ox - t && px < view.ox + t * COLS + t && py > view.oy - t && py < view.oy + t * ROWS + t) continue;
      ctx.beginPath(); ctx.arc(px, py, t * 0.32, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }

    function X(cx) { return view.ox + cx * t; }
    function Y(cy) { return view.oy + cy * t; }

    // distant islets where the sea is empty (portrait bands, wide screens)
    [[0.1, 0.12, 1], [0.88, 0.16, 0.8], [0.16, 0.9, 0.9], [0.9, 0.88, 1.1], [0.5, 0.06, 0.7], [0.55, 0.95, 0.75]].forEach(function (isle) {
      var ix = view.w * isle[0], iy = view.h * isle[1], ir = t * 0.85 * isle[2];
      if (ix > view.ox - ir * 1.6 && ix < view.ox + t * COLS + ir * 1.6 &&
          iy > view.oy - ir * 1.2 && iy < view.oy + t * ROWS + ir * 1.2) return;
      ctx.fillStyle = p.sand2;
      ctx.beginPath(); ctx.ellipse(ix, iy, ir, ir * 0.42, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = p.foam; ctx.lineWidth = Math.max(1.6, t * 0.05);
      ctx.beginPath(); ctx.ellipse(ix, iy, ir * 1.12, ir * 0.52, 0, 0, 6.283); ctx.stroke();
      drawPalm(ix, iy + ir * 0.1, t * 0.8 * isle[2], p, isle[0] * 7, now);
    });

    // sand + foam edge
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      if (grid[y][x] === '~') continue;
      ctx.fillStyle = (x + y) % 2 ? p.sand1 : p.sand2;
      ctx.fillRect(X(x) - 0.5, Y(y) - 0.5, t + 1, t + 1);
    }
    ctx.strokeStyle = p.foam; ctx.lineWidth = Math.max(2, t * 0.09);
    for (var y2 = 0; y2 < ROWS; y2++) for (var x2 = 0; x2 < COLS; x2++) {
      if (grid[y2][x2] === '~') continue;
      ctx.beginPath();
      if (y2 === 0 || grid[y2 - 1][x2] === '~') { ctx.moveTo(X(x2), Y(y2)); ctx.lineTo(X(x2 + 1), Y(y2)); }
      if (y2 === ROWS - 1 || grid[y2 + 1][x2] === '~') { ctx.moveTo(X(x2), Y(y2 + 1)); ctx.lineTo(X(x2 + 1), Y(y2 + 1)); }
      if (x2 === 0 || grid[y2][x2 - 1] === '~') { ctx.moveTo(X(x2), Y(y2)); ctx.lineTo(X(x2), Y(y2 + 1)); }
      if (x2 === COLS - 1 || grid[y2][x2 + 1] === '~') { ctx.moveTo(X(x2 + 1), Y(y2)); ctx.lineTo(X(x2 + 1), Y(y2 + 1)); }
      ctx.stroke();
      // speckles
      ctx.fillStyle = p.speck;
      for (var s = 0; s < 3; s++) {
        var hx = hash(x2 * 3 + s, y2), hy = hash(x2, y2 * 3 + s);
        ctx.beginPath(); ctx.arc(X(x2 + 0.15 + hx * 0.7), Y(y2 + 0.15 + hy * 0.7), Math.max(1, t * 0.028), 0, 6.283); ctx.fill();
      }
    }

    // start stone + goal checkered tile
    ctx.fillStyle = p.rock;
    roundRect(X(startTile.x + 0.12), Y(startTile.y + 0.12), t * 0.76, t * 0.76, t * 0.16); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(X(startTile.x + 0.5), Y(startTile.y + 0.5), t * 0.13, 0, 6.283); ctx.fill();
    var pulse = reduced ? 0 : Math.sin(now * 0.005) * 0.05;
    ctx.save();
    ctx.shadowColor = 'rgba(242,193,78,0.9)'; ctx.shadowBlur = t * (0.35 + pulse);
    var gx = X(goalTile.x + 0.1), gy = Y(goalTile.y + 0.1), gs = t * 0.8, cell = gs / 4;
    for (var gyi = 0; gyi < 4; gyi++) for (var gxi = 0; gxi < 4; gxi++) {
      ctx.fillStyle = (gxi + gyi) % 2 ? '#23232e' : '#ffffff';
      ctx.fillRect(gx + gxi * cell, gy + gyi * cell, cell + 0.5, cell + 0.5);
    }
    ctx.restore();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.strokeRect(gx, gy, gs, gs);

    // shells
    shells.forEach(function (sh) {
      if (sh.got) return;
      var sx = X(sh.x), sy = Y(sh.y), r = t * 0.2;
      ctx.fillStyle = '#ffb7c9';
      ctx.beginPath(); ctx.arc(sx, sy + r * 0.3, r, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e57b9c'; ctx.lineWidth = Math.max(1.2, t * 0.04);
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(sx, sy + r * 0.3);
        ctx.lineTo(sx + i * r * 0.72, sy - r * (i === 0 ? 1 : 0.72)); ctx.stroke();
      }
    });

    // rocks and palms (drawn after flat ground, before actors)
    for (var y3 = 0; y3 < ROWS; y3++) for (var x3 = 0; x3 < COLS; x3++) {
      var ch = grid[y3][x3];
      if (ch === '#') drawRock(X(x3 + 0.5), Y(y3 + 0.54), t, p, hash(x3, y3));
      else if (ch === 'T') drawPalm(X(x3 + 0.5), Y(y3 + 0.82), t, p, hash(x3, y3), now);
    }

    // patrol lane hints: faint dotted line along each creature's column
    ctx.fillStyle = 'rgba(35,35,46,0.16)';
    enemies.forEach(function (e) {
      var cx = Math.floor(e.x);
      for (var ly = 0; ly < ROWS; ly++) {
        if (isSolid(cx, ly)) continue;
        ctx.beginPath(); ctx.arc(X(cx + 0.5), Y(ly + 0.5), Math.max(1.4, t * 0.045), 0, 6.283); ctx.fill();
      }
    });

    enemies.forEach(function (e) { drawCreature(X(e.x), Y(e.y), t, e, now); });

    // player (blink while invulnerable after being caught)
    var blink = invuln > 0 && screen === 'playing' && Math.floor(now / 110) % 2 === 0;
    if (!blink) drawWanderer(X(player.x), Y(player.y), t, now);
    if (dashCd <= 0 && screen === 'playing') {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = Math.max(1.6, t * 0.05);
      ctx.beginPath(); ctx.arc(X(player.x), Y(player.y), t * 0.44, 0, 6.283); ctx.stroke();
    }

    particles.forEach(function (pt) {
      ctx.globalAlpha = Math.max(0, pt.t / 0.55);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(X(pt.x), Y(pt.y), t * 0.09, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = 1;

    if (flashT > 0) {
      ctx.fillStyle = 'rgba(20,16,40,' + Math.min(0.45, flashT * 1.4) + ')';
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (stick) {
      ctx.fillStyle = 'rgba(12,40,56,0.20)';
      ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 44, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 44, 0, 6.283); ctx.stroke();
      ctx.fillStyle = 'rgba(232,78,63,0.72)';
      ctx.beginPath(); ctx.arc(stick.ox + stick.dx * 32, stick.oy + stick.dy * 32, 18, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(stick.ox + stick.dx * 32, stick.oy + stick.dy * 32, 18, 0, 6.283); ctx.stroke();
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawRock(cx, cy, t, p, seed) {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.3, t * 0.42, t * 0.13, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = p.rock;
    ctx.beginPath();
    ctx.moveTo(cx - t * 0.42, cy + t * 0.32);
    ctx.lineTo(cx - t * (0.3 + seed * 0.12), cy - t * 0.18);
    ctx.lineTo(cx - t * 0.05, cy - t * 0.4);
    ctx.lineTo(cx + t * 0.3, cy - t * 0.22);
    ctx.lineTo(cx + t * 0.44, cy + t * 0.32);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.rockDark;
    ctx.beginPath();
    ctx.moveTo(cx - t * 0.05, cy - t * 0.4);
    ctx.lineTo(cx + t * 0.3, cy - t * 0.22);
    ctx.lineTo(cx + t * 0.44, cy + t * 0.32);
    ctx.lineTo(cx + t * 0.08, cy + t * 0.32);
    ctx.closePath(); ctx.fill();
  }
  function drawPalm(cx, baseY, t, p, seed, now) {
    var sway = reduced ? 0 : Math.sin(now * 0.0012 + seed * 6.28) * t * 0.03;
    var topX = cx + t * 0.16 + sway, topY = baseY - t * 0.95;
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath(); ctx.ellipse(cx + t * 0.1, baseY + t * 0.04, t * 0.4, t * 0.11, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = p.trunk; ctx.lineWidth = t * 0.13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + t * 0.02, baseY - t * 0.55, topX, topY); ctx.stroke();
    ctx.lineWidth = t * 0.09;
    for (var i = 0; i < 6; i++) {
      var a = Math.PI * (0.08 + i * 0.17);
      ctx.strokeStyle = i % 2 ? p.leaf : p.leafDark;
      ctx.beginPath(); ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * t * 0.42, topY - Math.sin(a) * t * 0.4,
                           topX + Math.cos(a) * t * 0.62, topY - Math.sin(a) * t * 0.34 + t * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(topX - t * 0.09, topY + t * 0.08, t * 0.085, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(topX + t * 0.09, topY + t * 0.1, t * 0.075, 0, 6.283); ctx.fill();
  }
  function drawCreature(cx, cy, t, e, now) {
    var bob = reduced ? 0 : Math.sin(now * 0.006 + e.phase) * t * 0.045;
    cy += bob;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.36, t * 0.36, t * 0.11, 0, 0, 6.283); ctx.fill();
    // tentacle skirt
    ctx.fillStyle = '#2c2c3d';
    for (var i = -2; i <= 2; i++) {
      var wob = reduced ? 0 : Math.sin(now * 0.01 + e.phase + i * 1.3) * t * 0.05;
      ctx.beginPath();
      ctx.ellipse(cx + i * t * 0.16, cy + t * 0.3 + Math.abs(i) * -t * 0.02 + wob * 0.4, t * 0.09, t * 0.17, i * 0.24, 0, 6.283);
      ctx.fill();
    }
    // body
    var g = ctx.createRadialGradient(cx - t * 0.12, cy - t * 0.16, t * 0.08, cx, cy, t * 0.46);
    g.addColorStop(0, '#45455e'); g.addColorStop(1, '#1d1d2b');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy, t * 0.4, t * 0.37, 0, 0, 6.283); ctx.fill();
    // horns
    ctx.fillStyle = '#1d1d2b';
    [-1, 1].forEach(function (s) {
      ctx.beginPath();
      ctx.moveTo(cx + s * t * 0.2, cy - t * 0.3);
      ctx.lineTo(cx + s * t * 0.42, cy - t * 0.52);
      ctx.lineTo(cx + s * t * 0.38, cy - t * 0.18);
      ctx.closePath(); ctx.fill();
    });
    // amber eyes look along the patrol direction
    var look = e.dir * t * 0.05;
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = '#ffb020';
      ctx.beginPath(); ctx.ellipse(cx + s * t * 0.15, cy - t * 0.06 + look, t * 0.085, t * 0.11, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#1d1d2b';
      ctx.beginPath(); ctx.ellipse(cx + s * t * 0.15, cy - t * 0.06 + look * 1.6, t * 0.035, t * 0.07, 0, 0, 6.283); ctx.fill();
    });
    // little fangs
    ctx.fillStyle = '#f4f1e6';
    [-1, 1].forEach(function (s) {
      ctx.beginPath();
      ctx.moveTo(cx + s * t * 0.13 - t * 0.045, cy + t * 0.16);
      ctx.lineTo(cx + s * t * 0.13 + t * 0.045, cy + t * 0.16);
      ctx.lineTo(cx + s * t * 0.13, cy + t * 0.27);
      ctx.closePath(); ctx.fill();
    });
  }
  function drawWanderer(cx, cy, t, now) {
    var moving = inputVector().mag > 0.05 && screen === 'playing';
    var bob = moving && !reduced ? Math.abs(Math.sin(player.walk)) * t * 0.05 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.36, t * 0.3, t * 0.1, 0, 0, 6.283); ctx.fill();
    cy -= bob;
    // coral cloak
    var g = ctx.createRadialGradient(cx - t * 0.1, cy - t * 0.18, t * 0.08, cx, cy, t * 0.44);
    g.addColorStop(0, '#ff8a7a'); g.addColorStop(1, '#e84e3f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy - t * 0.42);
    ctx.quadraticCurveTo(cx + t * 0.38, cy - t * 0.3, cx + t * 0.34, cy + t * 0.34);
    ctx.quadraticCurveTo(cx, cy + t * 0.46, cx - t * 0.34, cy + t * 0.34);
    ctx.quadraticCurveTo(cx - t * 0.38, cy - t * 0.3, cx, cy - t * 0.42);
    ctx.fill();
    // hood + face, offset towards facing
    var fx = player.fx * t * 0.07, fy = player.fy * t * 0.05;
    ctx.fillStyle = '#fff3e2';
    ctx.beginPath(); ctx.arc(cx + fx, cy - t * 0.16 + fy, t * 0.21, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(cx + fx, cy - t * 0.13 + fy, t * 0.155, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#23232e';
    [-1, 1].forEach(function (s) {
      ctx.beginPath(); ctx.arc(cx + fx + s * t * 0.06 + player.fx * t * 0.03, cy - t * 0.14 + fy + player.fy * t * 0.03, t * 0.022, 0, 6.283); ctx.fill();
    });
    // teal scarf trailing behind
    ctx.strokeStyle = '#2ea8a0'; ctx.lineWidth = t * 0.1; ctx.lineCap = 'round';
    var wave = reduced ? 0 : Math.sin(now * 0.008) * t * 0.05;
    ctx.beginPath();
    ctx.moveTo(cx - player.fx * t * 0.12, cy + t * 0.02);
    ctx.quadraticCurveTo(cx - player.fx * t * 0.4, cy + t * 0.08 + wave,
                         cx - player.fx * t * 0.58, cy - t * 0.02 + wave * 1.6);
    ctx.stroke();
  }

  /* ---------- main loop ---------- */
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (screen !== 'start') { update(dt); draw(now); }
    requestAnimationFrame(frame);
  }

  /* ---------- input ---------- */
  window.addEventListener('keydown', function (e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0 && screen === 'playing') e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') tryDash();
    if (e.code === 'KeyM') toggleSound();
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (e.code === 'Escape' && fsElement()) return; // Esc leaves fullscreen, no pause
      if (screen === 'playing') pauseGame();
      else if (screen === 'paused') resumeGame();
    }
    if (e.code === 'Enter' && screen === 'start') startRun(0);
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && screen === 'playing') pauseGame();
  });

  // floating joystick on the field (mouse or touch drag)
  canvas.addEventListener('pointerdown', function (e) {
    if (screen !== 'playing' || stick) return;
    document.body.classList.toggle('touch', e.pointerType === 'touch' || document.body.classList.contains('touch'));
    var r = canvas.getBoundingClientRect();
    stick = { id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, dx: 0, dy: 0 };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!stick || e.pointerId !== stick.id) return;
    var r = canvas.getBoundingClientRect();
    var dx = (e.clientX - r.left - stick.ox) / 46, dy = (e.clientY - r.top - stick.oy) / 46;
    var m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    if (m < 0.18) { dx = 0; dy = 0; }
    stick.dx = dx; stick.dy = dy;
  });
  function endStick(e) { if (stick && e.pointerId === stick.id) stick = null; }
  canvas.addEventListener('pointerup', endStick);
  canvas.addEventListener('pointercancel', endStick);
  canvas.addEventListener('dblclick', function () { tryDash(); });

  // DASH button (touch only, ghost at rest); movement is the floating
  // joystick above, so the other thumb keeps steering while you dash.
  var dashBtn = $('btn-dash');
  dashBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault(); dashBtn.classList.add('on'); tryDash();
  });
  dashBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    dashBtn.addEventListener(ev, function () { dashBtn.classList.remove('on'); });
  });

  function toggleSound() {
    muted = !muted; save('muted', muted);
    if (master) master.gain.value = muted ? 0 : 0.9;
    var b = $('btn-sound');
    b.setAttribute('aria-pressed', muted ? 'false' : 'true');
    b.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
    if (!muted) { audio(); sfx.click(); }
  }
  $('btn-sound').addEventListener('click', toggleSound);
  if (muted) {
    $('btn-sound').setAttribute('aria-pressed', 'false');
    $('btn-sound').setAttribute('aria-label', 'Sound off');
  }
  $('btn-pause').addEventListener('click', function () {
    if (screen === 'playing') pauseGame(); else if (screen === 'paused') resumeGame();
  });
  document.querySelectorAll('[data-diff]').forEach(function (b) {
    b.addEventListener('click', function () {
      difficulty = b.dataset.diff; save('difficulty', difficulty); audio(); sfx.click(); showStart();
    });
  });
  $('btn-play').addEventListener('click', function () { startRun(0); });
  $('btn-continue').addEventListener('click', function () { startRun(unlocked - 1); });
  $('btn-endless').addEventListener('click', function () { startRun(0, 'endless'); });
  $('ov-primary').addEventListener('click', resumeGame);
  $('ov-secondary').addEventListener('click', function () {
    $('overlay').classList.add('hidden');
    loadLevel(levelIdx, true); screen = 'playing'; sfx.click();
    announce('Island restarted.');
  });
  $('ov-tertiary').addEventListener('click', function () { sfx.click(); showStart(); });

  /* ---------- Fullscreen: red button inside the game, also in menu ----------
     Safari on iPhone has no element fullscreen: the button stays hidden.
     If the request is refused (iframe without allowfullscreen) it hides. */
  var btnFs = $('btn-fullscreen');
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var el = document.documentElement;
    return !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
              (el.requestFullscreen || el.webkitRequestFullscreen));
  }
  function syncFs() { btnFs.setAttribute('aria-label', fsElement() ? 'Exit fullscreen' : 'Enter fullscreen'); }
  if (!fsSupported()) btnFs.classList.add('hidden');
  document.addEventListener('fullscreenchange', function () { syncFs(); resize(); });
  document.addEventListener('webkitfullscreenchange', function () { syncFs(); resize(); });
  btnFs.addEventListener('click', function () {
    this.blur();
    try {
      var pr;
      if (fsElement()) pr = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      else {
        var el = document.documentElement;
        pr = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen();
      }
      if (pr && pr.catch) pr.catch(function () { btnFs.classList.add('hidden'); });
    } catch (err) { btnFs.classList.add('hidden'); }
  });

  loadLevel(0, false);
  showStart();
  resize();
  requestAnimationFrame(frame);

  window.BackToIsland = {
    state: function () {
      return {
        screen: screen, level: levelIdx + 1, levelName: LEVELS[levelIdx].name, loop: loop,
        player: { x: player.x, y: player.y },
        enemies: enemies.map(function (e) { return { x: e.x, y: e.y, dir: e.dir, speed: e.speed }; }),
        start: { x: startTile.x + 0.5, y: startTile.y + 0.5 },
        goal: { x: goalTile.x + 0.5, y: goalTile.y + 0.5 },
        grid: grid.map(function (r) { return r.join(''); }),
        deaths: deaths, time: runTime, shells: shellsGot, shellsTotal: shells.length,
        difficulty: difficulty, muted: muted, unlocked: unlocked, escapes: totalEscapes,
        mode: mode, endlessScore: endlessScore, endlessCrossed: endlessCrossed, endlessBest: endlessBest,
        dashReady: dashCd <= 0
      };
    }
  };
})();
