import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/analytics-consent.js', import.meta.url), 'utf8');
function setup(saved = null) {
  const state = { saved, loads: 0, reloads: 0 };
  const panel = { setAttribute() {}, addEventListener(type, fn) { state.click = fn; }, querySelector() { return { focus() { state.focus = 'reject'; } }; } };
  const settings = { addEventListener(type, fn) { state.open = fn; }, focus() { state.focus = 'settings'; } };
  const document = { cookie: '', readyState: 'complete', createElement(tag) { return tag === 'section' ? panel : tag === 'button' ? settings : {}; }, head: { appendChild() { state.loads++; } }, body: { appendChild() {} } };
  const window = { location: { hostname: 'getcountzy.com', reload() { state.reloads++; } } };
  const localStorage = { getItem() { return state.saved; }, setItem(key, value) { state.saved = value; } };
  vm.runInNewContext(source, { window, document, localStorage });
  state.panel = panel;
  state.settings = settings;
  state.window = window;
  state.choose = value => state.click({ target: { getAttribute() { return value; } } });
  return state;
}
test('analytics remains blocked until accepted', () => {
  const s = setup();
  assert.equal(s.loads, 0);
  assert.equal(s.focus, undefined);
  s.choose('rejected');
  assert.equal(s.loads, 0);
  s.open();
  assert.equal(s.focus, 'reject');
  s.choose('accepted');
  assert.equal(s.loads, 1);
  assert.equal(s.focus, 'settings');
});
test('stored rejection blocks analytics and stored acceptance loads once', () => {
  assert.equal(setup('rejected').loads, 0);
  const s = setup('accepted');
  assert.equal(s.loads, 1);
  s.choose('accepted');
  assert.equal(s.loads, 1);
  s.choose('rejected');
  assert.equal(s.reloads, 1);
});

test('consent controls expose one visible surface at a time', () => {
  const s = setup();
  assert.equal(s.panel.hidden, false);
  assert.equal(s.settings.hidden, true);
  s.choose('rejected');
  assert.equal(s.panel.hidden, true);
  assert.equal(s.settings.hidden, false);
  s.open();
  assert.equal(s.panel.hidden, false);
  assert.equal(s.settings.hidden, true);
});

test('withdrawing stored consent blocks analytics on the next page load', () => {
  const first = setup('accepted');
  first.choose('rejected');
  assert.equal(first.window['ga-disable-G-R5SPTQKP4B'], true);
  const next = setup(first.saved);
  assert.equal(next.loads, 0);
  assert.equal(next.window['ga-disable-G-R5SPTQKP4B'], true);
  assert.equal(next.settings.hidden, false);
});
