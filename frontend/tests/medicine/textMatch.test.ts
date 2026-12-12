import { describe, expect, it } from 'vitest';
import { containsText } from '../../src/components/medicine/shared/textMatch';

describe('containsText', () => {
  it.each(['van', 'VĂN', 'dinh', 'Đình', 'an dinh', 'Văn'.normalize('NFD')])('finds %j', (query) => {
    expect(containsText('Trần Văn Đình', query)).toBe(true);
  });

  it('keeps the accents the user typed', () => {
    expect(containsText('Lê Xuân Vân', 'van')).toBe(true);
    expect(containsText('Lê Xuân Vân', 'văn')).toBe(false);
  });

  it('does not match other text or an empty value', () => {
    expect(containsText('Trần Văn Đình', 'vun')).toBe(false);
    expect(containsText(null, 'a')).toBe(false);
  });
});
