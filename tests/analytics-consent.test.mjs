import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/analytics-consent.js', import.meta.url), 'utf8');
function setup(saved = null) {
  const state = { saved, loads: 0, reloads: 0 };
  const panel = { setAttribute() {}, addEventListener(type, fn) { state.click = fn; }, querySelector() { return { focus() { state.focus = 'reject'; } }; } };
  const settings = { addEventListener(type, fn) { state.open = fn; }, focus() { state.focus = 'settings'; } };
  const document = { readyState: 'complete', createElement(tag) { return tag === 'section' ? panel : tag === 'button' ? settings : {}; }, head: { appendChild() { state.loads++; } }, body: { appendChild() {} } };
  const window = { location: { reload() { state.reloads++; } } };
  const localStorage = { getItem() { return state.saved; }, setItem(key, value) { state.saved = value; } };
  vm.runInNewContext(source, { window, document, localStorage });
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
