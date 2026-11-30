'use strict';

const { hash, peer, originAllowed, quota, cached, remember, jsonBody } = require('./platform');
const SETTINGS = new Set(['yurt', 'steppe', 'mountains', 'forest', 'sea', 'castle', 'space', 'garden', 'village']);
const LOCALES = new Set(['en-US', 'kk-KZ', 'ru-RU']);

function cloudflareEnabled() {
  return /^[a-f0-9]{32}$/i.test(process.env.CLOUDFLARE_ACCOUNT_ID || '') &&
    Boolean(process.env.CLOUDFLARE_API_TOKEN);
}

async function cloudflareArt(prompt, style) {
  const model = '@cf/black-forest-labs/flux-1-schnell';
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const response = await fetch('https://api.cloudflare.com/client/v4/accounts/' + account + '/ai/run/' + model, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + process.env.CLOUDFLARE_API_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt, steps: 4, seed: 1 + (parseInt(style.slice(0, 8), 16) % 2147483646) }),
    signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw new Error('Image provider unavailable');
  const payload = await response.json();
  return payload.result?.image;
}

function imageURI(data) {
  if (typeof data !== 'string' || !data || data.length > 1600000 || !/^[a-z0-9+/]+={0,2}$/i.test(data)) {
    throw new Error('Invalid image data');
  }
  const head = Buffer.from(data.slice(0, 16), 'base64');
  const format = head.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? 'jpeg' :
    head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png' :
    head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP' ? 'webp' : null;
  if (!format) throw new Error('Invalid image format');
  return 'data:image/' + format + ';base64,' + data;
}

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
    const useCloudflare = isArt && cloudflareEnabled();
    const enabled = process.env[flag] === 'true' && (useCloudflare || Boolean(process.env.OPENAI_MEDIA_API_KEY));
    if (req.method === 'GET') return res.status(200).json({ enabled });
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST for media requests.' });
    if (!originAllowed(req)) return res.status(403).json({ error: 'Use the Ertegy Soul reader.' });
    if (!enabled) return res.status(503).json({ error: 'Enhanced media is unavailable.' });
    const input = jsonBody(req, 26000);
    const text = input && (isArt ? renderBrief(input) : typeof input.text === 'string' &&
      input.text.length >= 3 && input.text.length <= 3500 && !/[<>]/.test(input.text) &&
      LOCALES.has(input.language) && input.text.trim());
    if (!text) return res.status(400).json({ error: 'Check the page details.' });
    const key = kind + ':v2:' + hash(JSON.stringify([text, input.language, input.bedtime, input.style,
      useCloudflare ? 'cloudflare-flux-schnell' : process.env.OPENAI_IMAGE_MODEL]));
    try {
      const existing = isArt ? await cached(key).catch(() => null) : null;
      if (existing) return res.status(200).json({ image: existing });
      if (!await quota(kind + ':ip:' + hash(peer(req)), isArt ? 6 : 18, 3600) ||
          !await quota(kind + ':global', isArt ? 80 : 300, 3600)) return res.status(429).json({ error: 'Enhanced media is busy. Try again later.' });
      if (!isArt && !await moderate(text)) return res.status(422).json({ error: 'This text could not be read by the enhanced voice.' });
      const upstream = useCloudflare ? null : isArt
        ? await provider('images/generations', { model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1-mini',
          prompt: text, size: '1024x1024', quality: 'low', output_format: 'webp', output_compression: 70 })
        : await provider('audio/speech', { model: 'gpt-4o-mini-tts', input: text, voice: 'coral',
          instructions: 'Read naturally in ' + input.language + (input.bedtime ? ' with a gentle bedtime pace.' : ' with a warm picture-book delivery.'),
          response_format: 'mp3' });
      if (isArt) {
        const image = imageURI(useCloudflare ? await cloudflareArt(text, input.style) : (await upstream.json()).data?.[0]?.b64_json);
        await remember(key, image, 604800).catch(() => {});
        return res.status(200).json({ image });
      }
      const audio = Buffer.from(await upstream.arrayBuffer());
      if (!audio.length || audio.length > 1200000) throw new Error('Invalid audio');
      res.setHeader('Content-Type', 'audio/mpeg');
      return res.status(200).send(audio);
    } catch {
      return res.status(502).json({ error: 'Enhanced media is resting. You can still use the storybook.' });
    }
  };
}
module.exports = { mediaHandler };
