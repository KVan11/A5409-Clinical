import { Router } from 'express';
import { requireAccess } from '../../auth/access.js';
import { signerName, type VerifyIdentity } from '../../auth/identity.js';
import type { Queryable } from '../../db.js';
import { invalidRequest } from '../../errors.js';
import { createRun, createSubjectGuard, jsonBody, readId, TIME_ZONE, TODAY, writeBackup } from '../editShared.js';
import type { SearchService } from '../search/types.js';

// Chỉ các cột này được ghi
const COLUMNS = {
  tuan: { column: 'Tuan', type: 'text', max: 50 },
  ngay: { column: 'Ngay', type: 'date' },
  canNang: { column: 'CanNang', type: 'decimal' },
  chieuCao: { column: 'ChieuCao', type: 'decimal' },
  nhipTim: { column: 'NhipTim', type: 'integer' },
  huyetAp: { column: 'HuyetAp', type: 'text', max: 20 },
  phuongPhap: { column: 'PhuongPhap', type: 'text', max: 50 },
  nhipTho: { column: 'NhipTho', type: 'integer' },
  nhietDo: { column: 'NhietDo', type: 'decimal' },
  ghiChu: { column: 'GhiChu', type: 'text', max: 2000 },
} as const;

type Field = keyof typeof COLUMNS;
const FIELDS = Object.keys(COLUMNS) as Field[];

export type EditableRow = { id: number } & Record<Field, string | number | null>;
export type Changes = Partial<Record<Field, string | number | null>>;

// Cột ngày đổi sang 'YYYY-MM-DD' theo giờ Việt Nam
const selectColumn = (f: Field) =>
  COLUMNS[f].type === 'date'
    ? `to_char(b."${COLUMNS[f].column}" AT TIME ZONE '${TIME_ZONE}', 'YYYY-MM-DD') AS "${f}"`
    : `b."${COLUMNS[f].column}" AS "${f}"`;

// Ép kiểu rõ ràng, nếu không INSERT ... SELECT coi tham số là chữ
const SQL_TYPES = { text: 'text', integer: 'integer', decimal: 'double precision', date: 'date' };
const placeholder = (f: Field, index: number) => {
  const { type } = COLUMNS[f];
  const value = `$${index}::${SQL_TYPES[type]}`;
  return type === 'date' ? `(${value})::timestamp AT TIME ZONE '${TIME_ZONE}'` : value;
};

const SELECT_ROWS = `
  SELECT b."ID" AS id, ${FIELDS.map(selectColumn).join(', ')}
  FROM "CLI-06b" b
  JOIN "CLI-06a" a ON a."ID" = b."AID"
  WHERE a."PTID" = $1`;

// Cùng thứ tự với các bảng đang hiện trên web
const LIST_SHEETS = 'SELECT "ID" AS id FROM "CLI-06a" WHERE "PTID" = $1 ORDER BY "ID"';

const isDate = (value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

// Chặn tên cột lạ và giá trị sai kiểu trước khi ghi
export const readChanges = (body: unknown): Changes => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw invalidRequest('Dữ liệu không hợp lệ.');

  const entries = Object.entries(body);
  if (entries.length === 0) throw invalidRequest('Không có ô nào thay đổi.');

  for (const [name, value] of entries) {
    if (!Object.hasOwn(COLUMNS, name)) throw invalidRequest('Ô này không được sửa.');
    if (value === null) continue;
    const rule = COLUMNS[name as Field];
    const valid =
      rule.type === 'text'
        ? typeof value === 'string' && value.length <= rule.max
        : rule.type === 'date'
          ? isDate(value)
          : typeof value === 'number' && value >= 0 && value < 1000 && (rule.type === 'decimal' || Number.isInteger(value));
    if (!valid) throw invalidRequest(`Giá trị của ô ${rule.column} không hợp lệ.`);
  }
  return Object.fromEntries(entries) as Changes;
};

const isBlank = (value: unknown) => value === undefined || value === null || String(value).trim() === '';

// Sửa cũng không được xóa trống ô bắt buộc
export const requireNotCleared = (changes: Changes) => {
  const cleared = (Object.keys(changes) as Field[]).filter((f) => f !== 'ghiChu' && isBlank(changes[f]));
  if (cleared.length > 0) throw invalidRequest(`Không được để trống: ${cleared.map((f) => COLUMNS[f].column).join(', ')}.`);
};

