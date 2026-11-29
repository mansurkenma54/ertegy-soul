import { $, el, state, locale, moralLabels, toast } from './common.js';
import { flip, pageTotal } from './book.js';

let narrationRun = 0;

export function populateVoices() {
  const select = $('#voiceSelect');
  const current = select.value;
  select.innerHTML = '<option value="">Default voice</option>';
  if (!('speechSynthesis' in window) || !state.story) return;
  const language = state.story.language === 'Kazakh' ? 'kk' : state.story.language === 'Russian' ? 'ru' : 'en';
  speechSynthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith(language)).forEach(voice => {
    const option = el('option', '', `${voice.name} (${voice.lang})`);
    option.value = voice.voiceURI;
    select.append(option);
  });
  if ([...select.options].some(option => option.value === current)) select.value = current;
}

export function cancelSpeech() {
  narrationRun += 1;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Narrates the current page and advances when the reader has enabled it. */
export function speakCurrentPage() {
  if (!('speechSynthesis' in window)) { toast('Read-aloud is not available in this browser.'); stopNarration(); return; }
  cancelSpeech();
  const run = narrationRun;
  const text = state.story.pages[state.pageIndex] ? state.story.pages[state.pageIndex].text + (state.pageIndex === state.story.pages.length - 1 ? ` ${moralLabels[state.story.language] || moralLabels.English}. ${state.story.moral}` : '') : state.story.questions.join(' ');
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale[state.story.language] || 'en-US';
  utterance.rate = Number($('#voiceSpeed').value);
  const selected = $('#voiceSelect').value;
  const voices = speechSynthesis.getVoices();
  utterance.voice = voices.find(voice => voice.voiceURI === selected) || voices.find(voice => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2))) || null;
  utterance.onend = () => {
    if (!state.isNarrating || run !== narrationRun) return;
    if ($('#autoAdvance').checked && state.pageIndex < pageTotal() - 1) {
      if (state.leaf) state.leaf.speechEnded = true;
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

export function stopNarration() {
  state.isNarrating = false;
  cancelSpeech();
  $('#narrateButton').textContent = '🔊 Read aloud';
  $('#narrateButton').setAttribute('aria-pressed', 'false');
}

export function toggleNarration() {
  if (!state.story || state.leaf) return;
  if (state.isNarrating) stopNarration();
  else { state.isNarrating = true; speakCurrentPage(); }
}
