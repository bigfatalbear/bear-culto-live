import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, clamp, humanError, debounce, throttle } from '../js/core/utils.js';

test('escapeHtml protege contra injeção', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
});

test('clamp limita valores', () => {
  assert.equal(clamp(2, 0, 1), 1);
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(0.5, 0, 1), 0.5);
});

test('humanError transforma erro técnico em mensagem humana', () => {
  const msg = humanError(new Error('ICE connection failed'));
  assert.match(msg, /internet/i);
  assert.doesNotMatch(msg, /ICE/i);
});

test('debounce executa uma vez', async () => {
  let count = 0;
  const fn = debounce(() => { count += 1; }, 10);
  fn(); fn(); fn();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(count, 1);
});

test('throttle limita chamadas', () => {
  let count = 0;
  const fn = throttle(() => { count += 1; }, 1000);
  fn(); fn(); fn();
  assert.equal(count, 1);
});
