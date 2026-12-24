// Form đơn thuốc CLI-18:
//   GET /prescription/weeks                                   → combo Tuần
//   GET /subjects/:subjectRef/prescription?week=ID           → ô Nhóm, Cân nặng
//   GET /subjects/:subjectRef/exports/prescription?week=ID   → file .xlsx

import { Router } from 'express';
import { encodeLogHeader } from '../../../shell/exportLog.js';
import { requireAccess } from '../../../auth/access.js';
import type { VerifyIdentity } from '../../../auth/identity.js';
import { invalidRequest } from '../../../errors.js';
import type { SearchService } from '../../search/types.js';
import type { Prescription } from './excel.js';

const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FILE_NAME = 'A5409_CLI_18.xlsx';

// ?week= là CuocHen.ID (số nguyên dương)
const readWeek = (value: unknown): number | null => {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,8}$/.test(value)) throw invalidRequest('Tuần không hợp lệ.');
  return Number(value);
};

export const createPrescriptionRouter = ({
  verifyIdentity,
  search,
  prescription,
}: {
  verifyIdentity: VerifyIdentity;
  search: SearchService;
  prescription: Prescription;
}) => {
  const router = Router();

  router.get('/prescription/weeks', requireAccess(verifyIdentity, 'prescription.view'), async (_req, res) => {
    const items = await prescription.listWeeks();
    res.set('Cache-Control', 'no-store');
    res.json({ items: items.map(({ id, tuan, moTa }) => ({ id, tuan, moTa })) });
  });

  router.get('/subjects/:subjectRef/prescription', requireAccess(verifyIdentity, 'prescription.view'), async (req, res) => {
    const weekId = readWeek(req.query.week);
    const { subjectRef } = req.params;
    const subject = await search.getSubject(typeof subjectRef === 'string' ? subjectRef : '');
    const { nhom, canNang } = await prescription.preview(subject.ptid, weekId);
    res.set('Cache-Control', 'no-store');
    res.json({ subjectRef: subject.subjectRef, ptid: subject.ptid, nhom, canNang });
  });

  router.get(
    '/subjects/:subjectRef/exports/prescription',
    requireAccess(verifyIdentity, 'export.prescription'),
    async (req, res) => {
      const weekId = readWeek(req.query.week);
      if (weekId === null) throw invalidRequest('Chưa chọn tuần.');
      // PTID lấy từ database, không nhận từ trình duyệt
      const { subjectRef } = req.params;
      const subject = await search.getSubject(typeof subjectRef === 'string' ? subjectRef : '');
      let log = '';
      const file = await prescription.generate(subject.ptid, weekId, (text) => {
        log = text;
      });

      res.set({
        'Content-Type': XLSX_CONTENT_TYPE,
        'Content-Disposition': `attachment; filename="${FILE_NAME}"`,
        'Cache-Control': 'no-store',
        'X-Export-Log': encodeLogHeader(log),
      });
      res.send(file);
    }
  );

  return router;
};
