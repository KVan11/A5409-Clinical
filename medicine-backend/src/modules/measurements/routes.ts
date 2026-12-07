// GET /subjects/:subjectRef/measurements: bảng dấu hiệu sống CLI-06 của một người tham gia (chỉ xem).
// GET /measurements/all: toàn bộ bảng CLI-06 phẳng.

import { Router } from 'express';
import { requireAccess } from '../../auth/access.js';
import type { VerifyIdentity } from '../../auth/identity.js';
import type { SearchService } from '../search/types.js';
import type { AllMeasurementRow, MeasurementsRepository } from './repository.js';

// Chỉ gửi các cột của bảng CLI-06
const pickAll = (row: AllMeasurementRow): AllMeasurementRow => ({
  id: row.id,
  aid: row.aid,
  ptid: row.ptid,
  tuan: row.tuan,
  ngay: row.ngay,
  canNang: row.canNang,
  chieuCao: row.chieuCao,
  nhipTim: row.nhipTim,
  huyetAp: row.huyetAp,
  phuongPhap: row.phuongPhap,
  nhipTho: row.nhipTho,
  nhietDo: row.nhietDo,
  ghiChu: row.ghiChu,
  canBo: row.canBo,
  ngayKy: row.ngayKy,
});

export const createMeasurementsRouter = ({
  verifyIdentity,
  search,
  repository,
}: {
  verifyIdentity: VerifyIdentity;
  search: SearchService;
  repository: MeasurementsRepository;
}) => {
  const router = Router();

  router.get('/subjects/:subjectRef/measurements', requireAccess(verifyIdentity, 'measurements.view'), async (req, res) => {
    // PTID lấy từ database, không nhận từ trình duyệt
    const { subjectRef } = req.params;
    const subject = await search.getSubject(typeof subjectRef === 'string' ? subjectRef : '');
    const sheets = subject.ptid === null ? [] : await repository.listByPtid(subject.ptid);

    res.set('Cache-Control', 'no-store');
    res.json({ subjectRef: subject.subjectRef, ptid: subject.ptid, sheets });
  });

  // Nút "Xem toàn bộ các dòng của tất cả Dấu hiệu sống": mọi dòng bảng CLI-06, chỉ đọc
  router.get('/measurements/all', requireAccess(verifyIdentity, 'measurements.view'), async (_req, res) => {
    const rows = await repository.listAll();
    res.set('Cache-Control', 'no-store');
    res.json({ rows: rows.map(pickAll) });
  });

  return router;
};
