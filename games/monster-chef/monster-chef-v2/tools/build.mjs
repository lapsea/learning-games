/* 构建单个离线 HTML：内联 CSS + esbuild IIFE JS，无外链/CDN */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const proj = resolve(here, '..');
const root = resolve(proj, '..');
const outDir = join(proj, 'dist');
mkdirSync(outDir, { recursive:true });

const cssFiles = ['theme.css','style.css','ui.css'];
const css = cssFiles.map(f => readFileSync(join(proj,'src',f),'utf8')).join('\n');

const result = await build({
  entryPoints:[join(proj,'src','main.js')],
  bundle:true,
  format:'iife',
  platform:'browser',
  target:['es2019'],
  minify:true,
  write:false,
  legalComments:'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>怪兽餐厅 · 小小厨师</title>
<style>${css}</style>
</head>
<body>
<script>${js}</script>
</body>
</html>`;

const outFile = join(proj, '怪兽餐厅-小小厨师-新版.html');
writeFileSync(outFile, html, 'utf8');
console.log('built', outFile, (Buffer.byteLength(html)/1024).toFixed(1) + ' KB');
