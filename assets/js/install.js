import { $, toast } from './common.js';

export function bindInstall() {
  const button = $('#installButton');
  let available;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone) button.hidden = false;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    available = event;
    button.hidden = false;
  });
  window.addEventListener('appinstalled', () => { button.hidden = true; });
  button.addEventListener('click', async () => {
    if (!available) { toast('In Safari, use Share and Add to Home Screen.'); return; }
    try { await available.prompt(); } catch { toast('Use your browser menu to install the app.'); }
    finally { available = undefined; if (!ios) button.hidden = true; }
  });
}
