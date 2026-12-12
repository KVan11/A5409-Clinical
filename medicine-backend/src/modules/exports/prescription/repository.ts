// SQL cho form đơn thuốc CLI-18 (frmCLI18).

import type { Queryable } from '../../../db.js';
import { databaseUnavailable } from '../../../errors.js';

// Một dòng của combo Tuần: SELECT TUAN, MoTa, ID FROM CUOCHEN WHERE TinhTrang <> 0
export interface Week {
  id: number;
  tuan: string | null;
  moTa: string | null;
}

// Nhóm và SID của người tham gia, từ bảng CNN
export interface Enrollment {
  nhom: string | null;
  sid: string | null;
}

export interface PrescriptionRepository {
  listWeeks(): Promise<Week[]>;
  findWeek(id: number): Promise<Week | null>;
  findEnrollment(ptid: string): Promise<Enrollment | null>;
  findWeight(ptid: string, tuanPattern: string): Promise<number | null>;
}

const LIST_WEEKS = `
  SELECT "ID" AS id, "Tuan" AS tuan, "MoTa" AS "moTa"
  FROM "CuocHen"
  WHERE "TinhTrang" <> 0
  ORDER BY "ID"`;

const FIND_WEEK = `
  SELECT "ID" AS id, "Tuan" AS tuan, "MoTa" AS "moTa"
  FROM "CuocHen"
  WHERE "ID" = $1 AND "TinhTrang" <> 0`;

// DLookup lấy dòng đầu tiên → dòng có ID nhỏ nhất
const FIND_ENROLLMENT = `
  SELECT "Nhom" AS nhom, "SID" AS sid
  FROM "CNN"
  WHERE "PTID" = $1
  ORDER BY "ID"
  LIMIT 1`;

// Giống DLookup("CanNang", "CLI-06", "PTID=... and Tuan Like ..."); ~* không phân biệt hoa/thường như Access
const FIND_WEIGHT = `
  SELECT "CanNang" AS "canNang"
  FROM "CLI-06"
  WHERE "PTID" = $1 AND "Tuan" ~* $2
  ORDER BY "ID"
  LIMIT 1`;

const run = async <T>(db: Queryable, sql: string, values?: unknown[]) => {
  try {
    const result = await db.query(sql, values);
    return result.rows as T[];
  } catch (error) {
    throw databaseUnavailable(error);
  }
};

export const createPrescriptionRepository = (db: Queryable): PrescriptionRepository => ({
  listWeeks: () => run<Week>(db, LIST_WEEKS),

  async findWeek(id) {
    const rows = await run<Week>(db, FIND_WEEK, [id]);
    return rows[0] ?? null;
  },

  async findEnrollment(ptid) {
    const rows = await run<Enrollment>(db, FIND_ENROLLMENT, [ptid]);
    return rows[0] ?? null;
  },

  async findWeight(ptid, tuanPattern) {
    const rows = await run<{ canNang: number | null }>(db, FIND_WEIGHT, [ptid, tuanPattern]);
    return rows[0]?.canNang ?? null;
  },
});
