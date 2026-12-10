import { describe, expect, it, vi } from 'vitest';
import { createDemographicsEditor, readValues, requireComplete } from '../src/modules/demographics/edit.js';

// Test phần thêm, sửa, xóa DEM-01 bằng database giả

const FULL = { Ten: 'A', DanToc_Kinh: true, ChungToc_ChauA: true, GTSinhHoc_Nam: true, GTTN_Nam: true };

describe('demographics values', () => {
  it.each([{}, { PTID: 'x' }, { Q_CB: 'x' }, { DanToc_Kinh: 'yes' }, { DanToc_CuThe: 'x'.repeat(41) }])('rejects %j', (body) => {
    expect(() => readValues(body)).toThrow();
  });

  it('accepts a complete new form', () => {
    expect(() => requireComplete(readValues(FULL))).not.toThrow();
  });

  it.each([{ ...FULL, Ten: ' ' }, { ...FULL, GTTN_Nam: false }, { ...FULL, DanToc_Khac: true }])(
    'rejects an incomplete form %j',
    (values) => {
      expect(() => requireComplete(values)).toThrow();
    }
  );
});

describe('createDemographicsEditor', () => {
  it('limits update and delete to the PTID, after a backup', async () => {
    const query = vi.fn(async () => ({ rows: [{ ID: 3, ...FULL }] }));
    const backup = vi.fn(async () => {});
    const editor = createDemographicsEditor({ query }, backup);

    await expect(editor.update('T1', 'web:1', 3, { Ten: 'B' })).resolves.toBe(true);
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('"PTID" = $2'), [3, 'T1', 'web:1', 'B']);

    await expect(editor.remove('T1', 3)).resolves.toBe(true);
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('DELETE FROM "DEM-01"'), [3, 'T1']);
    expect(backup).toHaveBeenCalledTimes(2);
  });

  it('renames DEM-02a only when the name changes', async () => {
    const query = vi.fn(async () => ({ rows: [{ ID: 3, ...FULL }] }));
    const editor = createDemographicsEditor({ query }, vi.fn());

    await editor.update('T1', 'an', 3, { Ten: 'B' });
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('UPDATE "DEM-02a"'), expect.anything());

    await editor.update('T1', 'an', 3, { DanToc_Kinh: true });
    expect(query).toHaveBeenLastCalledWith(expect.not.stringContaining('DEM-02a'), expect.anything());
  });

  it('does not save an edit that empties a required field', async () => {
    const query = vi.fn(async () => ({ rows: [{ ID: 3, ...FULL }] }));
    const editor = createDemographicsEditor({ query }, vi.fn());

    await expect(editor.update('T1', 'an', 3, { Ten: null })).rejects.toThrow();
    expect(query).not.toHaveBeenCalledWith(expect.stringContaining('UPDATE'), expect.anything());
  });

  it('does not delete a row of another PTID', async () => {
    const query = vi.fn(async () => ({ rows: [] }));

    await expect(createDemographicsEditor({ query }, vi.fn()).remove('T1', 3)).resolves.toBe(false);
    expect(query).toHaveBeenCalledOnce();
  });
});
