import type { Queryable } from '../db.js';
import { databaseUnavailable } from '../errors.js';
import type { VerifyIdentity } from './identity.js';

export interface RolePermissions {
  exportExcel: boolean | null;
  ptidList: boolean | null;
  ptidDetail: boolean | null;
  demographics: number | null;
  visitSchedule: number | null;
  vitalSigns: number | null;
  prescription: number | null;
}

export interface RoleRepository {
  findByName(name: string): Promise<RolePermissions | undefined>;
}

// Nơi duy nhất biết mã cột Rxxx
const FIND_BY_NAME = `
  SELECT "R000" AS "exportExcel",
         "R100" AS "ptidList",
         "R101" AS "ptidDetail",
         "R161" AS demographics,
         "R201" AS "visitSchedule",
         "R406" AS "vitalSigns",
         "R418" AS prescription
  FROM "Roles"
  WHERE "Name" = $1
  LIMIT 2`;

export const createRoleRepository = (db: Queryable): RoleRepository => ({
  async findByName(name) {
    try {
      const { rows } = await db.query(FIND_BY_NAME, [name]);
      // Trùng tên thì không đoán dòng nào đúng
      return rows.length === 1 ? (rows[0] as RolePermissions) : undefined;
    } catch (error) {
      throw databaseUnavailable(error);
    }
  },
});

// Đọc mỗi request để đổi quyền có hiệu lực ngay
export const withRolePermissions = (verifyIdentity: VerifyIdentity, roles: RoleRepository): VerifyIdentity => {
  return async (authorization) => {
    const identity = await verifyIdentity(authorization);
    return { ...identity, permissions: await roles.findByName(identity.role) };
  };
};