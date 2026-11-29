import { $, readStorage, writeStorage, toast } from './common.js';
import { addCharacter, fillCharacter, getCharacters } from './wizard.js';

const key = 'ertegy-soul-profiles-v1';
function savedProfiles() {
  try {
    const data = JSON.parse(readStorage(key));
    return Array.isArray(data) ? data.filter(person => person && typeof person.name === 'string').slice(0, 20) : [];
  } catch { return []; }
}
function fillOptions() {
  const select = $('#profilePicker');
  const profiles = savedProfiles();
  select.replaceChildren(new Option('Choose a saved character', ''));
  profiles.forEach((person, index) => select.add(new Option(person.name, String(index))));
  $('#loadProfile').disabled = profiles.length === 0;
  $('#deleteProfile').disabled = profiles.length === 0;
}
export function bindProfiles() {
  fillOptions();
  $('#characters').addEventListener('click', event => {
    const button = event.target.closest('.store-character');
    if (!button) return;
    const index = [...$('#characters').children].indexOf(button.closest('.character-card'));
    const profile = getCharacters()[index];
    if (!profile.name || !profile.personality || !profile.relation || !Number.isInteger(profile.age) || profile.age < 1 || profile.age > 120) {
      toast('Complete this character’s details first.'); return;
    }
    const list = savedProfiles().filter(item => item.name.toLowerCase() !== profile.name.toLowerCase());
    list.unshift(profile);
    if (!writeStorage(key, JSON.stringify(list.slice(0, 20)))) { toast('This browser could not save a character.'); return; }
    fillOptions();
    $('.profile-shelf').open = true;
    toast('Character saved.');
  });
  $('#loadProfile').addEventListener('click', () => {
    const select = $('#profilePicker');
    if (!select.value) { select.focus(); return; }
    const person = savedProfiles()[Number(select.value)];
    const main = $('.character-card');
    if (!$('.character-name', main).value.trim()) fillCharacter(main, person);
    else addCharacter(person);
  });
  $('#deleteProfile').addEventListener('click', () => {
    const select = $('#profilePicker');
    if (!select.value) { select.focus(); return; }
    const list = savedProfiles();
    list.splice(Number(select.value), 1);
    if (writeStorage(key, JSON.stringify(list))) { fillOptions(); toast('Character removed.'); }
  });
}
