// Renders screenshots/ from the game's own scene.js (same code the browser runs).
// Usage: node tools/shots.mjs   (writes SVG; convert with any SVG rasterizer)
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildLevel, renderFrame, LEVELS } from '../game/src/scene.js';

mkdirSync(new URL('../screenshots/', import.meta.url), { recursive: true });
const data = buildLevel(0, 7);
const ids = data.diffs.map((d) => d.id);
const half = Math.ceil(ids.length / 2);
const frames = {
  '1-title': { screen: 'title', levelIdx: 0, data, found: [], score: 0, secondsLeft: LEVELS[0].seconds, mistakes: 0, hints: 3, message: 'Two harbors. Eight sneaky differences. How fast are your eyes?' },
  '2-play': { screen: 'play', levelIdx: 0, data, found: ids.slice(0, half), score: half * 125, secondsLeft: 152, mistakes: 1, hints: 2, message: `Found: ${data.diffs[half - 1].label}! +150 (streak x3)` },
  '3-win': { screen: 'win', levelIdx: 0, data, found: ids, score: ids.length * 125 + 192, secondsLeft: 96, mistakes: 1, hints: 2, message: `All ${ids.length} found, with 96s to spare (+192 time bonus).` },
};
for (const [name, st] of Object.entries(frames)) {
  writeFileSync(new URL(`../screenshots/${name}.svg`, import.meta.url), renderFrame(st));
  console.log(name, 'diffs:', data.diffs.map((d) => d.id).join(','));
}
