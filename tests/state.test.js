import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_STATES, MIC_STATES, PART_STATES, state, setState, subscribe } from '../js/core/state.js';

test('máquinas de estado declaram todos os estados', () => {
  assert.ok(APP_STATES.includes('APP_LOADING'));
  assert.ok(APP_STATES.includes('LIVE'));
  assert.ok(APP_STATES.includes('RECONNECTING'));
  assert.ok(APP_STATES.includes('ENDED'));
  assert.equal(MIC_STATES.length, 5);
  assert.ok(PART_STATES.includes('ON_AIR'));
});

test('transição inválida é rejeitada e não altera o estado', () => {
  setState({ app: 'APP_LOADING' });
  const before = state.app;
  const ok = setState({ app: 'LIVE' });
  assert.equal(ok, false);
  assert.equal(state.app, before);
});

test('transição válida notifica inscritos', () => {
  setState({ app: 'ENDED' });
  let seen = null;
  const off = subscribe((s) => { seen = s.app; });
  const ok = setState({ app: 'CONNECTING' });
  assert.equal(ok, true);
  assert.equal(seen, 'CONNECTING');
  off();
});
