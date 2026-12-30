// node --test tests/fish-speech.mjs — no network or credentials needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudio} from '../src/audio.js';

const config = { key: 'offline-test', voice: 'a'.repeat(32) };

function setup(t, fetcher) {
  const local = [], errors = [], played = [];
  const node = () => ({connect(){}, disconnect(){}, frequency:{}, Q:{}, gain:{}, delayTime:{}});
  class AudioContext {
    state = 'running';
    createBiquadFilter = node;
    createGain = node;
    createDelay = node;
    async decodeAudioData(data) { return data; }
    createBufferSource() {
      return {
        ...node(),
        start() { played.push(this.buffer); queueMicrotask(() => this.onended()); },
        stop() {},
      };
    }
  }
  globalThis.window = {
    AudioContext,
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    speechSynthesis: {
      getVoices: () => [], resume() {}, cancel() {},
      speak(utterance) { local.push(utterance.text); utterance.onstart(); utterance.onend(); },
    },
  };
  t.after(() => { delete globalThis.window; });
  const requests = t.mock.method(globalThis, 'fetch', fetcher);
  const audio = createAudio(msg => errors.push(msg));
  return { audio, local, errors, played, requests };
}

test('device default, free-only endpoint, preview, cache, speed, mute and switch back', async t => {
  const { audio, local, played, requests } = setup(t, async () => new Response(new Uint8Array([1,2])));
  await audio.speakItem('riceBall');
  assert.equal(requests.mock.callCount(), 0);
  await audio.previewFish(config);
  audio.setFishVoice(config);
  await audio.speakOrder(['greenTea','riceBall']);
  await audio.speakOrder(['greenTea','riceBall']);
  await audio.speakItem('greenTea');
  assert.equal(requests.mock.callCount(), 3);
  assert.equal(played.length, 4);
  const [url, req] = requests.mock.calls[1].arguments;
  assert.equal(url, 'https://openrouter.ai/api/v1/audio/speech');
  assert.equal(req.headers.Authorization, 'Bearer offline-test');
  assert.deepEqual(JSON.parse(req.body), {
    model: 'fish-audio/s2.1-pro-free:free', input: 'Hello! Green tea and a rice ball, please.',
    voice: config.voice, speed: .82, response_format: 'mp3',
    provider: { only:['fish-audio'], allow_fallbacks:false },
  });
  assert.equal(JSON.parse(requests.mock.calls[2].arguments[1].body).speed, .72);
  audio.setMuted(true);
  await audio.speakPhrase('yay');
  audio.setMuted(false);
  audio.setFishVoice(null);
  await audio.speakItem('yuzu');
  assert.deepEqual(local, ['A rice ball', 'A yuzu']);
  assert.equal(requests.mock.callCount(), 3);
});

test('preview errors are explicit, rate limits fall back to device and back off', async t => {
  const { audio, local, errors, requests } = setup(t, async () => new Response('', {status:429}));
  await assert.rejects(audio.previewFish(config), /限额/);
  assert.deepEqual(local, []);
  audio.setFishVoice({...config, voice:''});
  await audio.speakItem('blackTea');
  await audio.speakItem('greenTea');
  assert.equal(requests.mock.callCount(), 2);
  assert.equal('voice' in JSON.parse(requests.mock.calls[1].arguments[1].body), false);
  assert.equal(errors.length, 1);
  assert.deepEqual(local, ['Black tea','Green tea']);
});

test('cancelling a pending hint stops the entire sequence without playing stale audio', async t => {
  const { audio, local, errors, requests } = setup(t, (_, {signal}) => new Promise((resolve,reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), {once:true});
  }));
  audio.setFishVoice(config);
  const task = audio.speakSequence(['riceBall','bigTowel']);
  audio.cancel();
  await task;
  assert.equal(requests.mock.callCount(), 1);
  assert.deepEqual(local, []);
  assert.deepEqual(errors, []);
});
