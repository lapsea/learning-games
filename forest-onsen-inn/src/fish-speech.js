// 只用 OpenRouter 的免费语音端点。密钥不放入 URL、缓存键或存档。
const ENDPOINT = 'https://openrouter.ai/api/v1/audio/speech';
const MODEL = 'fish-audio/s2.1-pro-free:free';
const ERRORS = {
  400: '请检查音色 ID 是否可用',
  401: '请检查 OpenRouter API Key',
  402: '账号无法使用免费服务',
  403: '请检查密钥权限和隐私设置',
  404: '免费模型暂不可用',
  429: '免费请求已达限额，请稍后再试',
};

export async function fetchSpeech({ key, voice }, input, speed, signal) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    signal,
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, input, speed, response_format: 'mp3',
      ...(voice && { voice }),
      provider: { only: ['fish-audio'], allow_fallbacks: false },
    }),
  });
  if (!response.ok) throw new Error(ERRORS[response.status] || '免费语音服务暂不可用');
  if (response.headers.get('content-type')?.includes('json')) throw new Error('未收到语音');
  const data = await response.arrayBuffer();
  if (!data.byteLength) throw new Error('未收到语音');
  return data;
}

// 反复听同一句时复用解码结果。只在本页内保留最近的语音。
export function createFishPlayer() {
  const cache = new Map();
  let controller;
  let retryAt = 0;

  function stop() {
    controller?.abort();
    controller = null;
  }

  async function play(context, config, input, speed, onStart, preview = false) {
    stop();
    const current = new AbortController();
    controller = current;
    const { signal } = current;
    const cacheKey = JSON.stringify([config.voice, input, speed]);
    // 试听必须实际校验本次填写的密钥和音色。
    let buffer = preview ? null : cache.get(cacheKey);
    if (!buffer && !preview && Date.now() < retryAt) return false;
    const timer = setTimeout(() => current.abort('timeout'), preview ? 12000 : 6500);
    let source;
    try {
      if (!context) throw new Error('设备暂不支持音频播放');
      if (context.state === 'suspended') {
        await Promise.race([
          context.resume(),
          new Promise(resolve => signal.addEventListener('abort', resolve, { once: true })),
        ]);
      }
      signal.throwIfAborted();
      if (!buffer) {
        const data = await fetchSpeech(config, input, speed, signal);
        signal.throwIfAborted();
        buffer = await context.decodeAudioData(data);
        signal.throwIfAborted();
        if (cache.size >= 24) cache.delete(cache.keys().next().value);
        cache.set(cacheKey, buffer);
      }
      if (context.state !== 'running') throw new Error('请点按后重试');
      clearTimeout(timer);
      source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const ended = new Promise(resolve => {
        source.onended = resolve;
        signal.addEventListener('abort', () => {
          source.stop();
          resolve();
        }, { once: true });
      });
      source.start();
      retryAt = 0;
      onStart?.();
      await ended;
      return !signal.aborted;
    } catch (error) {
      if (signal.aborted && signal.reason !== 'timeout') return false;
      if (!preview) retryAt = Date.now() + 30000;
      if (signal.reason === 'timeout') throw new Error('免费语音响应超时');
      if (error instanceof TypeError) throw new Error('连接失败，请检查网络');
      if (error instanceof DOMException) throw new Error('音频无法播放，请重试');
      throw error;
    } finally {
      clearTimeout(timer);
      source?.disconnect();
      if (controller === current) controller = null;
    }
  }
  return { play, stop, reset() { stop(); cache.clear(); retryAt = 0; } };
}
