import { describe, expect, it, jest } from '@jest/globals';

const mockCalls: string[] = [];
let mockFetch: () => Promise<{ isNew: boolean }> = async () => ({ isNew: true });
const mockSaved: Record<string, string> = {};
jest.mock('react-native', () => ({ Platform: { OS: 'ios' }, AppState: { addEventListener: () => ({ remove() {} }) } }));
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: async (k: string) => mockSaved[k] ?? null, setItem: async (k: string, v: string) => { mockSaved[k] = v; } } }));
jest.mock('expo-updates', () => ({ isEnabled: true, setUpdateRequestHeadersOverride: (h: Record<string, string>) => { mockCalls.push(h['expo-channel-name']); }, fetchUpdateAsync: () => mockFetch(), reloadAsync: async () => { mockCalls.push('reload'); } }));
(globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;

// eslint-disable-next-line import/first
import { shouldOpenNow } from '../autoUpdate';
// eslint-disable-next-line import/first
import { switchChannel } from '../updateChannel';

describe('updates', () => {
  it('opens a waiting update only after the app was away for a while', () => {
    expect(shouldOpenNow(true, 1000, 1000 + 11 * 60_000)).toBe(true);
    expect(shouldOpenNow(true, 1000, 1000 + 60_000)).toBe(false);
    expect(shouldOpenNow(false, 1000, 1000 + 11 * 60_000)).toBe(false);
  });
  it('goes back to the team channel when the trial channel does not answer', async () => {
    mockFetch = async () => { throw new Error('no channel'); };
    await expect(switchChannel('preview')).rejects.toThrow('no channel');
    expect(mockCalls).toEqual(['preview', 'production']);
    expect(mockSaved).toEqual({});
  });
  it('keeps the trial channel only when it brought something', async () => {
    mockCalls.length = 0;
    mockFetch = async () => ({ isNew: true });
    expect(await switchChannel('preview')).toBe(true);
    expect(mockCalls).toEqual(['preview', 'reload']);
  });
});
