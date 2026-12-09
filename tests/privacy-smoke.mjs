import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const { Window } = await import(process.env.HAPPY_DOM_MODULE || 'happy-dom');
const code = fs.readFileSync(new URL('../privacy.js', import.meta.url), 'utf8');
const key = 'ab-cookie-choice-v1';
const consent = w => JSON.parse(JSON.stringify(w.afspraakboekenConsent));
const tags = w => w.document.querySelectorAll('script[src^="https://www.googletagmanager.com/gtm.js"]');

function page({ saved, search = '', embedded = false, blockedStorage = false } = {}) {
  const w = new Window({ url: 'https://afspraakboeken.be/' + search, settings: { disableJavaScriptFileLoading: true } });
  const d = w.document;
  d.body.innerHTML = '<main><button id="browse">Verder bekijken</button></main><footer><button data-cookie-settings>Cookie-instellingen</button></footer>';
  const loader = d.createElement('script');
  loader.dataset.gtm = 'GTM-KDF5GK88';
  Object.defineProperty(d, 'currentScript', { value: loader, configurable: true });
  if (embedded) Object.defineProperty(w, 'parent', { value: {}, configurable: true });
  if (saved) w.localStorage.setItem(key, typeof saved === 'string' ? saved : JSON.stringify(saved));
  const storage = blockedStorage ? { getItem() { throw new Error('Storage disabled'); }, setItem() { throw new Error('Storage disabled'); } } : w.localStorage;
  let reloads = 0;
  const location = { search, hostname: w.location.hostname, reload() { reloads++; } };
  d.getElementById('browse').focus();
  vm.runInNewContext(code, { window: w, document: d, location, localStorage: storage, URLSearchParams, CustomEvent: w.CustomEvent, console });
  d.dispatchEvent(new w.Event('DOMContentLoaded'));
  return { w, d, reloads: () => reloads };
}

test('The initial notice does not steal focus or make the rest of the site modal, and tags stay off', async () => {
  const { w, d } = page();
  const panel = d.querySelector('.ab-privacy-panel');
  assert.ok(panel && !panel.hidden);
  assert.equal(panel.getAttribute('role'), 'region');
  assert.equal(d.querySelector('dialog,[aria-modal="true"],[inert]'), null);
  assert.equal(d.activeElement, d.getElementById('browse'));
  let browsed = false;
  d.getElementById('browse').onclick = () => { browsed = true; };
  d.getElementById('browse').click();
  assert.ok(browsed);
  assert.equal(tags(w).length, 0);
  assert.deepEqual(consent(w), { statistics: false, marketing: false });
  assert.equal(panel.querySelector('button').textContent, 'Alles toestaan');
  assert.equal(panel.querySelector('[data-statistics]').checked, false);
  assert.equal(panel.querySelector('[data-marketing]').checked, false);
  await w.happyDOM.close();
});

test('Rejecting persists a refusal without loading tags; settings reopen with saved values and restore focus', async () => {
  const { w, d } = page();
  const panel = d.querySelector('.ab-privacy-panel');
  panel.querySelector('[data-reject]').click();
  assert.equal(panel.hidden, true);
  assert.equal(tags(w).length, 0);
  const saved = JSON.parse(w.localStorage.getItem(key));
  assert.equal(saved.statistics, false); assert.equal(saved.marketing, false); assert.equal(saved.version, 1);
  const trigger = d.querySelector('[data-cookie-settings]');
  trigger.focus(); trigger.click();
  assert.equal(panel.hidden, false);
  assert.equal(d.activeElement, d.getElementById('ab-privacy-title'));
  const save = panel.querySelector('[data-save]');
  save.focus(); save.click();
  assert.equal(panel.hidden, true);
  assert.equal(d.activeElement, trigger);
  await w.happyDOM.close();
});

test('Saving a custom choice grants only that purpose and loads the tag manager once', async () => {
  const { w, d } = page();
  const panel = d.querySelector('.ab-privacy-panel');
  panel.querySelector('[data-statistics]').checked = true;
  panel.querySelector('[data-save]').click();
  assert.deepEqual(consent(w), { statistics: true, marketing: false });
  assert.equal(tags(w).length, 1);
  assert.equal(tags(w)[0].src, 'https://www.googletagmanager.com/gtm.js?id=GTM-KDF5GK88');
  const update = Array.from(w.dataLayer).filter(item => item[0] === 'consent').at(-1);
  assert.equal(update[2].analytics_storage, 'granted');
  assert.equal(update[2].ad_storage, 'denied');
  d.querySelector('[data-cookie-settings]').click();
  assert.equal(panel.querySelector('[data-statistics]').checked, true);
  assert.equal(panel.querySelector('[data-marketing]').checked, false);
  panel.querySelector('[data-save]').click();
  assert.equal(tags(w).length, 1);
  await w.happyDOM.close();
});

test('Accept all grants both purposes; revoking clears tracking cookies and reloads after persisting refusal', async () => {
  const { w, d, reloads } = page();
  const panel = d.querySelector('.ab-privacy-panel');
  panel.querySelector('[data-accept]').click();
  assert.deepEqual(consent(w), { statistics: true, marketing: true });
  assert.equal(tags(w).length, 1);
  d.cookie = '_ga=demo; path=/'; d.cookie = '_fbp=demo; path=/'; d.cookie = 'essential=keep; path=/';
  w.AfspraakboekenPrivacy.open();
  panel.querySelector('[data-reject]').click();
  assert.deepEqual(consent(w), { statistics: false, marketing: false });
  assert.equal(JSON.parse(w.localStorage.getItem(key)).statistics, false);
  assert.equal(reloads(), 1);
  assert.doesNotMatch(d.cookie, /_ga=|_fbp=/);
  assert.match(d.cookie, /essential=keep/);
  await w.happyDOM.close();
});

test('Valid saved consent skips the notice; expired, malformed or unavailable storage defaults to denial', async () => {
  const current = page({ saved: { version: 1, at: Date.now(), statistics: false, marketing: false } });
  assert.equal(current.d.querySelector('.ab-privacy-panel'), null);
  assert.equal(tags(current.w).length, 0);
  current.w.AfspraakboekenPrivacy.open();
  assert.ok(current.d.querySelector('.ab-privacy-panel'));
  await current.w.happyDOM.close();
  for (const options of [
    { saved: { version: 1, at: Date.now() - 181 * 86400000, statistics: true, marketing: true } },
    { saved: 'invalid-json' },
    { blockedStorage: true }
  ]) {
    const { w, d } = page(options);
    assert.ok(d.querySelector('.ab-privacy-panel'));
    assert.equal(tags(w).length, 0);
    assert.deepEqual(consent(w), { statistics: false, marketing: false });
    d.querySelector('[data-reject]').click();
    assert.equal(d.querySelector('.ab-privacy-panel').hidden, true);
    await w.happyDOM.close();
  }
});

test('Customer forms embedded or in booking mode keep their company-specific consent flow', async () => {
  for (const options of [{ embedded: true }, { search: '?mode=book' }]) {
    const { w, d } = page(options);
    assert.equal(d.querySelector('.ab-privacy-panel'), null);
    assert.equal(w.AfspraakboekenPrivacy, undefined);
    assert.equal(tags(w).length, 0);
    await w.happyDOM.close();
  }
});
