// Phân quyền theo thao tác. Hiện mọi thao tác chỉ cho ADMIN; đổi quyền thì sửa DECISIONS.

import type { RequestHandler } from 'express';
import { forbidden } from '../errors.js';
import type { MedicineIdentity, VerifyIdentity } from './identity.js';
import type { RolePermissions } from './roles.js';

export type MedicineOperation =
  | 'medicine.enter'
  | 'subject.search'
  | 'subject.view'
  | 'basicInformation.view'
  | 'demographics.view'
  | 'measurements.view'
  | 'prescription.view'
  | 'export.visitSchedule'
  | 'export.prescription';

// quyền xem là bit 1
const canView = (level: number | null) => ((level ?? 0) & 1) === 1;

const DECISIONS: Record<MedicineOperation, (role: RolePermissions) => boolean> = {
  'medicine.enter': (role) => role.ptidList === true,
  'subject.search': (role) => role.ptidList === true,
  'subject.view': (role) => role.ptidDetail === true,
  'basicInformation.view': (role) => role.ptidDetail === true,
  'demographics.view': (role) => canView(role.demographics),
  'measurements.view': (role) => canView(role.vitalSigns),
  'prescription.view': (role) => canView(role.prescription),
  'export.visitSchedule': (role) => role.exportExcel === true && canView(role.visitSchedule),
  'export.prescription': (role) => role.exportExcel === true && canView(role.prescription),
};

// Thao tác lạ thì từ chối
export const isAllowed = (identity: MedicineIdentity, operation: MedicineOperation) => {
  if (!identity.permissions || !Object.hasOwn(DECISIONS, operation)) return false;
  return DECISIONS[operation](identity.permissions);
};

// Middleware đặt trước route: sai token → 401, không đủ quyền → 403
export const requireAccess = (verifyIdentity: VerifyIdentity, operation: MedicineOperation): RequestHandler => {
  return async (req, res, next) => {
    const identity = await verifyIdentity(req.get('authorization'));
    if (!isAllowed(identity, operation)) throw forbidden();
    res.locals.identity = identity;
    next();
  };
};

// Danh sách thao tác được phép, để web biết mà ẩn
export const allowedOperations = (identity: MedicineIdentity) =>
  (Object.keys(DECISIONS) as MedicineOperation[]).filter((operation) => isAllowed(identity, operation));
