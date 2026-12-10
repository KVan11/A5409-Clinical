import { Router } from 'express';
import { requireAccess } from '../../auth/access.js';
import { signerName, type VerifyIdentity } from '../../auth/identity.js';
import type { Queryable } from '../../db.js';
import { invalidRequest } from '../../errors.js';
import { createRun, createSubjectGuard, jsonBody, readId, TODAY, writeBackup } from '../editShared.js';
import type { SearchService } from '../search/types.js';

// Chỉ các cột này được ghi; số là độ dài tối đa của ô chữ
const TEXTS: Record<string, number> = { Ten: 255, DanToc_CuThe: 40, ChungToc_CuThe: 40, GTTN_Khac_GhiRo: 255 };
const QUESTIONS = [
  { label: 'Dân tộc', boxes: ['DanToc_Kinh', 'DanToc_Khac', 'DanToc_KhongBiet', 'DanToc_KhongNoi'] },
  { label: 'Chủng tộc', boxes: ['ChungToc_ChauA', 'ChungToc_Khac', 'ChungToc_KhongBiet', 'ChungToc_KhongNoi'] },
  { label: 'Giới tính sinh học', boxes: ['GTSinhHoc_Nam', 'GTSinhHoc_Nu', 'GTSinhHoc_KhongBiet'] },
  {
    label: 'Giới tính tự nhận',
    boxes: ['GTTN_Nam', 'GTTN_Nu', 'GTTN_NuChuyenGioi', 'GTTN_NamChuyenGioi', 'GTTN_Queer', 'GTTN_ThayDoi', 'GTTN_Khac', 'GTTN_KhongNoi'],
  },
];
const BOXES = QUESTIONS.flatMap((question) => question.boxes);
const DETAILS = [
  ['DanToc_Khac', 'DanToc_CuThe'],
  ['ChungToc_Khac', 'ChungToc_CuThe'],
  ['GTTN_Khac', 'GTTN_Khac_GhiRo'],
] as const;

export type FormValues = Record<string, string | boolean | null>;

export const readValues = (body: unknown): FormValues => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw invalidRequest('Dữ liệu không hợp lệ.');
  const entries = Object.entries(body);
  if (entries.length === 0) throw invalidRequest('Không có ô nào thay đổi.');

  for (const [name, value] of entries) {
    const valid = BOXES.includes(name)
      ? typeof value === 'boolean'
      : Object.hasOwn(TEXTS, name) && (value === null || (typeof value === 'string' && value.length <= TEXTS[name]!));
    if (!valid) throw invalidRequest(`Giá trị của ô ${name} không hợp lệ.`);
  }
  return Object.fromEntries(entries) as FormValues;
};

// Phiếu mới phải có tên và mỗi câu hỏi được trả lời
export const requireComplete = (values: FormValues) => {
  const blank = (name: string) => String(values[name] ?? '').trim() === '';
  const missing = blank('Ten') ? ['Tên'] : [];
  missing.push(...QUESTIONS.filter((q) => !q.boxes.some((box) => values[box] === true)).map((q) => q.label));
  if (DETAILS.some(([box, detail]) => values[box] === true && blank(detail))) missing.push('ô "ghi rõ"');
  if (missing.length > 0) throw invalidRequest(`Chưa điền: ${missing.join(', ')}.`);
};

// Đổi tên ở phiếu thì DEM-02a (thông tin người tham gia) đổi theo, trong cùng một câu lệnh
const withName = (change: string) => `WITH form AS (${change}), name AS (
  UPDATE "DEM-02a" d SET "Ten" = form."Ten" FROM form WHERE d."PTID" = form."PTID"
) SELECT "ID" AS id FROM form`;

export interface DemographicsEditor {
  listIds(ptid: string): Promise<number[]>;
  add(ptid: string, by: string, values: FormValues): Promise<void>;
  update(ptid: string, by: string, id: number, values: FormValues): Promise<boolean>;
  remove(ptid: string, id: number): Promise<boolean>;
}

