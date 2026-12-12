import { describe, expect, it, vi } from 'vitest';
import { createMeasurementsEditor, readChanges, requireAll, requireNotCleared } from '../src/modules/measurements/edit.js';

// Test phần sửa CLI-06 bằng database giả

describe('readChanges', () => {
  it('keeps allowed fields', () => {
    expect(readChanges({ canNang: 50.5, ghiChu: null })).toEqual({ canNang: 50.5, ghiChu: null });
  });

  it.each([{}, [], { ID: 1 }, { 'canNang" = 0 --': 1 }, { canNang: '50' }, { nhipTim: 1.5 }, { canNang: -1 }])(
    'rejects %j',
    (body) => {
      expect(() => readChanges(body)).toThrow();
    }
  );
});

describe('createMeasurementsEditor.update', () => {
  it('backs up the old row, then updates one row of that PTID', async () => {
    const query = vi.fn(async () => ({ rows: [{ id: 11 }] }));
    const backup = vi.fn(async () => {});

    await expect(createMeasurementsEditor({ query }, backup).update('T1', 'an', 11, { canNang: 50 })).resolves.toBe(true);

    expect(backup).toHaveBeenCalledOnce();
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('a."PTID" = $2'), [11, 'T1', 'an', 50]);
    // Cùng câu lệnh phải ghi cả bảng gộp
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('UPDATE "CLI-06" c'), [11, 'T1', 'an', 50]);
  });

  it('does not update a row outside the PTID', async () => {
    const query = vi.fn(async () => ({ rows: [] }));

    await expect(createMeasurementsEditor({ query }, vi.fn()).update('T1', 'an', 11, { canNang: 50 })).resolves.toBe(false);
    expect(query).toHaveBeenCalledOnce();
  });

  it('does not update when the backup fails', async () => {
    const query = vi.fn(async () => ({ rows: [{ id: 11 }] }));
    const backup = async () => {
      throw new Error('disk full');
    };

    await expect(createMeasurementsEditor({ query }, backup).update('T1', 'an', 11, { canNang: 50 })).rejects.toThrow();
    expect(query).not.toHaveBeenCalledWith(expect.stringContaining('UPDATE'), expect.anything());
  });
});

describe('readChanges dates', () => {
  it('rejects an impossible date', () => {
    expect(() => readChanges({ ngay: '2026-02-30' })).toThrow();
    expect(() => readChanges({ ngay: '2026-13-01' })).toThrow();
  });
});

describe('createMeasurementsEditor.remove', () => {
  it('backs up, then deletes from both tables for that PTID', async () => {
    const query = vi.fn(async () => ({ rows: [{ ID: 11 }] }));
    const backup = vi.fn(async () => {});

    await expect(createMeasurementsEditor({ query }, backup).remove('T1', 11)).resolves.toBe(true);

    expect(backup).toHaveBeenCalledOnce();
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('DELETE FROM "CLI-06" c'), [11, 'T1']);
  });

  it('does not delete when the backup fails', async () => {
    const query = vi.fn(async () => ({ rows: [{ ID: 11 }] }));
    const backup = async () => {
      throw new Error('disk full');
    };

    await expect(createMeasurementsEditor({ query }, backup).remove('T1', 11)).rejects.toThrow();
    expect(query).not.toHaveBeenCalledWith(expect.stringContaining('DELETE'), expect.anything());
  });
});

describe('createMeasurementsEditor.add', () => {
  it('inserts into both tables for a sheet of that PTID', async () => {
    const query = vi.fn(async () => ({ rows: [{ id: 12 }] }));

    await expect(createMeasurementsEditor({ query }, vi.fn()).add('T1', 'an', 5, { canNang: 50 })).resolves.toBe(true);

    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO "CLI-06" '), [5, 'T1', 'an', 50]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('$4::double precision'), [5, 'T1', 'an', 50]);
  });
});

describe('requireNotCleared', () => {
  it('only lets the note be emptied', () => {
    expect(() => requireNotCleared({ ghiChu: null })).not.toThrow();
    expect(() => requireNotCleared({ huyetAp: null })).toThrow();
    expect(() => requireNotCleared({ tuan: ' ' })).toThrow();
  });
});

describe('requireAll', () => {
  const full = { tuan: 'T', ngay: '2026-01-01', canNang: 1, chieuCao: 1, nhipTim: 1, huyetAp: '1/1', phuongPhap: 'a', nhipTho: 1, nhietDo: 1 };

  it('lets the note stay empty', () => {
    expect(() => requireAll(full)).not.toThrow();
  });

  it.each([{ ...full, ngay: null }, { ...full, huyetAp: '  ' }, { tuan: 'T' }])('rejects a missing field %j', (values) => {
    expect(() => requireAll(values)).toThrow();
  });
});
