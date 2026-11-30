

export const $ = (selector, root = document) => root.querySelector(selector);

export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const el = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

export const topics = ['Kindness', 'Honesty', 'Courage', 'Sharing', 'Respect', 'Friendship', 'Helping Others', 'Gratitude'];

export const avatars = ['🧒', '👧', '👦', '👩', '👨', '👵', '👴', '🧑‍🦱', '🧑‍🦰', '🧑‍🦳', '🧑‍🎨', '🧑‍🚀'];

export const LIBRARY_KEY = 'ertegy-soul-library-v1';

export const THEME_KEY = 'ertegy-soul-theme-v1';

export const locale = { English: 'en-US', Kazakh: 'kk-KZ', Russian: 'ru-RU' };

export const moralLabels = { English: 'Moral of the Story', Kazakh: 'Ертегінің өнегесі', Russian: 'Мораль сказки' };

export const readStorage = key => { try { return localStorage.getItem(key); } catch { return null; } };

export const writeStorage = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };

export const uid = () => `story-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Validates saved and shared stories, including older exports without optional metadata. */
export const isStory = value => Boolean(value && typeof value.title === 'string' && value.title.trim() && value.title.length <= 150 &&
  (value.id == null || (typeof value.id === 'string' && value.id.length <= 100)) &&
  Array.isArray(value.pages) && value.pages.length >= 1 && value.pages.length <= 14 &&
  value.pages.every(page => page && typeof page.text === 'string' && page.text.trim() && page.text.length <= 2500 &&
    (page.heading == null || (typeof page.heading === 'string' && page.heading.length <= 150)) &&
    (page.emoji == null || (typeof page.emoji === 'string' && page.emoji.length <= 16)) &&
    (page.illustration_prompt == null || (typeof page.illustration_prompt === 'string' && page.illustration_prompt.length <= 600))) &&
  (value.characters == null || (Array.isArray(value.characters) && value.characters.length <= 5 &&
    value.characters.every(person => person && typeof person.name === 'string' && person.name.length <= 40 &&
      (person.avatar == null || (typeof person.avatar === 'string' && person.avatar.length <= 16))))) &&
  (value.topic == null || (typeof value.topic === 'string' && value.topic.length <= 100)) &&
  (value.language == null || Object.hasOwn(locale, value.language)) &&
  (value.questions == null || (Array.isArray(value.questions) && value.questions.length === 3 &&
    value.questions.every(item => typeof item === 'string' && item.length <= 220))) &&
  typeof value.moral === 'string' && value.moral.length <= 500);

let toastTimer;

export function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 4200);
}

export function scrollToNode(node) {
  node.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
}

export const state = {
  story: null, pageIndex: 0, wizardStep: 0, library: [], isFlipping: false,
  isNarrating: false, muted: readStorage('ertegy-soul-muted') === 'true', busy: false, leaf: null
};
