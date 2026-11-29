import { $ } from './common.js';
import { icon } from './icons.js';

let active = null;

export function bindActionDialog() {
  const dialog = $('#actionDialog');
  $('#cancelAction').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    const previous = active;
    active = null;
    if (previous?.opener?.isConnected) previous.opener.focus({ preventScroll: true });
    previous?.resolve(previous.result);
  });
  $('form', dialog).addEventListener('submit', event => {
    event.preventDefault();
    if (!active) return;
    const input = $('#actionInput');
    const value = input.value.trim();
    if (active.isField && !active.allowEmpty && !value) {
      $('#actionError').textContent = 'Enter a value to continue.';
      input.focus();
      return;
    }
    active.result = active.isField ? value : true;
    dialog.close();
  });
}

/** Presents a keyboard-accessible editor or confirmation with a single result. */
export function askAction({ title, description = '', symbol = 'edit', confirm = 'Save changes', field, danger = false }) {
  const dialog = $('#actionDialog');
  if (dialog.open || active) return Promise.resolve(null);
  const input = $('#actionInput');
  const button = $('#confirmAction');
  $('#actionIcon').innerHTML = icon(symbol);
  $('#actionTitle').textContent = title;
  $('#actionDescription').textContent = description;
  $('#actionField').hidden = !field;
  $('#actionLabel').textContent = field?.label || '';
  $('#actionError').textContent = '';
  input.maxLength = field?.maxLength || 150;
  input.value = field?.value || '';
  button.textContent = confirm;
  button.classList.toggle('danger', danger);
  return new Promise(resolve => {
    active = { resolve, opener: document.activeElement, isField: Boolean(field), allowEmpty: field?.allowEmpty, result: null };
    dialog.showModal();
    if (field) { input.focus(); input.select(); }
    else $('#cancelAction').focus();
  });
}
