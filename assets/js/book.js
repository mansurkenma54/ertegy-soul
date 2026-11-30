import { labelIcon } from './icons.js';
import { $, $$, el, state, isStory, uid, scrollToNode, locale, moralLabels, escapeHTML } from './common.js';
import { illustrationHTML } from './scenes.js';
import { updateFavoriteButton } from './library.js';
import { cancelSpeech, speakCurrentPage, stopNarration, populateVoices, sentences } from './narration.js';
import { updateMediaOptions, refreshArtButton } from './media.js';
import { isProjectStory } from './project-story.js';

const LEAF_STRIPS = 12;

export const bookMotion = matchMedia('(prefers-reduced-motion: reduce)');

export const singlePage = matchMedia('(max-width: 670px)');

let gesture = null;

let coverTimer;

export const turnAudio = new Audio('/assets/sounds/page-turn.wav');

function beginLeaf(direction) {
  const index = state.pageIndex + direction;
  if (!state.story || state.isFlipping || index < 0 || index >= pageTotal()) return false;
  closeCover();
  const sheet = $('#turnSheet');
  const spread = $('#bookSpread');
  const mobile = singlePage.matches;
  const forward = direction > 0;
  const frontSide = forward || mobile ? 'right' : 'left';
  const backSide = forward ? 'left' : 'right';
  const front = pageHTML(state.pageIndex, frontSide);
  const back = mobile ? '<div class="paper-page leaf-lining"><span>✦</span></div>' : pageHTML(index, backSide);

  // The page on the departing side is revealed immediately beneath the leaf.
  const departing = $(`.paper-page.${frontSide}`, spread);
  departing.outerHTML = pageHTML(index, frontSide);
  sheet.className = `turn-sheet leaf-active ${forward ? 'leaf-next' : 'leaf-prev'}`;
  const width = sheet.getBoundingClientRect().width;
  const step = width / LEAF_STRIPS;
  const fragment = document.createDocumentFragment();
  const segments = [];
  for (let i = 0; i < LEAF_STRIPS; i++) {
    const segment = el('div', 'leaf-segment');
    segment.style.width = `${step + .75}px`;
    segment.innerHTML = `<div class="leaf-face"><div class="leaf-content">${front}</div></div><div class="leaf-face reverse"><div class="leaf-content">${back}</div></div>`;
    const [first, second] = $$('.leaf-content', segment);
    first.style.width = second.style.width = `${width}px`;
    first.style.left = `${-(forward ? i : LEAF_STRIPS - 1 - i) * step}px`;
    second.style.left = `${-(forward ? LEAF_STRIPS - 1 - i : i) * step}px`;
    fragment.append(segment);
    segments.push(segment);
  }
  sheet.replaceChildren(fragment);
  state.leaf = { direction, index, segments, step, progress: 0, frame: 0 };
  paintLeaf(0);
  return true;
}

function paintLeaf(progress) {
  if (!state.leaf) return;
  state.leaf.progress = progress;
  const { direction, segments, step } = state.leaf;
  const curve = Math.sin(progress * Math.PI);
  let x = 0;
  let z = 0;
  segments.forEach((segment, i) => {
    const bend = (i / (LEAF_STRIPS - 1)) ** 1.45;
    const angle = Math.PI * progress + curve * (bend - .41) * 1.66;
    segment.style.transform = `translate3d(${direction * x}px,0,${z}px) rotateY(${-direction * angle}rad)`;
    segment.style.setProperty('--fold-light', String(.12 * curve * Math.sin(i / LEAF_STRIPS * 4.1)));
    segment.style.setProperty('--fold-dark', String(curve * (.08 + .32 * bend)));
    x += step * Math.cos(angle);
    z += step * Math.sin(angle);
  });
  const shadow = $('#turnShadow');
  shadow.style.opacity = String(curve * .64);
  shadow.style.setProperty('--shadow-shift', `${direction * (36 - progress * 72)}%`);
  shadow.style.setProperty('--shadow-width', String(.38 + curve * .62));
}

export function resetLeaf() {
  if (state.leaf) cancelAnimationFrame(state.leaf.frame);
  state.leaf = null;
  gesture = null;
  state.isFlipping = false;
  $('#turnSheet').className = 'turn-sheet';
  $('#turnSheet').replaceChildren();
  $('#turnShadow').style.opacity = '0';
}

function finishLeaf(commit) {
  if (!state.leaf || state.isFlipping) return;
  state.isFlipping = true;
  if (commit) {
    cancelSpeech();
    playPageTurn();
  }
  const active = state.leaf;
  const from = active.progress;
  const duration = bookMotion.matches ? 0 : commit ? Math.max(225, 710 * (1 - from)) : 240;
  const start = performance.now();
  const animate = time => {
    if (state.leaf !== active) return;
    const ratio = duration ? Math.min(1, (time - start) / duration) : 1;
    const eased = ratio * ratio * (3 - 2 * ratio);
    paintLeaf(from + ((commit ? 1 : 0) - from) * eased);
    if (ratio < 1) {
      active.frame = requestAnimationFrame(animate);
      return;
    }
    if (commit) state.pageIndex = active.index;
    resetLeaf();
    renderPage();
    if (state.isNarrating && commit) speakCurrentPage();
    else if (state.isNarrating && active.speechEnded) flip(1);
  };
  active.frame = requestAnimationFrame(animate);
}

