// Double Take: Lantern Harbor — procedural scene generator.
// Pure module: buildLevel(level, seed) returns both pictures as SVG strings plus the
// difference list. The browser game and the screenshot tool render through the exact
// same code, so screenshots are real renders of the game's own drawing.

export const FRAME_W = 1280;
export const FRAME_H = 800;
export const PANEL = { w: 580, h: 620, y: 110, ax: 40, bx: 660 };

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const PALETTES = [
  { name: 'Harbor Dusk', sky: ['#2b3a67', '#7a4a7e', '#e88ca0'], water: ['#274b73', '#16283f'], hill: '#233252', hill2: '#1b2745', roof: '#8c3b4a', wall: ['#e8d8b0', '#dfc493', '#e5cfa8', '#d9b98a'], glow: '#ffd98a', orb: '#f6e7c1' },
  { name: 'Harbor Night', sky: ['#0b1026', '#1d2a52', '#3a4a7a'], water: ['#14273f', '#0a1626'], hill: '#141f38', hill2: '#0f1830', roof: '#5e2a38', wall: ['#cbb996', '#c9b183', '#cdbb96', '#bfa67e'], glow: '#ffca6a', orb: '#f2ecd8' },
  { name: 'Harbor Dawn', sky: ['#7fb2d9', '#c9d9e8', '#f6d9a8'], water: ['#4a7ca5', '#2c4f73'], hill: '#4a6484', hill2: '#3a5474', roof: '#a84a52', wall: ['#f2e4c0', '#ecd3a0', '#f0dcb4', '#e3c496'], glow: '#fff0b8', orb: '#fff3c4' },
];

// Each mutation flips one scene parameter and knows where it sits (scene coords).
const MUTATIONS = [
  { id: 'lantern', label: 'a lantern changed colour', x: 150, y: 318, r: 34, apply: (p) => { p.lanternHue = '#7ee0c2'; } },
  { id: 'bird', label: 'a bird flew away', x: 462, y: 80, r: 36, apply: (p) => { p.birds = p.birds.slice(0, -1); } },
  { id: 'sail', label: 'the sail changed colour', x: 168, y: 452, r: 46, apply: (p) => { p.sail = '#e4572e'; } },
  { id: 'window', label: 'a window went dark', x: 96, y: 352, r: 30, apply: (p) => { p.darkWindow = 0; } },
  { id: 'flag', label: 'the flag changed colour', x: 512, y: 150, r: 34, apply: (p) => { p.flag = '#ffd166'; } },
  { id: 'cat', label: 'the cat is missing', x: 330, y: 566, r: 38, apply: (p) => { p.cat = false; } },
  { id: 'moon', label: 'the moon changed shape', x: 84, y: 74, r: 42, apply: (p) => { p.orbCut = true; } },
  { id: 'crates', label: 'a crate vanished', x: 452, y: 560, r: 40, apply: (p) => { p.crates = 2; } },
  { id: 'beam', label: 'the lighthouse beam is off', x: 470, y: 210, r: 52, apply: (p) => { p.beam = false; } },
  { id: 'flowers', label: 'the flowers changed colour', x: 60, y: 596, r: 36, apply: (p) => { p.flowers = '#b388ff'; } },
  { id: 'boat2', label: 'the little boat is gone', x: 392, y: 492, r: 42, apply: (p) => { p.boat2 = false; } },
  { id: 'sign', label: 'the signpost arrow flipped', x: 238, y: 528, r: 36, apply: (p) => { p.signFlip = true; } },
  { id: 'star', label: 'a bright star appeared', x: 300, y: 60, r: 32, apply: (p) => { p.bigStar = true; } },
  { id: 'chimney', label: 'chimney smoke stopped', x: 196, y: 268, r: 38, apply: (p) => { p.smoke = false; } },
];

export const LEVELS = [
  { name: 'Harbor Dusk', diffs: 8, seconds: 240 },
  { name: 'Harbor Night', diffs: 10, seconds: 240 },
  { name: 'Harbor Dawn', diffs: 12, seconds: 300 },
];

function baseParams(seed) {
  const r = rng(seed);
  const stars = Array.from({ length: 70 }, () => [r() * 580, r() * 240, 0.8 + r() * 1.6, 0.35 + r() * 0.65]);
  const waves = Array.from({ length: 46 }, () => [r() * 580, 448 + r() * 160, 14 + r() * 42]);
  return {
    stars, waves,
    birds: [[398, 78], [430, 92], [462, 74]],
    lanternHue: '#ffb454', sail: '#f4ead5', darkWindow: -1, flag: '#e4572e',
    cat: true, orbCut: false, crates: 3, beam: true, flowers: '#ff8fab',
    boat2: true, signFlip: false, bigStar: false, smoke: true,
  };
}

