// GET /subjects/:subjectRef/demographics: phiếu nhân khẩu học DEM-01 của một người tham gia (chỉ xem).

import { Router } from 'express';
import { requireAccess } from '../../auth/access.js';
import type { VerifyIdentity } from '../../auth/identity.js';
import type { SearchService } from '../search/types.js';
import { DEMOGRAPHICS_FIELDS, type DemographicsRepository, type DemographicsRow } from './repository.js';

// Chỉ gửi các ô của phiếu
const pickFields = (row: DemographicsRow) =>
  Object.fromEntries(DEMOGRAPHICS_FIELDS.map((field) => [field, row[field] ?? null]));

export const createDemographicsRouter = ({
  verifyIdentity,
  search,
  repository,
}: {
  verifyIdentity: VerifyIdentity;
  search: SearchService;
  repository: DemographicsRepository;
}) => {
  const router = Router();

  router.get('/subjects/:subjectRef/demographics', requireAccess(verifyIdentity, 'demographics.view'), async (req, res) => {
    // PTID lấy từ database, không nhận từ trình duyệt
    const { subjectRef } = req.params;
    const subject = await search.getSubject(typeof subjectRef === 'string' ? subjectRef : '');
    const rows = subject.ptid === null ? [] : await repository.listByPtid(subject.ptid);

    res.set('Cache-Control', 'no-store');
    res.json({ subjectRef: subject.subjectRef, ptid: subject.ptid, items: rows.map(pickFields) });
  });

  return router;
};
