import { $, $$, el, state, avatars, toast, escapeHTML, scrollToNode } from './common.js';
import { postStory, normalizeStory } from './api.js';
import { openStory } from './book.js';
import { stopNarration } from './narration.js';
import { parentError, recordStory } from './parent.js';
import { offlineStory, canReadOffline } from './offline.js';
import { icon } from './icons.js';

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
  card.innerHTML = `<div class="character-card-head"><strong>${count ? `✧ Supporting character ${count + 1}` : '✦ Main character'}</strong>${count ? '<button type="button" class="remove-character">Remove</button>' : ''}<button type="button" class="store-character">${icon("bookmark")}<span>Save character</span></button></div>
    <div class="character-avatar-row"><span class="avatar-preview" aria-hidden="true">${escapeHTML(data.avatar || defaultAvatar)}</span><div class="field"><label>Choose an avatar</label><select class="character-avatar" aria-label="Character avatar">${avatars.map(avatar => `<option value="${avatar}">${avatar}</option>`).join('')}</select></div></div>
    <div class="field-grid"><div class="field"><label>Name</label><input class="character-name" type="text" maxlength="40" placeholder="e.g. Lina" required></div><div class="field"><label>Who are they?</label><input class="character-relation" type="text" list="relationshipHints" maxlength="45" placeholder="e.g. my child" required></div><div class="field"><label>Age</label><input class="character-age" type="number" min="1" max="120" placeholder="e.g. 7" required></div><div class="field full"><label>Personality, in a few words</label><textarea class="character-personality" maxlength="180" placeholder="e.g. curious, gentle, loves animals" required></textarea></div></div>`;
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

function invalidField(field, message) {
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', 'formStatus');
  setStatus(message, 'error');
  field.focus();
  return false;
}
export function validateStep(step) {
  for (const field of $$('[aria-invalid="true"]', $('#storyForm'))) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
  if (step === 0) {
    for (const card of $$('.character-card', $('#characters'))) {
      for (const field of $$('input,textarea', card)) {
        if (!field.value.trim() || !field.checkValidity()) {
          return invalidField(field, 'Please complete each hero’s name, relationship, age, and personality.');
        }
        if (field.classList.contains('character-name') && !/^[\p{L}\p{M}][\p{L}\p{M}\p{N} .’'\-]*$/u.test(field.value.trim())) {
          return invalidField(field, 'Use letters, spaces, apostrophes or hyphens in a character name.');
        }
      }
    }
  }
  if (step === 1) {
    const field = $('#topic');
    if (!field.value.trim() || field.value.trim().length < 2) {
      return invalidField(field, 'Choose a value or write a topic with at least two letters.');
    }
    if (!/^[A-Za-z][A-Za-z\s,'’.&-]*$/.test(field.value.trim())) {
      return invalidField(field, 'Please write your topic in English.');
    }
  }
  setStatus(''); return true;
}

let furthestStep = 0;

export function showStep(step, focusHeading = false) {
  state.wizardStep = Math.max(0, Math.min(2, step));
  furthestStep = Math.max(furthestStep, state.wizardStep);
  $$('.wizard-panel').forEach((panel, index) => {
    panel.hidden = index !== state.wizardStep;
    panel.classList.toggle('active', !panel.hidden);
  });
  $$('.wizard-step').forEach((item, index) => {
    item.classList.toggle('active', index === state.wizardStep);
    item.classList.toggle('done', index < state.wizardStep);
    item.setAttribute('aria-current', index === state.wizardStep ? 'step' : 'false');
    item.disabled = index === state.wizardStep || index > furthestStep;
  });
  $('#wizardBack').hidden = state.wizardStep === 0;
  $('#wizardNext').hidden = state.wizardStep === 2;
  $('#generateButton').hidden = state.wizardStep !== 2;
  $('#offlineButton').hidden = state.wizardStep !== 2;
  setStatus('');
  if (focusHeading) {
    const heading = $('.wizard-panel.active h3');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    scrollToNode($('#storyForm'));
  }
}

export function jumpToStep(target) {
  if (target > furthestStep) return;
  for (let index = state.wizardStep; index < target; index++) {
    showStep(index);
    if (!validateStep(index)) return;
  }
  showStep(target, true);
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

let writing;
let writingOpener;
export function startMagic(rewrite = false) {
  state.busy = true;
  writing = new AbortController();
  writingOpener = document.activeElement;
  if (state.isNarrating) stopNarration();
  $('.container').inert = true;
  $('.container').setAttribute('aria-busy', 'true');
  $('#magicTitle').textContent = rewrite ? 'Reimagining this page…' : 'Writing your story…';
  let index = 0;
  $('#magicMessage').textContent = magicMessages[0];
  $('#magicOverlay').classList.add('show');
  $('#magicOverlay').setAttribute('aria-hidden', 'false');
  loadingTimer = setInterval(() => { index = (index + 1) % magicMessages.length; $('#magicMessage').textContent = magicMessages[index]; }, 2600);
  $('#cancelMagic').focus({ preventScroll: true });
  return writing.signal;
}

export function cancelWriting() { writing?.abort(); }

export function stopMagic() {
  state.busy = false;
  $('.container').inert = false;
  $('.container').removeAttribute('aria-busy');
  clearInterval(loadingTimer);
  $('#magicOverlay').classList.remove('show');
  $('#magicOverlay').setAttribute('aria-hidden', 'true');
  if (writingOpener?.isConnected) writingOpener.focus({ preventScroll: true });
  writing = undefined;
  writingOpener = undefined;
}

/** Validates the wizard and opens a new story when generation succeeds. */
export async function generateStory(event, useOffline = false) {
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
  const signal = useOffline ? null : startMagic();
  try {
    let story;
    if (useOffline) story = offlineStory(meta);
    else {
      let result;
      try { result = await postStory(meta, { signal }); }
      catch (error) {
        if (signal.aborted) return;
        if (!canReadOffline(error)) throw error;
        story = offlineStory(meta);
      }
      story ||= normalizeStory(result, meta);
    }
    if (state.busy) stopMagic();
    recordStory();
    openStory(story);
    toast(story.source === 'offline' ? 'Your offline story is ready!' : 'Your story is ready!');
  } catch (error) {
    if (state.busy) stopMagic();
    const samplesLink = el('a', '', 'Read a sample story');
    samplesLink.href = '#samples';
    setStatus('', 'error');
    $('#formStatus').append(error.message + ' ', samplesLink, '.');
    samplesLink.focus({ preventScroll: true });
  } finally {
    if (state.busy) stopMagic();
  }
}
