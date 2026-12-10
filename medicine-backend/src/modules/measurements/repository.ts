// SQL lấy bảng dấu hiệu sống CLI-06: phiếu CLI-06a (theo PTID) và các lần đo CLI-06b (AID = ID), như frmCLI06.

import type { Queryable } from '../../db.js';
import { databaseUnavailable } from '../../errors.js';

// Một lần đo (một dòng của frmCLI06subform). Ngày dạng 'YYYY-MM-DD'.
export interface MeasurementRow {
  id?: number; // CLI-06b.ID, để sửa đúng dòng
  tuan: string | null;
  ngay: string | null;
  canNang: number | null;
  chieuCao: number | null;
  nhipTim: number | null;
  huyetAp: string | null;
  phuongPhap: string | null;
  nhipTho: number | null;
  nhietDo: number | null;
  ghiChu: string | null;
  canBo: string | null;
  ngayKy: string | null;
}

// Một phiếu CLI-06a và các lần đo của nó
export interface MeasurementSheet {
  rows: MeasurementRow[];
}

// Một dòng bảng CLI-06 phẳng (nút "Xem toàn bộ" của frmCLI06), đủ mọi cột như Access mở bảng
export interface AllMeasurementRow extends MeasurementRow {
  id: number;
  aid: number | null;
  ptid: string | null;
}

export interface MeasurementsRepository {
  listByPtid(ptid: string): Promise<MeasurementSheet[]>;
  listAll(): Promise<AllMeasurementRow[]>;
}

// LEFT JOIN: phiếu chưa có lần đo nào vẫn được trả về (rows rỗng)
const LIST_BY_PTID = `
  SELECT a."ID" AS "sheetId",
         b."ID" AS "rowId",
         b."Tuan" AS tuan,
         to_char(b."Ngay" AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS ngay,
         b."CanNang" AS "canNang",
         b."ChieuCao" AS "chieuCao",
         b."NhipTim" AS "nhipTim",
         b."HuyetAp" AS "huyetAp",
         b."PhuongPhap" AS "phuongPhap",
         b."NhipTho" AS "nhipTho",
         b."NhietDo" AS "nhietDo",
         b."GhiChu" AS "ghiChu",
         b."CanBo" AS "canBo",
         to_char(b."NgayKy" AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS "ngayKy"
  FROM "CLI-06a" a
  LEFT JOIN "CLI-06b" b ON b."AID" = a."ID"
  WHERE a."PTID" = $1
  ORDER BY a."ID", b."ID"`;

// Access mở bảng theo thứ tự khoá chính
const LIST_ALL = `
  SELECT "ID" AS id,
         "AID" AS aid,
         "PTID" AS ptid,
         "Tuan" AS tuan,
         to_char("Ngay" AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS ngay,
         "CanNang" AS "canNang",
         "ChieuCao" AS "chieuCao",
         "NhipTim" AS "nhipTim",
         "HuyetAp" AS "huyetAp",
         "PhuongPhap" AS "phuongPhap",
         "NhipTho" AS "nhipTho",
         "NhietDo" AS "nhietDo",
         "GhiChu" AS "ghiChu",
         "CanBo" AS "canBo",
         to_char("NgayKy" AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS "ngayKy"
  FROM "CLI-06"
  ORDER BY "ID"`;

type QueryRow = MeasurementRow & { sheetId: number; rowId: number | null };

// Gom các dòng kết quả theo phiếu; chỉ giữ các trường đã duyệt
const groupBySheet = (rows: QueryRow[]): MeasurementSheet[] => {
  const sheets = new Map<number, MeasurementSheet>();
  for (const row of rows) {
    const sheet = sheets.get(row.sheetId) ?? { rows: [] };
    sheets.set(row.sheetId, sheet);
    if (row.rowId === null) continue;
    const { tuan, ngay, canNang, chieuCao, nhipTim, huyetAp, phuongPhap, nhipTho, nhietDo, ghiChu, canBo, ngayKy } = row;
    sheet.rows.push({ id: row.rowId, tuan, ngay, canNang, chieuCao, nhipTim, huyetAp, phuongPhap, nhipTho, nhietDo, ghiChu, canBo, ngayKy });
  }
  return [...sheets.values()];
};

export const createMeasurementsRepository = (db: Queryable): MeasurementsRepository => ({
  async listByPtid(ptid) {
    try {
      const result = await db.query(LIST_BY_PTID, [ptid]);
      return groupBySheet(result.rows as QueryRow[]);
    } catch (error) {
      throw databaseUnavailable(error);
    }
  },

  async listAll() {
    try {
      const result = await db.query(LIST_ALL);
      return result.rows as AllMeasurementRow[];
    } catch (error) {
      throw databaseUnavailable(error);
    }
  },
});