/** Turns one story spread in the requested direction. */
export function flip(direction) {
  if (state.leaf || !beginLeaf(direction)) return;
  finishLeaf(true);
}

export function bindBookGestures() {
  const book = $('#book');
  const spread = $('#bookSpread');
  let ignoreClick = 0;

  spread.addEventListener('click', event => {
    if (performance.now() < ignoreClick || window.getSelection()?.toString()) return;
    const bounds = spread.getBoundingClientRect();
    const fraction = (event.clientX - bounds.left) / bounds.width;
    flip(fraction < (singlePage.matches ? .23 : .5) ? -1 : 1);
  });
  spread.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      flip(1);
    }
  });
  book.addEventListener('pointerdown', event => {
    if (!state.story || state.leaf || !event.isPrimary || event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  book.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId || state.isFlipping) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!state.leaf) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        gesture = null;
        return;
      }
      if (Math.abs(dx) < 12 || !beginLeaf(dx < 0 ? 1 : -1)) return;
      book.setPointerCapture(event.pointerId);
      book.classList.add('dragging');
    }
    if (!bookMotion.matches) paintLeaf(Math.max(0, Math.min(.91, -dx * state.leaf.direction / (state.leaf.step * LEAF_STRIPS))));
  });
  const end = (event, canceled) => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    gesture = null;
    book.classList.remove('dragging');
    if (!state.leaf) return;
    ignoreClick = performance.now() + 450;
    finishLeaf(!canceled && -dx * state.leaf.direction > 42);
  };
  book.addEventListener('pointerup', event => end(event, false));
  book.addEventListener('pointercancel', event => end(event, true));
  book.addEventListener('pointerleave', () => { if (!state.leaf) gesture = null; });
  singlePage.addEventListener('change', () => {
    if (!state.leaf) return;
    const resume = state.isNarrating && state.isFlipping;
    resetLeaf();
    book.classList.remove('dragging');
    renderPage();
    if (resume) speakCurrentPage();
  });
}

const questionHeadings = { English: 'Let’s talk about the story', Kazakh: 'Ертегі туралы әңгімелесейік', Russian: 'Поговорим о сказке' };
/** The optional conversation page follows the authored story pages. */
export function pageTotal() {
  return state.story.pages.length + Number(Boolean(state.story.questions?.length));
}
function questionsHTML(side) {
  const heading = questionHeadings[state.story.language] || questionHeadings.English;
  if (side === 'left') return '<div class="paper-page left questions-art" aria-hidden="true">☾ ✦</div>';
  return `<div class="paper-page right questions-page" lang="${locale[state.story.language] || 'en-US'}"><div class="paper-ornament" aria-hidden="true">✦ ✧ ✦</div><h3>${heading}</h3><ol>${state.story.questions.map((question, index) => '<li data-sentence="' + index + '">' + escapeHTML(question) + '</li>').join('')}</ol></div>`;
}
function pageHTML(index, side = 'right') {
  if (index === state.story.pages.length) return questionsHTML(side);
  const page = state.story.pages[index];
  const highlightedText = sentences(page.text, state.story.language).map((sentence, line) =>
    '<span data-sentence="' + line + '">' + escapeHTML(sentence) + '</span>').join('');
  const name = state.story.characters?.[0]?.name || 'Our hero';
  const caption = page.heading ? escapeHTML(page.heading) : `A moment from ${escapeHTML(name)}’s story`;
  const heading = page.heading ? `<h3 class="page-heading">${escapeHTML(page.heading)}</h3>` : '';
  if (side === 'left') return `<div class="paper-page left"><div class="paper-ornament">✦ ✧ ✦</div>${illustrationHTML(page, index, side)}<div class="image-caption">${caption}</div><div class="page-foot"><span>Ertegy Soul</span><span>✦</span></div></div>`;
  return `<div class="paper-page right">${illustrationHTML(page, index, side)}<div class="page-kicker">Chapter ${String(index + 1).padStart(2, '0')} · ${escapeHTML(state.story.topic || 'A little wonder')}</div>${heading}<div class="story-text" lang="${locale[state.story.language] || 'en-US'}"><p>${highlightedText}</p></div>${index === state.story.pages.length - 1 ? `<div class="moral-box"><strong>${moralLabels[state.story.language] || moralLabels.English}</strong>${escapeHTML(state.story.moral)}</div>` : ''}<div class="page-foot"><span>✦ Ertegy Soul</span><span>${index + 1} / ${state.story.pages.length}</span></div></div>`;
}

