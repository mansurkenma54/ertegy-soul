import { $, $$, el, state, topics, escapeHTML, THEME_KEY, readStorage, writeStorage, toast, scrollToNode } from './common.js';
import { addCharacter, showStep, updateChips, validateStep, startMagic, stopMagic, generateStory, jumpToStep, cancelWriting } from './wizard.js';
import { postStory, normalizeStory } from './api.js';
import { openStory, flip, bindBookGestures, turnAudio, renderPage, renderPrintPages, toggleCover } from './book.js';
import { toggleNarration, speakCurrentPage, populateVoices } from './narration.js';
import { renderLibrary, saveLibrary, saveStory, shareStory, copyShareLink, exportLibrary, importLibrary, decodeSharedStory, createCloudShare, deleteCloudShare } from './library.js';
import { samples, sampleSubtitles } from './samples.js';
import { requestArt, toggleMusic, updateMusicVolume } from './media.js';
import { bindParentZone, parentError, recordStory } from './parent.js';
import { bindProfiles } from './profiles.js';
import { bindInstall } from './install.js';
import { exportEpub } from './epub.js';
import { bindI18n } from './i18n.js';
import { icon, hydrateIcons, labelIcon } from './icons.js';
import { askAction, bindActionDialog } from './dialog.js';
import { offlineStory, offlineRewrite, canReadOffline } from './offline.js';
import { projectHash, projectStory } from './project-story.js';

async function rewritePage(style) {
  const story = state.story;
  const index = state.pageIndex;
  if (!story?.pages[index] || state.leaf || state.busy) return;
  const titles = { regenerate: 'Regenerate this page', funnier: 'Make this page funnier', calmer: 'Make this page calmer' };
  const approved = await askAction({ title: titles[style], description: 'Update the current page and keep the rest of the book.', symbol: 'sparkle', confirm: 'Update page' });
  if (!approved || state.story !== story || state.pageIndex !== index) return;
  const signal = startMagic(true);
  try {
    let updated;
    if (story.source === 'offline') updated = offlineRewrite(story, index, style);
    else {
      let result;
      try {
        result = await postStory({
          action: 'rewrite', story: { title: story.title, moral: story.moral, pages: story.pages, questions: story.questions },
          pageIndex: index, style, characters: story.characters, topic: story.topic,
          language: story.language, ageGroup: story.ageGroup, length: story.pages.length,
          tone: story.tone, setting: story.setting, bedtime: story.bedtime, askQuestions: Boolean(story.questions?.length)
        }, { signal });
      } catch (error) {
        if (signal.aborted) return;
        if (!canReadOffline(error)) throw error;
        updated = offlineRewrite(story, index, style);
      }
      updated ||= { ...normalizeStory(result, { ...story, length: story.pages.length }), id: story.id, createdAt: story.createdAt };
    }
    state.story = updated;
    renderPage();
    renderPrintPages();
    const savedIndex = state.library.findIndex(item => item.id === updated.id);
    if (savedIndex >= 0) {
      state.library[savedIndex] = { ...state.library[savedIndex], ...updated };
      saveLibrary();
    }
    toast('Page updated!');
  } catch (error) { toast(error.message || 'Could not update this page.'); }
  finally { stopMagic(); }
}

async function continueStory() {
  const current = state.story;
  if (!current || state.busy || state.isFlipping) return;
  const meta = {
    characters: current.characters, topic: current.topic || 'Kindness', language: current.language || 'English',
    ageGroup: current.ageGroup || '6-8', tone: current.tone, setting: current.setting,
    bedtime: current.bedtime, askQuestions: Boolean(current.questions?.length),
    length: [6, 10, 14].includes(current.pages.length) ? current.pages.length : 10
  };
  const restricted = parentError(meta.topic);
  if (restricted) { toast(restricted); return; }
  const signal = startMagic();
  try {
    let story;
    if (current.source === 'offline') story = offlineStory(meta, true);
    else {
      let raw;
      try {
        raw = await postStory({ action: 'continue', ...meta,
          previousStory: { title: current.title, ending: current.pages.at(-1).text } }, { signal });
      } catch (error) {
        if (signal.aborted) return;
        if (!canReadOffline(error)) throw error;
        story = offlineStory(meta, true);
      }
      story ||= normalizeStory(raw, meta);
    }
    stopMagic();
    recordStory();
    openStory(story);
    toast(story.source === 'offline' ? 'Your offline story is ready!' : 'Your next adventure is ready!');
  } catch (error) { toast(error.message || 'The next adventure is unavailable right now.'); }
  finally { if (state.busy) stopMagic(); }
}
function updateThemeButton() {
  const light = document.body.classList.contains('light');
  labelIcon($('#themeToggle'), light ? 'moon' : 'sun');
  $('#themeToggle').setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
}

