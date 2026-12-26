/* ==========================================================================
   怪兽餐厅 v2 — 离线单文件入口
   ========================================================================== */
import { createGame } from './game.js';

function boot() {
  const root = document.createElement('div');
  root.id = 'mc-root';
  document.body.appendChild(root);
  createGame({ root });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
