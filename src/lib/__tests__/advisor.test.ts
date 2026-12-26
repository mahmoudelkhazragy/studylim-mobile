import { expect, test } from '@jest/globals';
import { endRound, nextInRound, startRound, tomorrowMorning } from '../advisor';

const chat = (id: string) => ({ id, name: id, lastText: 'x', lastAt: '2026-12-26T08:00:00Z', score: 0, assigneeId: null, fromAd: false, closing: false });

test('goes through the customers in order and stops at the end', () => {
  startRound([chat('a'), chat('b')]);
  expect(nextInRound('replied')?.id).toBe('b');
  expect(nextInRound('later')).toBeNull();
  endRound();
});

test('tomorrow is ten in the morning, also over a month end', () => {
  const d = tomorrowMorning(new Date(2026, 11, 31, 23, 50));
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2027, 0, 1, 10, 0]);
});
