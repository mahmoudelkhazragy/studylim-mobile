import { expect, test } from '@jest/globals';
import { isOutage, isStuck } from '../loadTrouble';

const q = (state: object, seen = 1) => ({ getObserversCount: () => seen, state: { data: undefined, status: 'error', fetchStatus: 'idle', error: null, ...state } }) as never;

test('no connection or a sick server is an outage, a refusal is an answer', () => {
  expect(isOutage(new TypeError('Network request failed'))).toBe(true);
  expect(isOutage({ message: 'TypeError: Failed to fetch', code: '' })).toBe(true);
  expect(isOutage({ message: 'canceling statement due to statement timeout', code: '57014' })).toBe(true);
  expect(isOutage({ message: '<html>502 Bad Gateway</html>' })).toBe(true);
  expect(isOutage({ message: 'permission denied', code: '42501' })).toBe(false);
  expect(isOutage(new Error('حسابك معندوش صلاحية'))).toBe(false);
});

test('an empty screen blames the connection only for questions on it that got no answer', () => {
  const net = new Error('Network request failed');
  expect(isStuck(q({ error: net }))).toBe(true);
  expect(isStuck(q({ status: 'pending', fetchStatus: 'paused' }))).toBe(true);
  expect(isStuck(q({ error: net }, 0))).toBe(false);
  expect(isStuck(q({ error: net, data: [] }))).toBe(false);
  expect(isStuck(q({ status: 'success', data: [] }))).toBe(false);
});
