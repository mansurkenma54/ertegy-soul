import { state, avatars, escapeHTML } from './common.js';
import { renderedArt } from './media.js';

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

export function sceneKind(page) {
  const from = text => sceneThemes.find(([, pattern]) => pattern.test(text || ''))?.[0];
  const setting = String(state.story?.setting || '');
  const fallback = ['forest', 'sea', 'castle', 'steppe', 'space'].includes(setting) ? setting : 'village';
  return from(page.illustration_prompt) || from(page.text) || fallback;
}

export function sceneSVG(page) {
  const kind = sceneKind(page);
  const skyColors = { forest: '#8d90c5', castle:'#ba94c4', village:'#b099c5', sea:'#8eb0d0', garden:'#d1a9c5', yurt:'#e0b3ab', space:'#3d386f', mountains:'#a5b4d7', steppe:'#e4a8a2' };
  const sky = '<rect width="480" height="290" fill="' + skyColors[kind] + '"/>' +
    '<path d="M369 33a28 28 0 1 0 25 42 29 29 0 0 1-25-42Z" fill="#fff0bb"/>' +
    '<path class="scene-clouds" d="M26 104q10-10 20-3 6-17 19-10 8 1 11 8 12-2 19 6M279 95q10-10 20-3 6-17 19-10 8 1 11 8 12-2 19 6" stroke="#fff3dd80" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const stars = '<g class="scene-motes" fill="#fff6cd" opacity=".9"><circle cx="48" cy="39" r="2"/><circle cx="122" cy="71" r="2"/><circle cx="267" cy="40" r="2"/><circle cx="426" cy="110" r="2"/></g>';
  const hills = '<path d="M0 192Q95 125 203 193T480 177V290H0Z" fill="#82b3a5"/><path d="M0 232Q120 169 236 223T480 214V290H0Z" fill="#5b8b86"/>';
  const forest = '<g fill="#456c72"><path d="M58 210l32-112 32 112zM11 220l28-95 28 95zM370 217l36-119 36 119zM420 222l27-89 27 89z"/></g><g stroke="#7b554d" stroke-width="8"><path d="M90 205v41M405 210v38"/></g>';
  const castle = '<g fill="#e9cbd3" stroke="#a9769b" stroke-width="5"><rect x="285" y="128" width="103" height="113"/><rect x="279" y="104" width="24" height="45"/><rect x="374" y="104" width="24" height="45"/><path d="M280 106l11-22 12 22M374 106l12-22 12 22"/></g><path d="M326 242v-53q11-21 23 0v53" fill="#775c82"/>';
  const village = '<g fill="#eed9bd" stroke="#9d8096" stroke-width="4"><rect x="42" y="167" width="100" height="74"/><path d="M32 167l59-47 61 47z" fill="#bb899f"/><rect x="320" y="150" width="110" height="88"/><path d="M310 150l64-49 66 49z" fill="#bb899f"/></g><g fill="#f9eabd"><rect x="75" y="183" width="22" height="22"/><rect x="356" y="171" width="23" height="22"/></g>';
  const sea = '<path d="M0 204Q90 184 170 205T330 204T480 207V290H0Z" fill="#559ab2"/><path d="M0 238Q90 217 170 238T330 236T480 239" fill="none" stroke="#bce8dd" stroke-width="7"/><path d="M284 188l48 0-20 31h-58z" fill="#865f77"/><path d="M308 186v-60l-46 56z" fill="#f9e6c9"/>';
  const garden = '<g fill="#ef9fb8"><circle cx="70" cy="208" r="10"/><circle cx="111" cy="222" r="11"/><circle cx="384" cy="213" r="10"/><circle cx="420" cy="228" r="11"/></g><g stroke="#4e8d77" stroke-width="5"><path d="M70 219v44M111 232v36M384 222v46M420 237v33"/></g><g fill="#ffe4a1"><circle cx="70" cy="208" r="4"/><circle cx="111" cy="222" r="4"/><circle cx="384" cy="213" r="4"/><circle cx="420" cy="228" r="4"/></g>';
  const yurt = '<path d="M284 230v-60q44-63 118 0v60z" fill="#f4e4d0" stroke="#a87f84" stroke-width="5"/><path d="M292 172h102M284 199h118" stroke="#bd8d91" stroke-width="5"/><path d="M331 230v-41q17-19 32 0v41" fill="#9b677c"/><path d="M245 214q22-21 42 0" fill="none" stroke="#cfb077" stroke-width="7"/>';
  const steppe = '<circle cx="320" cy="155" r="38" fill="#ffce7b"/><path d="M0 225q114-49 234-22t246-14v101H0z" fill="#bc9770"/><path d="M0 249q142-34 251-12t229-16v69H0z" fill="#927d65"/>';
  const mountains = '<path d="m0 203 103-124 76 88 97-94 111 102 93-63v178H0z" fill="#727eae"/><path d="m73 115 30-36 32 37-16-7-16 14-12-12zm165-9 38-33 45 42-22-7-23 14-12-12z" fill="#f4efff"/>';
  const space = '<circle cx="111" cy="78" r="31" fill="#dfacb8"/><ellipse cx="113" cy="81" rx="49" ry="9" transform="rotate(-19 113 81)" fill="none" stroke="#f4d4b0" stroke-width="4"/><path d="M0 214q116-56 260 4t220-32v104H0z" fill="#615687"/><circle cx="373" cy="235" r="14" fill="#8778a6"/>';
  const detail = { forest, castle, village, sea, garden, yurt, steppe, mountains, space }[kind];
  const fireflies = '<g class="scene-fireflies" fill="#fff5ae"><circle cx="38" cy="199" r="3"/><circle cx="151" cy="183" r="2"/><circle cx="328" cy="203" r="3"/><circle cx="444" cy="163" r="2"/></g>';
  return `<svg class="scene-svg" viewBox="0 0 480 290" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${sky}${stars}${hills}${detail}${fireflies}</svg>`;
}

/** Builds safe local artwork for a page from its illustration brief and characters. */
export function illustrationHTML(page, index, side) {
  const figures = (state.story.characters?.length ? state.story.characters : [{ avatar: '🧒' }]).slice(0, 5);
  const presets = [[34, 11], [57, 10], [14, 10], [75, 8], [25, 32]];
  const icons = figures.map((character, i) => {
    const [x, y] = presets[i];
    return '<span class="' + (i ? 'scene-partner' : 'scene-character') + '" style="--figure-x:' + x +
      '%;--figure-y:' + y + '%" aria-hidden="true">' + escapeHTML(character.avatar || avatars[i]) + '</span>';
  }).join('');
  const classes = 'illustration scene-illustration' + (side === 'right' ? ' mobile-illustration' : '');
  const generated = renderedArt(page);
  if (generated) return '<div class="' + classes + '"><img class="generated-art" alt="Watercolor story illustration" src="' + generated + '"></div>';
  return '<div class="' + classes + '" role="img" aria-label="Illustrated ' + sceneKind(page) +
    ' scene for page ' + (index + 1) + '">' + sceneSVG(page) + icons +
    '<span class="scene-object" aria-hidden="true">' + escapeHTML(page.emoji || '✦') + '</span></div>';
}