// Thêm mới phải đủ mọi ô, trừ Ghi chú
export const requireAll = (values: Changes) => {
  const missing = FIELDS.filter((f) => f !== 'ghiChu' && isBlank(values[f]));
  if (missing.length > 0) throw invalidRequest(`Chưa điền: ${missing.map((f) => COLUMNS[f].column).join(', ')}.`);
};

export interface MeasurementsEditor {
  list(ptid: string): Promise<EditableRow[]>;
  update(ptid: string, by: string, rowId: number, changes: Changes): Promise<boolean>;
  remove(ptid: string, rowId: number): Promise<boolean>;
  listSheets(ptid: string): Promise<number[]>;
  add(ptid: string, by: string, sheetId: number, values: Changes): Promise<boolean>;
}

export const createMeasurementsEditor = (db: Queryable, backup = writeBackup): MeasurementsEditor => {
  const run = createRun(db);

  return {
    async list(ptid) {
      return (await run(`${SELECT_ROWS} ORDER BY b."AID", b."ID"`, [ptid])) as EditableRow[];
    },

    async update(ptid, by, rowId, changes) {
      const [old] = await run(`${SELECT_ROWS} AND b."ID" = $2`, [ptid, rowId]);
      if (!old) return false;
      // Không sao lưu được thì không sửa
      const [oldFull] = await run('SELECT * FROM "CLI-06" WHERE "ID" = $1 AND "PTID" = $2', [rowId, ptid]);
      await backup(JSON.stringify({ at: new Date().toISOString(), ptid, old, oldFull }));

      const fields = Object.keys(changes) as Field[];
      const changed = fields.map((f, i) => `"${COLUMNS[f].column}" = ${placeholder(f, i + 4)}`);
      // Sửa là ký lại: người đang đăng nhập, ngày hôm nay
      const sets = [`"CanBo" = $3::varchar`, `"NgayKy" = ${TODAY}`, ...changed].join(', ');
      // Một câu lệnh: hai bảng cùng đổi hoặc cùng không
      const updated = await run(
        `WITH detail AS (
           UPDATE "CLI-06b" b SET ${sets} FROM "CLI-06a" a
           WHERE b."ID" = $1 AND a."ID" = b."AID" AND a."PTID" = $2
           RETURNING b."ID", b."AID"
         ), summary AS (
           UPDATE "CLI-06" c SET ${sets} FROM detail d
           WHERE c."ID" = d."ID" AND c."AID" = d."AID" AND c."PTID" = $2
         )
         SELECT "ID" FROM detail`,
        [rowId, ptid, by, ...fields.map((f) => changes[f])]
      );
      return updated.length === 1;
    },

    async remove(ptid, rowId) {
      // Lấy đủ mọi cột để nhập lại được nếu xóa nhầm
      const [old] = await run(
        'SELECT b.* FROM "CLI-06b" b JOIN "CLI-06a" a ON a."ID" = b."AID" WHERE b."ID" = $1 AND a."PTID" = $2',
        [rowId, ptid]
      );
      if (!old) return false;
      const [oldFull] = await run('SELECT * FROM "CLI-06" WHERE "ID" = $1 AND "PTID" = $2', [rowId, ptid]);
      await backup(JSON.stringify({ at: new Date().toISOString(), ptid, deleted: old, deletedFull: oldFull }));

      const removed = await run(
        `WITH detail AS (
           DELETE FROM "CLI-06b" b USING "CLI-06a" a
           WHERE b."ID" = $1 AND a."ID" = b."AID" AND a."PTID" = $2
           RETURNING b."ID", b."AID"
         ), summary AS (
           DELETE FROM "CLI-06" c USING detail d
           WHERE c."ID" = d."ID" AND c."AID" = d."AID" AND c."PTID" = $2
         )
         SELECT "ID" FROM detail`,
        [rowId, ptid]
      );
      return removed.length === 1;
    },

    async listSheets(ptid) {
      return ((await run(LIST_SHEETS, [ptid])) as { id: number }[]).map((sheet) => sheet.id);
    },

    async add(ptid, by, sheetId, values) {
      const fields = Object.keys(values) as Field[];
      const columns = ['CanBo', 'NgayKy', ...fields.map((f) => COLUMNS[f].column)].map((name) => `"${name}"`).join(', ');
      // ID không tự tăng: lấy số lớn nhất của cả hai bảng để không đụng dòng nào
      const [added] = await run(
        `WITH detail AS (
           INSERT INTO "CLI-06b" ("ID", "AID", ${columns})
           SELECT (SELECT COALESCE(MAX("ID"), 0) + 1 FROM (SELECT "ID" FROM "CLI-06b" UNION ALL SELECT "ID" FROM "CLI-06") ids),
                  a."ID", $3::varchar, ${TODAY}, ${fields.map((f, i) => placeholder(f, i + 4)).join(', ')}
           FROM "CLI-06a" a
           WHERE a."ID" = $1 AND a."PTID" = $2::varchar
           RETURNING "ID", "AID", ${columns}
         ), summary AS (
           INSERT INTO "CLI-06" ("ID", "AID", "PTID", ${columns})
           SELECT "ID", "AID", $2::varchar, ${columns} FROM detail
         )
         SELECT "ID" AS id FROM detail`,
        [sheetId, ptid, by, ...fields.map((f) => values[f])]
      );
      if (!added) return false;
      // Ghi lại ID để biết dòng nào do web thêm
      await backup(JSON.stringify({ at: new Date().toISOString(), ptid, added }));
      return true;
    },
  };
};