function updateSoundButton() {
  const button = $('#soundButton');
  const label = state.muted ? 'Unmute page turns' : 'Mute page turns';
  labelIcon(button, state.muted ? 'mute' : 'volume');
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
  hydrateIcons();
  updateThemeButton(); updateSoundButton();
  addCharacter(); showStep(0);
  bindProfiles(); bindParentZone(); bindInstall(); bindActionDialog();
  topics.forEach(topic => {
    const chip = el('button', 'chip', topic); chip.type = 'button';
    chip.dataset.topic = topic;
    const symbol = ['heart', 'shield', 'sparkle', 'people', 'bookmark', 'people', 'plus', 'star'][topics.indexOf(topic)];
    labelIcon(chip, symbol, topic);
    chip.addEventListener('click', () => { $('#topic').value = topic; updateChips(); });
    $('#topicChips').append(chip);
  });
  updateChips();
  samples.forEach((sample, index) => {
    const card = el('button', 'sample-card'); card.type = 'button';
    card.innerHTML = `<span class="sample-symbol" aria-hidden="true">${escapeHTML(sample.pages[0].emoji)}</span><span><small>${escapeHTML(sample.topic)} · ${sample.pages.length} pages</small><h3>${escapeHTML(sample.title)}</h3><p>${escapeHTML(sampleSubtitles[index])}</p></span><span class="sample-arrow" aria-hidden="true">${icon("right")}</span>`;
    card.addEventListener('click', () => openStory(sample)); $('#sampleGrid').append(card);
  });
  $('#topic').addEventListener('input', updateChips);
  $('#addCharacter').addEventListener('click', () => { addCharacter(); $$('.character-name').at(-1).focus(); });
  $('#wizardNext').addEventListener('click', () => { if (validateStep(state.wizardStep)) showStep(state.wizardStep + 1, true); });
  $('#wizardBack').addEventListener('click', () => showStep(state.wizardStep - 1, true));
  $('#storyForm').addEventListener('submit', generateStory);
  $('#offlineButton').addEventListener('click', event => generateStory(event, true));
  $('#createAnother').addEventListener('click', event => { event.preventDefault(); showStep(0, true); });
  $$('.wizard-step').forEach(button => button.addEventListener('click', () => jumpToStep(Number(button.dataset.progress))));
  $('#cancelMagic').addEventListener('click', cancelWriting);
  $('#storyForm').addEventListener('input', event => {
    if (event.target.getAttribute('aria-invalid') !== 'true') return;
    event.target.removeAttribute('aria-invalid');
    event.target.removeAttribute('aria-describedby');
    $('#formStatus').textContent = '';
  });
  $('#themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('light');
    writeStorage(THEME_KEY, document.body.classList.contains('light') ? 'light' : 'dark');
    updateThemeButton();
  });
  $('#libraryNav').addEventListener('click', () => { $('#library').classList.add('show'); renderLibrary(); scrollToNode($('#library')); });
  $('#nextButton').addEventListener('click', () => flip(1));
  $('#prevButton').addEventListener('click', () => flip(-1));
  $('#previewCover').addEventListener('click', toggleCover);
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
    if (event.key === 'Escape' && state.busy) cancelWriting();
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
  const openProjectFromHash = () => {
    if (location.hash === projectHash) openStory(projectStory);
  };
  window.addEventListener('hashchange', openProjectFromHash);
  $('#projectBook').addEventListener('click', event => {
    if (location.hash === projectHash) {
      event.preventDefault();
      openProjectFromHash();
    }
  });
  renderLibrary(); decodeSharedStory(); openProjectFromHash();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

init();
