import { labelIcon } from './icons.js';
import { $, $$, el, state, locale, moralLabels, toast } from './common.js';
import { flip, pageTotal } from './book.js';

let run = 0;
let audio = null;
let request = null;
let mediaURL;
const segmenters = new Map();

/** Uses locale-aware sentence boundaries for visible highlighting. */
export function sentences(text, language) {
  const tag = locale[language] || 'en-US';
  if (!segmenters.has(tag)) segmenters.set(tag, new Intl.Segmenter(tag, { granularity: 'sentence' }));
  return [...segmenters.get(tag).segment(text)].map(item => item.segment);
}
function voices() {
  if (!('speechSynthesis' in window) || !state.story) return [];
  const language = locale[state.story.language] || 'en-US';
  return speechSynthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith(language.slice(0, 2)))
    .sort((a, b) => score(b, language) - score(a, language));
}
function score(voice, language) {
  return Number(voice.lang.toLowerCase() === language.toLowerCase()) * 4 +
    Number(voice.localService) * 2 + Number(voice.default);
}
export function populateVoices() {
  const select = $('#voiceSelect');
  const current = select.value;
  select.replaceChildren(new Option('Default voice', ''));
  for (const voice of voices()) select.add(new Option(voice.name + ' (' + voice.lang + ')', voice.voiceURI));
  if ([...select.options].some(option => option.value === current)) select.value = current;
}
function mark(index) {
  $$('#bookSpread [data-sentence]').forEach(node => node.classList.toggle('speaking', Number(node.dataset.sentence) === index));
}
export function cancelSpeech() {
  run++;
  request?.abort(); request = null;
  if (audio) { audio.pause(); audio.src = ''; audio = null; }
  if (mediaURL) { URL.revokeObjectURL(mediaURL); mediaURL = undefined; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  mark(-1);
}
function afterPage(id) {
  if (!state.isNarrating || id !== run) return;
  if ($('#autoAdvance').checked && state.pageIndex < pageTotal() - 1) {
    if (state.leaf) state.leaf.speechEnded = true;
    else flip(1);
  } else stopNarration();
}
function nativeRead(lines, id, from = 0) {
  if (!('speechSynthesis' in window)) { toast('Read-aloud is unavailable in this browser.'); stopNarration(); return; }
  const tag = locale[state.story.language] || 'en-US';
  const choices = voices();
  const voice = choices.find(item => item.voiceURI === $('#voiceSelect').value) || choices[0];
  if (!voice && tag !== 'en-US') { toast('Install a matching voice to read this story aloud.'); stopNarration(); return; }
  const utterance = new SpeechSynthesisUtterance(lines[from].trim());
  utterance.lang = tag;
  utterance.rate = Number($('#voiceSpeed').value);
  if (voice) utterance.voice = voice;
  mark(from);
  utterance.onend = () => {
    if (id !== run) return;
    if (from + 1 < lines.length) nativeRead(lines, id, from + 1);
    else afterPage(id);
  };
  utterance.onerror = event => {
    if (id !== run || ['interrupted', 'canceled'].includes(event.error)) return;
    toast('The selected voice could not read this page.'); stopNarration();
  };
  speechSynthesis.speak(utterance);
}
async function enhancedRead(lines, id) {
  request = new AbortController();
  try {
    const response = await fetch('/api/narrate', { method: 'POST', signal: request.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: lines.join(' '), language: locale[state.story.language] || 'en-US', bedtime: state.story.bedtime })
    });
    if (!response.ok) throw new Error('Voice unavailable');
    const data = await response.blob();
    if (id !== run) return;
    mediaURL = URL.createObjectURL(data);
    audio = new Audio(mediaURL);
    audio.playbackRate = Number($('#voiceSpeed').value);
    const lengths = lines.map(line => line.length + 1);
    const size = lengths.reduce((sum, length) => sum + length, 0);
    audio.ontimeupdate = () => {
      if (!audio || !audio.duration || id !== run) return;
      const position = size * audio.currentTime / audio.duration;
      let cumulative = 0;
      mark(lengths.findIndex(length => (cumulative += length) > position));
    };
    audio.onended = () => afterPage(id);
    mark(0);
    await audio.play();
  } catch {
    if (id === run) nativeRead(lines, id);
  }
}
/** Narrates one page and advances when auto-advance is selected. */
export function speakCurrentPage() {
  cancelSpeech();
  const id = run;
  const story = state.story;
  const page = story.pages[state.pageIndex];
  const lines = page ? sentences(page.text, story.language) : story.questions;
  if (page && state.pageIndex === story.pages.length - 1) {
    lines.push((moralLabels[story.language] || moralLabels.English) + '. ' + story.moral);
  }
  labelIcon($('#narrateButton'), 'stop', 'Stop reading');
  $('#narrateButton').setAttribute('aria-pressed', 'true');
  if ($('#enhancedVoice').checked) enhancedRead(lines, id);
  else nativeRead(lines, id);
}
export function stopNarration() {
  state.isNarrating = false;
  cancelSpeech();
  labelIcon($('#narrateButton'), 'headphones', 'Read aloud');
  $('#narrateButton').setAttribute('aria-pressed', 'false');
}
export function toggleNarration() {
  if (!state.story || state.leaf) return;
  if (state.isNarrating) stopNarration();
  else { state.isNarrating = true; speakCurrentPage(); }
}
