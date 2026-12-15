// Double Take: Lantern Harbor — game logic. Rendering lives in scene.js (shared with
// the screenshot tool); this file owns input, timer, score, hints and synth sound.
import { buildLevel, renderFrame, PANEL, LEVELS } from './scene.js';

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

let audio = null;
let muted = false;
function tone(freq, dur = 0.15, type = 'sine', gain = 0.12, when = 0) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + when;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch { /* sound is optional */ }
}
const sfx = {
  found: () => { tone(880, 0.14); tone(1318, 0.2, 'sine', 0.12, 0.09); },
  wrong: () => tone(160, 0.22, 'sawtooth', 0.07),
  hint: () => tone(660, 0.18, 'triangle'),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.13, i * 0.13)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.28, 'triangle', 0.11, i * 0.16)),
};

const st = {
  screen: 'title', levelIdx: 0, data: buildLevel(0, seed),
  found: new Set(), score: 0, secondsLeft: LEVELS[0].seconds,
  mistakes: 0, hints: 3, message: '', crosshair: null, wrongMark: null,
  streak: 0,
};

function draw() {
  stage.innerHTML = renderFrame({ ...st, found: [...st.found] });
}

function startLevel(idx, keepScore) {
  st.levelIdx = idx;
  st.data = buildLevel(idx, seed + idx * 17);
  st.found = new Set();
  st.secondsLeft = LEVELS[idx].seconds;
  st.mistakes = 0;
  st.hints = 3;
  st.streak = 0;
  st.wrongMark = null;
  if (!keepScore) st.score = 0;
  st.screen = 'play';
  st.message = `Find ${st.data.diffs.length} differences between the two harbors!`;
  draw();
}

function guess(fx, fy) {
  if (st.screen !== 'play') return;
  const side = fx >= PANEL.bx && fx <= PANEL.bx + PANEL.w ? PANEL.bx
    : fx >= PANEL.ax && fx <= PANEL.ax + PANEL.w ? PANEL.ax : null;
  if (side === null || fy < PANEL.y || fy > PANEL.y + PANEL.h) return;
  const lx = fx - side;
  const ly = fy - PANEL.y;
  const hit = st.data.diffs.find((d) => !st.found.has(d.id)
    && Math.hypot(d.x - lx, d.y - ly) <= d.r + 14);
  if (hit) {
    st.found.add(hit.id);
    st.streak += 1;
    const pts = 100 + (st.streak - 1) * 25;
    st.score += pts;
    st.wrongMark = null;
    st.message = `Found: ${hit.label}! +${pts}${st.streak > 1 ? ` (streak x${st.streak})` : ''}`;
    sfx.found();
    if (st.found.size === st.data.diffs.length) {
      st.score += st.secondsLeft * 2;
      st.screen = 'win';
      st.message = `All ${st.data.diffs.length} found, with ${st.secondsLeft}s to spare (+${st.secondsLeft * 2} time bonus).`;
      sfx.win();
    }
  } else {
    st.mistakes += 1;
    st.streak = 0;
    st.secondsLeft = Math.max(0, st.secondsLeft - 5);
    st.wrongMark = { x: fx, y: fy };
    st.message = 'Not a difference — minus 5 seconds!';
    sfx.wrong();
    setTimeout(() => { st.wrongMark = null; draw(); }, 650);
  }
  draw();
}

function useHint() {
  if (st.screen !== 'play' || st.hints <= 0) return;
  const left = st.data.diffs.filter((d) => !st.found.has(d.id));
  if (!left.length) return;
  const d = left[Math.floor(Math.random() * left.length)];
  st.hints -= 1;
  st.score = Math.max(0, st.score - 50);
  st.crosshair = { x: PANEL.ax + d.x, y: PANEL.y + d.y };
  st.message = `Hint: look near here — ${d.label}. (-50)`;
  sfx.hint();
  draw();
  setTimeout(() => { st.crosshair = null; draw(); }, 1600);
}

stage.addEventListener('click', (ev) => {
  const rect = stage.getBoundingClientRect();
  const fx = (ev.clientX - rect.left) / rect.width * 1280;
  const fy = (ev.clientY - rect.top) / rect.height * 800;
  if (st.screen === 'title') { startLevel(0, false); return; }
  if (st.screen === 'win') { startLevel(st.levelIdx < 2 ? st.levelIdx + 1 : 0, st.levelIdx < 2); return; }
  if (st.screen === 'lose') { startLevel(st.levelIdx, false); return; }
  guess(fx, fy);
});

let cursor = { x: 330, y: 420 };
document.addEventListener('keydown', (ev) => {
  const step = ev.shiftKey ? 40 : 14;
  if (ev.key === 'ArrowLeft') cursor.x -= step;
  else if (ev.key === 'ArrowRight') cursor.x += step;
  else if (ev.key === 'ArrowUp') cursor.y -= step;
  else if (ev.key === 'ArrowDown') cursor.y += step;
  else if (ev.key === 'Enter' || ev.key === ' ') {
    if (st.screen !== 'play') { stage.click(); return; }
    guess(cursor.x, cursor.y);
    return;
  } else if (ev.key === 'h' || ev.key === 'H') { useHint(); return; }
  else if (ev.key === 'm' || ev.key === 'M') {
    muted = !muted;
    st.message = muted ? 'Sound off.' : 'Sound on.';
    draw();
    return;
  } else return;
  ev.preventDefault();
  cursor.x = Math.max(40, Math.min(1240, cursor.x));
  cursor.y = Math.max(110, Math.min(730, cursor.y));
  st.crosshair = { ...cursor };
  draw();
});

setInterval(() => {
  if (st.screen !== 'play') return;
  st.secondsLeft -= 1;
  if (st.secondsLeft <= 0) {
    st.secondsLeft = 0;
    st.screen = 'lose';
    const left = st.data.diffs.filter((d) => !st.found.has(d.id));
    st.message = `Missed: ${left.map((d) => d.label).join('; ')}.`;
    sfx.lose();
  }
  draw();
}, 1000);

// Screenshot states (?shot=title|play|win) render deterministic frames for shots.json.
const shot = params.get('shot');
if (shot === 'play' || shot === 'win') {
  startLevel(0, false);
  const ids = st.data.diffs.map((d) => d.id);
  const take = shot === 'win' ? ids.length : Math.ceil(ids.length / 2);
  ids.slice(0, take).forEach((id) => st.found.add(id));
  st.score = take * 125;
  st.secondsLeft = shot === 'win' ? 96 : 152;
  st.message = shot === 'win'
    ? `All ${ids.length} found, with 96s to spare (+192 time bonus).`
    : `Found: ${st.data.diffs[take - 1].label}! +150 (streak x3)`;
  if (shot === 'win') st.screen = 'win';
  draw();
} else {
  draw();
}