export const createDemographicsEditor = (db: Queryable, backup = writeBackup): DemographicsEditor => {
  const run = createRun(db);

  // Ghi dòng cũ ra file trước khi đổi; không ghi được thì không đổi
  const oldNames = (ptid: string) => run('SELECT * FROM "DEM-02a" WHERE "PTID" = $1', [ptid]);
  const keepOld = async (ptid: string, id: number, action: string, names: unknown[] = []) => {
    const [old] = await run('SELECT * FROM "DEM-01" WHERE "ID" = $1 AND "PTID" = $2', [id, ptid]);
    if (old) await backup(JSON.stringify({ at: new Date().toISOString(), table: 'DEM-01', action, old, names }));
    return old as FormValues | undefined;
  };

  return {
    async listIds(ptid) {
      const rows = await run('SELECT "ID" AS id FROM "DEM-01" WHERE "PTID" = $1 ORDER BY "ID"', [ptid]);
      return (rows as { id: number }[]).map((row) => row.id);
    },

    async add(ptid, by, values) {
      const all: FormValues = { ...Object.fromEntries(BOXES.map((box) => [box, false])), ...values };
      const names = Object.keys(all);
      await backup(JSON.stringify({ at: new Date().toISOString(), table: 'DEM-02a', action: 'rename', old: await oldNames(ptid) }));
      const insert = `INSERT INTO "DEM-01" ("ID", "PTID", "CreatedBy", "CreatedDate", "Q_CB", "Q_Ngay", ${names.map((n) => `"${n}"`).join(', ')})
         VALUES ((SELECT COALESCE(MAX("ID"), 0) + 1 FROM "DEM-01"), $1, $2, now(), $2, ${TODAY}, ${names.map((_, i) => `$${i + 3}`).join(', ')})
         RETURNING "ID", "PTID", "Ten"`;
      const [added] = await run(withName(insert), [ptid, by, ...names.map((n) => all[n])]);
      await backup(JSON.stringify({ at: new Date().toISOString(), table: 'DEM-01', action: 'add', added }));
    },

    async update(ptid, by, id, values) {
      const renamed = values.Ten !== undefined;
      const old = await keepOld(ptid, id, 'update', renamed ? await oldNames(ptid) : []);
      if (!old) return false;
      // Phiếu sau khi sửa vẫn phải điền đủ như phiếu mới
      requireComplete({ ...old, ...values });
      const names = Object.keys(values);
      const change = `UPDATE "DEM-01" SET "ModifiedBy" = $3, "ModifiedDate" = now(), "Q_CB" = $3, "Q_Ngay" = ${TODAY}, ${names.map((n, i) => `"${n}" = $${i + 4}`).join(', ')}
         WHERE "ID" = $1 AND "PTID" = $2 RETURNING "ID", "PTID", "Ten"`;
      const rows = await run(renamed ? withName(change) : change, [id, ptid, by, ...names.map((n) => values[n])]);
      return rows.length === 1;
    },

    async remove(ptid, id) {
      if (!(await keepOld(ptid, id, 'delete'))) return false;
      return (await run('DELETE FROM "DEM-01" WHERE "ID" = $1 AND "PTID" = $2 RETURNING "ID"', [id, ptid])).length === 1;
    },
  };
};

export const createDemographicsEditRouter = ({
  verifyIdentity,
  search,
  editor,
  editablePtids,
}: {
  verifyIdentity: VerifyIdentity;
  search: SearchService;
  editor: DemographicsEditor;
  editablePtids: string[];
}) => {
  const router = Router();
  const base = '/subjects/:subjectRef/demographics';

  const { editableSubject, requireSubject } = createSubjectGuard(search, editablePtids);

  router.get(`${base}/editable`, requireAccess(verifyIdentity, 'demographics.view'), async (req, res) => {
    const ptid = await editableSubject(req.params.subjectRef);
    const ids = ptid === null ? [] : await editor.listIds(ptid);
    res.set('Cache-Control', 'no-store');
    res.json({ editable: ptid !== null, ids });
  });

  router.post(base, requireAccess(verifyIdentity, 'demographics.add'), jsonBody, async (req, res) => {
    const values = readValues(req.body);
    requireComplete(values);
    await editor.add(await requireSubject(req.params.subjectRef), signerName(res.locals.identity), values);
    res.status(201).json({ added: true });
  });

  router.patch(`${base}/:id`, requireAccess(verifyIdentity, 'demographics.edit'), jsonBody, async (req, res) => {
    const id = readId(req.params.id, 'Phiếu không hợp lệ.');
    const values = readValues(req.body);
    const ptid = await requireSubject(req.params.subjectRef);
    if (!(await editor.update(ptid, signerName(res.locals.identity), id, values))) throw invalidRequest('Không tìm thấy phiếu.');
    res.json({ updated: true });
  });

  router.delete(`${base}/:id`, requireAccess(verifyIdentity, 'demographics.delete'), async (req, res) => {
    const id = readId(req.params.id, 'Phiếu không hợp lệ.');
    if (!(await editor.remove(await requireSubject(req.params.subjectRef), id))) throw invalidRequest('Không tìm thấy phiếu.');
    res.json({ deleted: true });
  });

  return router;
};
