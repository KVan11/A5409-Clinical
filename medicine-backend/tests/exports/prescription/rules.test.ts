import { describe, expect, it } from 'vitest';
import { MA_DON_TEXT, buildSheets, maDonTuan, weekPattern } from '../../../src/modules/exports/prescription/rules.js';

// Test quy tắc dịch từ VBA CommandPrint_Click của frmCLI18

const BASE = { ptid: '1000001A', sid: 'S001', nhom: '1', weekId: 30120, tuan: 'Tuần 12', moTa: 'Tuần 12', canNang: 52.5 };
const visibleNames = (input = BASE) => buildSheets(input).filter((sheet) => sheet.visible).map((sheet) => sheet.name);
const cellsOf = (name: string, input = BASE) => buildSheets(input).find((sheet) => sheet.name === name)!.cells;

describe('maDonTuan', () => {
  it.each([
    [90000, 'Kết thúc', '-2'],
    [30120, 'Tuần 12', '12'],
    [30520, 'Tuần 52 (cuối)', '52 (cuối)'],
    [20000, 'Tuyển chọn', '0'],
    [10000, 'Sàng lọc', '-1'],
    [15000, 'Khác', ''],
  ])('week %i with MoTa %j → %j', (weekId, moTa, expected) => {
    expect(maDonTuan(weekId, moTa)).toBe(expected);
  });
});

describe('buildSheets', () => {
  it('fills the header cells like the Access params.json', () => {
    expect(cellsOf('18.SOC')).toEqual([
      { pos: 'A7', value: `${MA_DON_TEXT}: SOCI(W12)` },
      { pos: 'O12', value: '1000001A' },
      { pos: 'T12', value: 'S001' },
      { pos: 'J12', value: ' 12' },
      { pos: 'E12', value: 52.5 },
    ]);
    expect(cellsOf('All week9-26')[0]).toEqual({ pos: 'A7', value: `${MA_DON_TEXT}: CONT(W12)` });
  });

  it.each([
    ['1', '18.SOC', 'SOCI'],
    ['2', '18.2', '2I'],
    ['3a', '18.3a', '3AI'],
    ['3B', '18.3b', '3BI'],
    ['4a', '18.4a', '4AI'],
    ['4b', '18.4b', '4BI'],
  ])('group %j shows only sheet %s with code %s', (nhom, sheet, code) => {
    const input = { ...BASE, nhom };
    expect(visibleNames(input)).toEqual(sheet === '18.SOC' ? ['18.SOC', 'All week9-26'] : ['All week9-26', sheet]);
    expect(cellsOf(sheet, input)[0]!.value).toBe(`${MA_DON_TEXT}: ${code}(W12)`);
  });

  it.each([
    ['Tuần 8', 30080, true],
    ['Tuần 26', 30260, true],
    ['Tuần 7', 30070, false],
    ['Tuần 27', 30270, false],
    ['Sàng lọc', 10000, false],
    ['Kết thúc', 90000, false],
    ['Tuần 2.1', 30021, false],
    ['Tuần x', 30999, true],
  ])('shows "All week9-26" for %j: %s', (moTa, weekId, shown) => {
    expect(visibleNames({ ...BASE, weekId, moTa, tuan: moTa }).includes('All week9-26')).toBe(shown);
  });

  it('leaves the hidden sheets empty and skips a missing weight', () => {
    const sheets = buildSheets({ ...BASE, canNang: null });
    expect(sheets.find((sheet) => sheet.name === '18.2')!.cells).toEqual([]);
    expect(cellsOf('18.SOC', { ...BASE, canNang: null }).map((cell) => cell.pos)).not.toContain('E12');
  });

  it('shows no group sheet for an unknown group', () => {
    expect(visibleNames({ ...BASE, nhom: '5' })).toEqual(['All week9-26']);
    expect(cellsOf('All week9-26', { ...BASE, nhom: '5' })[0]!.value).toBe(`${MA_DON_TEXT}: CONT(W12)`);
  });
});

describe('weekPattern (Tuan Like UnicodeToAscii(...))', () => {
  it('turns non-ASCII letters into a one-character wildcard', () => {
    expect(weekPattern('Tuần 12')).toBe('^Tu.n 12$');
  });

  it('keeps Access wildcards and escapes other regex characters', () => {
    expect(weekPattern('W1*')).toBe('^W1.*$');
    expect(weekPattern('A.(1)')).toBe('^A\\.\\(1\\)$');
  });
});
