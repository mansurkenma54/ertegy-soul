import { $, $$, el, state, avatars, toast, escapeHTML } from './common.js';
import { postStory, normalizeStory } from './api.js';
import { openStory } from './book.js';
import { stopNarration } from './narration.js';
import { parentError, recordStory } from './parent.js';

export function setStatus(message, kind = '') {
  const box = $('#formStatus');
  box.textContent = message;
  box.className = `status ${kind}`;
}

export function addCharacter(data = {}) {
  const count = $('#characters').children.length;
  if (count >= 5) { toast('You can add up to five characters.'); return; }
  const used = $$('.character-avatar').map(field => field.value);
  const defaultAvatar = avatars.find(avatar => !used.includes(avatar));
  const card = el('div', 'character-card');
  card.innerHTML = `<div class="character-card-head"><strong>${count ? `✧ Supporting character ${count + 1}` : '✦ Main character'}</strong>${count ? '<button type="button" class="remove-character">Remove</button>' : ''}<button type="button" class="store-character">Save character</button></div>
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
  $('.remove-character:not(.store-character)', card)?.addEventListener('click', () => {
    card.remove();
    refreshCharacterLabels();
    $('#addCharacter').focus();
  });
  $('#characters').append(card);
  refreshCharacterLabels();
}

export function fillCharacter(card, person) {
  for (const key of ['name', 'relation', 'age', 'personality']) $('.character-' + key, card).value = person[key] || '';
  const avatar = $('.character-avatar', card);
  if ([...avatar.options].some(option => option.value === person.avatar && !option.disabled)) avatar.value = person.avatar;
  $('.avatar-preview', card).textContent = avatar.value;
  refreshCharacterLabels();
}
export function refreshCharacterLabels() {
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

export function getCharacters() {
  return $$('.character-card', $('#characters')).map(card => ({
    name: $('.character-name', card).value.trim(),
    relation: $('.character-relation', card).value.trim(),
    age: Number($('.character-age', card).value),
    personality: $('.character-personality', card).value.trim(),
    avatar: $('.character-avatar', card).value
  }));
}

export function validateStep(step) {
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

export function showStep(step, focusHeading = false) {
  state.wizardStep = Math.max(0, Math.min(2, step));
  $$('.wizard-panel').forEach((panel, index) => panel.classList.toggle('active', index === state.wizardStep));
  $$('.wizard-step').forEach((item, index) => {
    item.classList.toggle('active', index === state.wizardStep);
    item.classList.toggle('done', index < state.wizardStep);
    item.setAttribute('aria-current', index === state.wizardStep ? 'step' : 'false');
  });
  $('#wizardBack').hidden = state.wizardStep === 0;
  $('#wizardNext').hidden = state.wizardStep === 2;
  $('#generateButton').hidden = state.wizardStep !== 2;
  setStatus('');
  if (focusHeading) {
    const heading = $('.wizard-panel.active h3');
    heading.tabIndex = -1;
    heading.focus();
  }
}

export function updateChips() {
  const value = $('#topic').value.trim().toLowerCase();
  $$('.chip', $('#topicChips')).forEach(chip => {
    const active = chip.dataset.topic.toLowerCase() === value;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', String(active));
  });
}

let loadingTimer;

const magicMessages = [
  'Gathering moonbeams and brave ideas.',
  'Giving your hero a little sparkle.',
  'Following the story through a wondrous place.',
  'Finding a kind and meaningful ending.'
];

export function startMagic(rewrite = false) {
  state.busy = true;
  if (state.isNarrating) stopNarration();
  $('.container').inert = true;
  $('.container').setAttribute('aria-busy', 'true');
  $('#magicTitle').textContent = rewrite ? 'Reimagining this page…' : 'Writing your story…';
  let index = 0;
  $('#magicMessage').textContent = magicMessages[0];
  $('#magicOverlay').classList.add('show');
  $('#magicOverlay').setAttribute('aria-hidden', 'false');
  loadingTimer = setInterval(() => { index = (index + 1) % magicMessages.length; $('#magicMessage').textContent = magicMessages[index]; }, 2600);
}

export function stopMagic() {
  state.busy = false;
  $('.container').inert = false;
  $('.container').removeAttribute('aria-busy');
  clearInterval(loadingTimer);
  $('#magicOverlay').classList.remove('show');
  $('#magicOverlay').setAttribute('aria-hidden', 'true');
}

/** Validates the wizard and opens a new story when generation succeeds. */
export async function generateStory(event) {
  event.preventDefault();
  if (state.wizardStep !== 2) { if (validateStep(state.wizardStep)) showStep(state.wizardStep + 1, true); return; }
  if (state.busy) return;
  for (const step of [0, 1]) {
    showStep(step);
    if (!validateStep(step)) return;
  }
  showStep(2);
  const meta = {
    characters: getCharacters(), topic: $('#topic').value.trim(), language: $('#language').value,
    ageGroup: $('#ageGroup').value, length: Number($('#storyLength').value),
    tone: $('#tone').value, setting: $('#setting').value, bedtime: $('#bedtime').checked, askQuestions: $('#askQuestions').checked
  };
  const restricted = parentError(meta.topic);
  if (restricted) { setStatus(restricted, 'error'); return; }
  const button = $('#generateButton');
  button.disabled = true;
  setStatus(''); startMagic();
  try {
    const result = await postStory(meta);
    stopMagic();
    const story = normalizeStory(result, meta);
    recordStory();
    openStory(story);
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
    if (state.busy) stopMagic();
  }
}
