import { $, $$, el, state, topics, escapeHTML, THEME_KEY, readStorage, writeStorage, toast, scrollToNode } from './common.js';
import { addCharacter, showStep, updateChips, validateStep, startMagic, stopMagic, generateStory } from './wizard.js';
import { postStory, normalizeStory } from './api.js';
import { openStory, flip, bindBookGestures, turnAudio, renderPage, renderPrintPages } from './book.js';
import { toggleNarration, speakCurrentPage, populateVoices } from './narration.js';
import { renderLibrary, saveLibrary, saveStory, shareStory, copyShareLink, exportLibrary, importLibrary, decodeSharedStory, createCloudShare, deleteCloudShare } from './library.js';
import { samples, sampleSubtitles } from './samples.js';
import { requestArt, toggleMusic, updateMusicVolume } from './media.js';
import { bindParentZone, parentError, recordStory } from './parent.js';
import { bindProfiles } from './profiles.js';
import { bindInstall } from './install.js';
import { exportEpub } from './epub.js';
import { bindI18n } from './i18n.js';

async function rewritePage(style) {
  if (!state.story || state.leaf || state.busy) return;
  if (!confirm(`Update page ${state.pageIndex + 1}${style === 'regenerate' ? '' : ` to feel ${style}`}?`)) return;
  if (!state.story.pages[state.pageIndex]) return;
  const buttons = ['#regeneratePage', '#funnierPage', '#calmerPage'].map(selector => $(selector));
  buttons.forEach(button => { button.disabled = true; });
  startMagic(true);
  try {
    const result = await postStory({
      action: 'rewrite', story: { title: state.story.title, moral: state.story.moral, pages: state.story.pages, questions: state.story.questions },
      pageIndex: state.pageIndex, style, characters: state.story.characters, topic: state.story.topic,
      language: state.story.language, ageGroup: state.story.ageGroup, length: state.story.pages.length,
      tone: state.story.tone, setting: state.story.setting, bedtime: state.story.bedtime, askQuestions: Boolean(state.story.questions?.length)
    });
    const updated = normalizeStory(result, { ...state.story, length: state.story.pages.length });
    updated.id = state.story.id; updated.createdAt = state.story.createdAt;
    state.story = updated; renderPage(); renderPrintPages();
    const savedIndex = state.library.findIndex(item => item.id === state.story.id);
    if (savedIndex >= 0) { state.library[savedIndex] = state.story; saveLibrary(); }
    toast('Page updated!');
  } catch (error) { toast(error.message || 'Could not update this page.'); }
  finally { stopMagic(); buttons.forEach(button => { button.disabled = false; }); }
}

async function continueStory() {
  const current = state.story;
  if (!current || state.busy || state.isFlipping) return;
  const meta = {
    characters: current.characters, topic: current.topic, language: current.language, ageGroup: current.ageGroup,
    tone: current.tone, setting: current.setting, bedtime: current.bedtime, askQuestions: Boolean(current.questions?.length),
    length: [6, 10, 14].includes(current.pages.length) ? current.pages.length : 10
  };
  const restricted = parentError(meta.topic);
  if (restricted) { toast(restricted); return; }
  startMagic();
  try {
    const raw = await postStory({ action: 'continue', ...meta,
      previousStory: { title: current.title, ending: current.pages.at(-1).text } });
    stopMagic();
    const story = normalizeStory(raw, meta);
    recordStory();
    openStory(story);
    toast('Your next adventure is ready!');
  } catch (error) {
    stopMagic(); toast(error.message || 'The next adventure is unavailable right now.');
  }
}
function updateThemeButton() {
  const light = document.body.classList.contains('light');
  $('#themeToggle').textContent = light ? '☾' : '☀';
  $('#themeToggle').setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
}

function updateSoundButton() {
  const button = $('#soundButton');
  const label = state.muted ? 'Unmute page turns' : 'Mute page turns';
  button.textContent = state.muted ? '♪' : '♫';
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', String(state.muted));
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
  bindProfiles(); bindParentZone(); bindInstall();
  topics.forEach(topic => {
    const chip = el('button', 'chip', topic); chip.type = 'button';
    chip.dataset.topic = topic;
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
  $('#wizardNext').addEventListener('click', () => { if (validateStep(state.wizardStep)) showStep(state.wizardStep + 1, true); });
  $('#wizardBack').addEventListener('click', () => showStep(state.wizardStep - 1, true));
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
    state.muted = !state.muted;
    if (state.muted) turnAudio.pause();
    writeStorage('ertegy-soul-muted', String(state.muted));
    updateSoundButton();
  });
  $('#narrateButton').addEventListener('click', toggleNarration);
  $('#aiArt').addEventListener('click', requestArt);
  $('#bedtimeMusic').addEventListener('click', toggleMusic);
  $('#musicVolume').addEventListener('input', updateMusicVolume);
  $('#enhancedVoice').addEventListener('change', () => { if (state.isNarrating) speakCurrentPage(); });
  $('#voiceSelect').addEventListener('change', () => { if (state.isNarrating) speakCurrentPage(); });
  $('#voiceSpeed').addEventListener('change', () => { if (state.isNarrating) speakCurrentPage(); });
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = populateVoices;
  $('#favoriteButton').addEventListener('click', saveStory);
  $('#epubButton').addEventListener('click', exportEpub);
  $('#printButton').addEventListener('click', () => { if (state.story) window.print(); });
  $('#shareButton').addEventListener('click', shareStory);
  $('#copyShare').addEventListener('click', copyShareLink);
  $('#createCloudShare').addEventListener('click', createCloudShare);
  $('#deleteCloudShare').addEventListener('click', deleteCloudShare);
  $('#libraryQuery').addEventListener('input', renderLibrary);
  $('#librarySort').addEventListener('change', renderLibrary);
  $('#libraryFilter').addEventListener('change', renderLibrary);
  $('#regeneratePage').addEventListener('click', () => rewritePage('regenerate'));
  $('#funnierPage').addEventListener('click', () => rewritePage('funnier'));
  $('#continueStory').addEventListener('click', continueStory);
  $('#calmerPage').addEventListener('click', () => rewritePage('calmer'));
  $('#exportLibrary').addEventListener('click', exportLibrary);
  $('#importLibrary').addEventListener('click', () => $('#libraryFile').click());
  $('#libraryFile').addEventListener('change', importLibrary);
  document.addEventListener('keydown', event => {
    if (!state.story || state.busy || !event.target.closest('#reader') ||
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
  bindI18n();
  renderLibrary(); decodeSharedStory();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

init();
