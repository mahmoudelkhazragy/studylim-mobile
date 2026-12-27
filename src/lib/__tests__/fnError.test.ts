import { describe, expect, it } from '@jest/globals';
import { fnError } from '../fnError';

class mockHttp extends Error { context: Response; constructor(body: unknown) { super('Edge Function returned a non-2xx status code'); this.context = { json: async () => body } as unknown as Response; } }

describe('why a server function said no', () => {
  it('reads the reason instead of "non-2xx"', async () => {
    expect((await fnError(new mockHttp({ error: 'Forbidden — no send permission for this mailbox' }), null, 'x')).message).toContain('مش عندك صلاحية');
    expect((await fnError(new mockHttp({ error: 'something new' }), null, 'x')).message).toBe('something new');
    expect((await fnError(new mockHttp(null), null, 'فشل')).message).toBe('فشل');
    expect((await fnError(null, { error: '[EAUTH] Invalid login' }, 'x')).message).toContain('كلمة سر');
  });
});
