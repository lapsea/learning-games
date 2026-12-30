// Fish Audio 的公开音色 ID。空字符串使用模型默认音色。
const PRESETS = [
  ['', '默认音色'],
  ['f54d088d43884380b2c4a955ebe296f8', '温暖讲述 · Dynamic Storyteller'],
  ['46e60355bfc74eb18860e87bb5e5c446', '英式女声 · Deirdre'],
  ['custom', '自定义音色 ID'],
];

export function createVoiceSettings(root, audio, onApply) {
  const dialog = document.createElement('dialog');
  dialog.className = 'voice-panel';
  dialog.lang = 'zh-CN';
  dialog.setAttribute('aria-labelledby', 'voice-heading');
  dialog.innerHTML = `
    <form autocomplete="off" novalidate>
      <header>
        <img src="./assets/portraits/capybara-1.png" alt="">
        <h2 id="voice-heading">朗读设置</h2>
        <button type="button" data-close aria-label="关闭设置">关闭</button>
      </header>
      <fieldset>
        <legend>英语朗读</legend>
        <label><input type="radio" name="mode" value="device" checked>设备语音</label>
        <label><input type="radio" name="mode" value="fish">Fish Audio <small>免费</small></label>
      </fieldset>
      <p data-device>使用设备自带的英文语音。选择 Fish Audio 可在线试听和切换音色。</p>
      <section hidden>
        <label>英语音色<select name="voice"></select></label>
        <label hidden>Fish Audio 音色 ID
          <input name="custom" placeholder="32 位音色 ID" maxlength="32" spellcheck="false" autocapitalize="off">
        </label>
        <label>OpenRouter API Key
          <input name="secret" type="password" autocomplete="off" spellcheck="false" placeholder="输入 OpenRouter 密钥">
        </label>
        <p><a href="https://openrouter.ai/settings/keys" target="_blank" rel="noopener noreferrer">获取密钥</a> · 仅本页临时使用，刷新后清除。</p>
        <p>试听或启用时，英文台词会发送至 OpenRouter 的 Fish Audio S2.1 Pro 免费版。限流时自动使用设备语音。</p>
        <button type="button" data-preview>试听音色</button>
      </section>
      <div role="status" aria-live="polite"></div>
      <button type="submit">应用设置</button>
    </form>`;
  root.appendChild(dialog);
  const form = dialog.querySelector('form');
  const { mode, voice, custom, secret } = form.elements;
  const preview = dialog.querySelector('[data-preview]');
  const status = dialog.querySelector('[role=status]');
  for (const [id, label] of PRESETS) voice.add(new Option(label, id));

  let applied = null;
  let trial = 0;
  let testing = false;
  function stopTrial() {
    trial++;
    if (testing) audio.cancel();
    testing = false;
    preview.textContent = '试听音色';
    status.textContent = '';
  }
  function updateFields() {
    stopTrial();
    const fish = mode.value === 'fish';
    dialog.querySelector('section').hidden = !fish;
    dialog.querySelector('[data-device]').hidden = fish;
    custom.parentElement.hidden = voice.value !== 'custom';
    if (!fish) secret.value = '';
  }
  function getConfig() {
    const key = secret.value.trim() || applied?.key;
    if (!key || /\s/.test(key)) {
      status.textContent = '请填写有效的 OpenRouter API Key';
      secret.focus();
      return null;
    }
    const id = voice.value === 'custom' ? custom.value.trim() : voice.value;
    if (voice.value === 'custom' && !/^[0-9a-f]{32}$/i.test(id)) {
      status.textContent = '请填写 32 位的 Fish Audio 音色 ID';
      custom.focus();
      return null;
    }
    return { key, voice: id };
  }

  form.addEventListener('input', updateFields);
  preview.addEventListener('click', async () => {
    if (testing) return stopTrial();
    const config = getConfig();
    if (!config) return;
    const id = ++trial;
    testing = true;
    preview.textContent = '停止试听';
    status.textContent = '正在生成试听语音…';
    try {
      const ok = await audio.previewFish(config, () => {
        if (id === trial) status.textContent = '正在播放试听…';
      });
      if (id === trial && ok) status.textContent = '试听完成，点击应用即可使用';
    } catch (error) {
      if (id === trial) status.textContent = error.message;
    } finally {
      if (id === trial) {
        testing = false;
        preview.textContent = '试听音色';
      }
    }
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const config = mode.value === 'fish' ? getConfig() : null;
    if (mode.value === 'fish' && !config) return;
    stopTrial();
    applied = config;
    audio.setFishVoice(config);
    dialog.close();
    onApply();
  });
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    stopTrial();
    secret.value = '';
  });

  return {
    isOpen: () => dialog.open,
    open() {
      audio.cancel();
      mode.value = applied ? 'fish' : 'device';
      voice.value = applied?.voice || '';
      if (voice.selectedIndex < 0) voice.value = 'custom';
      custom.value = voice.value === 'custom' ? applied.voice : '';
      secret.placeholder = applied ? '已设置，留空沿用当前密钥' : '输入 OpenRouter 密钥';
      updateFields();
      dialog.showModal();
    },
  };
}
