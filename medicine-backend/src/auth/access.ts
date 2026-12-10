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
  | 'demographics.add'
  | 'demographics.edit'
  | 'demographics.delete'
  | 'measurements.view'
  | 'measurements.edit'
  | 'measurements.delete'
  | 'measurements.add'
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
  'demographics.add': (role) => canView(role.demographics) && ((role.demographics ?? 0) & 8) === 8,
  'demographics.edit': (role) => canView(role.demographics) && ((role.demographics ?? 0) & 4) === 4,
  'demographics.delete': (role) => canView(role.demographics) && ((role.demographics ?? 0) & 2) === 2,
  'measurements.view': (role) => canView(role.vitalSigns),
  // Sửa là bit 4, và phải xem được
  'measurements.edit': (role) => canView(role.vitalSigns) && ((role.vitalSigns ?? 0) & 4) === 4,
  // Xóa là bit 2
  'measurements.delete': (role) => canView(role.vitalSigns) && ((role.vitalSigns ?? 0) & 2) === 2,
  // Thêm là bit 8
  'measurements.add': (role) => canView(role.vitalSigns) && ((role.vitalSigns ?? 0) & 8) === 8,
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
