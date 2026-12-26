#!/usr/bin/env node
'use strict';

/**
 * 单文件离线构建脚本
 * 运行: node tools/build.js
 * 输出: output/汉字魔法森林.html
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATE = path.join(ROOT, 'index.html');
const OUTPUT_DIR = path.join(ROOT, 'output');
const OUTPUT_FILE = path.join(OUTPUT_DIR, '汉字魔法森林.html');

const SOURCES = {
  '/*__CSS__*/': path.join(ROOT, 'src', 'style.css'),
  '/*__THREE__*/': path.join(ROOT, 'node_modules', 'three', 'build', 'three.min.js'),
  '/*__WORLD__*/': path.join(ROOT, 'src', 'world.js'),
  '/*__AUDIO__*/': path.join(ROOT, 'data', 'audio.js'),
  '/*__AUDIO_EXTRA__*/': path.join(ROOT, 'data', 'audio_extra.js'),
  '/*__GAME__*/': path.join(ROOT, 'src', 'game.js')
};

const PLACEHOLDERS = [
  '/*__CSS__*/', '/*__THREE__*/', '/*__DATA__*/',
  '/*__AUDIO__*/', '/*__AUDIO_EXTRA__*/', '/*__WORLD__*/', '/*__GAME__*/'
];

function read(relOrAbs, required) {
  const p = path.isAbsolute(relOrAbs) ? relOrAbs : path.join(ROOT, relOrAbs);
  if (!fs.existsSync(p)) {
    if (required) {
      console.error('❌ 缺少必需文件: ' + p);
      process.exit(1);
    }
    return null;
  }
  return fs.readFileSync(p, 'utf8');
}

/** 避免内联脚本内容意外闭合 <script> 标签 */
function safeInlineJs(code) {
  return code.replace(/<\/script/gi, '<\\/script');
}

/** JSON 内联到 <script> 时转义 HTML 敏感字符 */
function inlineJson(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function checkScriptSyntax(html) {
  const re = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m, idx = 0;
  while ((m = re.exec(html)) !== null) {
    idx++;
    try {
      new vm.Script(m[1], { filename: 'inline-script-' + idx + '.js' });
    } catch (err) {
      console.error('❌ 内联脚本 #' + idx + ' 语法错误: ' + err.message);
      process.exit(1);
    }
  }
  if (idx < 5) {
    console.error('❌ 内联脚本数量异常: ' + idx);
    process.exit(1);
  }
  return idx;
}

function main() {
  const template = read(TEMPLATE, true);
  const css = read(SOURCES['/*__CSS__*/'], true);
  const three = read(SOURCES['/*__THREE__*/'], true);
  const game = read(SOURCES['/*__GAME__*/'], true);
  const characters = JSON.parse(read('data/characters.json', true));
  const recipes = JSON.parse(read('data/recipes.json', true));

  let audio = read(SOURCES['/*__AUDIO__*/'], false);
  let audioExtra = read(SOURCES['/*__AUDIO_EXTRA__*/'], false);
  let world = read(SOURCES['/*__WORLD__*/'], false);
  const warnings = [];
  if (!audio) {
    warnings.push('data/audio.js 尚未生成，暂用空音频占位（正式发布前需重新构建）');
    audio = 'window.HANZI_AUDIO = window.HANZI_AUDIO || {}; window.HANZI_VOICE = window.HANZI_VOICE || {};';
  }
  if (!audioExtra) {
    warnings.push('data/audio_extra.js 尚未生成，音色切换将仅有默认音色（正式发布前需重新构建）');
    audioExtra = 'window.HANZI_AUDIO_SETS = window.HANZI_AUDIO_SETS || {}; window.HANZI_VOICE_PREVIEWS = window.HANZI_VOICE_PREVIEWS || {};';
  }
  if (!world) {
    warnings.push('src/world.js 尚未生成，暂用最小占位（正式发布前需重新构建）');
    world = 'window.MagicWorld = function MagicWorld(o){ this.container = o && o.container; this.onTileClick = o && o.onTileClick; };' +
      '["setZone","setAwakening","setTotalAwakening","presentChoices","clearChoices","castEffect",' +
      '"playCombo","showCelebration","resize","setWizardMood","pulseTile"].forEach(function(k){' +
      ' window.MagicWorld.prototype[k] = function(){ return k === "playCombo" ? Promise.resolve() : undefined; }; });';
  }

  const dataScript =
    'window.HANZI_DATA = ' + inlineJson(characters) + ';\n' +
    'window.HANZI_RECIPES = ' + inlineJson(recipes) + ';';

  const replacements = {
    '/*__CSS__*/': css,
    '/*__THREE__*/': safeInlineJs(three),
    '/*__DATA__*/': safeInlineJs(dataScript),
    '/*__AUDIO__*/': safeInlineJs(audio),
    '/*__AUDIO_EXTRA__*/': safeInlineJs(audioExtra),
    '/*__WORLD__*/': safeInlineJs(world),
    '/*__GAME__*/': safeInlineJs(game)
  };

  let html = template;
  PLACEHOLDERS.forEach(function (token) {
    if (html.indexOf(token) < 0) {
      console.error('❌ 模板缺少占位标记: ' + token);
      process.exit(1);
    }
    html = html.split(token).join(replacements[token]);
  });

  const leftover = PLACEHOLDERS.filter(function (t) { return html.indexOf(t) >= 0; });
  if (leftover.length) {
    console.error('❌ 仍有未替换占位标记: ' + leftover.join(', '));
    process.exit(1);
  }

  const scriptCount = checkScriptSyntax(html);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, html, 'utf8');

  const bytes = Buffer.byteLength(html, 'utf8');
  console.log('✅ 构建完成: ' + OUTPUT_FILE);
  console.log('   体积: ' + (bytes / 1024 / 1024).toFixed(2) + ' MB (' + bytes.toLocaleString('en-US') + ' bytes)');
  console.log('   内联脚本块: ' + scriptCount + '，占位标记: ' + PLACEHOLDERS.length + ' 个全部替换');
  console.log('   数据: ' + characters.length + ' 字 / ' + recipes.length + ' 配方');
  console.log('   模块体积: CSS ' + (Buffer.byteLength(css) / 1024).toFixed(0) + 'KB, Three ' +
    (Buffer.byteLength(three) / 1024).toFixed(0) + 'KB, Audio ' +
    (Buffer.byteLength(audio) / 1024).toFixed(0) + 'KB, VoiceSets ' +
    (Buffer.byteLength(audioExtra) / 1024).toFixed(0) + 'KB, World ' +
    (Buffer.byteLength(world) / 1024).toFixed(0) + 'KB, Game ' +
    (Buffer.byteLength(game) / 1024).toFixed(0) + 'KB');
  if (warnings.length) {
    warnings.forEach(function (w) { console.warn('   ⚠ ' + w); });
  }
}

main();
