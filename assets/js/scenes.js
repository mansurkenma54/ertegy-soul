import { state, avatars, escapeHTML } from './common.js';

const sceneThemes = [
  ['yurt', /yurt|steppe|dombra|юрта|степь|домбр|киіз үй|дала|домбыра/i],
  ['castle', /castle|palace|tower|замок|дворец|сарай|қамал/i],
  ['sea', /\bsea\b|ocean|boat|island|beach|river|stream|море|река|теңіз|өзен/i],
  ['forest', /forest|tree|fox|hedgehog|woods|лес|дерев|орман|ағаш/i],
  ['garden', /garden|flower|bee|carrot|сад|цвет|гүл|бақ/i]
];

export function sceneKind(page) {
  const from = text => sceneThemes.find(([, pattern]) => pattern.test(text || ''))?.[0];
  return from(page.illustration_prompt) || from(page.text) || 'village';
}

function sceneSVG(page) {
  const kind = sceneKind(page);
  const skyColors = { forest: '#8d90c5', castle:'#ba94c4', village:'#b099c5', sea:'#8eb0d0', garden:'#d1a9c5', yurt:'#e0b3ab' };
  const sky = '<rect width="480" height="290" fill="' + skyColors[kind] + '"/>' +
    '<path d="M369 33a28 28 0 1 0 25 42 29 29 0 0 1-25-42Z" fill="#fff0bb"/>' +
    '<path d="M26 104q10-10 20-3 6-17 19-10 8 1 11 8 12-2 19 6M279 95q10-10 20-3 6-17 19-10 8 1 11 8 12-2 19 6" stroke="#fff3dd80" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const stars = '<g class="scene-motes" fill="#fff6cd" opacity=".9"><circle cx="48" cy="39" r="2"/><circle cx="122" cy="71" r="2"/><circle cx="267" cy="40" r="2"/><circle cx="426" cy="110" r="2"/></g>';
  const hills = '<path d="M0 192Q95 125 203 193T480 177V290H0Z" fill="#82b3a5"/><path d="M0 232Q120 169 236 223T480 214V290H0Z" fill="#5b8b86"/>';
  const forest = '<g fill="#456c72"><path d="M58 210l32-112 32 112zM11 220l28-95 28 95zM370 217l36-119 36 119zM420 222l27-89 27 89z"/></g><g stroke="#7b554d" stroke-width="8"><path d="M90 205v41M405 210v38"/></g>';
  const castle = '<g fill="#e9cbd3" stroke="#a9769b" stroke-width="5"><rect x="285" y="128" width="103" height="113"/><rect x="279" y="104" width="24" height="45"/><rect x="374" y="104" width="24" height="45"/><path d="M280 106l11-22 12 22M374 106l12-22 12 22"/></g><path d="M326 242v-53q11-21 23 0v53" fill="#775c82"/>';
  const village = '<g fill="#eed9bd" stroke="#9d8096" stroke-width="4"><rect x="42" y="167" width="100" height="74"/><path d="M32 167l59-47 61 47z" fill="#bb899f"/><rect x="320" y="150" width="110" height="88"/><path d="M310 150l64-49 66 49z" fill="#bb899f"/></g><g fill="#f9eabd"><rect x="75" y="183" width="22" height="22"/><rect x="356" y="171" width="23" height="22"/></g>';
  const sea = '<path d="M0 204Q90 184 170 205T330 204T480 207V290H0Z" fill="#559ab2"/><path d="M0 238Q90 217 170 238T330 236T480 239" fill="none" stroke="#bce8dd" stroke-width="7"/><path d="M284 188l48 0-20 31h-58z" fill="#865f77"/><path d="M308 186v-60l-46 56z" fill="#f9e6c9"/>';
  const garden = '<g fill="#ef9fb8"><circle cx="70" cy="208" r="10"/><circle cx="111" cy="222" r="11"/><circle cx="384" cy="213" r="10"/><circle cx="420" cy="228" r="11"/></g><g stroke="#4e8d77" stroke-width="5"><path d="M70 219v44M111 232v36M384 222v46M420 237v33"/></g><g fill="#ffe4a1"><circle cx="70" cy="208" r="4"/><circle cx="111" cy="222" r="4"/><circle cx="384" cy="213" r="4"/><circle cx="420" cy="228" r="4"/></g>';
  const yurt = '<path d="M284 230v-60q44-63 118 0v60z" fill="#f4e4d0" stroke="#a87f84" stroke-width="5"/><path d="M292 172h102M284 199h118" stroke="#bd8d91" stroke-width="5"/><path d="M331 230v-41q17-19 32 0v41" fill="#9b677c"/><path d="M245 214q22-21 42 0" fill="none" stroke="#cfb077" stroke-width="7"/>';
  const detail = { forest, castle, village, sea, garden, yurt }[kind];
  return `<svg class="scene-svg" viewBox="0 0 480 290" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${sky}${stars}${hills}${detail}</svg>`;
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
  return '<div class="' + classes + '" role="img" aria-label="Illustrated ' + sceneKind(page) +
    ' scene for page ' + (index + 1) + '">' + sceneSVG(page) + icons +
    '<span class="scene-object" aria-hidden="true">' + escapeHTML(page.emoji || '✦') + '</span></div>';
}