function house(x, y, w, h, wall, roof, lit, darkIdx, idx) {
  const wins = [];
  for (let i = 0; i < 2; i++) {
    const wx = x + 12 + i * (w - 34);
    const isDark = idx === darkIdx && i === 0;
    wins.push(`<rect x="${wx}" y="${y + 26}" width="20" height="26" rx="3" fill="${isDark ? '#2c3550' : lit}" stroke="#5a4632" stroke-width="2"/><line x1="${wx + 10}" y1="${y + 26}" x2="${wx + 10}" y2="${y + 52}" stroke="#5a4632" stroke-width="2"/>`);
  }
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/>
    <polygon points="${x - 8},${y} ${x + w / 2},${y - 34} ${x + w + 8},${y}" fill="${roof}"/>
    ${wins.join('')}
    <rect x="${x + w / 2 - 11}" y="${y + h - 40}" width="22" height="40" rx="8" fill="#6b4a2f"/></g>`;
}

function drawScene(p, pal, uid) {
  const s = [];
  s.push(`<defs>
    <linearGradient id="sky${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${pal.sky[0]}"/><stop offset="0.55" stop-color="${pal.sky[1]}"/><stop offset="1" stop-color="${pal.sky[2]}"/>
    </linearGradient>
    <linearGradient id="wat${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${pal.water[0]}"/><stop offset="1" stop-color="${pal.water[1]}"/>
    </linearGradient>
    <radialGradient id="glow${uid}"><stop offset="0" stop-color="${pal.glow}" stop-opacity="0.85"/><stop offset="1" stop-color="${pal.glow}" stop-opacity="0"/></radialGradient>
  </defs>`);
  s.push(`<rect width="580" height="440" fill="url(#sky${uid})"/>`);
  for (const [x, y, r, o] of p.stars) s.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#ffffff" opacity="${o.toFixed(2)}"/>`);
  if (p.bigStar) s.push(`<g stroke="#fff7ae" stroke-width="3" stroke-linecap="round"><line x1="300" y1="38" x2="300" y2="82"/><line x1="278" y1="60" x2="322" y2="60"/><line x1="285" y1="45" x2="315" y2="75"/><line x1="315" y1="45" x2="285" y2="75"/></g><circle cx="300" cy="60" r="7" fill="#fff7ae"/>`);
  // moon / sun
  s.push(`<circle cx="84" cy="74" r="46" fill="url(#glow${uid})"/><circle cx="84" cy="74" r="27" fill="${pal.orb}"/>`);
  if (p.orbCut) s.push(`<circle cx="98" cy="66" r="23" fill="${pal.sky[0]}"/>`);
  else s.push(`<circle cx="74" cy="66" r="5" fill="#00000018"/><circle cx="92" cy="84" r="4" fill="#00000018"/>`);
  // clouds
  for (const [cx, cy, sc] of [[210, 88, 1], [470, 58, 0.8], [330, 140, 0.65]]) {
    s.push(`<g fill="#ffffff" opacity="0.16"><ellipse cx="${cx}" cy="${cy}" rx="${58 * sc}" ry="${15 * sc}"/><ellipse cx="${cx - 30 * sc}" cy="${cy + 6 * sc}" rx="${38 * sc}" ry="${11 * sc}"/><ellipse cx="${cx + 34 * sc}" cy="${cy + 5 * sc}" rx="${42 * sc}" ry="${12 * sc}"/></g>`);
  }
  // birds
  for (const [bx, by] of p.birds) s.push(`<path d="M ${bx - 13} ${by} Q ${bx - 4} ${by - 9} ${bx} ${by} Q ${bx + 4} ${by - 9} ${bx + 13} ${by}" fill="none" stroke="#141c30" stroke-width="3" stroke-linecap="round"/>`);
  // hills
  s.push(`<polygon points="0,440 0,330 120,262 250,318 380,250 580,340 580,440" fill="${pal.hill}"/>`);
  s.push(`<polygon points="0,440 0,392 160,336 330,392 470,344 580,398 580,440" fill="${pal.hill2}"/>`);
  // lighthouse
  if (p.beam) s.push(`<polygon points="512,196 300,150 306,196" fill="${pal.glow}" opacity="0.20"/>`);
  s.push(`<g><polygon points="488,440 496,232 528,232 536,440" fill="#e8e2d4"/>
    <polygon points="493,352 531,352 534,398 490,398" fill="#c94f4f"/>
    <polygon points="497,272 527,272 529,308 495,308" fill="#c94f4f"/>
    <rect x="494" y="206" width="36" height="28" rx="4" fill="#2c3550"/>
    <circle cx="512" cy="220" r="10" fill="${pal.glow}"/>
    <polygon points="490,206 512,182 534,206" fill="#8c3b4a"/>
    <line x1="512" y1="182" x2="512" y2="150" stroke="#2c3550" stroke-width="3"/>
    <polygon points="512,150 544,158 512,168" fill="${p.flag}"/></g>`);
  // houses
  s.push(house(38, 330, 104, 110, pal.wall[0], pal.roof, pal.glow, p.darkWindow, 0));
  s.push(house(158, 306, 92, 134, pal.wall[1], pal.roof, pal.glow, p.darkWindow, 1));
  s.push(house(264, 338, 98, 102, pal.wall[2], pal.roof, pal.glow, p.darkWindow, 2));
  if (p.smoke) s.push(`<g fill="#ffffff" opacity="0.5"><circle cx="196" cy="252" r="8"/><circle cx="206" cy="236" r="11"/><circle cx="220" cy="218" r="14"/></g>`);
  s.push(`<rect x="188" y="262" width="16" height="26" fill="#7a5a44"/>`);
  // water
  s.push(`<rect y="440" width="580" height="180" fill="url(#wat${uid})"/>`);
  for (const [x, y, len] of p.waves) s.push(`<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x + len).toFixed(0)}" y2="${y.toFixed(0)}" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2" stroke-linecap="round"/>`);
  s.push(`<ellipse cx="84" cy="470" rx="34" ry="5" fill="${pal.orb}" opacity="0.35"/><ellipse cx="512" cy="462" rx="26" ry="4" fill="${pal.glow}" opacity="0.4"/>`);
  // big boat
  s.push(`<g><line x1="168" y1="392" x2="168" y2="486" stroke="#4a3520" stroke-width="5"/>
    <polygon points="174,398 174,478 226,478" fill="${p.sail}"/>
    <polygon points="162,410 162,478 122,478" fill="${p.sail}" opacity="0.82"/>
    <polygon points="104,486 238,486 218,516 126,516" fill="#7a4a2e"/>
    <rect x="104" y="480" width="134" height="9" fill="#96603a"/></g>`);
  // little boat
  if (p.boat2) s.push(`<g><line x1="392" y1="446" x2="392" y2="500" stroke="#4a3520" stroke-width="4"/>
    <polygon points="397,452 397,496 428,496" fill="#a8d8ea"/>
    <polygon points="356,500 436,500 422,520 370,520" fill="#5e7a8c"/></g>`);
  // dock
  s.push(`<g><rect x="0" y="540" width="580" height="16" fill="#6b4a2f"/>`);
  for (let x = 6; x < 580; x += 46) s.push(`<line x1="${x}" y1="540" x2="${x}" y2="556" stroke="#54381f" stroke-width="3"/>`);
  for (const x of [40, 200, 360, 520]) s.push(`<rect x="${x}" y="556" width="14" height="64" fill="#54381f"/>`);
  s.push(`</g>`);
  // lantern string
  s.push(`<path d="M 20 292 Q 200 348 380 300" fill="none" stroke="#141c30" stroke-width="2.5"/>`);
  const lanterns = [[70, 310], [150, 326], [232, 328], [312, 314]];
  lanterns.forEach(([lx, ly], i) => {
    const c = i === 1 ? p.lanternHue : '#ffb454';
    s.push(`<circle cx="${lx}" cy="${ly}" r="26" fill="url(#glow${uid})"/><ellipse cx="${lx}" cy="${ly}" rx="13" ry="16" fill="${c}"/><rect x="${lx - 6}" y="${ly - 20}" width="12" height="6" fill="#8c3b4a"/><rect x="${lx - 6}" y="${ly + 14}" width="12" height="6" fill="#8c3b4a"/>`);
  });
  // signpost
  const dir = p.signFlip ? -1 : 1;
  s.push(`<g><rect x="234" y="500" width="8" height="44" fill="#54381f"/>
    <polygon points="${238},502 ${238 + 44 * dir},510 ${238},518" fill="#c98f4e"/>
    <polygon points="${238},520 ${238 - 38 * dir},527 ${238},534" fill="#a8743c"/></g>`);
  // crates
  for (let i = 0; i < p.crates; i++) {
    const cx = 428 + i * 40;
    s.push(`<g><rect x="${cx}" y="502" width="38" height="38" fill="#a8743c" stroke="#7a5226" stroke-width="3"/><line x1="${cx}" y1="502" x2="${cx + 38}" y2="540" stroke="#7a5226" stroke-width="3"/><line x1="${cx + 38}" y1="502" x2="${cx}" y2="540" stroke="#7a5226" stroke-width="3"/></g>`);
  }
  // cat on dock
  if (p.cat) s.push(`<g fill="#1d2438"><ellipse cx="330" cy="528" rx="20" ry="13"/><circle cx="348" cy="516" r="11"/>
    <polygon points="340,508 343,496 349,506"/><polygon points="350,506 356,496 358,508"/>
    <path d="M 312 524 Q 296 512 300 496" fill="none" stroke="#1d2438" stroke-width="6" stroke-linecap="round"/>
    <circle cx="352" cy="515" r="2" fill="${pal.glow}"/></g>`);
  // foreground flowers
  for (let i = 0; i < 9; i++) {
    const fx = 18 + i * 22, fy = 596 + (i % 3) * 8;
    s.push(`<line x1="${fx}" y1="${fy + 16}" x2="${fx}" y2="${fy}" stroke="#3f7a4e" stroke-width="3"/><circle cx="${fx}" cy="${fy - 4}" r="7" fill="${p.flowers}"/><circle cx="${fx}" cy="${fy - 4}" r="2.6" fill="#fff3c4"/>`);
  }
  return s.join('\n');
}

