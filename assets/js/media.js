import { $, avatars, state, toast } from './common.js';
import { renderPage, renderPrintPages } from './book.js';
import { sceneKind } from './scenes.js';
import { isProjectStory } from './project-story.js';

const art = new WeakMap();
let checking;
let artEnabled = false;
let soundContext;
let musicGain;
let nextBar;
let timer;

export const renderedArt = page => art.get(page);
export function refreshArtButton() {
  const page = state.story?.pages[state.pageIndex];
  $('#aiArt').hidden = !artEnabled || !page || art.has(page) || isProjectStory(state.story);
}

export function updateMediaOptions() {
  if (checking) return;
  const available = async url => {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
      return response.ok && (await response.json()).enabled === true;
    } catch { /* Offline pages use local artwork and voices. */ }
    return false;
  };
  checking = Promise.all([
    available('/api/illustrate').then(enabled => { artEnabled = enabled; refreshArtButton(); }),
    available('/api/narrate').then(enabled => { $('#enhancedVoiceLabel').hidden = !enabled; })
  ]);
}
export async function requestArt() {
  const { story, pageIndex } = state;
  const page = story?.pages[pageIndex];
  const button = $('#aiArt');
  if (!page || art.has(page) || isProjectStory(story) || button.disabled) return;
  button.disabled = true;
  toast('Illustrating this page…');
  try {
    const styleBytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(story.id));
    const style = [...new Uint8Array(styleBytes)].slice(0, 16).map(value => value.toString(16).padStart(2, '0')).join('');
    const characters = (story.characters || []).map(person => Math.max(0, avatars.indexOf(person.avatar)));
    const response = await fetch('/api/illustrate', { method: 'POST', signal: AbortSignal.timeout(65000),
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scene: sceneKind(page), style, characters })
    });
    if (!response.ok) throw new Error('Image unavailable');
    const { image } = await response.json();
    if (typeof image !== 'string' || !/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(image)) throw new Error('Invalid image');
    art.set(page, image);
    if (story === state.story && !state.leaf) {
      if (pageIndex === state.pageIndex) renderPage();
      renderPrintPages();
    }
    toast('Your illustration is ready.');
  } catch { toast('The original illustration is ready to read.'); }
  finally { button.disabled = false; }
}

/** Plays an original synthesized lullaby after an explicit reader gesture. */
export async function toggleMusic() {
  const button = $('#bedtimeMusic');
  if (timer) {
    clearInterval(timer); timer = null;
    musicGain.gain.setTargetAtTime(0, soundContext.currentTime, .12);
    button.setAttribute('aria-pressed', 'false');
    return;
  }
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    soundContext ||= new Audio();
    musicGain ||= soundContext.createGain();
    musicGain.connect(soundContext.destination);
    updateMusicVolume();
    await soundContext.resume();
    let position = 0;
    const scale = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23, 329.63, 392, 523.25, 392, 293.66, 329.63, 261.63, 196];
    nextBar = soundContext.currentTime + .03;
    const schedule = () => {
      while (nextBar < soundContext.currentTime + .3) {
        const note = soundContext.createOscillator();
        const envelope = soundContext.createGain();
        note.type = 'sine';
        note.frequency.value = scale[position++ % scale.length];
        envelope.gain.setValueAtTime(.001, nextBar);
        envelope.gain.exponentialRampToValueAtTime(.18, nextBar + .12);
        envelope.gain.exponentialRampToValueAtTime(.001, nextBar + 1.65);
        note.connect(envelope); envelope.connect(musicGain);
        note.start(nextBar); note.stop(nextBar + 1.67);
        nextBar += .82;
      }
    };
    schedule();
    timer = setInterval(schedule, 125);
    button.setAttribute('aria-pressed', 'true');
  } catch { toast('Bedtime music is unavailable on this device.'); }
}
export function updateMusicVolume() {
  if (musicGain) musicGain.gain.setTargetAtTime(Number($('#musicVolume').value) / 100 * .35, soundContext.currentTime, .1);
}
