'use strict';

// The leaf is a chain of narrow 3D strips. Both faces carry a cropped slice
// of the original page, so the illustration and type bend with the paper.
const LEAF_STRIPS = 12;
const bookMotion = matchMedia('(prefers-reduced-motion: reduce)');
const singlePage = matchMedia('(max-width: 670px)');
let leaf = null;
let gesture = null;
let coverTimer;

function beginLeaf(direction) {
  const index = pageIndex + direction;
  if (!story || isFlipping || index < 0 || index >= story.pages.length) return false;
  const sheet = $('#turnSheet');
  const spread = $('#bookSpread');
  const mobile = singlePage.matches;
  const forward = direction > 0;
  const frontSide = forward || mobile ? 'right' : 'left';
  const backSide = forward ? 'left' : 'right';
  const front = pageHTML(pageIndex, frontSide);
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
  leaf = { direction, index, segments, step, progress: 0, frame: 0 };
  paintLeaf(0);
  return true;
}

function paintLeaf(progress) {
  if (!leaf) return;
  leaf.progress = progress;
  const { direction, segments, step } = leaf;
  const curve = Math.sin(progress * Math.PI);
  let x = 0;
  let z = 0;
  segments.forEach((segment, i) => {
    const angle = Math.PI * progress + curve * (i / (LEAF_STRIPS - 1) - .5) * 1.38;
    segment.style.transform = `translate3d(${direction * x}px,0,${z}px) rotateY(${-direction * angle}rad)`;
    segment.style.setProperty('--fold-light', String(.12 * curve * Math.sin(i / LEAF_STRIPS * 4.1)));
    segment.style.setProperty('--fold-dark', String(curve * (.1 + .27 * i / LEAF_STRIPS)));
    x += step * Math.cos(angle);
    z += step * Math.sin(angle);
  });
  const shadow = $('#turnShadow');
  shadow.style.opacity = String(curve * .58);
  shadow.style.setProperty('--shadow-shift', `${direction * (36 - progress * 72)}%`);
  shadow.style.setProperty('--shadow-width', String(.38 + curve * .62));
}

function resetLeaf() {
  if (leaf) cancelAnimationFrame(leaf.frame);
  leaf = null;
  gesture = null;
  isFlipping = false;
  $('#turnSheet').className = 'turn-sheet';
  $('#turnSheet').replaceChildren();
  $('#turnShadow').style.opacity = '0';
}

function finishLeaf(commit) {
  if (!leaf || isFlipping) return;
  isFlipping = true;
  if (commit) {
    cancelSpeech();
    playPageTurn();
  }
  const active = leaf;
  const from = active.progress;
  const duration = bookMotion.matches ? 0 : commit ? Math.max(225, 710 * (1 - from)) : 240;
  const start = performance.now();
  const animate = time => {
    if (leaf !== active) return;
    const ratio = duration ? Math.min(1, (time - start) / duration) : 1;
    const eased = ratio * ratio * (3 - 2 * ratio);
    paintLeaf(from + ((commit ? 1 : 0) - from) * eased);
    if (ratio < 1) {
      active.frame = requestAnimationFrame(animate);
      return;
    }
    if (commit) pageIndex = active.index;
    resetLeaf();
    renderPage();
    if (isNarrating && commit) speakCurrentPage();
    else if (isNarrating && active.speechEnded) flip(1);
  };
  active.frame = requestAnimationFrame(animate);
}

function flip(direction) {
  if (leaf || !beginLeaf(direction)) return;
  finishLeaf(true);
}

function bindBookGestures() {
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
    if (!story || leaf || !event.isPrimary || event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  book.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId || isFlipping) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!leaf) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        gesture = null;
        return;
      }
      if (Math.abs(dx) < 12 || !beginLeaf(dx < 0 ? 1 : -1)) return;
      book.setPointerCapture(event.pointerId);
      book.classList.add('dragging');
    }
    if (!bookMotion.matches) paintLeaf(Math.max(0, Math.min(.91, -dx * leaf.direction / (leaf.step * LEAF_STRIPS))));
  });
  const end = (event, canceled) => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    gesture = null;
    book.classList.remove('dragging');
    if (!leaf) return;
    ignoreClick = performance.now() + 450;
    finishLeaf(!canceled && -dx * leaf.direction > 42);
  };
  book.addEventListener('pointerup', event => end(event, false));
  book.addEventListener('pointercancel', event => end(event, true));
  book.addEventListener('pointerleave', () => { if (!leaf) gesture = null; });
  singlePage.addEventListener('change', () => {
    if (!leaf) return;
    const resume = isNarrating && isFlipping;
    resetLeaf();
    book.classList.remove('dragging');
    renderPage();
    if (resume) speakCurrentPage();
  });
}
