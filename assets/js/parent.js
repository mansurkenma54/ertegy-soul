import { $, readStorage, writeStorage } from './common.js';

const key = 'ertegy-soul-parent-v1';
let unlocked = false;
function settings() {
  try { return JSON.parse(readStorage(key)) || {}; } catch { return {}; }
}
function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
}
async function digest(pin, salt) {
  const encode = value => new TextEncoder().encode(value);
  const base = await crypto.subtle.importKey('raw', encode(pin), 'PBKDF2', false, ['deriveBits']);
  const buffer = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: encode(salt), iterations: 120000, hash: 'SHA-256' }, base, 256);
  return [...new Uint8Array(buffer)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
export function parentError(topic) {
  const current = settings();
  if (!current.pin) return '';
  if (current.limit && current.day === today() && current.used >= current.limit) return 'Today’s story limit has been reached.';
  if (current.topics?.length && !current.topics.some(value => value.toLowerCase() === topic.trim().toLowerCase())) {
    return 'Choose a topic approved in Parent Zone.';
  }
  return '';
}
export function recordStory() {
  const current = settings();
  if (!current.pin) return;
  const day = today();
  writeStorage(key, JSON.stringify({ ...current, day, used: (current.day === day ? current.used || 0 : 0) + 1 }));
}
export function bindParentZone() {
  const dialog = $('#parentDialog');
  const pinPane = $('#parentUnlock');
  const limits = $('#parentLimits');
  const status = $('#parentStatus');
  const pinField = $('#parentPin');
  $('#parentButton').addEventListener('click', () => {
    unlocked = false;
    pinPane.hidden = false; limits.hidden = true; pinField.value = '';
    const current = settings();
    $('#parentUnlockButton').textContent = current.pin ? 'Unlock' : 'Create PIN';
    status.textContent = current.pin ? '' : 'Create a four- to eight-digit PIN for this browser.';
    dialog.showModal();
    pinField.focus();
  });
  dialog.addEventListener('close', () => { unlocked = false; pinField.value = ''; });
  pinField.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); $('#parentUnlockButton').click(); }
  });
  $('#parentUnlockButton').addEventListener('click', async () => {
    const pin = pinField.value;
    if (!/^\d{4,8}$/.test(pin)) { status.textContent = 'Use four to eight digits.'; return; }
    const current = settings();
    try {
      const salt = current.salt || crypto.randomUUID();
      const derived = await digest(pin, salt);
      if (!dialog.open) return;
      if (current.pin && current.pin !== derived) { status.textContent = 'That PIN did not match.'; return; }
      if (!current.pin && !writeStorage(key, JSON.stringify({ pin: derived, salt }))) {
        status.textContent = 'Settings could not be saved in this browser.'; return;
      }
      unlocked = true;
      pinField.value = ''; pinPane.hidden = true; limits.hidden = false;
      $('#parentLimit').value = current.limit || 0;
      $('#parentTopics').value = current.topics?.join(', ') || '';
      $('#parentLimit').focus();
      status.textContent = '';
    } catch { status.textContent = 'Parent Zone needs a secure connection.'; }
  });
  $('#saveParent').addEventListener('click', () => {
    if (!unlocked) return;
    const limit = Number($('#parentLimit').value);
    if (!Number.isInteger(limit) || limit < 0 || limit > 25) {
      status.textContent = 'Enter a daily limit from 0 to 25.'; return;
    }
    const topics = $('#parentTopics').value.split(',').map(value => value.trim()).filter(Boolean);
    status.textContent = writeStorage(key, JSON.stringify({ ...settings(), limit, topics })) ?
      'Parent settings saved.' : 'Settings could not be saved in this browser.';
  });
}
