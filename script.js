/* ============================================================
   Digital Tasbih — script.js
   ============================================================ */

'use strict';

// ─── State ───────────────────────────────────────────────────
const state = {
  count:    0,
  limit:    33,
  sessions: 0,
  total:    0,
  streak:   0,
  dhikr:    'سُبْحَانَ اللَّه',
  soundOn:  true,
};

// ─── DOM refs ────────────────────────────────────────────────
const ringCount      = document.getElementById('ring-count');
const countDisplay   = document.getElementById('count-display');
const limitDisplay   = document.getElementById('limit-display');
const dhikrText      = document.getElementById('dhikr-text');
const ringProgress   = document.getElementById('ring-progress');
const beadDots       = document.getElementById('bead-dots');
const tapBtn         = document.getElementById('tap-btn');
const tapRipple      = document.getElementById('tap-ripple');
const decreaseBtn    = document.getElementById('decrease-btn');
const resetBtn       = document.getElementById('reset-btn');
const sessionsCount  = document.getElementById('sessions-count');
const totalCount     = document.getElementById('total-count');
const streakCount    = document.getElementById('streak-count');
const milestoneToast = document.getElementById('milestone-toast');
const milestoneText  = document.getElementById('milestone-text');
const dhikrBtns      = document.querySelectorAll('.dhikr-btn');
const soundToggleBtn = document.getElementById('sound-toggle');
const soundIcon      = document.getElementById('sound-icon');

// ─── Constants ───────────────────────────────────────────────
const CIRCUMFERENCE = 2 * Math.PI * 88; // 552.9
const BEAD_COUNT    = 33;

const MILESTONES = {
  33:  { msg: '✨ SubhanAllah 33! Beautiful!'   },
  66:  { msg: '🌟 AlHamdulillah 66! Keep going!' },
  99:  { msg: '🤲 Allahu Akbar 99! Completed!'   },
  100: { msg: '💫 Century! MashAllah!'            },
};

// ─── Web Audio API ───────────────────────────────────────────
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Resume if suspended (needed after user interaction on iOS/Chrome)
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

/**
 * Play a tone with optional harmony — sounds like a bead click / chime
 * @param {Object} opts
 * @param {number}   opts.freq       - fundamental frequency in Hz
 * @param {string}   opts.type       - oscillator type
 * @param {number}   opts.gain       - peak volume (0–1)
 * @param {number}   opts.attack     - attack time in seconds
 * @param {number}   opts.decay      - decay time in seconds
 * @param {number}   opts.duration   - total duration in seconds
 * @param {number[]} [opts.harmonics]- extra frequencies to layer
 */
function playTone({ freq, type = 'sine', gain = 0.3, attack = 0.005,
                    decay = 0.18, duration = 0.22, harmonics = [] }) {
  if (!state.soundOn) return;
  const ctx = getAudioCtx();
  const now = ctx.currentTime;

  function makeOsc(f, g) {
    const osc     = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(f, now);
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(g, now + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    osc.start(now);
    osc.stop(now + duration);
  }

  makeOsc(freq, gain);
  harmonics.forEach(([hFreq, hGain]) => makeOsc(hFreq, hGain));
}

// ─── Sound presets ───────────────────────────────────────────

/** Soft wooden bead click — increment */
function soundIncrement() {
  // A wooden bead knock: short noise burst + slight tone
  if (!state.soundOn) return;
  const ctx = getAudioCtx();
  const now = ctx.currentTime;

  // Noise burst (the "click" part)
  const bufSize  = ctx.sampleRate * 0.06;
  const buffer   = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data     = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1);

  const source   = ctx.createBufferSource();
  source.buffer  = buffer;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type  = 'bandpass';
  bandpass.frequency.value = 1200;
  bandpass.Q.value = 3;

  const gainNode  = ctx.createGain();
  gainNode.gain.setValueAtTime(0.35, now);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

  source.connect(bandpass);
  bandpass.connect(gainNode);
  gainNode.connect(ctx.destination);
  source.start(now);
  source.stop(now + 0.07);

  // Subtle tone underneath
  playTone({ freq: 520, type: 'triangle', gain: 0.12, attack: 0.003, decay: 0.09, duration: 0.1 });
}

/** Soft lower tone — decrement */
function soundDecrement() {
  playTone({
    freq: 320,
    type: 'triangle',
    gain: 0.22,
    attack: 0.005,
    decay: 0.15,
    duration: 0.18,
    harmonics: [[240, 0.08]],
  });
}

