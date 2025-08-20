// ===============================
// Stop Clock – Blue Pet Shop
// Vanilla JS, precise to 0.01s
// ===============================

(() => {
  'use strict';

  // ---------- Defaults & Storage ----------
  const DEFAULTS = Object.freeze({
    targetTime: 10.00,
    midLowerMin: 9.94,
    midLowerMax: 9.99,
    midUpperMin: 10.01,
    midUpperMax: 10.05,
    muted: true
  });

  const STORAGE_KEY = 'stopclock-config-v1';

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULTS, ...parsed };
    } catch {
      return { ...DEFAULTS };
    }
  }
  function saveConfig(cfg) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  }

  // ---------- DOM ----------
  const el = {
    timer: document.getElementById('timer'),
    status: document.getElementById('status'),
    bubble: document.getElementById('bubble'),
    copyBtn: document.getElementById('copyBtn'),
    shareBtn: document.getElementById('shareBtn'),
    configBtn: document.getElementById('configBtn'),
    panel: document.getElementById('configPanel'),
    closeConfig: document.getElementById('closeConfig'),
    cancelBtn: document.getElementById('cancelBtn'),
    restoreBtn: document.getElementById('restoreBtn'),
    form: document.getElementById('configForm'),
    inputs: {
      targetTime: document.getElementById('targetTime'),
      midLowerMin: document.getElementById('midLowerMin'),
      midLowerMax: document.getElementById('midLowerMax'),
      midUpperMin: document.getElementById('midUpperMin'),
      midUpperMax: document.getElementById('midUpperMax')
    },
    cfgError: document.getElementById('cfgError'),
    clickSound: document.getElementById('clickSound'),
    soundToggle: document.getElementById('soundToggle'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    logoTop: document.getElementById('logoTop'),
    logoImg: document.getElementById('logoImg'),
    mascot: document.getElementById('mascotImg')
  };

  // ---------- State ----------
  let cfg = loadConfig();
  let running = false;
  let startAt = 0;         // performance.now() when started
  let elapsedMs = 0;       // accumulated elapsed ms (if pause/resume existed)
  let rafId = null;
  let lastDisplay = '0.00';
  let lastStopTime = null; // seconds (two decimals)
  let guard = 0;           // debounce

  // ---------- Utils ----------
  const pad2 = (n) => (n >= 10 ? '' : '0') + n;
  const toCentiseconds = (ms) => Math.round(ms / 10); // rounds to nearest hundredth
  const toDisplay = (cs) => (cs / 100).toFixed(2);
  const now = () => performance.now();

  function setBubble(text) { el.bubble.textContent = text; }
  function setStatus(text, className) {
    el.status.className = 'status-badge' + (className ? ' ' + className : '');
    el.status.textContent = text;
  }
  function highlightTimer(style) {
    el.timer.classList.remove('gold','silver','normal');
    if (style) el.timer.classList.add(style);
  }

  // Placeholders for images if missing
  function attachImageFallback(imgEl, label, w=200, h=60) {
    imgEl.addEventListener('error', () => {
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><rect rx='12' ry='12' width='100%' height='100%' fill='#d9edff'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='#1b74e4' font-family='system-ui,Segoe UI,Roboto' font-weight='700' font-size='${Math.min(24, w/6)}'>${label}</text></svg>`;
      imgEl.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    }, { once: true });
  }

  attachImageFallback(el.logoTop, 'LOGO', 240, 72);
  attachImageFallback(el.logoImg, 'LOGO', 160, 44);
  attachImageFallback(el.mascot, 'MASCOT', 240, 240);

  // ---------- Timer Loop ----------
  function frame() {
    const cs = toCentiseconds(now() - startAt + elapsedMs);
    const disp = toDisplay(cs);
    if (disp !== lastDisplay) {
      lastDisplay = disp;
      el.timer.textContent = disp;
    }
    if (running) rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    startAt = now();
    setStatus('Stop!', '');
    setBubble('Stop at the perfect time!');
    highlightTimer('normal');
    playClick();
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(rafId);
    const totalMs = now() - startAt + elapsedMs;
    const cs = toCentiseconds(totalMs);
    lastDisplay = toDisplay(cs);
    el.timer.textContent = lastDisplay;
    lastStopTime = parseFloat(lastDisplay); // compare using shown precision
    evaluateAndCelebrate(lastStopTime);
    playClick();
  }

  function reset() {
    running = false;
    cancelAnimationFrame(rafId);
    startAt = 0;
    elapsedMs = 0;
    lastDisplay = '0.00';
    el.timer.textContent = lastDisplay;
    lastStopTime = null;
    setStatus('Press Space to start!', '');
    setBubble('Press Space to start!');
    highlightTimer('normal');
  }

  // ---------- Evaluation & FX ----------
  function evaluate(time) {
    // exact compare at 2 decimals
    const t = round2(time);
    const c = cfg;
    if (round2(c.targetTime) === t) return 'grand';
    if ((t >= c.midLowerMin && t <= c.midLowerMax) ||
        (t >= c.midUpperMin && t <= c.midUpperMax)) return 'mid';
    return 'try';
  }

  function round2(num){ return Math.round(num * 100) / 100; }

  function evaluateAndCelebrate(time) {
    const result = evaluate(time);
    if (result === 'grand') {
      setStatus('🎉 Grand Prize!', 'status-grand');
      highlightTimer('gold');
      confetti(120);
      setBubble('PAW-some! You nailed it!');
    } else if (result === 'mid') {
      setStatus('✨ Mid Prize!', 'status-mid');
      highlightTimer('silver');
      confetti(40);
      setBubble('So close! Try again!');
    } else {
      setStatus('Try Again', 'status-try');
      el.timer.classList.add('normal');
      shake();
      setBubble('Almost! You can do it!');
    }
  }

  function confetti(count=80) {
    const host = document.createElement('div');
    host.className = 'confetti';
    const colors = ['#f7b500','#1b74e4','#4cb3ff','#7dd3fc','#ffd166','#06d6a0','#ef476f'];
    const W = window.innerWidth;
    for (let i=0;i<count;i++){
      const piece = document.createElement('div');
      piece.className = 'piece';
      piece.style.left = Math.random()*W + 'px';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = 1.2 + Math.random()*1.2 + 's';
      piece.style.transform = `translateY(-20px) rotate(${Math.random()*360}deg)`;
      piece.style.opacity = (0.75 + Math.random()*0.25).toFixed(2);
      host.appendChild(piece);
    }
    document.body.appendChild(host);
    setTimeout(()=> host.remove(), 2200);
  }

  function shake() {
    el.timer.classList.remove('shake'); // restart animation
    void el.timer.offsetWidth;
    el.timer.classList.add('shake');
  }

  function playClick(){
    if (cfg.muted) return;
    try{ el.clickSound.currentTime = 0; el.clickSound.play(); }catch{}
  }

  // ---------- Keyboard ----------
  document.addEventListener('keydown', (ev) => {
    // prevent page scroll with Space
    if (ev.code === 'Space' || ev.key === ' ') ev.preventDefault();
    if (ev.repeat) return; // debounce key hold

    const nowT = Date.now();
    if (nowT - guard < 120) return;
    guard = nowT;

    const k = ev.key.toLowerCase();
    if (k === ' ' || k === 'enter') {
      running ? stop() : start();
    } else if (k === 'r') {
      reset();
    } else if (k === 's') {
      openPanel();
    } else if (k === 'escape' && !el.panel.hidden) {
      closePanel();
    }
  });

  // ---------- Buttons ----------
  el.copyBtn.addEventListener('click', async () => {
    const text = lastStopTime != null ? lastDisplay : el.timer.textContent;
    try{
      await navigator.clipboard.writeText(text);
      setStatus('Copied: ' + text, '');
    } catch {
      setStatus('Copy failed. Select & Ctrl+C', 'status-try');
    }
  });

  el.shareBtn.addEventListener('click', async () => {
    const timeText = lastStopTime != null ? lastDisplay : el.timer.textContent;
    const message = `I stopped the clock at ${timeText}s on Blue Pet Shop Stop Clock!`;
    if (navigator.share) {
      try { await navigator.share({ title:'Stop Clock', text: message }); }
      catch {}
    } else {
      try { await navigator.clipboard.writeText(message); setStatus('Share text copied!', ''); }
      catch { setStatus('Share failed.', 'status-try'); }
    }
  });

  el.configBtn.addEventListener('click', openPanel);
  el.closeConfig.addEventListener('click', closePanel);
  el.cancelBtn.addEventListener('click', closePanel);
  el.restoreBtn.addEventListener('click', () => { fillForm(DEFAULTS); el.cfgError.textContent = ''; });

  el.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const next = readForm();
    const error = validate(next);
    if (error) { el.cfgError.textContent = error; return; }
    cfg = next;
    saveConfig(cfg);
    el.cfgError.textContent = '';
    closePanel();
    setStatus('Settings saved', '');
    setBubble('Settings updated!');
  });

  el.soundToggle.addEventListener('click', () => {
    cfg.muted = !cfg.muted;
    saveConfig(cfg);
    el.soundToggle.setAttribute('aria-pressed', String(!cfg.muted));
    setStatus(cfg.muted ? 'Sound: off' : 'Sound: on', '');
  });

  el.fullscreenBtn.addEventListener('click', async () => {
    try{
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    }catch{}
  });

  // ---------- Config Panel Helpers ----------
  function openPanel(){
    fillForm(cfg);
    el.panel.hidden = false;
    el.panel.querySelector('input')?.focus();
  }
  function closePanel(){
    el.panel.hidden = true;
  }
  function fillForm(c){
    el.inputs.targetTime.value = c.targetTime.toFixed(2);
    el.inputs.midLowerMin.value = c.midLowerMin.toFixed(2);
    el.inputs.midLowerMax.value = c.midLowerMax.toFixed(2);
    el.inputs.midUpperMin.value = c.midUpperMin.toFixed(2);
    el.inputs.midUpperMax.value = c.midUpperMax.toFixed(2);
  }
  function readForm(){
    // Parse floats and clamp to two decimals where appropriate
    const v = {
      targetTime: parseFloat(el.inputs.targetTime.value),
      midLowerMin: parseFloat(el.inputs.midLowerMin.value),
      midLowerMax: parseFloat(el.inputs.midLowerMax.value),
      midUpperMin: parseFloat(el.inputs.midUpperMin.value),
      midUpperMax: parseFloat(el.inputs.midUpperMax.value),
      muted: cfg.muted
    };
    for (const k of Object.keys(v)) {
      if (typeof v[k] === 'number' && !Number.isNaN(v[k])) {
        v[k] = Math.round(v[k]*100)/100;
      }
    }
    return v;
  }

  function validate(c){
    const nums = ['targetTime','midLowerMin','midLowerMax','midUpperMin','midUpperMax'];
    for (const k of nums){
      if (typeof c[k] !== 'number' || Number.isNaN(c[k])) return `"${k}" must be a number.`;
      if (c[k] <= 0 || c[k] > 999) return `"${k}" is out of sensible range.`;
    }
    if (!(c.midLowerMin <= c.midLowerMax)) return 'Lower range must be min ≤ max.';
    if (!(c.midLowerMax <= c.targetTime)) return 'Lower max must be ≤ Target Time.';
    if (!(c.targetTime <= c.midUpperMin)) return 'Target must be ≤ Upper min.';
    if (!(c.midUpperMin <= c.midUpperMax)) return 'Upper range must be min ≤ max.';
    return '';
  }

  // ---------- Init ----------
  function init() {
    reset();
    el.soundToggle.setAttribute('aria-pressed', String(!cfg.muted));
  }

  init();
})();
