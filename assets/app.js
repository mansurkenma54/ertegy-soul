'use strict';

// Ertegy Soul's browser code handles presentation only. The Anthropic key stays on the server.
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const el = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const topics = ['Kindness', 'Honesty', 'Courage', 'Sharing', 'Respect', 'Friendship', 'Helping Others', 'Gratitude'];
const avatars = ['🧒', '👧', '👦', '👩', '👨', '👵', '👴', '🧑‍🦱', '🧑‍🦰', '🧑‍🦳', '🧑‍🎨', '🧑‍🚀'];
const tones = ['gold', 'mint', 'blue', 'pink'];
const LIBRARY_KEY = 'ertegy-soul-library-v1';
const THEME_KEY = 'ertegy-soul-theme-v1';
const locale = { English: 'en-US', Kazakh: 'kk-KZ', Russian: 'ru-RU' };
const moralLabels = { English: 'Moral of the Story', Kazakh: 'Ертегінің өнегесі', Russian: 'Мораль сказки' };
const readStorage = key => { try { return localStorage.getItem(key); } catch { return null; } };
const writeStorage = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
const uid = () => `story-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const isStory = value => Boolean(value && typeof value.title === 'string' && value.title.trim() && value.title.length <= 150 &&
  Array.isArray(value.pages) && value.pages.length >= 1 && value.pages.length <= 14 &&
  value.pages.every(page => page && typeof page.text === 'string' && page.text.trim() && page.text.length <= 2500 &&
    (page.emoji == null || (typeof page.emoji === 'string' && page.emoji.length <= 16)) &&
    (page.illustration_prompt == null || (typeof page.illustration_prompt === 'string' && page.illustration_prompt.length <= 600))) &&
  (value.characters == null || (Array.isArray(value.characters) && value.characters.length <= 5 &&
    value.characters.every(person => person && typeof person.name === 'string' && person.name.length <= 40 &&
      (person.avatar == null || (typeof person.avatar === 'string' && person.avatar.length <= 16))))) &&
  (value.topic == null || (typeof value.topic === 'string' && value.topic.length <= 100)) &&
  (value.language == null || Object.hasOwn(locale, value.language)) &&
  typeof value.moral === 'string' && value.moral.length <= 500);
const readLibrary = () => {
  try {
    const items = JSON.parse(readStorage(LIBRARY_KEY) || '[]');
    return Array.isArray(items) ? items.filter(isStory).slice(0, 50) : [];
  } catch { return []; }
};
let story = null;
let pageIndex = 0;
let wizardStep = 0;
let library = readLibrary();
let isFlipping = false;
let isNarrating = false;
let muted = readStorage('ertegy-soul-muted') === 'true';
let narrationRun = 0;
let busy = false;
let toastTimer;
let loadingTimer;
const turnAudio = new Audio('/assets/sounds/page-turn.wav');
turnAudio.volume = 0.3;

function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 4200);
}
function setStatus(message, kind = '') {
  const box = $('#formStatus');
  box.textContent = message;
  box.className = `status ${kind}`;
}
function scrollToNode(node) {
  node.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
}
function saveLibrary() {
  if (!writeStorage(LIBRARY_KEY, JSON.stringify(library))) toast('This browser could not save your library.');
  renderLibrary();
  updateFavoriteButton();
}

// The first character is always the main character. Every card has an independently chosen avatar.
function addCharacter(data = {}) {
  const count = $('#characters').children.length;
  if (count >= 5) { toast('You can add up to five characters.'); return; }
  const used = $$('.character-avatar').map(field => field.value);
  const defaultAvatar = avatars.find(avatar => !used.includes(avatar));
  const card = el('div', 'character-card');
  card.innerHTML = `<div class="character-card-head"><strong>${count ? `✧ Supporting character ${count + 1}` : '✦ Main character'}</strong>${count ? '<button type="button" class="remove-character">Remove</button>' : ''}</div>
    <div class="character-avatar-row"><span class="avatar-preview" aria-hidden="true">${escapeHTML(data.avatar || defaultAvatar)}</span><div class="field"><label>Choose an avatar</label><select class="character-avatar" aria-label="Character avatar">${avatars.map(avatar => `<option value="${avatar}">${avatar}</option>`).join('')}</select></div></div>
    <div class="field-grid"><div class="field"><label>Name</label><input class="character-name" type="text" maxlength="40" placeholder="e.g. Lina" required></div><div class="field"><label>Who are they?</label><input class="character-relation" type="text" maxlength="45" placeholder="e.g. my child" required></div><div class="field"><label>Age</label><input class="character-age" type="number" min="1" max="120" placeholder="e.g. 7" required></div><div class="field full"><label>Personality, in a few words</label><textarea class="character-personality" maxlength="180" placeholder="e.g. curious, gentle, loves animals" required></textarea></div></div>`;
  $('.character-name', card).value = data.name || '';
  $('.character-relation', card).value = data.relation || '';
  $('.character-age', card).value = data.age || '';
  $('.character-personality', card).value = data.personality || '';
  $('.character-avatar', card).value = avatars.includes(data.avatar) ? data.avatar : defaultAvatar;
  $('.avatar-preview', card).textContent = $('.character-avatar', card).value;
  $('.character-avatar', card).addEventListener('change', event => {
    $('.avatar-preview', card).textContent = event.target.value;
    refreshCharacterLabels();
  });
  $('.remove-character', card)?.addEventListener('click', () => {
    card.remove();
    refreshCharacterLabels();
    $('#addCharacter').focus();
  });
  $('#characters').append(card);
  refreshCharacterLabels();
}
function refreshCharacterLabels() {
  const cards = $$('.character-card', $('#characters'));
  cards.forEach((card, index) => {
    const label = index ? 'Supporting character ' + (index + 1) : 'Main character';
    $('strong', card).textContent = label;
    for (const field of ['avatar', 'name', 'relation', 'age', 'personality']) {
      const control = $('.character-' + field, card);
      control.id = 'hero-' + (index + 1) + '-' + field;
      control.previousElementSibling.htmlFor = control.id;
      control.setAttribute('aria-label', label + ' ' + (field === 'relation' ? 'relationship' : field));
    }
    const selector = $('.character-avatar', card);
    const otherAvatars = cards.filter(other => other !== card).map(other => $('.character-avatar', other).value);
    [...selector.options].forEach(option => { option.disabled = otherAvatars.includes(option.value) && option.value !== selector.value; });
  });
  $('#addCharacter').disabled = cards.length >= 5;
}
function getCharacters() {
  return $$('.character-card', $('#characters')).map(card => ({
    name: $('.character-name', card).value.trim(),
    relation: $('.character-relation', card).value.trim(),
    age: Number($('.character-age', card).value),
    personality: $('.character-personality', card).value.trim(),
    avatar: $('.character-avatar', card).value
  }));
}
function validateStep(step) {
  if (step === 0) {
    for (const card of $$('.character-card', $('#characters'))) {
      for (const field of $$('input,textarea', card)) {
        if (!field.value.trim() || !field.checkValidity()) {
          setStatus('Please complete each hero’s name, relationship, age, and personality.', 'error');
          field.focus(); return false;
        }
      }
    }
  }
  if (step === 1) {
    const field = $('#topic');
    if (!field.value.trim() || field.value.trim().length < 2) {
      setStatus('Choose a value or write a topic with at least two letters.', 'error');
      field.focus(); return false;
    }
    if (!/^[A-Za-z][A-Za-z\s,'’.&-]*$/.test(field.value.trim())) {
      setStatus('Please write your topic in English.', 'error');
      field.focus(); return false;
    }
  }
  setStatus(''); return true;
}
function showStep(step, focusHeading = false) {
  wizardStep = Math.max(0, Math.min(2, step));
  $$('.wizard-panel').forEach((panel, index) => panel.classList.toggle('active', index === wizardStep));
  $$('.wizard-step').forEach((item, index) => {
    item.classList.toggle('active', index === wizardStep);
    item.classList.toggle('done', index < wizardStep);
    item.setAttribute('aria-current', index === wizardStep ? 'step' : 'false');
  });
  $('#wizardBack').hidden = wizardStep === 0;
  $('#wizardNext').hidden = wizardStep === 2;
  $('#generateButton').hidden = wizardStep !== 2;
  setStatus('');
  if (focusHeading) {
    const heading = $('.wizard-panel.active h3');
    heading.tabIndex = -1;
    heading.focus();
  }
}
function updateChips() {
  const value = $('#topic').value.trim().toLowerCase();
  $$('.chip', $('#topicChips')).forEach(chip => {
    const active = chip.textContent.toLowerCase() === value;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', String(active));
  });
}

const magicMessages = [
  'Gathering moonbeams and brave ideas.',
  'Giving your hero a little sparkle.',
  'Following the story through a wondrous place.',
  'Finding a kind and meaningful ending.'
];
function startMagic(rewrite = false) {
  busy = true;
  if (isNarrating) stopNarration();
  $('.container').inert = true;
  $('.container').setAttribute('aria-busy', 'true');
  $('#magicTitle').textContent = rewrite ? 'Reimagining this page…' : 'Writing your story…';
  let index = 0;
  $('#magicMessage').textContent = magicMessages[0];
  $('#magicOverlay').classList.add('show');
  $('#magicOverlay').setAttribute('aria-hidden', 'false');
  loadingTimer = setInterval(() => { index = (index + 1) % magicMessages.length; $('#magicMessage').textContent = magicMessages[index]; }, 2600);
}
function stopMagic() {
  busy = false;
  $('.container').inert = false;
  $('.container').removeAttribute('aria-busy');
  clearInterval(loadingTimer);
  $('#magicOverlay').classList.remove('show');
  $('#magicOverlay').setAttribute('aria-hidden', 'true');
}
async function postStory(payload, timeout = 130000) {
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
function normalizeStory(raw, meta) {
  if (!isStory(raw) || raw.pages.length !== Number(meta.length)) throw new Error('The story came back incomplete. Please try again.');
  const main = meta.characters[0].name;
  const pages = raw.pages.map(page => {
    let text = String(page.text).trim();
    if (!hasExactName(text, main)) text = `${main} — ${text}`;
    return { text, emoji: page.emoji || '✦', illustration_prompt: page.illustration_prompt || '' };
  });
  return { ...meta, id: uid(), title: raw.title.trim(), moral: raw.moral.trim(), pages, createdAt: new Date().toISOString() };
}
async function generateStory(event) {
  event.preventDefault();
  if (wizardStep !== 2) { if (validateStep(wizardStep)) showStep(wizardStep + 1, true); return; }
  if (busy) return;
  for (const step of [0, 1]) {
    showStep(step);
    if (!validateStep(step)) return;
  }
  showStep(2);
  const meta = {
    characters: getCharacters(), topic: $('#topic').value.trim(), language: $('#language').value,
    ageGroup: $('#ageGroup').value, length: Number($('#storyLength').value)
  };
  const button = $('#generateButton');
  button.disabled = true;
  setStatus(''); startMagic();
  try {
    const result = await postStory(meta);
    stopMagic();
    openStory(normalizeStory(result, meta));
    toast('Your story is ready!');
  } catch (error) {
    stopMagic();
    const message = error.name === 'AbortError' ? 'The story took too long. ' :
      error.status === 400 || error.status === 429 ? error.message + ' ' :
        'A personalized story is unavailable right now. ';
    const samplesLink = el('a', '', 'Read a sample story');
    samplesLink.href = '#samples';
    setStatus('', 'error');
    $('#formStatus').append(message, samplesLink, '.');
    samplesLink.focus({ preventScroll: true });
  } finally {
    button.disabled = false;
    if (busy) stopMagic();
  }
}

// These keywords select local SVG artwork from the model's description.
const sceneThemes = [
  ['yurt', /yurt|steppe|dombra|юрта|степь|домбр|киіз үй|дала|домбыра/i],
  ['castle', /castle|palace|tower|замок|дворец|сарай|қамал/i],
  ['sea', /\bsea\b|ocean|boat|island|beach|river|stream|море|река|теңіз|өзен/i],
  ['forest', /forest|tree|fox|hedgehog|woods|лес|дерев|орман|ағаш/i],
  ['garden', /garden|flower|bee|carrot|сад|цвет|гүл|бақ/i]
];
function sceneKind(page) {
  const from = text => sceneThemes.find(([, pattern]) => pattern.test(text || ''))?.[0];
  return from(page.illustration_prompt) || from(page.text) || 'village';
}
function sceneSVG(page) {
  const kind = sceneKind(page);
  const skyColors = { forest: '#8d90c5', castle:'#ba94c4', village:'#b099c5', sea:'#8eb0d0', garden:'#d1a9c5', yurt:'#e0b3ab' };
  const sky = '<rect width="480" height="290" fill="' + skyColors[kind] + '"/>' +
    '<path d="M369 33a28 28 0 1 0 25 42 29 29 0 0 1-25-42Z" fill="#fff0bb"/>' +
    '<path d="M26 104q10-10 20-3 6-17 19-10 8 1 11 8 12-2 19 6M279 95q10-10 20-3 6-17 19-10 8 1 11 8 12-2 19 6" stroke="#fff3dd80" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const stars = '<g class="scene-motes" fill="#fff6cd" opacity=".9"><circle cx="48" cy="39" r="2"/><circle cx="122" cy="71" r="2"/><circle cx="267" cy="40" r="2"/><circle cx="426" cy="110" r="2"/></g>';
  const hills = '<path d="M0 192Q95 125 203 193T480 177V290H0Z" fill="#82b3a5"/><path d="M0 232Q120 169 236 223T480 214V290H0Z" fill="#5b8b86"/>';
  const forest = '<g fill="#456c72"><path d="M58 210l32-112 32 112zM11 220l28-95 28 95zM370 217l36-119 36 119zM420 222l27-89 27 89z"/></g><g stroke="#7b554d" stroke-width="8"><path d="M90 205v41M405 210v38"/></g>';
  const castle = '<g fill="#e9cbd3" stroke="#a9769b" stroke-width="5"><rect x="285" y="128" width="103" height="113"/><rect x="279" y="104" width="24" height="45"/><rect x="374" y="104" width="24" height="45"/><path d="M280 106l11-22 12 22M374 106l12-22 12 22"/></g><path d="M326 242v-53q11-21 23 0v53" fill="#775c82"/>';
  const village = '<g fill="#eed9bd" stroke="#9d8096" stroke-width="4"><rect x="42" y="167" width="100" height="74"/><path d="M32 167l59-47 61 47z" fill="#bb899f"/><rect x="320" y="150" width="110" height="88"/><path d="M310 150l64-49 66 49z" fill="#bb899f"/></g><g fill="#f9eabd"><rect x="75" y="183" width="22" height="22"/><rect x="356" y="171" width="23" height="22"/></g>';
  const sea = '<path d="M0 204Q90 184 170 205T330 204T480 207V290H0Z" fill="#559ab2"/><path d="M0 238Q90 217 170 238T330 236T480 239" fill="none" stroke="#bce8dd" stroke-width="7"/><path d="M284 188l48 0-20 31h-58z" fill="#865f77"/><path d="M308 186v-60l-46 56z" fill="#f9e6c9"/>';
  const garden = '<g fill="#ef9fb8"><circle cx="70" cy="208" r="10"/><circle cx="111" cy="222" r="11"/><circle cx="384" cy="213" r="10"/><circle cx="420" cy="228" r="11"/></g><g stroke="#4e8d77" stroke-width="5"><path d="M70 219v44M111 232v36M384 222v46M420 237v33"/></g><g fill="#ffe4a1"><circle cx="70" cy="208" r="4"/><circle cx="111" cy="222" r="4"/><circle cx="384" cy="213" r="4"/><circle cx="420" cy="228" r="4"/></g>';
  const yurt = '<path d="M284 230v-60q44-63 118 0v60z" fill="#f4e4d0" stroke="#a87f84" stroke-width="5"/><path d="M292 172h102M284 199h118" stroke="#bd8d91" stroke-width="5"/><path d="M331 230v-41q17-19 32 0v41" fill="#9b677c"/><path d="M245 214q22-21 42 0" fill="none" stroke="#cfb077" stroke-width="7"/>';
  const detail = { forest, castle, village, sea, garden, yurt }[kind];
  return `<svg class="scene-svg" viewBox="0 0 480 290" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${sky}${stars}${hills}${detail}</svg>`;
}
function illustrationHTML(page, index, side) {
  const figures = (story.characters?.length ? story.characters : [{ avatar: '🧒' }]).slice(0, 5);
  const presets = [[34, 11], [57, 10], [14, 10], [75, 8], [25, 32]];
  const icons = figures.map((character, i) => {
    const [x, y] = presets[i];
    return '<span class="' + (i ? 'scene-partner' : 'scene-character') + '" style="--figure-x:' + x +
      '%;--figure-y:' + y + '%" aria-hidden="true">' + escapeHTML(character.avatar || avatars[i]) + '</span>';
  }).join('');
  const classes = 'illustration scene-illustration' + (side === 'right' ? ' mobile-illustration' : '');
  return '<div class="' + classes + '" role="img" aria-label="Illustrated ' + sceneKind(page) +
    ' scene for page ' + (index + 1) + '">' + sceneSVG(page) + icons +
    '<span class="scene-object" aria-hidden="true">' + escapeHTML(page.emoji || '✦') + '</span></div>';
}
function pageHTML(index, side = 'right') {
  const page = story.pages[index];
  const name = story.characters?.[0]?.name || 'Our hero';
  if (side === 'left') return `<div class="paper-page left"><div class="paper-ornament">✦ ✧ ✦</div>${illustrationHTML(page, index, side)}<div class="image-caption">A moment from ${escapeHTML(name)}’s story</div><div class="page-foot"><span>Ertegy Soul</span><span>✦</span></div></div>`;
  return `<div class="paper-page right">${illustrationHTML(page, index, side)}<div class="page-kicker">Chapter ${String(index + 1).padStart(2, '0')} · ${escapeHTML(story.topic || 'A little wonder')}</div><div class="story-text" lang="${locale[story.language] || 'en-US'}"><p>${escapeHTML(page.text)}</p></div>${index === story.pages.length - 1 ? `<div class="moral-box"><strong>${moralLabels[story.language] || moralLabels.English}</strong>${escapeHTML(story.moral)}</div>` : ''}<div class="page-foot"><span>✦ Ertegy Soul</span><span>${index + 1} / ${story.pages.length}</span></div></div>`;
}
function renderPage() {
  if (!story) return;
  $('#bookSpread').innerHTML = pageHTML(pageIndex, 'left') + pageHTML(pageIndex, 'right');
  const text = $('.story-text', $('#bookSpread'));
  if (text.scrollHeight > text.clientHeight + 2) {
    text.classList.add('is-scrollable');
    text.tabIndex = 0;
    text.setAttribute('aria-label', 'Story text, scroll to continue');
  }
  $('#book').style.setProperty('--wing-width', ($('#book').clientWidth / 2 - 17) + 'px');
  $('#book').style.setProperty('--read-depth', Math.max(3, pageIndex * 1.05) + 'px');
  $('#book').style.setProperty('--stack-depth', `${Math.max(3, (story.pages.length - pageIndex) * 1.15)}px`);
  $('#pageIndicator').textContent = `Page ${pageIndex + 1} of ${story.pages.length}`;
  $('#prevButton').disabled = pageIndex === 0;
  $('#nextButton').disabled = pageIndex === story.pages.length - 1;
  $('#nextButton').textContent = pageIndex === story.pages.length - 1 ? 'The end ✦' : 'Next →';
  updateFavoriteButton();
}
function openStory(nextStory) {
  if (!isStory(nextStory)) return;
  stopNarration();
  clearTimeout(coverTimer);
  resetLeaf();
  $('#book').classList.remove('dragging');
  story = { ...nextStory, id: nextStory.id || uid() }; pageIndex = 0;
  $('#readerTitle').textContent = story.title;
  $('#openingTitle').textContent = story.title;
  $('#openingHero').textContent = story.characters?.[0]?.name || 'Ertegy Soul';
  $('#readerSubtitle').textContent = `${story.characters?.[0]?.name || 'A special hero'} · ${story.topic || 'A meaningful adventure'} · ${story.language || 'English'}`;
  $('#reader').classList.add('show');
  const editable = Boolean(story.characters?.length && story.characters.every(person => person.relation && person.age && person.personality));
  for (const selector of ['#regeneratePage', '#funnierPage', '#calmerPage']) {
    const action = $(selector);
    action.disabled = !editable;
    action.title = editable ? '' : 'Page edits are available in the original story.';
  }
  renderPage(); renderPrintPages(); populateVoices();
  $('#reader').focus({ preventScroll: true });
  scrollToNode($('#reader'));
  const cover = $('#coverOverlay');
  cover.classList.remove('opening');
  if (!bookMotion.matches) {
    void cover.offsetWidth;
    cover.classList.add('opening');
    coverTimer = setTimeout(() => cover.classList.remove('opening'), 1190);
  }
}
function playPageTurn() {
  if (muted) return;
  try { turnAudio.currentTime = 0; turnAudio.play().catch(() => {}); } catch { /* Optional audio. */ }
}
function populateVoices() {
  const select = $('#voiceSelect');
  const current = select.value;
  select.innerHTML = '<option value="">Default voice</option>';
  if (!('speechSynthesis' in window) || !story) return;
  const language = story.language === 'Kazakh' ? 'kk' : story.language === 'Russian' ? 'ru' : 'en';
  speechSynthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith(language)).forEach(voice => {
    const option = el('option', '', `${voice.name} (${voice.lang})`);
    option.value = voice.voiceURI;
    select.append(option);
  });
  if ([...select.options].some(option => option.value === current)) select.value = current;
}
function cancelSpeech() {
  narrationRun += 1;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function speakCurrentPage() {
  if (!('speechSynthesis' in window)) { toast('Read-aloud is not available in this browser.'); stopNarration(); return; }
  cancelSpeech();
  const run = narrationRun;
  const text = story.pages[pageIndex].text + (pageIndex === story.pages.length - 1 ? ` ${moralLabels[story.language] || moralLabels.English}. ${story.moral}` : '');
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale[story.language] || 'en-US';
  utterance.rate = Number($('#voiceSpeed').value);
  const selected = $('#voiceSelect').value;
  const voices = speechSynthesis.getVoices();
  utterance.voice = voices.find(voice => voice.voiceURI === selected) || voices.find(voice => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2))) || null;
  utterance.onend = () => {
    if (!isNarrating || run !== narrationRun) return;
    if ($('#autoAdvance').checked && pageIndex < story.pages.length - 1) {
      if (leaf) leaf.speechEnded = true;
      else flip(1);
    } else stopNarration();
  };
  utterance.onerror = event => {
    if (run !== narrationRun || ['interrupted', 'canceled'].includes(event.error)) return;
    toast('The selected voice could not read this page.'); stopNarration();
  };
  speechSynthesis.speak(utterance);
  $('#narrateButton').textContent = '■ Stop reading';
  $('#narrateButton').setAttribute('aria-pressed', 'true');
}
function stopNarration() {
  isNarrating = false;
  cancelSpeech();
  $('#narrateButton').textContent = '🔊 Read aloud';
  $('#narrateButton').setAttribute('aria-pressed', 'false');
}
function toggleNarration() {
  if (!story || leaf) return;
  if (isNarrating) stopNarration();
  else { isNarrating = true; speakCurrentPage(); }
}

function updateFavoriteButton() {
  const saved = story && library.some(item => item.id === story.id);
  $('#favoriteButton').textContent = saved ? '★ Saved' : '☆ Save';
  $('#favoriteButton').setAttribute('aria-pressed', String(Boolean(saved)));
}
function saveStory() {
  if (!story) return;
  const index = library.findIndex(item => item.id === story.id);
  if (index >= 0) { library.splice(index, 1); toast('Removed from your library.'); }
  else { library.unshift(story); library = library.slice(0, 50); toast('Saved to your library!'); }
  saveLibrary();
}
function renderLibrary() {
  $('#libraryCount').textContent = library.length;
  const grid = $('#libraryGrid');
  grid.innerHTML = '';
  if (!library.length) { grid.append(el('div', 'empty-library', 'No stories saved yet. Open a tale and tap ☆ Save to keep it here.')); return; }
  library.forEach(item => {
    const wrap = el('div', 'library-item');
    wrap.innerHTML = `<button type="button" class="library-cover"><span class="library-cover-moon">☾</span><span class="library-cover-emoji">${escapeHTML(item.pages[0]?.emoji || '✦')}</span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.characters?.[0]?.name || 'A special hero')}</small></button><div class="library-item-actions"><button type="button" class="rename-story" aria-label="Rename ${escapeHTML(item.title)}">Rename</button><button type="button" class="delete-story" aria-label="Delete ${escapeHTML(item.title)}">Delete</button></div>`;
    $('.library-cover', wrap).addEventListener('click', () => openStory(item));
    $('.rename-story', wrap).addEventListener('click', () => {
      const title = prompt('New title for this story:', item.title);
      if (title === null) return;
      const trimmed = title.trim();
      if (!trimmed || trimmed.length > 150) { toast('Please enter a title under 150 characters.'); return; }
      const renamed = { ...item, title: trimmed };
      library = library.map(saved => saved.id === item.id ? renamed : saved);
      if (story?.id === item.id) {
        story = renamed;
        $('#readerTitle').textContent = trimmed;
        $('#openingTitle').textContent = trimmed;
        renderPrintPages();
      }
      saveLibrary();
    });
    $('.delete-story', wrap).addEventListener('click', () => {
      if (!confirm(`Delete “${item.title}” from this browser?`)) return;
      library = library.filter(saved => saved.id !== item.id);
      saveLibrary(); toast('Story deleted from your library.');
    });
    grid.append(wrap);
  });
}
function exportLibrary() {
  const blob = new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = el('a'); link.href = url; link.download = 'ertegy-soul-library.json';
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function importLibrary(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 1000000) throw new Error('The library file is too large.');
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data) || !data.every(isStory)) throw new Error('This is not an Ertegy Soul library file.');
    const existing = new Set(library.map(item => item.id));
    let imported = 0;
    for (const item of data) {
      if (library.length === 50) break;
      const id = typeof item.id === 'string' && item.id ? item.id : uid();
      if (existing.has(id)) continue;
      library.push({ ...item, id });
      existing.add(id);
      imported += 1;
    }
    saveLibrary();
    toast(imported ? 'Imported ' + imported + (imported === 1 ? ' story.' : ' stories.') :
      library.length === 50 ? 'Your library holds up to 50 stories.' : 'These stories are already in your library.');
  } catch (error) { toast(error.message || 'Could not import that library file.'); }
  event.target.value = '';
}
function renderPrintPages() {
  if (!story) return;
  $('#printPages').innerHTML = `<section class="print-page"><h1>${escapeHTML(story.title)}</h1><div class="print-emoji">☾ ✦</div><p>A story for ${escapeHTML(story.characters?.[0]?.name || 'you')}</p><p>Ertegy Soul</p></section>` + story.pages.map((page, index) => `<section class="print-page"><h2>${escapeHTML(story.title)} · ${index + 1}</h2><div class="print-illustration">${illustrationHTML(page, index, "left")}</div><p>${escapeHTML(page.text)}</p>${index === story.pages.length - 1 ? `<p class="print-moral">Moral of the Story: ${escapeHTML(story.moral)}</p>` : ''}</section>`).join('');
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
  const { id, title, pages, moral, topic, language } = story;
  const characters = story.characters?.map(({ name, avatar }) => ({ name, avatar }));
  let bytes = new TextEncoder().encode(JSON.stringify({ id, title, pages, moral, topic, language, characters }));
  let prefix = 'u';
  if ('CompressionStream' in window) {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer()); prefix = 'g';
  }
  return `${location.href.split('#')[0]}#story=${prefix}${bytesToBase64url(bytes)}`;
}
async function decodeSharedStory() {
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
async function shareStory() {
  if (!story) return;
  try {
    const input = $('#shareLink');
    input.value = await makeShareLink();
    $('#shareStatus').textContent = '';
    $('#shareDialog').showModal();
    input.focus();
    input.select();
  } catch { toast('Could not make a share link.'); }
}
async function copyShareLink() {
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
async function rewritePage(style) {
  if (!story || leaf || busy) return;
  if (!confirm(`Update page ${pageIndex + 1}${style === 'regenerate' ? '' : ` to feel ${style}`}?`)) return;
  const buttons = ['#regeneratePage', '#funnierPage', '#calmerPage'].map(selector => $(selector));
  buttons.forEach(button => { button.disabled = true; });
  startMagic(true);
  try {
    const result = await postStory({
      action: 'rewrite', story: { title: story.title, moral: story.moral, pages: story.pages },
      pageIndex, style, characters: story.characters, topic: story.topic,
      language: story.language, ageGroup: story.ageGroup, length: story.pages.length
    });
    const updated = normalizeStory(result, { characters: story.characters, topic: story.topic, language: story.language, ageGroup: story.ageGroup, length: story.pages.length });
    updated.id = story.id; updated.createdAt = story.createdAt;
    story = updated; renderPage(); renderPrintPages();
    const savedIndex = library.findIndex(item => item.id === story.id);
    if (savedIndex >= 0) { library[savedIndex] = story; saveLibrary(); }
    toast('Page updated!');
  } catch (error) { toast(error.message || 'Could not update this page.'); }
  finally { stopMagic(); buttons.forEach(button => { button.disabled = false; }); }
}
function updateThemeButton() {
  const light = document.body.classList.contains('light');
  $('#themeToggle').textContent = light ? '☾' : '☀';
  $('#themeToggle').setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
}
function updateSoundButton() {
  const button = $('#soundButton');
  const label = muted ? 'Unmute page turns' : 'Mute page turns';
  button.textContent = muted ? '♪' : '♫';
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', String(muted));
  button.title = label;
}
function init() {
  const sky = $('.sky');
  for (let i = 0; i < 55; i++) {
    const star = el('i', 'star');
    star.style.left = `${(i * 37.7) % 100}%`;
    star.style.top = `${(i * 53.1) % 94}%`;
    star.style.animationDelay = `${-i * .23}s`;
    sky.append(star);
  }
  if (readStorage(THEME_KEY) === 'light') document.body.classList.add('light');
  updateThemeButton(); updateSoundButton();
  addCharacter(); showStep(0);
  topics.forEach(topic => {
    const chip = el('button', 'chip', topic); chip.type = 'button';
    chip.addEventListener('click', () => { $('#topic').value = topic; updateChips(); });
    $('#topicChips').append(chip);
  });
  updateChips();
  samples.forEach((sample, index) => {
    const card = el('button', 'sample-card'); card.type = 'button';
    card.innerHTML = `<span class="sample-symbol" aria-hidden="true">${escapeHTML(sample.pages[0].emoji)}</span><span><small>${escapeHTML(sample.topic)} · ${sample.pages.length} pages</small><h3>${escapeHTML(sample.title)}</h3><p>${escapeHTML(sampleSubtitles[index])}</p></span><span class="sample-arrow" aria-hidden="true">↗</span>`;
    card.addEventListener('click', () => openStory(sample)); $('#sampleGrid').append(card);
  });
  $('#topic').addEventListener('input', updateChips);
  $('#addCharacter').addEventListener('click', () => { addCharacter(); $$('.character-name').at(-1).focus(); });
  $('#wizardNext').addEventListener('click', () => { if (validateStep(wizardStep)) showStep(wizardStep + 1, true); });
  $('#wizardBack').addEventListener('click', () => showStep(wizardStep - 1, true));
  $('#storyForm').addEventListener('submit', generateStory);
  $('#themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('light');
    writeStorage(THEME_KEY, document.body.classList.contains('light') ? 'light' : 'dark');
    updateThemeButton();
  });
  $('#libraryNav').addEventListener('click', () => { $('#library').classList.add('show'); renderLibrary(); scrollToNode($('#library')); });
  $('#nextButton').addEventListener('click', () => flip(1));
  $('#prevButton').addEventListener('click', () => flip(-1));
  bindBookGestures();
  $('#soundButton').addEventListener('click', () => {
    muted = !muted;
    if (muted) turnAudio.pause();
    writeStorage('ertegy-soul-muted', String(muted));
    updateSoundButton();
  });
  $('#narrateButton').addEventListener('click', toggleNarration);
  $('#voiceSelect').addEventListener('change', () => { if (isNarrating) speakCurrentPage(); });
  $('#voiceSpeed').addEventListener('change', () => { if (isNarrating) speakCurrentPage(); });
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = populateVoices;
  $('#favoriteButton').addEventListener('click', saveStory);
  $('#printButton').addEventListener('click', () => { if (story) window.print(); });
  $('#shareButton').addEventListener('click', shareStory);
  $('#copyShare').addEventListener('click', copyShareLink);
  $('#regeneratePage').addEventListener('click', () => rewritePage('regenerate'));
  $('#funnierPage').addEventListener('click', () => rewritePage('funnier'));
  $('#calmerPage').addEventListener('click', () => rewritePage('calmer'));
  $('#exportLibrary').addEventListener('click', exportLibrary);
  $('#importLibrary').addEventListener('click', () => $('#libraryFile').click());
  $('#libraryFile').addEventListener('change', importLibrary);
  document.addEventListener('keydown', event => {
    if (!story || busy || !event.target.closest('#reader') ||
        event.target.closest('input,textarea,select,.is-scrollable') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); flip(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); flip(-1); }
  });
  if (matchMedia('(pointer:fine)').matches) document.addEventListener('pointermove', event => {
    const x = (event.clientX / innerWidth - .5) * 18;
    const y = (event.clientY / innerHeight - .5) * 14;
    sky.style.setProperty('--sky-x', `${x}px`);
    sky.style.setProperty('--sky-y', `${y}px`);
  });
  renderLibrary(); decodeSharedStory();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}
init();
