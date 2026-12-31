/* ============================================================
   2027 새해 깜짝 선물 — 원철프로그램연구소
   Pure Canvas 2D + CSS + Web Audio synthesis. No external libraries.
   ============================================================ */
(function () {
  'use strict';

  // ---------------------------------------------------------- helpers
  var TAU = Math.PI * 2;
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function starPath(c, x, y, R, r, rot) {
    c.beginPath();
    for (var i = 0; i < 10; i++) {
      var rad = (i & 1) ? r : R;
      var a = rot + i * Math.PI / 5;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }

  // ---------------------------------------------------------- DOM
  var canvas = $('scene');
  var ctx = canvas.getContext('2d', { alpha: false });
  var starBtn = $('starBtn');
  var starWrap = $('starWrap');
  var soundBtn = $('soundBtn');
  var soundIcon = $('soundIcon');
  var topName = $('topName');
  var cdEl = $('countdown');
  var cdNum = $('countdownNum');
  var balloonEl = $('balloon');
  var balloonName = $('balloonName');
  var cardEl = $('card');
  var cardFrom = $('cardFrom');
  var cardMsg = $('cardMsg');
  var reburstBtn = $('reburst');
  var nameInput = $('nameInput');
  var msgInput = $('msgInput');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var copyBtn = $('copyBtn');
  var shareBtn = $('shareBtn');
  var linkOut = $('linkOut');
  var linkField = $('linkField');
  var toastEl = $('toast');

  // ---------------------------------------------------------- text / URL params
  var DEFAULT_FROM = '이원철';
  var DEFAULT_MSG = '2027년 정미년, 웃음과 행운이 가득하고 바라는 일 모두 이루어지길 바라요!';
  var PRESETS = {
    default: DEFAULT_MSG,
    family: '2027년 새해, 우리 가족 늘 건강하고 웃는 일만 가득하길! 사랑해요 ❤️',
    biz: '2027년 정미년, 새해 복 많이 받으세요. 함께해 주셔서 감사드리며, 올 한 해 하시는 일 모두 대박나시길 바랍니다!'
  };
  function cleanText(s, max) {
    var t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(t).slice(0, max).join('');
  }
  var qs = new URLSearchParams(location.search);
  var sender = cleanText(qs.get('from'), 24) || DEFAULT_FROM;
  var message = cleanText(qs.get('msg'), 160) || DEFAULT_MSG;

  topName.textContent = sender;
  balloonName.textContent = sender;
  cardFrom.textContent = sender;
  cardMsg.textContent = message;
  document.title = sender + '님이 보낸 2027 새해 깜짝 선물 🎆';
  msgInput.value = PRESETS.default;

  // ---------------------------------------------------------- Sound (Web Audio synthesis)
  var Sound = (function () {
    var ac = null, master = null, noiseBuf = null;
    var enabled = true, popAt = -1, launchAt = -1;

    function ensure() {
      if (ac) return true;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        ac = new AC();
        master = ac.createGain();
        master.gain.value = enabled ? 0.5 : 0.0001;
        master.connect(ac.destination);
        var len = Math.floor(ac.sampleRate * 1.0);
        noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ac = null; return false; }
      return true;
    }
    function resume() { if (ac && ac.state === 'suspended') { try { ac.resume(); } catch (e) {} } }
    function setEnabled(v) {
      enabled = !!v;
      if (ac && master) { try { master.gain.setTargetAtTime(enabled ? 0.5 : 0.0001, ac.currentTime, 0.02); } catch (e) {} }
    }
    function note(freq, dur, o) {
      if (!enabled || !ensure()) return;
      o = o || {};
      var t0 = ac.currentTime + (o.when || 0);
      try {
        var osc = ac.createOscillator(), g = ac.createGain();
        osc.type = o.type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t0 + dur);
        var gain = o.gain == null ? 0.15 : o.gain;
        var att = o.attack || 0.006;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + att);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g); g.connect(master);
        osc.start(t0); osc.stop(t0 + dur + 0.06);
      } catch (e) {}
    }
    function noise(dur, o) {
      if (!enabled || !ensure()) return;
      o = o || {};
      var t0 = ac.currentTime + (o.when || 0);
      try {
        var src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        var flt = ac.createBiquadFilter(); flt.type = o.type || 'lowpass';
        flt.Q.value = o.q == null ? 0.9 : o.q;
        flt.frequency.setValueAtTime(Math.max(40, o.f0 || 3000), t0);
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1 || 300), t0 + dur);
        var g = ac.createGain();
        var gain = o.gain == null ? 0.12 : o.gain;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + (o.attack || 0.008));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(flt); flt.connect(g); g.connect(master);
        src.start(t0, Math.random() * 0.4); src.stop(t0 + dur + 0.05);
      } catch (e) {}
    }
    return {
      ensure: ensure,
      resume: resume,
      setEnabled: setEnabled,
      isEnabled: function () { return enabled; },
      chime: function () {
        if (!enabled || !ensure()) return;
        resume();
        [1046.5, 1318.5, 1568.0, 2093.0].forEach(function (f, i) {
          note(f, 1.4, { type: 'sine', gain: 0.17, when: i * 0.07 });
          note(f / 2, 1.0, { type: 'triangle', gain: 0.05, when: i * 0.07 });
        });
        noise(0.5, { gain: 0.04, f0: 8000, f1: 3000, type: 'highpass', when: 0.05 });
      },
      tick: function (n) {
        if (!enabled || !ensure()) return;
        if (n > 1) {
          note(587.33, 0.22, { type: 'triangle', gain: 0.2 });
          note(1174.66, 0.16, { type: 'sine', gain: 0.08 });
        } else {
          note(880, 0.36, { type: 'triangle', gain: 0.24 });
          note(1760, 0.3, { type: 'sine', gain: 0.07 });
          noise(0.45, { gain: 0.05, f0: 7000, f1: 2500, type: 'highpass' });
        }
      },
      boom: function () {
        if (!enabled || !ensure()) return;
        noise(0.95, { gain: 0.4, f0: 2800, f1: 110, type: 'lowpass' });
        noise(0.22, { gain: 0.18, f0: 9000, f1: 3200, type: 'highpass' });
        note(118, 1.1, { type: 'sine', gain: 0.4, slide: 36 });
      },
      fanfare: function (delay) {
        if (!enabled || !ensure()) return;
        var t = delay || 0;
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0, 2093.0].forEach(function (f, i) {
          note(f, 0.95, { type: 'triangle', gain: 0.11, when: t + i * 0.085 });
          note(f * 2, 0.6, { type: 'sine', gain: 0.04, when: t + i * 0.085 });
        });
        note(130.81, 1.8, { type: 'triangle', gain: 0.2, when: t });
        noise(1.2, { gain: 0.035, f0: 9000, f1: 5000, type: 'highpass', when: t + 0.1 });
      },
      launch: function () {
        if (!enabled || !ensure()) return;
        var t = ac.currentTime; if (t - launchAt < 0.12) return; launchAt = t;
        noise(0.4, { gain: 0.035, f0: 500, f1: 2200, type: 'bandpass', q: 2 });
      },
      pop: function (strength) {
        if (!enabled || !ensure()) return;
        var t = ac.currentTime; if (t - popAt < 0.13) return; popAt = t;
        var s = clamp(strength || 1, 0.5, 1.5);
        noise(0.28, { gain: 0.085 * s, f0: 1900, f1: 170, type: 'bandpass', q: 0.8 });
        noise(0.55, { gain: 0.03 * s, f0: 7500, f1: 3500, type: 'highpass', when: 0.02 });
      },
      click: function () {
        if (!enabled || !ensure()) return;
        note(880, 0.07, { type: 'triangle', gain: 0.06 });
        note(1320, 0.06, { type: 'sine', gain: 0.04, when: 0.02 });
      },
      error: function () {
        if (!enabled || !ensure()) return;
        note(220, 0.16, { type: 'triangle', gain: 0.1 });
      }
    };
  })();

  // ---------------------------------------------------------- layout / scene state
  var W = 0, H = 0, DPR = 1, cx = 0, narrow = false, scale = 1;
  var horizonY = 0, treeTopY = 0, treeBaseY = 0, treeHalfW = 0;
  var bg = null;
  var tree = null;
  var snow = [];
  var skyStars = [];

  var COLORS = {
    gold: '255,205,105', amber: '255,165,64', white: '255,246,222', pink: '255,120,180',
    cyan: '110,205,255', violet: '170,135,255', green: '120,240,170', blue: '120,170,255',
    red: '255,110,110', orange: '255,150,70'
  };
  var SPR = {};
  function makeGlow(rgb) {
    var S = 64, c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.16, 'rgba(' + rgb + ',0.98)');
    gr.addColorStop(0.42, 'rgba(' + rgb + ',0.38)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, TAU); g.fill();
    return c;
  }
  function buildSprites() {
    if (SPR.gold) return;
    Object.keys(COLORS).forEach(function (k) { SPR[k] = makeGlow(COLORS[k]); });
  }

  function layout() {
    W = Math.max(300, window.innerWidth || 390);
    H = Math.max(320, window.innerHeight || 844);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(W * DPR));
    canvas.height = Math.max(1, Math.round(H * DPR));
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    narrow = W < 720;
    cx = W / 2;
    horizonY = H * (narrow ? 0.545 : 0.63);
    treeBaseY = H * (narrow ? 0.575 : 0.745);
    treeHalfW = narrow ? Math.min(W * 0.24, H * 0.16) : Math.min(W * 0.17, H * 0.215);
    treeTopY = treeBaseY - treeHalfW * (narrow ? 2.75 : 2.4);
    var minTop = H * 0.155 + treeHalfW * 0.5; // keep the topper star clear of the header
    if (treeTopY < minTop) treeTopY = minTop;
    scale = clamp(H / 860, 0.7, 1.25);

    buildBackground();
    buildTree();
    buildSnow();
    buildSkyStars();

    cdEl.style.top = ((treeTopY + treeBaseY) * 0.47).toFixed(1) + 'px';

    // 2027 balloon: on wide screens place it beside the tree (left side); on narrow CSS pins it top-right
    if (narrow) {
      balloonEl.style.left = '';
      balloonEl.style.top = '';
    } else {
      balloonEl.style.left = Math.max(10, cx - treeHalfW * 1.1 - 116).toFixed(1) + 'px';
      balloonEl.style.top = (treeTopY + (treeBaseY - treeTopY) * 0.26).toFixed(1) + 'px';
    }
  }

  // ---------------------------------------------------------- background (prerendered once per resize)
  function buildBackground() {
    var c = document.createElement('canvas');
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
    var g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    var hy = horizonY;
    var gapHalf = treeHalfW + Math.max(16, W * 0.018);
    var band = W / 2 - gapHalf;

    // --- sky
    var sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#04061a');
    sky.addColorStop(0.45, '#0a1136');
    sky.addColorStop(0.8, '#131b4a');
    sky.addColorStop(1, '#1c2358');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, hy + 2);

    // horizon glow
    var glow = g.createRadialGradient(cx, hy, 0, cx, hy, W * 0.58);
    glow.addColorStop(0, 'rgba(118, 92, 224, 0.34)');
    glow.addColorStop(0.45, 'rgba(70, 60, 160, 0.17)');
    glow.addColorStop(1, 'rgba(20, 20, 60, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, hy);

    // --- far skyline inside the gap
    var rnd = mulberry32(77);
    var fxs = cx - gapHalf * 1.06;
    while (fxs < cx + gapHalf * 1.06) {
      var bw = (gapHalf * 2.12) * (0.06 + rnd() * 0.075);
      var bh = H * (0.035 + rnd() * 0.085);
      g.fillStyle = rnd() < 0.5 ? '#0c1234' : '#0a0f2c';
      g.fillRect(fxs, hy - bh, bw + 0.5, bh);
      var cols = Math.max(2, Math.floor(bw / 7));
      var rowsF = Math.max(1, Math.floor(bh / 9));
      for (var i = 0; i < cols * rowsF; i++) {
        if (rnd() < 0.4) {
          g.fillStyle = rnd() < 0.7 ? 'rgba(255,214,130,.5)' : 'rgba(150,190,255,.45)';
          g.fillRect(fxs + 2 + Math.floor(rnd() * cols) * (bw / cols), hy - bh + 3 + Math.floor(rnd() * rowsF) * 9, 2.4, 3.4);
        }
      }
      fxs += bw + 2;
    }

    // --- side buildings (left / right)
    drawSide(g, -1, 1337, gapHalf, band);
    drawSide(g, 1, 7331, gapHalf, band);

    // --- ground
    var gr = g.createLinearGradient(0, hy, 0, H);
    gr.addColorStop(0, '#131a40');
    gr.addColorStop(0.3, '#0a0f2c');
    gr.addColorStop(1, '#04061a');
    g.fillStyle = gr;
    g.fillRect(0, hy, W, H - hy);

    // faint perspective plaza lines
    g.strokeStyle = 'rgba(120, 140, 220, 0.09)';
    g.lineWidth = 1;
    for (var pi = -4; pi <= 4; pi++) {
      g.beginPath();
      g.moveTo(cx + pi * W * 0.035, hy);
      g.lineTo(cx + pi * W * 0.24, H);
      g.stroke();
    }

    // horizon light line
    var lineG = g.createLinearGradient(0, 0, W, 0);
    lineG.addColorStop(0, 'rgba(255,180,90,0)');
    lineG.addColorStop(0.5, 'rgba(255,190,110,0.3)');
    lineG.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = lineG;
    g.fillRect(0, hy - 1, W, 2);

    // warm spill from the city onto the ground
    var spill = g.createLinearGradient(0, hy, 0, hy + (H - hy) * 0.35);
    spill.addColorStop(0, 'rgba(255,170,80,0.10)');
    spill.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = spill;
    g.fillRect(0, hy, W, (H - hy) * 0.35);

    // --- lamps, garlands
    drawLamps(g, gapHalf, band);

    bg = c;
  }

  function drawSide(g, side, seed, gapHalf, band) {
    var rnd = mulberry32(seed);
    var hy = horizonY;
    var fracs = [0.17, 0.23, 0.28, 0.32];
    var cursor = cx + side * gapHalf;
    var signColors = side < 0
      ? [['#ff4fa8', '#7b2ff7'], ['#ffb347', '#ff6a3d'], ['#3ad0ff', '#3b5bff']]
      : [['#ffb347', '#ff7a2f'], ['#9b6bff', '#5a2fd6'], ['#39e6c2', '#1b8fff']];
    var signIdx = 0;
    for (var i = 0; i < 4; i++) {
      var bw = band * fracs[i];
      var x0 = side < 0 ? cursor - bw : cursor;
      var near = i / 3;
      var bh = H * (narrow ? (0.20 + 0.25 * near) : (0.24 + 0.30 * near)) * (0.88 + 0.24 * rnd());
      var top = hy - bh;

      var bodyG = g.createLinearGradient(0, top, 0, hy);
      bodyG.addColorStop(0, 'rgb(' + Math.round(18 + near * 8) + ',' + Math.round(24 + near * 8) + ',' + Math.round(58 + near * 10) + ')');
      bodyG.addColorStop(1, 'rgb(' + Math.round(8 + near * 4) + ',' + Math.round(11 + near * 4) + ',' + Math.round(30 + near * 6) + ')');
      g.fillStyle = bodyG;
      g.fillRect(x0, top, bw, bh + 1);

      // roof rim + inner edge accent
      g.fillStyle = 'rgba(255,205,140,0.22)';
      g.fillRect(x0, top, bw, 1.6);
      g.fillStyle = 'rgba(120,150,255,0.16)';
      g.fillRect(side < 0 ? x0 + bw - 1.4 : x0, top, 1.4, bh);

      // windows
      var cols = Math.max(2, Math.round(bw / (narrow ? 11 : 19)));
      var rows = Math.max(3, Math.round(bh / (narrow ? 13 : 21)));
      var cw = bw / cols, ch = bh / rows;
      var wW = Math.max(2, cw * 0.42), wH = Math.max(2.4, ch * 0.36);
      var wcols = ['255,214,130', '255,176,92', '150,190,255', '255,150,200'];
      for (var r = 0; r < rows; r++) {
        for (var cc = 0; cc < cols; cc++) {
          var litChance = 0.42 + 0.12 * Math.sin(r * 7.3 + cc * 3.1 + i * 2.7);
          if (rnd() < litChance) {
            var q = rnd();
            var col = wcols[q < 0.55 ? 0 : q < 0.80 ? 1 : q < 0.94 ? 2 : 3];
            g.fillStyle = 'rgba(' + col + ',' + (0.32 + rnd() * 0.5).toFixed(2) + ')';
            g.fillRect(x0 + cc * cw + (cw - wW) / 2, top + r * ch + (ch - wH) / 2, wW, wH);
          }
        }
      }

      // billboards
      if (i === 1 || i === 2) {
        var pal = signColors[signIdx % signColors.length];
        drawBillboard(g, x0 + bw * 0.17, top + bh * 0.14, bw * 0.66, bw * 0.44, pal, side, signIdx);
        signIdx++;
      }
      cursor += side * bw;
    }
  }

  function drawBillboard(g, x, y, w, h, pal, side, idx) {
    g.save();
    g.translate(x + w / 2, y + h / 2);
    g.rotate(side * (0.04 + (idx % 3) * 0.02));
    var grd = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    grd.addColorStop(0, pal[0]);
    grd.addColorStop(1, pal[1]);
    g.shadowColor = pal[0];
    g.shadowBlur = Math.max(10, w * 0.24);
    g.fillStyle = grd;
    roundRect(g, -w / 2, -h / 2, w, h, Math.min(8, w * 0.07));
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    roundRect(g, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 5);
    g.stroke();

    if (idx % 3 !== 2) {
      g.fillStyle = '#ffffff';
      g.font = '900 ' + Math.round(h * 0.52) + 'px Arial, "Arial Black", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = 'rgba(0,0,0,0.35)';
      g.shadowBlur = 4;
      g.shadowOffsetY = 1.5;
      g.fillText('2027', 0, h * 0.04);
    } else {
      // sparkle star sign
      g.fillStyle = 'rgba(255,255,255,0.95)';
      starPath(g, 0, 0, h * 0.3, h * 0.13, -Math.PI / 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)';
      starPath(g, -w * 0.28, -h * 0.2, h * 0.1, h * 0.045, -Math.PI / 2);
      g.fill();
      starPath(g, w * 0.28, h * 0.2, h * 0.09, h * 0.04, -Math.PI / 2);
      g.fill();
    }
    g.restore();
  }

  function drawLamps(g, gapHalf, band) {
    var hy = horizonY;
    var dH = H - hy;
    var spots = [
      [cx - (gapHalf + band * 0.06), hy + dH * 0.10, H * 0.145, 24],
      [cx + (gapHalf + band * 0.06), hy + dH * 0.10, H * 0.145, 24],
      [cx - gapHalf * 0.97, hy + dH * 0.035, H * 0.085, 14],
      [cx + gapHalf * 0.97, hy + dH * 0.035, H * 0.085, 14]
    ];
    var heads = [];
    for (var i = 0; i < spots.length; i++) {
      var lx = spots[i][0], by = spots[i][1], ph = spots[i][2], gr = spots[i][3] * scale;
      var hy2 = by - ph;
      g.strokeStyle = '#0a0e24';
      g.lineWidth = Math.max(2.2, W * 0.004);
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(lx, by); g.lineTo(lx, hy2); g.stroke();
      var gg = g.createRadialGradient(lx, hy2, 0, lx, hy2, gr * 2.8);
      gg.addColorStop(0, 'rgba(255,242,205,1)');
      gg.addColorStop(0.13, 'rgba(255,214,130,0.95)');
      gg.addColorStop(0.4, 'rgba(255,170,70,0.36)');
      gg.addColorStop(1, 'rgba(255,150,50,0)');
      g.fillStyle = gg;
      g.beginPath(); g.arc(lx, hy2, gr * 2.8, 0, TAU); g.fill();
      g.fillStyle = '#fff8e0';
      g.beginPath(); g.arc(lx, hy2, Math.max(2.4, gr * 0.16), 0, TAU); g.fill();
      heads.push([lx, hy2]);
    }
    // garlands between near and far lamps on each side
    garland(g, heads[0][0], heads[0][1] + 4, heads[2][0], heads[2][1] + 3, H * 0.035, 9);
    garland(g, heads[1][0], heads[1][1] + 4, heads[3][0], heads[3][1] + 3, H * 0.035, 9);
  }

  function garland(g, x1, y1, x2, y2, sag, count) {
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
    g.strokeStyle = 'rgba(120,130,190,0.35)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx, my, x2, y2); g.stroke();
    var keys = ['gold', 'pink', 'cyan', 'green', 'violet'];
    for (var i = 1; i <= count; i++) {
      var t = i / (count + 1);
      var ix = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
      var iy = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2;
      var spr = SPR[keys[i % keys.length]];
      var s = 4.6 * scale;
      g.globalAlpha = 0.95;
      g.drawImage(spr, ix - s, iy - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------- tree geometry
  function buildTree() {
    var nH = narrow ? 150 : 210;
    var nF = narrow ? 300 : 440;
    var rng = mulberry32(20270101);
    var front = [], back = [];
    var turns = 8.5;
    var hT = treeBaseY - treeTopY;
    for (var i = 0; i < nH; i++) {
      var t = i / (nH - 1);
      var r = treeHalfW * Math.pow(t, 1.08);
      var a = t * turns * TAU + 0.6;
      var x = cx + r * Math.cos(a);
      var y = treeTopY + t * hT + r * 0.22 * Math.sin(a);
      var item = { x: x, y: y, r: (0.9 + 1.9 * t) * scale * 1.15, ph: rng() * TAU, sp: 1.2 + rng() * 1.6, c: rng(), kind: 1 };
      (Math.sin(a) > 0 ? front : back).push(item);
    }
    for (var j = 0; j < nF; j++) {
      var tt = 0.02 + 0.98 * Math.pow(rng(), 0.72);
      var rMax = treeHalfW * Math.pow(tt, 1.08) * 0.98;
      var rr = rMax * Math.sqrt(rng());
      var aa = rng() * TAU;
      var xx = cx + rr * Math.cos(aa);
      var yy = treeTopY + tt * hT + rr * 0.22 * Math.sin(aa);
      var it = { x: xx, y: yy, r: (0.55 + 1.25 * tt) * scale, ph: rng() * TAU, sp: 0.8 + rng() * 2.2, c: rng(), kind: 0 };
      (Math.sin(aa) > -0.1 ? front : back).push(it);
    }
    tree = { front: front, back: back };
  }

  // ---------------------------------------------------------- snow / sky stars
  function buildSnow() {
    var n = narrow ? 70 : 130;
    snow = [];
    for (var i = 0; i < n; i++) {
      snow.push({
        x: Math.random() * W, y: Math.random() * H,
        r: 0.7 + Math.random() * 2.0,
        v: 18 + Math.random() * 46,
        a: 0.3 + Math.random() * 0.62,
        ph: Math.random() * TAU
      });
    }
  }
  function buildSkyStars() {
    var n = narrow ? 46 : 80;
    skyStars = [];
    for (var i = 0; i < n; i++) {
      skyStars.push({
        x: Math.random() * W,
        y: Math.random() * horizonY * 0.8,
        r: 0.5 + Math.random() * 1.2,
        ph: Math.random() * TAU,
        sp: 0.6 + Math.random() * 1.6
      });
    }
  }

  // ---------------------------------------------------------- state machine
  var state = 'idle';       // idle | flying | countdown | party
  var time = 0;
  var flash = 0;            // gold flash intensity (decays)
  var partyT = 0, party = 0;
  var cd = null;
  var fly = null;
  var timers = [];
  var rings = [];
  var rockets = [];
  var sparks = [];
  var flashes = [];
  var burstCount = 0;
  var nextLaunch = 0;
  var textPts = null;
  var MAX_SPARKS = 900;

  function schedule(delayMs, fn) {
    timers.push({ at: time + delayMs / 1000, fn: fn });
  }

  // ---------------------------------------------------------- flow
  function startFlight() {
    if (state !== 'idle') return;
    state = 'flying';
    var r = starWrap.getBoundingClientRect();
    fly = {
      t: 0, dur: 1.15,
      sx: r.left + r.width / 2, sy: r.top + r.height / 2,
      ty: treeTopY - treeHalfW * 0.26,
      x: r.left + r.width / 2, y: r.top + r.height / 2,
      r: 26 * scale, spin: 0
    };
    starBtn.classList.add('hidden');
    starBtn.disabled = true;
    Sound.chime();
  }

  function startCountdown() {
    state = 'countdown';
    cd = { t: 0, dur: 0.78, idx: -1 };
    cdEl.classList.add('show');
  }

  function startParty() {
    state = 'party';
    partyT = 0; party = 0; burstCount = 0; textPts = null;
    document.body.classList.add('party');
    flash = 1.8;
    rings.push({ t: 0 });
    Sound.boom();
    Sound.fanfare(0.16);
    for (var i = 0; i < 7; i++) {
      (function (k) {
        schedule(70 + k * 95, function () { launchFirework({ big: k === 0 }); });
      })(i);
    }
    schedule(430, function () { balloonEl.classList.add('show'); });
    schedule(780, function () { cardEl.classList.add('show'); });
    nextLaunch = 1.25;
  }

  function reburst() {
    if (state !== 'party') return;
    Sound.boom();
    flash = Math.max(flash, 1.0);
    for (var i = 0; i < 9; i++) {
      schedule(i * 65, function () { launchFirework({}); });
    }
    toast('🎆 폭죽 한 번 더!');
  }

  // ---------------------------------------------------------- fireworks
  var FIRE_PALETTES = [
    ['gold', 'white'], ['pink', 'white'], ['cyan', 'blue'], ['violet', 'pink'],
    ['green', 'white'], ['orange', 'gold'], ['red', 'gold'], ['gold', 'pink']
  ];
  var FIRE_TYPES = ['peony', 'peony', 'chrys', 'ring', 'willow', 'peony', 'chrys'];

  function launchFirework(opts) {
    opts = opts || {};
    if (opts.text) { launchTextShell(); return; }
    burstCount++;
    if (burstCount % 6 === 0 && sparks.length < MAX_SPARKS * 0.75) {
      launchTextShell();
      return;
    }
    var rnd = Math.random;
    var tx, ty;
    if (narrow) {
      tx = cx + (rnd() * 2 - 1) * W * 0.28;
      ty = H * (0.12 + rnd() * 0.22);
    } else {
      tx = cx + (rnd() * 2 - 1) * W * 0.28;
      ty = H * (0.10 + rnd() * 0.30);
    }
    tx = clamp(tx, W * 0.08, W * 0.92);
    var sx = tx + (rnd() * 2 - 1) * W * 0.10;
    var sy = H + 10;
    rockets.push({
      sx: sx, sy: sy, tx: tx, ty: ty, x: sx, y: sy,
      t: 0, dur: 0.6 + rnd() * 0.26,
      curve: (rnd() * 2 - 1) * W * 0.035,
      pal: FIRE_PALETTES[(rnd() * FIRE_PALETTES.length) | 0],
      type: FIRE_TYPES[(rnd() * FIRE_TYPES.length) | 0],
      size: opts.big ? 1.25 : 1,
      trail: []
    });
    if (rnd() < 0.5) Sound.launch();
  }

  function launchTextShell() {
    var gh = narrow ? Math.min(H * 0.095, 86) : Math.min(H * 0.15, 130);
    var ty = narrow ? H * 0.158 : H * 0.21;
    var txx = narrow ? cx : cx - W * 0.285;
    rockets.push({
      sx: txx, sy: H + 10, tx: txx, ty: ty, x: txx, y: H + 10,
      t: 0, dur: 0.82, curve: 0, text: true, gh: gh, trail: []
    });
    Sound.launch();
  }

  function explode(x, y, pal, type, size) {
    var rnd = Math.random;
    var sp = (narrow ? 2.45 : 3.05) * scale * size;
    var room = MAX_SPARKS - sparks.length;
    if (room <= 4) return;
    var n = 0;
    if (type === 'ring') {
      var rn = Math.min(36, room >> 1);
      for (var i = 0; i < rn; i++) {
        var a = i / rn * TAU + rnd() * 0.05;
        sparks.push({ x: x, y: y, vx: Math.cos(a) * sp * (0.62 + rnd() * 0.06), vy: Math.sin(a) * sp * (0.62 + rnd() * 0.06), life: 1.15 + rnd() * 0.25, max: 1.4, key: pal[0], r: 1.55 * scale, g: 0.03, drag: 0.972 });
      }
      for (var j = 0; j < 18 && room > 60; j++) {
        var a2 = rnd() * TAU;
        sparks.push({ x: x, y: y, vx: Math.cos(a2) * sp * 0.28 * rnd(), vy: Math.sin(a2) * sp * 0.28 * rnd(), life: 0.7 + rnd() * 0.2, max: 0.9, key: pal[1] || 'white', r: 1.2 * scale, g: 0.025, drag: 0.965 });
      }
    } else if (type === 'willow') {
      var wn = Math.min(62, room - 10);
      for (var k = 0; k < wn; k++) {
        var aw = rnd() * TAU;
        var vw = sp * (0.25 + 0.6 * Math.sqrt(rnd()));
        sparks.push({ x: x, y: y, vx: Math.cos(aw) * vw, vy: Math.sin(aw) * vw - sp * 0.15, life: 1.9 + rnd() * 0.7, max: 2.6, key: 'gold', r: 1.45 * scale, g: 0.042, drag: 0.985 });
      }
    } else if (type === 'chrys') {
      var cn = Math.min(72, room - 20);
      for (var m = 0; m < cn; m++) {
        var ac = m / cn * TAU + (rnd() - 0.5) * 0.25;
        var vc = sp * (0.35 + 0.3 * rnd());
        sparks.push({ x: x, y: y, vx: Math.cos(ac) * vc, vy: Math.sin(ac) * vc, life: 1.3 + rnd() * 0.5, max: 1.8, key: pal[0], r: 1.5 * scale, g: 0.03, drag: 0.974 });
      }
      var cn2 = Math.min(26, room - cn - 5);
      for (var m2 = 0; m2 < cn2; m2++) {
        var ac2 = rnd() * TAU;
        var vc2 = sp * 0.2 * rnd();
        sparks.push({ x: x, y: y, vx: Math.cos(ac2) * vc2, vy: Math.sin(ac2) * vc2, life: 0.8 + rnd() * 0.3, max: 1.1, key: 'white', r: 1.25 * scale, g: 0.025, drag: 0.97 });
      }
    } else {
      n = Math.min(Math.round((narrow ? 58 : 72) * size), room - 12);
      for (var p = 0; p < n; p++) {
        var ap = rnd() * TAU;
        var vp = sp * (0.15 + 0.85 * Math.pow(rnd(), 0.55));
        var key = rnd() < 0.16 ? (pal[1] || 'white') : pal[0];
        sparks.push({ x: x, y: y, vx: Math.cos(ap) * vp, vy: Math.sin(ap) * vp, life: 1.1 + rnd() * 0.7, max: 1.8, key: key, r: (1.15 + rnd() * 0.8) * scale, g: 0.03, drag: 0.972 });
      }
    }
    flashes.push({ x: x, y: y, t: 0, s: 86 * scale * size });
    Sound.pop(size);
  }

  function getTextPoints() {
    if (textPts) return textPts;
    var off = document.createElement('canvas');
    off.width = 480; off.height = 170;
    var o = off.getContext('2d');
    o.font = '900 130px Arial, "Arial Black", Impact, sans-serif';
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.fillStyle = '#fff';
    o.fillText('2027', 240, 88);
    var d;
    try { d = o.getImageData(0, 0, 480, 170).data; } catch (e) { d = null; }
    if (!d) { textPts = []; return textPts; }
    var raw = [];
    for (var y = 6; y < 170; y += 5) {
      for (var x = 4; x < 480; x += 5) {
        if (d[(y * 480 + x) * 4 + 3] > 140) raw.push([x - 240, y - 88]);
      }
    }
    var max = narrow ? 150 : 185;
    var stride = Math.max(1, Math.ceil(raw.length / max));
    var out = [];
    for (var i = 0; i < raw.length && out.length < max; i += stride) out.push(raw[i]);
    textPts = out;
    return textPts;
  }

  function explodeText(x, y, gh) {
    var pts = getTextPoints();
    var s = gh / 130;
    var rnd = Math.random;
    if (sparks.length > MAX_SPARKS * 0.85) return;
    for (var i = 0; i < pts.length; i++) {
      sparks.push({
        x: x, y: y, vx: 0, vy: 0, life: 2.4, max: 2.4,
        key: rnd() < 0.35 ? 'white' : 'gold', r: 1.5 * scale, g: 0, drag: 1,
        form: { t: 0, dur: 0.5 + rnd() * 0.12, ox: x, oy: y, dx: pts[i][0] * s, dy: pts[i][1] * s, ph: rnd() * TAU }
      });
    }
    flashes.push({ x: x, y: y, t: 0, s: 70 * scale });
    Sound.pop(1.1);
  }

  // ---------------------------------------------------------- update
  function update(dt) {
    time += dt;
    flash = Math.max(0, flash - dt * 2.3);

    // timers
    for (var ti = timers.length - 1; ti >= 0; ti--) {
      if (time >= timers[ti].at) {
        var fn = timers[ti].fn;
        timers.splice(ti, 1);
        try { fn(); } catch (e) {}
      }
    }

    // rings
    for (var ri = rings.length - 1; ri >= 0; ri--) {
      rings[ri].t += dt;
      if (rings[ri].t > 0.95) rings.splice(ri, 1);
    }

    // snow
    for (var si = 0; si < snow.length; si++) {
      var s = snow[si];
      s.y += s.v * dt * scale;
      s.x += Math.sin(time * 0.9 + s.ph) * 16 * dt + 6 * dt;
      if (s.y > H + 4) { s.y = -6; s.x = Math.random() * W; }
      if (s.x < -4) s.x = W + 4; else if (s.x > W + 4) s.x = -4;
    }

    // flight
    if (state === 'flying' && fly) {
      fly.t += dt;
      var k = Math.min(1, fly.t / fly.dur);
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      var sway = Math.sin(e * Math.PI * 2) * treeHalfW * 0.8 * (1 - e);
      fly.x = lerp(fly.sx, cx, e) + sway;
      fly.y = lerp(fly.sy, fly.ty, e);
      fly.r = 26 * scale * (1 - 0.3 * e);
      fly.spin += dt * 9;
      for (var sp = 0; sp < 2; sp++) {
        var aa = Math.random() * TAU, vv = 15 + Math.random() * 55;
        sparks.push({ x: fly.x + (Math.random() - 0.5) * 10, y: fly.y + (Math.random() - 0.5) * 10, vx: Math.cos(aa) * vv * 0.05, vy: Math.sin(aa) * vv * 0.05, life: 0.45 + Math.random() * 0.4, max: 0.85, key: sp ? 'gold' : 'white', r: 1.1 * scale, g: 0.01, drag: 0.95 });
      }
      if (k >= 1) {
        fly = null;
        startCountdown();
      }
    }

    // countdown
    if (state === 'countdown' && cd) {
      cd.t += dt;
      var idx = Math.floor(cd.t / cd.dur);
      if (idx !== cd.idx && idx < 3) {
        cd.idx = idx;
        var num = 3 - idx;
        cdNum.textContent = String(num);
        cdNum.classList.remove('pop');
        void cdNum.offsetWidth;
        cdNum.classList.add('pop');
        Sound.tick(num);
        flash = Math.max(flash, 0.95);
        rings.push({ t: 0 });
      }
      if (cd.t >= cd.dur * 3) {
        cdEl.classList.remove('show');
        startParty();
      }
    }

    // party
    if (state === 'party') {
      partyT += dt;
      var pk = Math.min(1, partyT / 0.9);
      party = 1 - Math.pow(1 - pk, 3);
      nextLaunch -= dt;
      if (nextLaunch <= 0 && sparks.length < MAX_SPARKS * 0.8) {
        launchFirework({});
        nextLaunch = 0.36 + Math.random() * 0.34;
      }
    }

    // rockets
    for (var rk = rockets.length - 1; rk >= 0; rk--) {
      var r = rockets[rk];
      r.t += dt;
      var rkk = Math.min(1, r.t / r.dur);
      var re = 1 - (1 - rkk) * (1 - rkk);
      r.x = r.sx + (r.tx - r.sx) * re + Math.sin(rkk * Math.PI) * r.curve;
      r.y = r.sy + (r.ty - r.sy) * re;
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 9) r.trail.shift();
      if (rkk >= 1) {
        rockets.splice(rk, 1);
        if (r.text) explodeText(r.x, r.y, r.gh);
        else explode(r.x, r.y, r.pal, r.type, r.size);
      }
    }

    // flashes
    for (var fi = flashes.length - 1; fi >= 0; fi--) {
      flashes[fi].t += dt;
      if (flashes[fi].t > 0.28) flashes.splice(fi, 1);
    }

    // sparks (compact in place)
    var k60 = dt * 60;
    var w = 0;
    for (var i = 0; i < sparks.length; i++) {
      var p = sparks[i];
      if (p.form) {
        var f = p.form;
        f.t += dt;
        var fk = Math.min(1, f.t / f.dur);
        var fe = 1 - Math.pow(1 - fk, 3);
        var settle = f.t > 1.2 ? (f.t - 1.2) : 0;
        p.x = f.ox + f.dx * fe + Math.sin(f.t * 2.4 + f.ph) * 1.4;
        p.y = f.oy + f.dy * fe + settle * settle * 46 * scale;
        p.life -= dt * (f.t > 1.1 ? 0.85 : 0.1);
      } else {
        var d = Math.pow(p.drag, k60);
        p.vx *= d;
        p.vy = p.vy * d + p.g * k60;
        p.x += p.vx * k60;
        p.y += p.vy * k60;
        p.life -= dt;
      }
      if (p.life > 0 && p.y < H + 60) sparks[w++] = p;
    }
    sparks.length = w;
  }

  // ---------------------------------------------------------- draw
  function draw() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(bg, 0, 0, W, H);

    drawSkyStars();
    drawTree();
    drawRings();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawFireworks();
    drawFly();
    ctx.restore();
    drawSnow();

    if (flash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.2, flash * 0.13);
      ctx.fillStyle = '#ffcf70';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawSkyStars() {
    ctx.save();
    for (var i = 0; i < skyStars.length; i++) {
      var s = skyStars[i];
      var a = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(time * s.sp + s.ph));
      ctx.globalAlpha = a * 0.75;
      ctx.fillStyle = '#e8eeff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSnow() {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < snow.length; i++) {
      var s = snow[i];
      ctx.globalAlpha = s.a * 0.85;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRings() {
    if (!rings.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < rings.length; i++) {
      var r = rings[i];
      var k = r.t / 0.95;
      var a = (1 - k) * 0.5;
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ffd884';
      ctx.lineWidth = 3 * (1 - k * 0.6) * scale;
      ctx.beginPath();
      ctx.ellipse(cx, treeTopY + (treeBaseY - treeTopY) * 0.55, treeHalfW * (0.5 + k * 2.9), treeHalfW * (0.55 + k * 3.0), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTree() {
    var t = time;
    var p = party;
    var pulse = flash;
    var midY = treeTopY + (treeBaseY - treeTopY) * 0.55;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // golden halo behind the tree
    var haloR = treeHalfW * (2.0 + 1.55 * p + 0.35 * pulse);
    ctx.globalAlpha = Math.min(1, 0.1 + 0.4 * p + 0.22 * pulse);
    var hg = ctx.createRadialGradient(cx, midY, 0, cx, midY, haloR);
    hg.addColorStop(0, 'rgba(255,214,130,0.95)');
    hg.addColorStop(0.4, 'rgba(255,175,70,0.36)');
    hg.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(cx, midY, haloR * 0.92, haloR * 1.08, 0, 0, TAU);
    ctx.fill();

    // light pool on the plaza floor
    var poolR = treeHalfW * (1.75 + 1.1 * p);
    ctx.globalAlpha = Math.min(1, 0.1 + 0.42 * p + 0.16 * pulse);
    ctx.save();
    ctx.translate(cx, treeBaseY);
    ctx.scale(1, 0.26);
    var gg = ctx.createRadialGradient(0, 0, 0, 0, 0, poolR);
    gg.addColorStop(0, 'rgba(255,205,110,0.7)');
    gg.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(0, 0, poolR, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // lights
    drawLights(tree.back, t, p, false);
    drawLights(tree.front, t, p, true);
    drawTopper(t, p);
  }

  function drawLights(arr, t, p, front) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var fa = 1 + 0.1 * p + 0.22 * flash;
    for (var i = 0; i < arr.length; i++) {
      var L = arr[i];
      var tw = 0.6 + 0.4 * Math.sin(t * L.sp * (1 + p * 1.2) + L.ph);
      var isH = L.kind === 1;
      var alpha, spr, size;
      if (front) {
        alpha = (isH ? 0.95 : 0.74) * (0.55 + 0.45 * tw) * (0.76 + 0.24 * p);
        spr = isH ? SPR.gold : (L.c < 0.42 ? SPR.white : (L.c < 0.8 ? SPR.gold : SPR.amber));
        if (p > 0.55 && isH) spr = SPR.white;
        else if (p > 0.55 && L.c < 0.3) spr = SPR.gold;
        size = L.r * 3.0 * fa;
      } else {
        alpha = 0.32 * (0.5 + 0.5 * tw) * (0.8 + 0.6 * p);
        spr = SPR.amber;
        size = L.r * 2.4;
      }
      ctx.globalAlpha = alpha > 1 ? 1 : alpha;
      ctx.drawImage(spr, L.x - size, L.y - size, size * 2, size * 2);
    }
    ctx.restore();
  }

  function drawTopper(t, p) {
    var ty = treeTopY - treeHalfW * 0.26;
    var R = treeHalfW * 0.24 * (0.92 + 0.1 * Math.sin(t * 2.2) + 0.32 * flash + 0.08 * p);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var gs = R * 5.2;
    ctx.globalAlpha = Math.min(1, 0.5 + 0.42 * p + 0.4 * flash);
    ctx.drawImage(SPR.gold, cx - gs, ty - gs, gs * 2, gs * 2);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, ty);
    ctx.rotate(Math.sin(t * 0.8) * 0.12);
    starPath(ctx, 0, 0, R, R * 0.42, -Math.PI / 2);
    var sg = ctx.createRadialGradient(0, -R * 0.15, 0, 0, 0, R * 1.05);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.5, '#fff0b0');
    sg.addColorStop(1, '#ffb233');
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255,250,220,.9)';
    ctx.stroke();
    ctx.restore();
  }

  function drawFireworks() {
    var i;
    // flashes at burst points
    for (i = 0; i < flashes.length; i++) {
      var fl = flashes[i];
      var fa = 1 - fl.t / 0.28;
      if (fa <= 0) continue;
      var fs = fl.s * (1 + fl.t * 5);
      ctx.globalAlpha = Math.min(1, fa * 0.9);
      ctx.drawImage(SPR.white, fl.x - fs, fl.y - fs, fs * 2, fs * 2);
    }
    // rockets
    for (i = 0; i < rockets.length; i++) {
      var r = rockets[i];
      for (var j = 1; j < r.trail.length; j++) {
        var ta = j / r.trail.length;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,232,180,' + (ta * 0.55).toFixed(3) + ')';
        ctx.lineWidth = (0.8 + ta * 2.2) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(r.trail[j - 1].x, r.trail[j - 1].y);
        ctx.lineTo(r.trail[j].x, r.trail[j].y);
        ctx.stroke();
      }
      var hs = 9 * scale;
      ctx.globalAlpha = 1;
      ctx.drawImage(SPR.white, r.x - hs, r.y - hs, hs * 2, hs * 2);
    }
    // sparks
    for (i = 0; i < sparks.length; i++) {
      var p = sparks[i];
      var a = p.life / p.max;
      if (p.form) {
        a = Math.min(1, p.life / 0.9);
      } else if (a < 0.42) {
        a *= 0.55 + 0.45 * Math.sin(p.life * 38 + p.x * 0.05);
      }
      if (a <= 0.02) continue;
      var s = p.r * 3.4;
      ctx.globalAlpha = a > 1 ? 1 : a;
      ctx.drawImage(SPR[p.key], p.x - s, p.y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawFly() {
    if (!fly) return;
    var x = fly.x, y = fly.y, R = fly.r;
    ctx.save();
    var gs = R * 3.6;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(SPR.gold, x - gs, y - gs, gs * 2, gs * 2);
    ctx.translate(x, y);
    ctx.rotate(fly.spin);
    starPath(ctx, 0, 0, R, R * 0.44, -Math.PI / 2);
    var sg = ctx.createRadialGradient(0, -R * 0.1, 0, 0, 0, R);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.45, '#fff2b8');
    sg.addColorStop(1, '#ffb84a');
    ctx.globalAlpha = 1;
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------- main loop
  var last = 0;
  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (dt > 0) update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------- link maker
  function currentBase() {
    var p = location.pathname.replace(/index\.html?$/i, '');
    if (!p.endsWith('/')) p += '/';
    return location.origin + p;
  }
  function makeLink(name, msg) {
    var u = new URL(currentBase());
    if (name) u.searchParams.set('from', name);
    if (msg) u.searchParams.set('msg', msg);
    return u.toString();
  }
  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(fallbackCopy(text)); });
      } else {
        resolve(fallbackCopy(text));
      }
    });
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function collectLink() {
    var name = cleanText(nameInput.value, 20);
    if (!name) {
      toast('보내는 분 이름을 먼저 적어 주세요 🙂');
      nameInput.classList.remove('shake');
      void nameInput.offsetWidth;
      nameInput.classList.add('shake');
      setTimeout(function () { nameInput.classList.remove('shake'); }, 420);
      nameInput.focus();
      return null;
    }
    var msg = cleanText(msgInput.value, 140) || PRESETS.default;
    return { name: name, msg: msg, link: makeLink(name, msg) };
  }
  function onCopy() {
    Sound.click();
    var data = collectLink();
    if (!data) return;
    linkField.value = data.link;
    linkOut.hidden = false;
    copyText(data.link).then(function (ok) {
      toast(ok ? '링크를 복사했어요! 카톡에 붙여 보내세요 🎉' : '링크를 길게 눌러 복사해 주세요');
    });
  }
  function onShare() {
    Sound.click();
    var data = collectLink();
    if (!data) return;
    linkField.value = data.link;
    linkOut.hidden = false;
    if (navigator.share) {
      try {
        navigator.share({
          title: '2027 새해 깜짝 선물 🎆',
          text: data.name + '님이 보낸 2027 새해 인사 🎆',
          url: data.link
        }).then(function () { toast('공유 창을 열었어요!'); }, function () {});
        return;
      } catch (e) {}
    }
    copyText(data.link).then(function (ok) {
      toast(ok ? '이 브라우저는 공유 버튼이 없어 링크를 복사했어요 🎉' : '링크를 길게 눌러 복사해 주세요');
    });
  }

  var toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  // ---------------------------------------------------------- events
  starBtn.addEventListener('click', function () {
    if (state !== 'idle') return;
    startFlight();
  });
  reburstBtn.addEventListener('click', reburst);

  soundBtn.addEventListener('click', function () {
    var next = !Sound.isEnabled();
    Sound.setEnabled(next);
    soundIcon.textContent = next ? '🔊' : '🔇';
    soundBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', next ? '소리 끄기' : '소리 켜기');
    if (next) Sound.click();
  });

  function autoGrow() {
    msgInput.style.height = 'auto';
    var h = Math.min(msgInput.scrollHeight, 132);
    msgInput.style.height = h + 'px';
  }

  chips.forEach(function (ch) {
    ch.addEventListener('click', function () {
      var key = ch.getAttribute('data-preset');
      chips.forEach(function (c) { c.classList.toggle('active', c === ch); });
      msgInput.value = PRESETS[key] || PRESETS.default;
      autoGrow();
      Sound.click();
    });
  });
  nameInput.addEventListener('input', function () { nameInput.classList.remove('shake'); });
  msgInput.addEventListener('input', function () {
    autoGrow();
    var v = msgInput.value;
    var matched = false;
    chips.forEach(function (c) {
      var on = PRESETS[c.getAttribute('data-preset')] === v;
      c.classList.toggle('active', on);
      if (on) matched = true;
    });
    if (!matched) chips.forEach(function (c) { c.classList.remove('active'); });
  });
  copyBtn.addEventListener('click', onCopy);
  shareBtn.addEventListener('click', onShare);
  nameInput.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      msgInput.focus();
    }
  });
  linkField.addEventListener('focus', function () { linkField.select(); });
  linkField.addEventListener('click', function () { linkField.select(); });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { layout(); }, 90);
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { layout(); }, 260);
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) last = 0;
  });

  // ---------------------------------------------------------- boot
  buildSprites();
  layout();
  autoGrow();
  MAX_SPARKS = narrow ? 780 : 1100;
  requestAnimationFrame(frame);
  document.documentElement.setAttribute('data-ready', '1');

  // small debug/test hook
  window.__ny = {
    getState: function () { return state; },
    getParty: function () { return party; },
    getSparks: function () { return sparks.length; },
    getSender: function () { return sender; },
    getMessage: function () { return message; }
  };
})();
