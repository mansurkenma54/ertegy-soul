import { isStory, uid } from './common.js';

/** Sends story options to the same-origin API and aborts when its time budget expires. */
export async function postStory(payload, timeout = 130000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch('/api/generate', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload), signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw Object.assign(new Error(data.error || 'The story studio is resting right now.'), { status: response.status });
    }
    return data;
  } finally { clearTimeout(timer); }
}

function hasExactName(text, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'u').test(text);
}

export function normalizeStory(raw, meta) {
  if (!isStory(raw) || raw.pages.length !== Number(meta.length)) throw new Error('The story came back incomplete. Please try again.');
  const main = meta.characters[0].name;
  const pages = raw.pages.map(page => {
    let text = String(page.text).trim();
    if (!hasExactName(text, main)) text = `${main} — ${text}`;
    return { text, emoji: page.emoji || '✦', illustration_prompt: page.illustration_prompt || '' };
  });
  const questions = raw.questions?.map(item => item.trim());
  return { ...meta, id: uid(), title: raw.title.trim(), moral: raw.moral.trim(), pages, questions, createdAt: new Date().toISOString() };
}
