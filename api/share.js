'use strict';

const { randomBytes } = require('node:crypto');
const { hash, peer, originAllowed, redisReady, redis, quota, jsonBody } = require('../server/platform');
const TTL = 7 * 24 * 3600;
const key = id => 'ertegy:v1:share:' + id;
const token = () => randomBytes(24).toString('base64url');
const tokenShape = /^[A-Za-z0-9_-]{32}$/;
const text = (input, max) => typeof input === 'string' && input.trim().length > 0 && input.length <= max;
const DELETE = 'local r=redis.call("GET",KEYS[1]); if not r then return 0 end; if cjson.decode(r).secret ~= ARGV[1] then return 0 end; return redis.call("DEL",KEYS[1]);';

function publicStory(data) {
  if (!data || !text(data.title, 150) || !text(data.moral, 500) || !Array.isArray(data.pages) ||
      data.pages.length < 1 || data.pages.length > 14 ||
      data.pages.some(page => !page || !text(page.text, 2500))) return null;
  if (data.questions !== undefined && (!Array.isArray(data.questions) || data.questions.length !== 3 ||
      data.questions.some(question => !text(question, 220)))) return null;
  if (data.characters !== undefined && (!Array.isArray(data.characters) || data.characters.length > 5 ||
      data.characters.some(character => !character || !text(character.name, 40)))) return null;
  return {
    id: text(data.id, 100) ? data.id : token(), title: data.title, moral: data.moral, questions: data.questions,
    source: data.source === 'offline' ? 'offline' : undefined,
    topic: text(data.topic, 100) ? data.topic : undefined,
    language: ['English', 'Kazakh', 'Russian'].includes(data.language) ? data.language : 'English',
    characters: data.characters?.map(({ name, avatar }) => ({ name, avatar: text(avatar, 16) ? avatar : undefined })),
    pages: data.pages.map(({ text: prose, illustration_prompt, emoji }) => ({
      text: prose, illustration_prompt: text(illustration_prompt, 600) ? illustration_prompt : '',
      emoji: text(emoji, 16) ? emoji : '✦'
    }))
  };
}

module.exports = async function share(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Unsupported share action.' });
  }
  if (!originAllowed(req)) return res.status(403).json({ error: 'Use the Ertegy Soul reader.' });
  if (!redisReady()) return res.status(503).json({ error: 'Expiring links are unavailable.' });
  try {
    const id = new URL(req.url, 'https://ertegy-soul.vercel.app').searchParams.get('id');
    if (req.method === 'GET') {
      if (!tokenShape.test(id || '')) return res.status(404).json({ error: 'This story link has expired or was removed.' });
      const raw = await redis('GET', key(id));
      if (!raw) return res.status(404).json({ error: 'This story link has expired or was removed.' });
      const item = JSON.parse(raw);
      return res.status(200).json({ story: item.story, expiresAt: item.expiresAt });
    }
    const body = jsonBody(req, 80000);
    if (req.method === 'DELETE') {
      if (!tokenShape.test(id || '') || !tokenShape.test(body?.secret || '')) return res.status(404).json({ error: 'Link not found.' });
      const removed = await redis('EVAL', DELETE, 1, key(id), hash(body.secret));
      return removed ? res.status(200).json({ deleted: true }) : res.status(404).json({ error: 'Link not found.' });
    }
    const story = publicStory(body?.story);
    if (!story) return res.status(400).json({ error: 'Check the story you want to share.' });
    if (!await quota('share:ip:' + hash(peer(req)), 16, 3600) || !await quota('share:global', 500, 3600)) {
      return res.status(429).json({ error: 'Too many story links. Please try later.' });
    }
    const shareId = token();
    const secret = token();
    const expiresAt = new Date(Date.now() + TTL * 1000).toISOString();
    const stored = await redis('SET', key(shareId), JSON.stringify({ story, secret: hash(secret), expiresAt }), 'EX', TTL, 'NX');
    if (stored !== 'OK') throw new Error('Unable to store link');
    return res.status(201).json({ id: shareId, secret, expiresAt });
  } catch {
    return res.status(503).json({ error: 'Story links are temporarily unavailable.' });
  }
};
module.exports.publicStory = publicStory;
