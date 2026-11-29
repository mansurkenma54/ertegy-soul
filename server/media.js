'use strict';

const { hash, peer, originAllowed, quota, cached, remember, jsonBody } = require('./platform');
const SETTINGS = new Set(['yurt', 'steppe', 'mountains', 'forest', 'sea', 'castle', 'space', 'garden', 'village']);
const LOCALES = new Set(['en-US', 'kk-KZ', 'ru-RU']);

async function provider(path, body) {
  const response = await fetch('https://api.openai.com/v1/' + path, {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.OPENAI_MEDIA_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(55000)
  });
  if (!response.ok) throw new Error('Media provider unavailable');
  return response;
}
async function moderate(text) {
  const result = await (await provider('moderations', { model: 'omni-moderation-latest', input: text })).json();
  return result.results?.[0]?.flagged === false;
}
function renderBrief(value) {
  if (!SETTINGS.has(value.scene) || !/^[a-f0-9]{16,64}$/.test(value.style || '') ||
      !Array.isArray(value.characters) || value.characters.length > 5 ||
      value.characters.some(character => !Number.isInteger(character) || character < 0 || character > 11)) return null;
  const characters = ['a child with a green scarf','a girl with dark braids','a boy in blue overalls','a woman in a violet jacket',
    'a man in a blue sweater','a grandmother in a teal shawl','a grandfather with round spectacles','a curly-haired child in ochre',
    'a red-haired child with a striped scarf','an older person in a silver coat','a young artist with an orange vest','a young explorer with a pink cap'];
  const tones = ['moonglow violet', 'warm peach and cream', 'indigo and apricot', 'teal and lavender'];
  const palette = tones[parseInt(value.style.slice(0, 2), 16) % tones.length];
  return 'Child-safe hand-painted watercolor picture book. Palette: ' + palette + '. Scene: ' + value.scene +
    '. Keep these characters recognizable across scenes: ' + value.characters.map(index => characters[index]).join(', ') +
    '. Landscape composition, warm expressive faces, soft light, no letters, no text, no logos.';
}
function mediaHandler(kind) {
  const isArt = kind === 'art';
  const flag = isArt ? 'ENABLE_AI_ILLUSTRATIONS' : 'ENABLE_AI_TTS';
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const enabled = process.env[flag] === 'true' && Boolean(process.env.OPENAI_MEDIA_API_KEY);
    if (req.method === 'GET') return res.status(200).json({ enabled });
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST for media requests.' });
    if (!originAllowed(req)) return res.status(403).json({ error: 'Use the Ertegy Soul reader.' });
    if (!enabled) return res.status(503).json({ error: 'Enhanced media is unavailable.' });
    const input = jsonBody(req, 26000);
    const text = input && (isArt ? renderBrief(input) : typeof input.text === 'string' &&
      input.text.length >= 3 && input.text.length <= 3500 && !/[<>]/.test(input.text) &&
      LOCALES.has(input.language) && input.text.trim());
    if (!text) return res.status(400).json({ error: 'Check the page details.' });
    const key = kind + ':' + hash(JSON.stringify([text, input.language, input.bedtime]));
    try {
      const existing = isArt ? await cached(key).catch(() => null) : null;
      if (existing) return send(res, existing, isArt);
      if (!await quota(kind + ':ip:' + hash(peer(req)), isArt ? 6 : 18, 3600) ||
          !await quota(kind + ':global', isArt ? 80 : 300, 3600)) return res.status(429).json({ error: 'Enhanced media is busy. Try again later.' });
      if (!isArt && !await moderate(text)) return res.status(422).json({ error: 'This text could not be read by the enhanced voice.' });
      const upstream = isArt
        ? await provider('images/generations', { model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1-mini',
          prompt: text, size: '1024x1024', quality: 'low', output_format: 'webp', output_compression: 70 })
        : await provider('audio/speech', { model: 'gpt-4o-mini-tts', input: text, voice: 'coral',
          instructions: 'Read naturally in ' + input.language + (input.bedtime ? ' with a gentle bedtime pace.' : ' with a warm picture-book delivery.'),
          response_format: 'mp3' });
      const data = isArt ? (await upstream.json()).data?.[0]?.b64_json : Buffer.from(await upstream.arrayBuffer()).toString('base64');
      if (typeof data !== 'string' || !data || data.length > 1600000 || !/^[a-z0-9+/=]+$/i.test(data)) throw new Error('Invalid media');
      if (isArt) await remember(key, data, 604800).catch(() => {});
      return send(res, data, isArt);
    } catch {
      return res.status(502).json({ error: 'Enhanced media is resting. You can still use the storybook.' });
    }
  };
}
function send(res, data, isArt) {
  if (isArt) return res.status(200).json({ image: 'data:image/webp;base64,' + data });
  res.setHeader('Content-Type', 'audio/mpeg');
  return res.status(200).send(Buffer.from(data, 'base64'));
}
module.exports = { mediaHandler };
