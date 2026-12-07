// SQL lấy phiếu nhân khẩu học DEM-01 (form frmDEM01).

import type { Queryable } from '../../db.js';
import { databaseUnavailable } from '../../errors.js';

// Các ô của phiếu, đúng tên cột trong bảng DEM-01
export const DEMOGRAPHICS_FIELDS = [
  'Ten',
  'DanToc_Kinh',
  'DanToc_Khac',
  'DanToc_CuThe',
  'DanToc_KhongBiet',
  'DanToc_KhongNoi',
  'ChungToc_ChauA',
  'ChungToc_Khac',
  'ChungToc_CuThe',
  'ChungToc_KhongBiet',
  'ChungToc_KhongNoi',
  'GTSinhHoc_Nam',
  'GTSinhHoc_Nu',
  'GTSinhHoc_KhongBiet',
  'GTTN_Nam',
  'GTTN_Nu',
  'GTTN_NuChuyenGioi',
  'GTTN_NamChuyenGioi',
  'GTTN_Queer',
  'GTTN_ThayDoi',
  'GTTN_Khac',
  'GTTN_Khac_GhiRo',
  'GTTN_KhongNoi',
  'Q_CB',
  'Q_Ngay',
] as const;

// Ô tick là boolean, ô chữ là string; Q_Ngay dạng 'YYYY-MM-DD'
export type DemographicsRow = Record<(typeof DEMOGRAPHICS_FIELDS)[number], string | boolean | null>;

export interface DemographicsRepository {
  listByPtid(ptid: string): Promise<DemographicsRow[]>;
}

// PTID không có ràng buộc duy nhất: trả mọi dòng, không gộp
const LIST_BY_PTID = `
  SELECT "Ten",
         "DanToc_Kinh", "DanToc_Khac", "DanToc_CuThe", "DanToc_KhongBiet", "DanToc_KhongNoi",
         "ChungToc_ChauA", "ChungToc_Khac", "ChungToc_CuThe", "ChungToc_KhongBiet", "ChungToc_KhongNoi",
         "GTSinhHoc_Nam", "GTSinhHoc_Nu", "GTSinhHoc_KhongBiet",
         "GTTN_Nam", "GTTN_Nu", "GTTN_NuChuyenGioi", "GTTN_NamChuyenGioi", "GTTN_Queer",
         "GTTN_ThayDoi", "GTTN_Khac", "GTTN_Khac_GhiRo", "GTTN_KhongNoi",
         "Q_CB",
         to_char("Q_Ngay" AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS "Q_Ngay"
  FROM "DEM-01"
  WHERE "PTID" = $1
  ORDER BY "ID"`;

export const createDemographicsRepository = (db: Queryable): DemographicsRepository => ({
  async listByPtid(ptid) {
    try {
      const result = await db.query(LIST_BY_PTID, [ptid]);
      return result.rows as DemographicsRow[];
    } catch (error) {
      throw databaseUnavailable(error);
    }
  },
});
