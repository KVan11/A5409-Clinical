import { describe, expect, it, vi } from 'vitest';
import { createSubjectGuard } from '../src/modules/editShared.js';
import type { SearchService } from '../src/modules/search/types.js';

// Test ai được sửa theo MEDICINE_EDIT_PTID
const search = { getSubject: vi.fn(async () => ({ ptid: 'T1' })) } as unknown as SearchService;

describe('createSubjectGuard', () => {
  it.each([[['T1']], [['*']]])('allows editing with the list %j', async (list) => {
    await expect(createSubjectGuard(search, list).requireSubject('1')).resolves.toBe('T1');
  });

  it.each([[[]], [['T2']]])('blocks editing with the list %j', async (list) => {
    await expect(createSubjectGuard(search, list).requireSubject('1')).rejects.toThrow();
  });
});