/** Renders the current spread and updates paper depth and navigation controls. */
export function renderPage() {
  if (!state.story) return;
  $('#bookSpread').innerHTML = pageHTML(state.pageIndex, 'left') + pageHTML(state.pageIndex, 'right');
  const text = $('.story-text', $('#bookSpread'));
  if (text && text.scrollHeight > text.clientHeight + 2) {
    text.classList.add('is-scrollable');
    text.tabIndex = 0;
    text.setAttribute('aria-label', 'Story text, scroll to continue');
  }
  $('#book').style.setProperty('--read-depth', (3 + state.pageIndex * 1.65) + 'px');
  $('#book').style.setProperty('--stack-depth', `${3 + (pageTotal() - state.pageIndex - 1) * 1.65}px`);
  $('#pageIndicator').textContent = `Page ${state.pageIndex + 1} of ${pageTotal()}`;
  $('#prevButton').disabled = state.pageIndex === 0;
  $('#nextButton').disabled = state.pageIndex === pageTotal() - 1;
  const finished = state.pageIndex === pageTotal() - 1;
  labelIcon($('#nextButton'), finished ? 'check' : 'right', finished ? 'The end' : 'Next');
  const progress = $('#readingProgress');
  progress.max = pageTotal(); progress.value = state.pageIndex + 1;
  updateFavoriteButton();
  refreshArtButton();
  const reflection = state.pageIndex === state.story.pages.length;
  for (const button of document.querySelectorAll('#regeneratePage, #funnierPage, #calmerPage')) {
    button.disabled = reflection || !editableStory();
  }
}
export function editableStory() {
  return Boolean(state.story?.characters?.length &&
    state.story.characters.every(person => person.relation && person.age && person.personality));
}

/** Loads a book into the reader and initializes its cover, voices, and print layout. */
export function openStory(nextStory) {
  if (!isStory(nextStory)) return;
  stopNarration();
  closeCover();
  resetLeaf();
  $('#book').classList.remove('dragging');
  state.story = { ...nextStory, id: nextStory.id || uid() }; state.pageIndex = 0;
  $('#readerTitle').textContent = state.story.title;
  $('#openingTitle').textContent = state.story.title;
  const project = isProjectStory(state.story);
  $('#reader').classList.toggle('project-reader', project);
  $('#projectGlossary').hidden = !project;
  $('#openingHero').textContent = project ? 'Pip · Pop · Pam' : state.story.characters?.[0]?.name || 'Ertegy Soul';
  $('#readerSubtitle').textContent = project ? 'Pip, Pop and Pam · A2 English · 6 illustrated pages' :
    `${state.story.characters?.[0]?.name || 'A special hero'} · ${state.story.topic || 'A meaningful adventure'} · ${state.story.language || 'English'}`;
  $('#reader').classList.add('show');
  $('#readerMode').hidden = state.story.source !== 'offline';
  const editable = editableStory();
  $('#continueStory').disabled = !editable;
  if (state.story.bedtime) $('#voiceSpeed').value = '0.75';
  updateMediaOptions();
  for (const selector of ['#regeneratePage', '#funnierPage', '#calmerPage']) {
    const action = $(selector);
    action.disabled = !editable;
    action.title = editable ? '' : 'Page edits are available in the original story.';
  }
  renderPage(); renderPrintPages(); populateVoices();
  $('#reader').focus({ preventScroll: true });
  scrollToNode($('#reader'));
  if (!bookMotion.matches) animateCover();
}

function updateCoverButton(visible) {
  const button = $('#previewCover');
  button.textContent = visible ? 'Open book' : 'Show book cover';
  button.setAttribute('aria-expanded', String(visible));
}

function closeCover() {
  clearTimeout(coverTimer);
  $('#coverOverlay').classList.remove('cover-preview', 'opening');
  updateCoverButton(false);
}

function animateCover() {
  const cover = $('#coverOverlay');
  cover.classList.remove('cover-preview');
  updateCoverButton(false);
  if (bookMotion.matches) return;
  cover.classList.add('opening');
  coverTimer = setTimeout(closeCover, 1190);
}

export function toggleCover() {
  if (state.leaf) return;
  const cover = $('#coverOverlay');
  if (cover.classList.contains('cover-preview')) return animateCover();
  closeCover();
  cover.classList.add('cover-preview');
  updateCoverButton(true);
}

function playPageTurn() {
  if (state.muted) return;
  try { turnAudio.currentTime = 0; turnAudio.play().catch(() => {}); } catch { /* Optional audio. */ }
}

export function renderPrintPages() {
  if (!state.story) return;
  const reflection = state.story.questions?.length ? '<section class="print-page">' + questionsHTML('right') + '</section>' : '';
  $('#printPages').innerHTML = `<section class="print-page"><h1>${escapeHTML(state.story.title)}</h1><div class="print-emoji">☾ ✦</div><p>${isProjectStory(state.story) ? 'Pip, Pop and Pam' : 'A story for ' + escapeHTML(state.story.characters?.[0]?.name || 'you')}</p><p>Ertegy Soul</p></section>` + state.story.pages.map((page, index) => `<section class="print-page"><h2>${escapeHTML(page.heading || state.story.title)} · ${index + 1}</h2><div class="print-illustration">${illustrationHTML(page, index, "left")}</div><p>${escapeHTML(page.text)}</p>${index === state.story.pages.length - 1 ? `<p class="print-moral">Moral of the Story: ${escapeHTML(state.story.moral)}</p>` : ''}</section>`).join('') + reflection;
}

turnAudio.volume = 0.3;
