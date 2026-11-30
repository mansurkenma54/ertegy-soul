import { state, escapeHTML } from './common.js';
import { renderedArt } from './media.js';
import { isProjectStory, projectPath, projectStory } from './project-story.js';

const sceneThemes = [
  ['yurt', /yurt|dombra|юрта|домбр|киіз үй|домбыра/i],
  ['space', /space|planet|galaxy|astronaut|orbit|космос|планет|ғарыш|ғаламшар/i],
  ['mountains', /mountain|snowy peaks|горы|тау|қарлы шың/i],
  ['steppe', /steppe|prairie|степь|дала/i],
  ['castle', /castle|palace|tower|замок|дворец|сарай|қамал/i],
  ['sea', /\bsea\b|ocean|boat|island|beach|river|stream|море|река|теңіз|өзен/i],
  ['forest', /forest|tree|fox|hedgehog|woods|лес|дерев|орман|ағаш/i],
  ['garden', /garden|flower|bee|carrot|сад|цвет|гүл|бақ/i]
];

export function sceneKind(page, story = state.story) {
  const from = text => sceneThemes.find(([, pattern]) => pattern.test(text || ''))?.[0];
  const setting = String(story?.setting || '');
  const fallback = ['forest', 'sea', 'castle', 'steppe', 'space'].includes(setting) ? setting : 'village';
  return from(page.illustration_prompt) || from(page.text) || fallback;
}

export function illustrationAsset(page, index, story = state.story) {
  const fixedPage = isProjectStory(story) && projectStory.pages[index];
  const scene = sceneKind(page, story);
  const local = fixedPage ? projectPath + 'page-' + (index + 1) + '.webp' :
    '/assets/images/scenes/' + (scene === 'yurt' ? 'steppe' : scene) + '.webp';
  return {
    src: renderedArt(page) || local,
    alt: fixedPage ? fixedPage.illustration_prompt : 'A painted ' + scene + ' scene.'
  };
}

/** The bundled paintings also work offline and supply print and e-book artwork. */
export function illustrationHTML(page, index, side) {
  const { src, alt } = illustrationAsset(page, index);
  const classes = 'illustration scene-illustration' + (side === 'right' ? ' mobile-illustration' : '');
  return '<div class="' + classes + '"><img class="generated-art" alt="' + escapeHTML(alt) +
    '" src="' + escapeHTML(src) + '" decoding="async" draggable="false"></div>';
}
