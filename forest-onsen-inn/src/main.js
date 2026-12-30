import { createGame } from './game.js';

const rootEl = document.getElementById('game-root');
const canvas = document.getElementById('scene-canvas');
const game = createGame({ canvas, rootEl });
// Render once before dismissing the loading screen so startup errors can be retried.
game.update(0.001);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.16, Math.max(0.001, (now - last) / 1000));
  last = now;
  game.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