/** Swoosh / whoosh — reset */
function soundReset() {
  if (!state.soundOn) return;
  const ctx = getAudioCtx();
  const now = ctx.currentTime;

  // Descending sweep
  const osc1     = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc1.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc1.type = 'sawtooth';
  osc1.frequency.setValueAtTime(600, now);
  osc1.frequency.exponentialRampToValueAtTime(120, now + 0.4);
  gainNode.gain.setValueAtTime(0.18, now);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  osc1.start(now);
  osc1.stop(now + 0.5);

  // Noise shimmer
  const bufSize  = ctx.sampleRate * 0.4;
  const buffer   = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data     = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
  const src      = ctx.createBufferSource();
  src.buffer     = buffer;
  const lpf      = ctx.createBiquadFilter();
  lpf.type       = 'lowpass';
  lpf.frequency.value = 800;
  const g2       = ctx.createGain();
  g2.gain.setValueAtTime(0.07, now);
  src.connect(lpf); lpf.connect(g2); g2.connect(ctx.destination);
  src.start(now); src.stop(now + 0.45);
}

/** Chime — session complete */
function soundSessionComplete() {
  // Play 3-note ascending chime: C5 E5 G5
  const notes = [523, 659, 784];
  notes.forEach((freq, i) => {
    setTimeout(() => {
      playTone({
        freq,
        type: 'sine',
        gain: 0.28,
        attack: 0.01,
        decay: 0.45,
        duration: 0.5,
        harmonics: [[freq * 2, 0.07]],
      });
    }, i * 180);
  });
}

/** Milestone bell */
function soundMilestone() {
  playTone({
    freq: 880,
    type: 'sine',
    gain: 0.22,
    attack: 0.01,
    decay: 0.5,
    duration: 0.6,
    harmonics: [[1320, 0.1], [1760, 0.05]],
  });
}

// ─── Sound toggle ────────────────────────────────────────────
const SVG_SOUND_ON = `
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
  <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
`;
const SVG_SOUND_OFF = `
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
  <line x1="23" y1="9" x2="17" y2="15"/>
  <line x1="17" y1="9" x2="23" y2="15"/>
`;

function updateSoundIcon() {
  soundIcon.innerHTML = state.soundOn ? SVG_SOUND_ON : SVG_SOUND_OFF;
  soundToggleBtn.classList.toggle('muted', !state.soundOn);
  soundToggleBtn.title = state.soundOn ? 'Sound ON — click to mute' : 'Sound OFF — click to unmute';
}

soundToggleBtn.addEventListener('click', () => {
  state.soundOn = !state.soundOn;
  updateSoundIcon();
  // Unlock AudioContext on first interaction if needed
  if (state.soundOn) getAudioCtx();
});
updateSoundIcon();

// ─── Build Bead Decorations ──────────────────────────────────
function buildBeads() {
  beadDots.innerHTML = '';
  const r = 88;
  const cx = 100, cy = 100;
  for (let i = 0; i < BEAD_COUNT; i++) {
    const angle = (i / BEAD_COUNT) * 2 * Math.PI - Math.PI / 2;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', x.toFixed(2));
    circle.setAttribute('cy', y.toFixed(2));
    circle.setAttribute('r', '4');
    circle.setAttribute('fill', 'rgba(212,168,67,0.15)');
    circle.setAttribute('class', `bead bead-${i}`);
    beadDots.appendChild(circle);
  }
}
buildBeads();

// ─── Update UI ───────────────────────────────────────────────
function updateUI() {
  const { count, limit, sessions, total, streak } = state;

  countDisplay.textContent  = String(count).padStart(3, '0');
  ringCount.textContent     = String(count).padStart(2, '0');
  limitDisplay.textContent  = limit;
  sessionsCount.textContent = sessions;
  totalCount.textContent    = total;
  streakCount.textContent   = streak;

  const pct    = count / limit;
  const offset = CIRCUMFERENCE * (1 - pct);
  ringProgress.style.strokeDashoffset = offset;

  const beads = document.querySelectorAll('.bead');
  beads.forEach((b, i) => {
    const active = i < count;
    b.setAttribute('fill', active ? '#d4a843' : 'rgba(212,168,67,0.15)');
    b.setAttribute('r', active ? '5' : '4');
    b.style.filter = active ? 'drop-shadow(0 0 4px #d4a843)' : '';
  });
}

// ─── Animations ──────────────────────────────────────────────
function flashRingCount() {
  ringCount.style.transform = 'scale(1.3)';
  ringCount.style.color = '#00ffee';
  setTimeout(() => {
    ringCount.style.transform = 'scale(1)';
    ringCount.style.color = '#00ffcc';
  }, 160);
}

function bumpCount() {
  countDisplay.classList.add('bump');
  setTimeout(() => countDisplay.classList.remove('bump'), 200);
}

function triggerRipple() {
  tapRipple.classList.remove('animate');
  void tapRipple.offsetWidth;
  tapRipple.classList.add('animate');
}

