import { $, el, state, isStory, toast, escapeHTML, LIBRARY_KEY, readStorage, writeStorage, uid } from './common.js';
import { openStory, renderPrintPages } from './book.js';
import { icon, labelIcon } from './icons.js';
import { askAction } from './dialog.js';
import { isProjectStory, projectHash } from './project-story.js';

const linkKey = 'ertegy-soul-cloud-links-v1';
let shareSnapshot = null;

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
  labelIcon($('#favoriteButton'), saved ? 'check' : 'bookmark', saved ? 'Saved' : 'Save');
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
  if (!state.library.length) { grid.append(el('div', 'empty-library', 'Open a story and save it to build your library.')); return; }
  const query = $('#libraryQuery').value.trim().toLowerCase();
  const starred = $('#libraryFilter').value === 'favorites';
  const entries = state.library.filter(item => (!starred || item.starred) &&
    [item.title, item.topic, ...((Array.isArray(item.tags) && item.tags) || []), ...(item.characters || []).map(person => person.name)]
      .some(value => typeof value === 'string' && value.toLowerCase().includes(query)));
  if ($('#librarySort').value === 'title') entries.sort((a, b) => a.title.localeCompare(b.title));
  if (!entries.length) { grid.append(el('div', 'empty-library', 'No stories match this search.')); return; }
  entries.forEach(item => {
    const wrap = el('div', 'library-item');
    wrap.innerHTML = `<button type="button" class="library-cover"><span class="library-cover-moon">☾</span><span class="library-cover-emoji">${escapeHTML(item.pages[0]?.emoji || '✦')}</span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.characters?.[0]?.name || 'A special hero')}</small></button><div class="library-item-actions"><button type="button" class="rename-story" aria-label="Rename ${escapeHTML(item.title)}">${icon("edit")}<span>Rename</span></button><button type="button" class="delete-story" aria-label="Delete ${escapeHTML(item.title)}">${icon("trash")}<span>Delete</span></button></div>`;
    const actions = $('.library-item-actions', wrap);
    const star = el('button', 'star-story');
    labelIcon(star, 'star');
    star.type = 'button'; star.setAttribute('aria-label', 'Star story');
    star.setAttribute('aria-pressed', String(Boolean(item.starred)));
    const tags = el('button', 'tag-story'); tags.type = 'button';
    labelIcon(tags, 'tag', 'Tags');
    actions.prepend(star, tags);
    if (Array.isArray(item.tags) && item.tags.length) wrap.append(el('small', 'library-tags', item.tags.join(' · ')));
    star.addEventListener('click', () => { item.starred = !item.starred; saveLibrary(); });
    tags.addEventListener('click', async () => {
      const entered = await askAction({ title: 'Edit tags', symbol: 'tag',
        field: { label: 'Tags separated by commas', value: Array.isArray(item.tags) ? item.tags.join(', ') : '', maxLength: 250, allowEmpty: true } });

      if (entered === null) return;
      item.tags = [...new Set(entered.split(',').map(value => value.trim().slice(0, 28)).filter(Boolean))].slice(0, 8);
      saveLibrary();
    });
    $('.library-cover', wrap).addEventListener('click', () => openStory(item));
    $('.rename-story', wrap).addEventListener('click', async () => {
      const title = await askAction({ title: 'Rename story', field: { label: 'Story title', value: item.title } });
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
    $('.delete-story', wrap).addEventListener('click', async () => {
      if (!await askAction({ title: 'Remove from library?', description: item.title,
        symbol: 'trash', confirm: 'Remove', danger: true })) return;
      state.library = state.library.filter(saved => saved.id !== item.id);
      saveLibrary(); $('#libraryQuery').focus({ preventScroll: true });
      toast('Story deleted from your library.');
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

function publicSnapshot() {
  const { id, title, moral, topic, language, questions, source } = state.story;
  const pages = state.story.pages.map(({ heading, text, illustration_prompt, emoji }) => ({ heading, text, illustration_prompt, emoji }));
  const characters = state.story.characters?.map(({ name, avatar }) => ({ name, avatar }));
  return { id, title, pages, moral, topic, language, characters, questions, source };
}
async function makeShareLink(snapshot) {
  let bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  let prefix = 'u';
  if ('CompressionStream' in window) {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer()); prefix = 'g';
  }
  return `${location.href.split('#')[0]}#story=${prefix}${bytesToBase64url(bytes)}`;
}

/** Loads a read-only story from its bounded URL payload. */
export async function decodeSharedStory() {
  const cloud = location.hash.match(/^#read=([A-Za-z0-9_-]{32})$/);
  if (cloud) {
    try {
      const response = await fetch('/api/share?id=' + cloud[1], { signal: AbortSignal.timeout(6500) });
      const { story } = await response.json();
      if (!response.ok || !isStory(story)) throw new Error('Missing share');
      openStory(story);
    } catch { toast('This story link has expired or is unavailable.'); }
    return;
  }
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
    if (isProjectStory(state.story)) {
      shareSnapshot = null;
      setShareURL(new URL('/' + projectHash, location.origin).href, false);
      $('#createCloudShare').hidden = true;
      $('#shareStatus').textContent = 'This link opens the six-page research storybook.';
    } else {
      shareSnapshot = publicSnapshot();
      const link = existingLink(shareSnapshot.id);
      setShareURL(link ? cloudURL(link.id) : await makeShareLink(shareSnapshot), Boolean(link));
      $('#shareStatus').textContent = link ? 'This 7-day link is active.' : '';
    }
    $('#shareDialog').showModal();
    $('#shareLink').focus();
    $('#shareLink').select();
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


function storedLinks() {
  try { return (JSON.parse(readStorage(linkKey)) || []).filter(item => Date.parse(item.expiresAt) > Date.now()); }
  catch { return []; }
}
function existingLink(storyId) { return storedLinks().find(item => item.storyId === storyId); }
function cloudURL(id) { return new URL('/#read=' + id, location.origin).href; }
function setShareURL(url, cloud) {
  $('#shareLink').value = url;
  $('#shareWhatsApp').href = 'https://wa.me/?text=' + encodeURIComponent(url);
  $('#shareTelegram').href = 'https://t.me/share/url?url=' + encodeURIComponent(url);
  $('#createCloudShare').hidden = cloud;
  $('#deleteCloudShare').hidden = !cloud;
}
export async function createCloudShare() {
  const button = $('#createCloudShare');
  if (button.disabled || !shareSnapshot) return;
  const snapshot = shareSnapshot;
  button.disabled = true;
  $('#shareStatus').textContent = 'Creating a 7-day link…';
  try {
    const result = await fetch('/api/share', { method: 'POST', signal: AbortSignal.timeout(8500),
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ story: snapshot }) });
    const { id, secret, expiresAt } = await result.json();
    if (!result.ok) throw new Error('Link unavailable');
    const entries = storedLinks().filter(item => item.storyId !== snapshot.id);
    const saved = writeStorage(linkKey, JSON.stringify([...entries, { storyId: snapshot.id, id, secret, expiresAt }]));
    if (snapshot !== shareSnapshot) return;
    setShareURL(cloudURL(id), saved);
    $('#shareStatus').textContent = saved ? 'This 7-day link is active.' : 'This browser could not keep the removal key. The link expires automatically.';
  } catch { $('#shareStatus').textContent = 'Expiring links are unavailable. You can still copy the story link.'; }
  finally { button.disabled = false; }
}
export async function deleteCloudShare() {
  const button = $('#deleteCloudShare');
  if (button.disabled || !shareSnapshot) return;
  const snapshot = shareSnapshot;
  const link = existingLink(snapshot.id);
  if (!link) return;
  button.disabled = true;
  try {
    const response = await fetch('/api/share?id=' + link.id, { method: 'DELETE', signal: AbortSignal.timeout(8500),
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret: link.secret }) });
    if (!response.ok && response.status !== 404) throw new Error('Remove unavailable');
    writeStorage(linkKey, JSON.stringify(storedLinks().filter(item => item.id !== link.id)));
    if (snapshot !== shareSnapshot) return;
    setShareURL(await makeShareLink(snapshot), false);
    $('#shareStatus').textContent = 'The 7-day link was removed.';
  } catch { $('#shareStatus').textContent = 'Could not remove the link. Try again shortly.'; }
  finally { button.disabled = false; }
}
