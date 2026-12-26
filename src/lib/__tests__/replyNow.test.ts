import { describe, expect, it } from '@jest/globals';
import { isClosing, orderWaiting, toWaiting } from '../replyNow';

const now = Date.parse('2026-12-26T12:00:00Z');
const row = (id: string, o: any = {}) => ({ id, agent_id: null, assignee_id: null, metadata: { ai_profile: { lead_score: o.score ?? 0 } }, inbox_contacts: { name: id }, inbox_messages: [{ sender_type: o.by ?? 'contact', content: o.text ?? 'كم السعر', created_at: o.at ?? '2026-12-26T10:00:00Z' }] });

describe('reply now', () => {
  it('keeps only chats where the customer wrote last', () => {
    expect(toWaiting(row('a', { by: 'agent' }))).toBeNull();
    expect(toWaiting({ ...row('a'), agent_id: 'x' })).toBeNull();
    expect(toWaiting(row('a'))?.id).toBe('a');
  });
  it('knows a closing word from a question', () => {
    for (const t of ['شكرا', 'تمام شكرا', 'ok', '👍', 'ان شاء الله', 'شكرا جزيلا لك']) expect(isClosing(t)).toBe(true);
    for (const t of ['تمام كم السعر', 'طيب؟', 'شكرا بس بدي طب', 'هندسة']) expect(isClosing(t)).toBe(false);
  });
  it('puts today first, then the readiest, then the longest wait', () => {
    const c = [row('old', { score: 90, at: '2026-12-24T10:00:00Z' }), row('low', { score: 10 }), row('high', { score: 70 }), row('lowOlder', { score: 10, at: '2026-12-26T08:00:00Z' })].map((r) => toWaiting(r)!);
    expect(orderWaiting(c, now).map((x) => x.id)).toEqual(['high', 'lowOlder', 'low', 'old']);
  });
});