// ─── Toast ───────────────────────────────────────────────────
let toastTimeout = null;
function showToast(msg) {
  milestoneText.textContent = msg;
  milestoneToast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => milestoneToast.classList.remove('show'), 2800);
}

// ─── Confetti burst ──────────────────────────────────────────
function triggerBurst() {
  const burst = document.createElement('div');
  burst.className = 'burst';
  document.body.appendChild(burst);
  const colors = ['#800020','#d4a843','#c0003a','#f0c96a','#ffffff'];
  for (let i = 0; i < 28; i++) {
    const p     = document.createElement('div');
    p.className = 'burst-particle';
    const angle = (i / 28) * 360;
    const dist  = 80 + Math.random() * 120;
    const tx    = Math.cos((angle * Math.PI) / 180) * dist;
    const ty    = Math.sin((angle * Math.PI) / 180) * dist;
    p.style.cssText = `
      background: ${colors[i % colors.length]};
      left: calc(50% - 5px);
      top:  calc(50% - 5px);
      --tx: ${tx}px;
      --ty: ${ty}px;
      animation-delay: ${Math.random() * 0.15}s;
    `;
    burst.appendChild(p);
  }
  setTimeout(() => burst.remove(), 1100);
}

// ─── Haptic ──────────────────────────────────────────────────
function vibrate(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

// ─── Increment ───────────────────────────────────────────────
function increment() {
  // Unlock AudioContext on first user gesture (required on mobile)
  getAudioCtx();

  if (state.count >= state.limit) {
    state.sessions++;
    state.streak++;
    state.count = 0;
    triggerBurst();
    showToast(`🎉 Session ${state.sessions} complete! Barak Allahu feek!`);
    soundSessionComplete();
    vibrate([50, 30, 50, 30, 100]);
  } else {
    state.count++;
    state.total++;

    if (MILESTONES[state.total]) {
      showToast(MILESTONES[state.total].msg);
      soundMilestone();
      vibrate([30, 20, 80]);
    } else {
      soundIncrement();
      vibrate(10);
    }
  }

  triggerRipple();
  bumpCount();
  flashRingCount();
  updateUI();
}

// ─── Decrement ───────────────────────────────────────────────
function decrement() {
  if (state.count <= 0) return;
  state.count--;
  state.total = Math.max(0, state.total - 1);
  soundDecrement();
  bumpCount();
  updateUI();
  vibrate(15);
}

// ─── Reset ───────────────────────────────────────────────────
function reset() {
  state.count    = 0;
  state.sessions = 0;
  state.total    = 0;
  state.streak   = 0;
  soundReset();
  updateUI();
  showToast('🔄 Counter reset. Bismillah!');
  vibrate([20, 10, 20]);

  const beads = document.querySelectorAll('.bead');
  beads.forEach(b => {
    b.setAttribute('fill', 'rgba(212,168,67,0.15)');
    b.setAttribute('r', '4');
    b.style.filter = '';
  });
}

// ─── Dhikr Selector ──────────────────────────────────────────
dhikrBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    dhikrBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.dhikr = btn.dataset.dhikr;
    state.limit = parseInt(btn.dataset.limit, 10);
    state.count = 0;
    dhikrText.style.opacity = '0';
    dhikrText.style.transform = 'translateY(8px)';
    setTimeout(() => {
      dhikrText.textContent = state.dhikr;
      dhikrText.style.opacity = '1';
      dhikrText.style.transform = 'translateY(0)';
    }, 200);
    updateUI();
  });
});

dhikrText.style.transition = 'opacity 0.3s ease, transform 0.3s ease';

// ─── Event Listeners ─────────────────────────────────────────
tapBtn.addEventListener('click', increment);
decreaseBtn.addEventListener('click', decrement);
resetBtn.addEventListener('click', reset);

// Keyboard support
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    increment();
  } else if (e.code === 'ArrowDown' || e.code === 'Minus') {
    decrement();
  } else if (e.code === 'KeyR') {
    reset();
  } else if (e.code === 'KeyM') {
    soundToggleBtn.click();
  }
});

// ─── Particle Background ─────────────────────────────────────
function createParticles() {
  const container = document.getElementById('particles');
  const colors = [
    'rgba(128,0,32,0.5)',
    'rgba(212,168,67,0.4)',
    'rgba(192,0,58,0.35)',
    'rgba(240,201,106,0.3)',
  ];

  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 6 + 2;
    p.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${Math.random() * 100}%;
      background: ${colors[Math.floor(Math.random() * colors.length)]};
      animation-duration: ${8 + Math.random() * 14}s;
      animation-delay: ${Math.random() * 10}s;
    `;
    container.appendChild(p);
  }
}
createParticles();

// ─── Initial render ──────────────────────────────────────────
updateUI();
