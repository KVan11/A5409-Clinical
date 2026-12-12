// Verifier cho test API: role ADMIN có toàn quyền, role khác không có trong bảng Roles.

import { createJwtIdentityVerifier } from '../src/auth/identity.js';
import { withRolePermissions, type RolePermissions } from '../src/auth/roles.js';

export const FULL_ACCESS: RolePermissions = {
  exportExcel: true,
  ptidList: true,
  ptidDetail: true,
  demographics: 15,
  visitSchedule: 15,
  vitalSigns: 15,
  prescription: 15,
};

export const createTestVerifier = (secret: string) =>
  withRolePermissions(createJwtIdentityVerifier(secret), {
    findByName: async (name) => (name === 'ADMIN' ? FULL_ACCESS : undefined),
  });
