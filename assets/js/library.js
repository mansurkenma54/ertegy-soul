import { $, el, state, isStory, toast, escapeHTML, LIBRARY_KEY, readStorage, writeStorage, uid } from './common.js';
import { openStory, renderPrintPages } from './book.js';

const readLibrary = () => {
  try {
    const items = JSON.parse(readStorage(LIBRARY_KEY) || '[]');
    return Array.isArray(items) ? items.filter(isStory).slice(0, 50) : [];
  } catch { return []; }
};

/** Persists the in-memory library and updates its visible controls. */
export function saveLibrary() {
  if (!writeStorage(LIBRARY_KEY, JSON.stringify(state.library))) toast('This browser could not save your library.');
  renderLibrary();
  updateFavoriteButton();
}

export function updateFavoriteButton() {
  const saved = state.story && state.library.some(item => item.id === state.story.id);
  $('#favoriteButton').textContent = saved ? '★ Saved' : '☆ Save';
  $('#favoriteButton').setAttribute('aria-pressed', String(Boolean(saved)));
}

export function saveStory() {
  if (!state.story) return;
  const index = state.library.findIndex(item => item.id === state.story.id);
  if (index >= 0) { state.library.splice(index, 1); toast('Removed from your library.'); }
  else { state.library.unshift(state.story); state.library = state.library.slice(0, 50); toast('Saved to your library!'); }
  saveLibrary();
}

export function renderLibrary() {
  $('#libraryCount').textContent = state.library.length;
  const grid = $('#libraryGrid');
  grid.innerHTML = '';
  if (!state.library.length) { grid.append(el('div', 'empty-library', 'No stories saved yet. Open a tale and tap ☆ Save to keep it here.')); return; }
  state.library.forEach(item => {
    const wrap = el('div', 'library-item');
    wrap.innerHTML = `<button type="button" class="library-cover"><span class="library-cover-moon">☾</span><span class="library-cover-emoji">${escapeHTML(item.pages[0]?.emoji || '✦')}</span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.characters?.[0]?.name || 'A special hero')}</small></button><div class="library-item-actions"><button type="button" class="rename-story" aria-label="Rename ${escapeHTML(item.title)}">Rename</button><button type="button" class="delete-story" aria-label="Delete ${escapeHTML(item.title)}">Delete</button></div>`;
    $('.library-cover', wrap).addEventListener('click', () => openStory(item));
    $('.rename-story', wrap).addEventListener('click', () => {
      const title = prompt('New title for this story:', item.title);
      if (title === null) return;
      const trimmed = title.trim();
      if (!trimmed || trimmed.length > 150) { toast('Please enter a title under 150 characters.'); return; }
      const renamed = { ...item, title: trimmed };
      state.library = state.library.map(saved => saved.id === item.id ? renamed : saved);
      if (state.story?.id === item.id) {
        state.story = renamed;
        $('#readerTitle').textContent = trimmed;
        $('#openingTitle').textContent = trimmed;
        renderPrintPages();
      }
      saveLibrary();
    });
    $('.delete-story', wrap).addEventListener('click', () => {
      if (!confirm(`Delete “${item.title}” from this browser?`)) return;
      state.library = state.library.filter(saved => saved.id !== item.id);
      saveLibrary(); toast('Story deleted from your library.');
    });
    grid.append(wrap);
  });
}

export function exportLibrary() {
  const blob = new Blob([JSON.stringify(state.library, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = el('a'); link.href = url; link.download = 'ertegy-soul-library.json';
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importLibrary(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 1000000) throw new Error('The library file is too large.');
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data) || !data.every(isStory)) throw new Error('This is not an Ertegy Soul library file.');
    const existing = new Set(state.library.map(item => item.id));
    let imported = 0;
    for (const item of data) {
      if (state.library.length === 50) break;
      const id = typeof item.id === 'string' && item.id ? item.id : uid();
      if (existing.has(id)) continue;
      state.library.push({ ...item, id });
      existing.add(id);
      imported += 1;
    }
    saveLibrary();
    toast(imported ? 'Imported ' + imported + (imported === 1 ? ' story.' : ' stories.') :
      state.library.length === 50 ? 'Your library holds up to 50 stories.' : 'These stories are already in your library.');
  } catch (error) { toast(error.message || 'Could not import that library file.'); }
  event.target.value = '';
}

function bytesToBase64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlToBytes(value) {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function makeShareLink() {
  const { id, title, pages, moral, topic, language, questions } = state.story;
  const characters = state.story.characters?.map(({ name, avatar }) => ({ name, avatar }));
  let bytes = new TextEncoder().encode(JSON.stringify({ id, title, pages, moral, topic, language, characters, questions }));
  let prefix = 'u';
  if ('CompressionStream' in window) {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer()); prefix = 'g';
  }
  return `${location.href.split('#')[0]}#story=${prefix}${bytesToBase64url(bytes)}`;
}

/** Loads a read-only story from its bounded URL payload. */
export async function decodeSharedStory() {
  const match = location.hash.match(/^#story=([ug])([A-Za-z0-9_-]+)$/);
  if (!match) return;
  try {
    if (match[2].length > 140000) throw new Error('Story too large');
    let bytes = base64urlToBytes(match[2]);
    if (match[1] === 'g') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const reader = stream.getReader();
      const parts = [];
      let total = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > 100000) {
          await reader.cancel();
          throw new Error('Story too large');
        }
        parts.push(value);
      }
      bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    }
    if (bytes.length > 100000) throw new Error('Story too large');
    const imported = JSON.parse(new TextDecoder().decode(bytes));
    if (!isStory(imported)) throw new Error('Invalid story');
    openStory(imported);
  } catch { toast('This story link could not be opened.'); }
}

export async function shareStory() {
  if (!state.story) return;
  try {
    const input = $('#shareLink');
    input.value = await makeShareLink();
    $('#shareStatus').textContent = '';
    $('#shareDialog').showModal();
    input.focus();
    input.select();
  } catch { toast('Could not make a share link.'); }
}

export async function copyShareLink() {
  const input = $('#shareLink');
  try {
    await navigator.clipboard.writeText(input.value);
    $('#shareStatus').textContent = 'Link copied.';
  } catch {
    input.focus();
    input.select();
    $('#shareStatus').textContent = 'Use your device’s copy command to copy the selected link.';
  }
}

state.library = readLibrary();
