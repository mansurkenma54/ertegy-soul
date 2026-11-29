import { $, readStorage, writeStorage } from './common.js';

const languageKey = 'ertegy-soul-interface-v1';
const prior = new WeakMap();
const originalAttributes = new WeakMap();
const cached = new Map([['en', {}]]);
const excluded = 'script, style, code, svg, .story-text, .moral-box, .questions-page, #readerTitle, #readerSubtitle, #openingTitle, #openingHero, .library-cover strong, .library-cover small, .sample-card h3, .sample-card p, .library-tags, .image-caption, .print-pages';
let current = 'en';
let phrases = {};
let pending = 0;
let observer;
let queued = false;

function translate(text) {
  if (current === 'en') return text;
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return text;
  const page = /^Page (\d+) of (\d+)$/.exec(clean);
  const age = /^Ages (\d+)–(\d+)$/.exec(clean);
  const supporting = /^Supporting character (\d+)(.*)$/.exec(clean);
  let result = Object.hasOwn(phrases, clean) ? phrases[clean] : undefined;
  if (page) result = current === 'kk' ? page[2] + ' беттің ' + page[1] + '-беті' : 'Страница ' + page[1] + ' из ' + page[2];
  if (age) result = age[1] + '–' + age[2] + (current === 'kk' ? ' жас' : ' лет');
  if (supporting) result = (current === 'kk' ? 'Қосымша кейіпкер ' : 'Второстепенный герой ') + supporting[1] + supporting[2];
  return result ? text.replace(text.trim(), result) : text;
}
/** Reapplies words from the English source so language changes are reversible. */
function translateDocument() {
  observer?.disconnect();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest(excluded)) continue;
    const stored = prior.get(node);
    const initial = stored?.rendered === node.data ? stored.initial : node.data;
    const rendered = translate(initial);
    prior.set(node, {initial, rendered});
    if (rendered !== node.data) node.data = rendered;
  }
  for (const node of document.querySelectorAll('[aria-label], [title], [placeholder], [alt]')) {
    if (node.closest(excluded)) continue;
    const entries = originalAttributes.get(node) || {};
    for (const name of ['aria-label', 'title', 'placeholder', 'alt']) {
      const value = node.getAttribute(name);
      if (!value) continue;
      const initial = entries[name]?.rendered === value ? entries[name].initial : value;
      const rendered = translate(initial);
      entries[name] = {initial, rendered};
      if (rendered !== value) node.setAttribute(name, rendered);
    }
    originalAttributes.set(node, entries);
  }
  observer?.observe(document.body, {childList: true, characterData: true, subtree: true});
}
async function switchLanguage(language) {
  const id = ++pending;
  if (!cached.has(language)) {
    try {
      const response = await fetch('/assets/i18n/' + language + '.json');
      if (!response.ok) throw new Error('Language unavailable');
      cached.set(language, await response.json());
    } catch { if (id === pending) $('#interfaceLanguage').value = current; return; }
  }
  if (id !== pending) return;
  current = language; phrases = cached.get(language);
  document.documentElement.lang = language;
  writeStorage(languageKey, language);
  translateDocument();
}
export function t(value) { return translate(value); }
export function bindI18n() {
  const select = $('#interfaceLanguage');
  observer = new MutationObserver(() => {
    if (current === 'en' || queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; translateDocument(); });
  });
  observer.observe(document.body, {childList: true, characterData: true, subtree: true});
  const saved = readStorage(languageKey);
  const fallback = navigator.languages.map(tag => tag.split('-')[0]).find(language => ['en', 'kk', 'ru'].includes(language));
  select.value = ['en', 'kk', 'ru'].includes(saved) ? saved : fallback || 'en';
  select.addEventListener('change', () => switchLanguage(select.value));
  if (select.value !== 'en') switchLanguage(select.value);
}
if (document.body.classList.contains('privacy-view')) bindI18n();