export const createMeasurementsEditRouter = ({
  verifyIdentity,
  search,
  editor,
  editablePtids,
}: {
  verifyIdentity: VerifyIdentity;
  search: SearchService;
  editor: MeasurementsEditor;
  editablePtids: string[];
}) => {
  const router = Router();
  const access = requireAccess(verifyIdentity, 'measurements.edit');

  const { editableSubject, requireSubject } = createSubjectGuard(search, editablePtids);

  router.get('/subjects/:subjectRef/measurements/editable', requireAccess(verifyIdentity, 'measurements.view'), async (req, res) => {
    const ptid = await editableSubject(req.params.subjectRef);
    const rows = ptid === null ? [] : await editor.list(ptid);
    res.set('Cache-Control', 'no-store');
    const sheetIds = ptid === null ? [] : await editor.listSheets(ptid);
    res.json({ editable: ptid !== null, rows, sheetIds });
  });

  router.post('/subjects/:subjectRef/measurements', requireAccess(verifyIdentity, 'measurements.add'), jsonBody, async (req, res) => {
    const { sheetId, values } = (req.body ?? {}) as { sheetId?: unknown; values?: unknown };
    if (typeof sheetId !== 'number' || !Number.isSafeInteger(sheetId) || sheetId <= 0) throw invalidRequest('Bảng không hợp lệ.');
    const row = readChanges(values);
    requireAll(row);
    const ptid = await requireSubject(req.params.subjectRef);
    if (!(await editor.add(ptid, signerName(res.locals.identity), sheetId, row))) throw invalidRequest('Không tìm thấy bảng CLI-06.');
    res.status(201).json({ added: true });
  });

  router.patch('/subjects/:subjectRef/measurements/:rowId', access, jsonBody, async (req, res) => {
    const rowId = readId(req.params.rowId, 'Dòng không hợp lệ.');
    const changes = readChanges(req.body);
    requireNotCleared(changes);
    const ptid = await requireSubject(req.params.subjectRef);
    if (!(await editor.update(ptid, signerName(res.locals.identity), rowId, changes))) throw invalidRequest('Không tìm thấy dòng cần sửa.');
    res.json({ updated: true });
  });

  router.delete('/subjects/:subjectRef/measurements/:rowId', requireAccess(verifyIdentity, 'measurements.delete'), async (req, res) => {
    const rowId = readId(req.params.rowId, 'Dòng không hợp lệ.');
    const ptid = await requireSubject(req.params.subjectRef);
    if (!(await editor.remove(ptid, rowId))) throw invalidRequest('Không tìm thấy dòng cần xóa.');
    res.json({ deleted: true });
  });

  return router;
};