export function buildLevel(levelIdx, seed = 1) {
  const level = LEVELS[levelIdx];
  const pal = PALETTES[levelIdx];
  const r = rng(seed * 7919 + levelIdx * 104729);
  const pool = [...MUTATIONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, level.diffs);
  const pa = baseParams(seed + levelIdx * 131);
  const pb = JSON.parse(JSON.stringify(pa));
  for (const m of chosen) m.apply(pb);
  return {
    level, pal,
    svgA: drawScene(pa, pal, 'a'),
    svgB: drawScene(pb, pal, 'b'),
    diffs: chosen.map((m) => ({ id: m.id, label: m.label, x: m.x, y: m.y, r: m.r })),
  };
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Full 1280x800 frame. state: {screen, levelIdx, data, found:Set|array, score, secondsLeft,
// mistakes, hints, message, crosshair:{x,y}|null, wrongMark:{x,y,side}|null}
export function renderFrame(st) {
  const { data } = st;
  const found = new Set(st.found);
  const remain = data.diffs.length - found.size;
  const mm = String(Math.floor(st.secondsLeft / 60));
  const ss = String(st.secondsLeft % 60).padStart(2, '0');
  const markers = (ox) => data.diffs.filter((d) => found.has(d.id)).map((d) =>
    `<g class="marker"><circle cx="${ox + d.x}" cy="${PANEL.y + d.y}" r="${d.r}" fill="none" stroke="#7ee787" stroke-width="5"/>
     <circle cx="${ox + d.x}" cy="${PANEL.y + d.y}" r="${d.r + 7}" fill="none" stroke="#7ee787" stroke-opacity="0.35" stroke-width="3"/></g>`).join('');
  const wrong = st.wrongMark ? `<g stroke="#ff6b6b" stroke-width="6" stroke-linecap="round">
    <line x1="${st.wrongMark.x - 16}" y1="${st.wrongMark.y - 16}" x2="${st.wrongMark.x + 16}" y2="${st.wrongMark.y + 16}"/>
    <line x1="${st.wrongMark.x + 16}" y1="${st.wrongMark.y - 16}" x2="${st.wrongMark.x - 16}" y2="${st.wrongMark.y + 16}"/></g>` : '';
  const cross = st.crosshair ? `<g stroke="#ffffff" stroke-width="2.5" opacity="0.9">
    <circle cx="${st.crosshair.x}" cy="${st.crosshair.y}" r="18" fill="none"/>
    <line x1="${st.crosshair.x - 26}" y1="${st.crosshair.y}" x2="${st.crosshair.x - 8}" y2="${st.crosshair.y}"/>
    <line x1="${st.crosshair.x + 8}" y1="${st.crosshair.y}" x2="${st.crosshair.x + 26}" y2="${st.crosshair.y}"/>
    <line x1="${st.crosshair.x}" y1="${st.crosshair.y - 26}" x2="${st.crosshair.x}" y2="${st.crosshair.y - 8}"/>
    <line x1="${st.crosshair.x}" y1="${st.crosshair.y + 8}" x2="${st.crosshair.x}" y2="${st.crosshair.y + 26}"/></g>` : '';
  const pips = data.diffs.map((d, i) =>
    `<circle cx="${470 + i * 30}" cy="66" r="10" fill="${found.has(d.id) ? '#7ee787' : '#2c3550'}" stroke="#8fa3c8" stroke-width="2"/>`).join('');
  let overlay = '';
  if (st.screen === 'title') {
    overlay = `<rect width="1280" height="800" fill="#0b1026" opacity="0.55"/>
      <text x="640" y="300" text-anchor="middle" font-size="92" font-weight="800" fill="#ffd98a" font-family="Verdana, sans-serif">DOUBLE TAKE</text>
      <text x="640" y="352" text-anchor="middle" font-size="34" fill="#e8eefc" font-family="Verdana, sans-serif">Lantern Harbor — spot every difference</text>
      <text x="640" y="470" text-anchor="middle" font-size="27" fill="#ffffff" font-family="Verdana, sans-serif">Click a difference on either picture · Arrow keys + Enter work too</text>
      <text x="640" y="512" text-anchor="middle" font-size="27" fill="#c9d6f2" font-family="Verdana, sans-serif">H = hint · M = mute · 3 harbors, dusk to dawn</text>
      <rect x="490" y="556" width="300" height="72" rx="36" fill="#e4572e"/>
      <text x="640" y="604" text-anchor="middle" font-size="34" font-weight="700" fill="#ffffff" font-family="Verdana, sans-serif">▶  PLAY</text>`;
  } else if (st.screen === 'win' || st.screen === 'lose') {
    const win = st.screen === 'win';
    overlay = `<rect width="1280" height="800" fill="#0b1026" opacity="0.6"/>
      <text x="640" y="320" text-anchor="middle" font-size="80" font-weight="800" fill="${win ? '#7ee787' : '#ff8f8f'}" font-family="Verdana, sans-serif">${win ? 'HARBOR CLEARED!' : 'TIME\'S UP'}</text>
      <text x="640" y="392" text-anchor="middle" font-size="34" fill="#ffffff" font-family="Verdana, sans-serif">Score ${st.score} · Found ${found.size}/${data.diffs.length} · Mistakes ${st.mistakes}</text>
      <rect x="470" y="460" width="340" height="72" rx="36" fill="#e4572e"/>
      <text x="640" y="508" text-anchor="middle" font-size="32" font-weight="700" fill="#ffffff" font-family="Verdana, sans-serif">${win && st.levelIdx < 2 ? 'NEXT HARBOR →' : 'PLAY AGAIN'}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME_W} ${FRAME_H}" width="100%" height="100%" role="img" aria-label="Double Take spot the difference game">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#131c38"/><stop offset="1" stop-color="#0b1026"/></linearGradient>
  <clipPath id="clipA"><rect x="${PANEL.ax}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="18"/></clipPath>
  <clipPath id="clipB"><rect x="${PANEL.bx}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="18"/></clipPath></defs>
  <rect width="1280" height="800" fill="url(#bg)"/>
  <text x="40" y="52" font-size="34" font-weight="800" fill="#ffd98a" font-family="Verdana, sans-serif">DOUBLE TAKE</text>
  <text x="40" y="82" font-size="20" fill="#c9d6f2" font-family="Verdana, sans-serif">${esc(data.level.name)} · Level ${st.levelIdx + 1}/3</text>
  ${pips}
  <text x="1240" y="50" text-anchor="end" font-size="34" font-weight="700" fill="${st.secondsLeft <= 30 ? '#ff8f8f' : '#ffffff'}" font-family="Verdana, sans-serif">${mm}:${ss}</text>
  <text x="1240" y="82" text-anchor="end" font-size="21" fill="#c9d6f2" font-family="Verdana, sans-serif">Score ${st.score} · ${remain} left · Hints ${st.hints}</text>
  <g clip-path="url(#clipA)"><g transform="translate(${PANEL.ax},${PANEL.y})">${data.svgA}</g></g>
  <g clip-path="url(#clipB)"><g transform="translate(${PANEL.bx},${PANEL.y})">${data.svgB}</g></g>
  <rect x="${PANEL.ax}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="18" fill="none" stroke="#8fa3c8" stroke-width="3"/>
  <rect x="${PANEL.bx}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="18" fill="none" stroke="#8fa3c8" stroke-width="3"/>
  ${markers(PANEL.ax)}${markers(PANEL.bx)}${wrong}${cross}
  <text x="640" y="772" text-anchor="middle" font-size="23" fill="#e8eefc" font-family="Verdana, sans-serif">${esc(st.message || '')}</text>
  ${overlay}
</svg>`;
}
