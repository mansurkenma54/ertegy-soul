import { escapeHTML } from './common.js';

const paths = {
  sparkle: '<path d="M12 2c.7 6.2 3.8 9.3 10 10-6.2.7-9.3 3.8-10 10-.7-6.2-3.8-9.3-10-10 6.2-.7 9.3-3.8 10-10z"/>',
  book: '<path d="M12 6.2C9.4 4 5.4 3.7 3 5v14c2.4-1.3 6.4-1 9 1.2 2.6-2.2 6.6-2.5 9-1.2V5c-2.4-1.3-6.4-1-9 1.2V20"/>',
  library: '<path d="M4 5h4v14H4zM9 5h4v14H9zM14 6l4-1 3 13-4 1z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon: '<path d="M20.7 14A8.9 8.9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 19v-2a6 6 0 0 1 12 0v2m1-14a3 3 0 0 1 0 6m2 2a4 4 0 0 1 3 4v2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18m-9-9c4 4.5 4 13.5 0 18-4-4.5-4-13.5 0-18z"/>',
  heart: '<path d="M20.8 5.9a4.7 4.7 0 0 0-6.6 0L12 8l-2.2-2.1a4.7 4.7 0 1 0-6.6 6.7L12 21l8.8-8.4a4.7 4.7 0 0 0 0-6.7Z"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4V4z"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  headphones: '<path d="M3 14v-2a9 9 0 0 1 18 0v2M3 14v4a2 2 0 0 0 2 2h2v-7H5a2 2 0 0 0-2 1Zm18 0v4a2 2 0 0 1-2 2h-2v-7h2a2 2 0 0 1 2 1Z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V9h18v8h-3m-12-4h12v8H6zM17 11h1"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 17v4h16v-4"/>',
  share: '<path d="M12 16V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2"/>',
  music: '<path d="M9 18V6l11-3v12M9 18c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2Zm11-3c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2Z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-4 3 2 4-5 5 5"/>',
  edit: '<path d="M13 6l5 5M4 20l5-1L20 8l-4-4L5 15z"/>',
  trash: '<path d="M4 6h16m-11 0V3h6v3M6 6l1 14h10l1-14m-7 4v6m3-6v6"/>',
  tag: '<path d="M3 4h8l9 9-7 7-9-9V4z"/><circle cx="8" cy="8" r="1"/>',
  link: '<path d="M9 15l6-6m-9 3-2 2a4 4 0 0 0 6 6l3-3m-2-10 3-3a4 4 0 0 1 6 6l-2 2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  send: '<path d="m3 11 18-8-6 18-4-7-8-3zm8 3 10-11"/>',
  shield: '<path d="M12 3l8 3v5c0 5.1-3.1 8.2-8 10-4.9-1.8-8-4.9-8-10V6l8-3z"/><path d="m9 12 2 2 4-4"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  tune: '<path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c2 3 6 3 8 0M8.5 9h.1m6.8 0h.1"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>'
};

export function icon(name) {
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (paths[name] || '') + '</svg>';
}

export function labelIcon(element, name, label) {
  element.innerHTML = icon(name) + (label ? '<span>' + escapeHTML(label) + '</span>' : '');
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });
}
